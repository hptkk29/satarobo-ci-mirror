// @vitest-environment jsdom
// [GGD-KHOA] UI admin khớp cổng «không gọi» (OD-04): lead chưa đồng ý tư vấn thì nút giao Sale / gọi / đổi bước bị ẩn hoặc khoá; lead
// thường dùng y như cũ (đối chứng dương). Máy chủ mới là cổng thật (test DB `goc-gia-dinh-od4`); ở đây kiểm thứ người dùng thấy và bấm được.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const h = vi.hoisted(() => ({
  doiTrangThai: vi.fn(async (): Promise<{ ok: boolean; error?: string }> => ({ ok: true })),
  phanCong: vi.fn(async () => ({ ok: true })),
  chuyen: vi.fn(async (): Promise<{ ok: boolean; error?: string; ghiChu?: string }> => ({ ok: true })),
  ghiNhan: vi.fn(async (): Promise<{ ok: boolean; error?: string }> => ({ ok: true })),
  xemTruoc: vi.fn(async () => ({ ok: true, count: 3, boQua: 2 })),
  khoaTk: vi.fn(async (): Promise<{ ok: boolean; boQuaChuaDongY?: number }> => ({ ok: true, boQuaChuaDongY: 0 })),
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
  push: vi.fn(),
}));
vi.mock("@/app/(admin)/admin/leads/actions", () => ({ updateLeadStatus: h.doiTrangThai, autoAssignLeadAction: h.phanCong, transferLead: h.chuyen }));
vi.mock("@/app/(admin)/admin/leads/yeu-cau-tu-van-actions", () => ({ ghiNhanYeuCauTuVanAction: h.ghiNhan }));
vi.mock("sonner", () => ({ toast: h.toast }));
vi.mock("@/app/(admin)/admin/ban-giao-lead/_actions", () => ({ previewHandoverAction: h.xemTruoc, runHandoverAction: vi.fn() }));
vi.mock("@/app/(admin)/admin/users/_actions", () => ({ toggleUserActiveAction: h.khoaTk, deleteUserAction: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: h.push, refresh: vi.fn() }), usePathname: () => "/leads", useSearchParams: () => new URLSearchParams() }));

import { LeadsKanban, type KanbanLead } from "@/app/(admin)/admin/leads/_components/leads-kanban";
import { LeadStatusSelect } from "@/app/(admin)/admin/leads/_components/status-select";
import { TransferDialog } from "@/app/(admin)/admin/leads/[id]/_components/transfer-dialog";
import { cauBoQua, cauKhongChiaLai, LY_DO_CHUA_VAO_TUYEN_SINH } from "@/lib/lead/ly-do-chua-tuyen-sinh";
import { HandoverForm } from "@/app/(admin)/admin/ban-giao-lead/_components/handover-form";
import { UserStatusToggle } from "@/app/(admin)/admin/users/_components/user-row-actions";
import { CAC_VIEC_BI_CHAN, CANH_BAO_CHUA_DONG_Y_TU_VAN, thongTinGocGiaDinh } from "@/lib/goc-gia-dinh/bao-cao/lead";
import { CanhBaoKhongMoiHoc } from "./khoi-lead";
import { GhiNhanYeuCauTuVan } from "./ghi-nhan-yeu-cau";

beforeEach(() => {
  vi.clearAllMocks();
  // `clearAllMocks` KHÔNG xoá hàng đợi `…Once`: ca trước hỏng giữa chừng thì giá trị thừa rơi sang ca sau (đỏ lây).
  h.chuyen.mockReset().mockResolvedValue({ ok: true });
  h.ghiNhan.mockReset().mockResolvedValue({ ok: true });
  h.xemTruoc.mockReset().mockResolvedValue({ ok: true, count: 3, boQua: 2 });
  h.khoaTk.mockReset().mockResolvedValue({ ok: true, boQuaChuaDongY: 0 });
});
afterEach(() => cleanup());

describe("[GGD-KHOA-01] cảnh báo nói đúng: hệ thống CHẶN, không chỉ nhắc", () => {
  it("câu cảnh báo + danh sách việc bị chặn + chỗ cho nút ghi nhận", () => {
    const tt = thongTinGocGiaDinh({ familyConsentStage: "TAI_LIEU", familyGifts: [], familyConsultConsentAt: null }, false)!;
    render(
      <CanhBaoKhongMoiHoc tt={tt}>
        <button>con</button>
      </CanhBaoKhongMoiHoc>,
    );
    const chu = screen.getByRole("alert").textContent!;
    expect(CANH_BAO_CHUA_DONG_Y_TU_VAN).toMatch(/đang chặn/);
    for (const viec of ["phân tư vấn viên", "tự động lẫn làm tay", "tạo việc gọi", "Đã mất", "xếp học thử", "nhắn Zalo"]) expect(CAC_VIEC_BI_CHAN, viec).toContain(viec);
    expect(chu).toContain(CAC_VIEC_BI_CHAN);
    expect(screen.getByRole("button", { name: "con" })).toBeTruthy();
  });
});

const the = (o: Partial<KanbanLead>): KanbanLead => ({
  id: "L1", parentName: "PH Một", phone: "0900000000", childName: null, status: "MOI", source: null, courseName: null, assignedToName: null,
  createdAt: "2026-11-01T00:00:00.000Z", overdue: false, lastTrialDate: null, isSharedWithTeam: false, assignedToId: null, gocGiaDinh: null, chuaDuocTuyenSinh: false, ...o,
});
const veBang = (o: Partial<KanbanLead>) => render(<LeadsKanban leads={[the(o)]} soTheMoiCot={5} canUpdate canCloseDeal canAssign currentUserId="u1" />);
const keoVao = (tenCot: string) => {
  const theLead = screen.getByRole("link", { name: "PH Một" }).closest("[draggable]")!;
  fireEvent.dragStart(theLead);
  const cot = [...document.querySelectorAll("div.w-72")].find((c) => c.firstElementChild!.textContent!.includes(tenCot))!;
  fireEvent.dragOver(cot);
  fireEvent.drop(cot);
};

describe("[GGD-KHOA-02] kanban", () => {
  it("lead thường: có nút «Phân công»; kéo sang cột khác thì gọi đổi trạng thái (đối chứng dương)", async () => {
    veBang({});
    expect(screen.getByRole("button", { name: "Phân công" })).toBeTruthy();
    keoVao("Đã liên hệ");
    await waitFor(() => expect(h.doiTrangThai).toHaveBeenCalledTimes(1));
    expect(h.toast.error).not.toHaveBeenCalled();
  });

  it("lead chưa đồng ý: không nút «Phân công»; kéo sang cột khác bị chặn, nói lý do, KHÔNG gọi máy chủ", () => {
    veBang({ chuaDuocTuyenSinh: true });
    expect(screen.queryByRole("button", { name: "Phân công" })).toBeNull();
    keoVao("Đã liên hệ");
    expect(h.doiTrangThai).not.toHaveBeenCalled();
    expect(h.toast.error).toHaveBeenCalledWith(LY_DO_CHUA_VAO_TUYEN_SINH);
  });

  it("lead chưa đồng ý kéo vào «Đã đăng ký» ⇒ không bị đẩy sang màn chốt deal", () => {
    veBang({ chuaDuocTuyenSinh: true });
    keoVao("Đã đăng ký");
    expect(h.push).not.toHaveBeenCalled();
    expect(h.toast.error).toHaveBeenCalledWith(LY_DO_CHUA_VAO_TUYEN_SINH);
  });

  it("lead chưa đồng ý VẪN đóng được «Đã mất» (hỏi lý do như thường)", () => {
    veBang({ chuaDuocTuyenSinh: true });
    keoVao("Đã mất");
    expect(h.toast.error).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeTruthy();
  });
});

describe("[GGD-KHOA-03] ô đổi trạng thái ở trang chi tiết", () => {
  const luaChon = (chiDuocDongMat: boolean) => {
    render(<LeadStatusSelect leadId="L1" status="MOI" parentName="PH" canChangeStatus chiDuocDongMat={chiDuocDongMat} />);
    return [...document.querySelectorAll("option")].map((o) => o.getAttribute("value"));
  };
  it("chưa đồng ý ⇒ chỉ giữ bậc hiện tại và «Đã mất»", () => {
    expect(luaChon(true)).toEqual(["MOI", "DA_MAT"]);
  });
  it("đối chứng dương: lead thường ⇒ đủ các bậc", () => {
    expect(luaChon(false).length).toBeGreaterThan(5);
  });
});

describe("[GGD-KHOA-04] hộp chuyển lead", () => {
  const ve = (chuaDuocTuyenSinh: boolean) => {
    render(
      <TransferDialog leadId="L1" centers={[{ id: "c1", name: "CS1" }, { id: "c2", name: "CS2" }]} sales={[{ id: "s2", name: "Sale 2", centerId: "c2" }]} currentCenterId="c1" currentSaleId={null} chuaDuocTuyenSinh={chuaDuocTuyenSinh} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Chuyển lead" }));
    const o = screen.getAllByRole("combobox") as HTMLSelectElement[];
    return { coSo: o[0]!, sale: o[1]! };
  };
  const gui = () => {
    fireEvent.change(screen.getByPlaceholderText(/Tóm tắt nội dung/), { target: { value: "Phụ huynh chuyển nhà" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Chuyển lead" }).at(-1)!);
  };

  it("chưa đồng ý ⇒ ô sale khoá + giải thích; chuyển cơ sở xong HIỆN ghi chú của máy chủ", async () => {
    h.chuyen.mockResolvedValueOnce({ ok: true, ghiChu: "Lead để CHƯA PHÂN CÔNG" });
    const { coSo, sale } = ve(true);
    expect(sale.disabled).toBe(true);
    expect(document.body.textContent).toContain("chỉ chuyển được cơ sở");
    fireEvent.change(coSo, { target: { value: "c2" } });
    gui();
    await waitFor(() => expect(h.toast.warning).toHaveBeenCalledWith("Lead để CHƯA PHÂN CÔNG", expect.anything()));
    expect(h.chuyen).toHaveBeenCalledWith(expect.objectContaining({ toCenterId: "c2", toSaleId: "" }));
    expect(h.toast.success).not.toHaveBeenCalled();
  });

  it("đối chứng dương: lead thường chọn được sale, chuyển xong báo thành công", async () => {
    const { coSo, sale } = ve(false);
    expect(sale.disabled).toBe(false);
    fireEvent.change(coSo, { target: { value: "c2" } });
    gui();
    await waitFor(() => expect(h.toast.success).toHaveBeenCalledWith("Đã chuyển lead"));
    expect(h.toast.warning).not.toHaveBeenCalled();
  });
});

describe("[GGD-KHOA-05] ghi nhận «phụ huynh yêu cầu tư vấn» — phải khai tường minh", () => {
  const mo = () => {
    render(<GhiNhanYeuCauTuVan leadId="L1" />);
    fireEvent.click(screen.getByRole("button", { name: "Ghi nhận phụ huynh yêu cầu tư vấn" }));
  };
  const o = () => ({
    ck: screen.getByRole("checkbox") as HTMLInputElement,
    kenh: screen.getByRole("combobox") as HTMLSelectElement,
    lyDo: screen.getByRole("textbox") as HTMLTextAreaElement,
    gui: () => fireEvent.click(screen.getByRole("button", { name: "Ghi nhận yêu cầu" })),
  });

  it("mở ra: không tích sẵn, không chọn sẵn kênh", () => {
    mo();
    expect(o().ck.checked).toBe(false);
    expect(o().kenh.value).toBe("");
  });

  it.each([
    ["thiếu ô xác nhận", false, "goi-den", "Phụ huynh gọi hỏi lớp cho bé", /trực tiếp yêu cầu/],
    ["thiếu kênh", true, "", "Phụ huynh gọi hỏi lớp cho bé", /Chọn kênh/],
    ["lý do quá ngắn", true, "goi-den", "gọi hỏi", /ít nhất 10 ký tự/],
  ] as const)("%s ⇒ báo lỗi, KHÔNG gọi máy chủ", (_ten, ck, kenh, lyDo, loi) => {
    mo();
    const f = o();
    if (ck) fireEvent.click(f.ck);
    fireEvent.change(f.kenh, { target: { value: kenh } });
    fireEvent.change(f.lyDo, { target: { value: lyDo } });
    f.gui();
    expect(screen.getByRole("alert").textContent).toMatch(loi);
    expect(h.ghiNhan).not.toHaveBeenCalled();
  });

  it("đủ ba thứ ⇒ gửi đúng lời khai; máy chủ từ chối thì hiện câu của máy chủ", async () => {
    h.ghiNhan.mockResolvedValueOnce({ ok: false, error: "Bạn không có quyền ghi nhận cho lead này" });
    mo();
    const f = o();
    fireEvent.click(f.ck);
    fireEvent.change(f.kenh, { target: { value: "den-truc-tiep" } });
    fireEvent.change(f.lyDo, { target: { value: "Mẹ đến cơ sở hỏi lịch học" } });
    f.gui();
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("không có quyền"));
    expect(h.ghiNhan).toHaveBeenCalledWith("L1", { phuHuynhTrucTiepYeuCau: true, kenh: "den-truc-tiep", lyDo: "Mẹ đến cơ sở hỏi lịch học" });
    expect(h.toast.success).not.toHaveBeenCalled();
  });
});

describe("[GGD-KHOA-07] bàn giao / khoá tài khoản không bỏ qua im lặng", () => {
  const xemTruoc = async (boQua: number) => {
    h.xemTruoc.mockResolvedValueOnce({ ok: true, count: 3, boQua });
    render(<HandoverForm sales={[{ id: "s1", label: "Sale 1" }]} statuses={[]} campaigns={[]} />);
    fireEvent.change(screen.getAllByRole("combobox")[0]!, { target: { value: "s1" } });
    fireEvent.click(screen.getByRole("button", { name: "Xem trước số lead" }));
    await waitFor(() => expect(document.body.textContent).toContain("3 lead khớp điều kiện"));
  };
  it("xem trước có lead bị bỏ ⇒ nói số và lý do", async () => {
    await xemTruoc(2);
    expect(screen.getByRole("status").textContent).toBe(cauBoQua(2));
    expect(cauBoQua(2)).toMatch(/^2 lead .*chưa đồng ý tư vấn/);
  });
  it("đối chứng: không lead nào bị bỏ ⇒ không câu cảnh báo", async () => {
    await xemTruoc(0);
    expect(screen.queryByRole("status")).toBeNull();
  });
  it.each([
    [4, 1],
    [0, 0],
  ])("khoá tài khoản, %i lead không được chia lại ⇒ %i cảnh báo", async (so, lan) => {
    h.khoaTk.mockResolvedValueOnce({ ok: true, boQuaChuaDongY: so });
    render(<UserStatusToggle userId="u1" isActive />);
    fireEvent.click(screen.getByRole("button"));
    await waitFor(() => expect(h.toast.success).toHaveBeenCalled());
    expect(h.toast.warning).toHaveBeenCalledTimes(lan);
    if (lan) expect(h.toast.warning).toHaveBeenCalledWith(cauKhongChiaLai(so), expect.anything());
  });
});

describe("[GGD-KHOA-06] dây nối ở trang chi tiết và danh sách", () => {
  const doc = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");
  const dem = (s: string, re: RegExp) => s.match(re)?.length ?? 0;

  it("mọi nút giao / chia / học thử / Zalo ở trang chi tiết đều đứng sau cổng dữ liệu", () => {
    const s = doc("app/(admin)/admin/leads/[id]/page.tsx");
    expect(dem(s, /\{canAssign && !chuaDuocTuyenSinh && \(\s*<AssignSelect/g)).toBe(1);
    expect(dem(s, /\{canAssign && !chuaDuocTuyenSinh && <ReassignButton/g)).toBe(1);
    expect(dem(s, /<ReassignButton|<AssignSelect/g)).toBe(2);
    expect(dem(s, /canTrialManage && !isSharedViewer && !chuaDuocTuyenSinh && lead\.children\.length > 0/g)).toBe(1);
    expect(dem(s, /canViewPii && duocMoZaloCrm && !chuaDuocTuyenSinh\s*\?/g)).toBe(1);
    expect(dem(s, /<LeadStatusSelect[\s\S]{0,120}chiDuocDongMat=\{chuaDuocTuyenSinh\}/g)).toBe(1);
    expect(dem(s, /<TransferDialog\s+chuaDuocTuyenSinh=\{chuaDuocTuyenSinh\}/g)).toBe(1);
    expect(dem(s, /duocGhiNhanYeuCau \? <GhiNhanYeuCauTuVan leadId=\{lead\.id\} \/> : null/g)).toBe(1);
    expect(dem(s, /const duocGhiNhanYeuCau = chuaDuocTuyenSinh && \(await checkPermission\("leads:edit"\)\) && \(canViewAll \|\| lead\.assignedToId === session\.user\.id\);/g)).toBe(1);
  });

  it("danh sách + kanban lấy khoá từ cột đã lưu, không từ cờ V2", () => {
    const s = doc("app/(admin)/admin/leads/page.tsx");
    expect(dem(s, /chuaDuocTuyenSinh: !duocVaoTuyenSinh\(raw\.familyConsentStage\),/g)).toBe(1);
    expect(dem(s, /duocVaoTuyenSinh\(raw\.familyConsentStage\) \? null : thongTinGocGiaDinh\(raw, false\)/g)).toBe(2);
  });
});

// @vitest-environment jsdom
// [GGD-UI] Thứ người dùng THẤY: cảnh báo trên chi tiết lead, nhãn trên danh sách, form chỉ-tắt, mục sidebar theo cờ — và dây nối
// cảnh báo vào trang chi tiết.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ luu: vi.fn(async (_i: unknown): Promise<{ ok: boolean; error?: string }> => ({ ok: true })) }));
vi.mock("@/app/(admin)/admin/marketing/goc-gia-dinh/_actions", () => ({ luuCauHinhQuaAction: h.luu }));
vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard" }));
vi.mock("@/components/chat/use-chat-unread", () => ({ useChatUnread: () => 0 }));

import { CANH_BAO_CHUA_DONG_Y_TU_VAN, thongTinGocGiaDinh } from "@/lib/goc-gia-dinh/bao-cao/lead";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import { Sidebar } from "@/components/admin/sidebar";
import { CanhBaoKhongMoiHoc, KhoiGocGiaDinhLead } from "./khoi-lead";
import { HuyHieuGocGiaDinh } from "./huy-hieu-lead";
import { FormCauHinhQua, type BoQuaChoForm } from "./form-cau-hinh-qua";

afterEach(() => {
  cleanup();
  h.luu.mockClear();
});

const tt = (stage: string | null) =>
  thongTinGocGiaDinh({ familyConsentStage: stage, familyGifts: ["disc"], familyConsultConsentAt: null }, false)!;

describe("[GGD-UI-01] chi tiết + danh sách lead", () => {
  it.each(["TAI_LIEU", "NHAN_TIN"])("%s ⇒ có cảnh báo không gọi mời học", (stage) => {
    render(<CanhBaoKhongMoiHoc tt={tt(stage)} />);
    expect(screen.getByRole("alert").textContent).toContain(CANH_BAO_CHUA_DONG_Y_TU_VAN);
  });

  it.each(["TU_VAN", null])("%s ⇒ không cảnh báo", (stage) => {
    render(<CanhBaoKhongMoiHoc tt={tt(stage)} />);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("lead thường đã nhận quà: khối chi tiết KHÔNG có dòng trạng thái đồng ý", () => {
    const { container } = render(<KhoiGocGiaDinhLead tt={tt(null)} />);
    expect(container.textContent).toContain("Thế giới riêng của con");
    expect(container.textContent).not.toContain("Trạng thái đồng ý");
    cleanup();
    const co = render(<KhoiGocGiaDinhLead tt={tt("NHAN_TIN")} />);
    expect(co.container.textContent).toContain("Trạng thái đồng ý");
  });

  it("lead của tài khoản chưa có số: khối chi tiết nói quà đầu tiên, thời điểm, cách vào, chưa có số; không mang chính số xuống màn", () => {
    const cot = { familyConsentStage: "TAI_LIEU", familyGifts: ["tu-sach", "disc"], familyConsultConsentAt: null, eventId: "ggd-tk:abc", createdAt: new Date("2026-12-30T03:00:00.000Z") };
    const dong = (el: HTMLElement) => Object.fromEntries([...el.querySelectorAll("dl > div")].map((d) => [d.querySelector("dt")!.textContent, d.querySelector("dd")!.textContent]));
    const chua = dong(render(<KhoiGocGiaDinhLead tt={thongTinGocGiaDinh({ ...cot, phone: "" }, false)!} />).container);
    expect(chua).toMatchObject({ "Quà đầu tiên": "Tủ sách", "Số điện thoại": "Chưa có số", "Cách vào": "Nhận quà bằng tài khoản, lúc đó chưa có số", "Trạng thái đồng ý": "Chỉ nhận tài liệu" });
    expect(chua["Vào danh sách lúc"]).toContain("30/12/2026");
    cleanup();
    const co = thongTinGocGiaDinh({ ...cot, eventId: "ctt:disc:1", phone: "84901234567" }, false)!;
    expect(JSON.stringify(co)).not.toContain("901234567");
    const daCo = dong(render(<KhoiGocGiaDinhLead tt={co} />).container);
    expect(daCo).toMatchObject({ "Số điện thoại": "Đã có số" });
    expect(daCo["Cách vào"]).toBeUndefined();
  });

  it.each(["app/(admin)/admin/leads/[id]/page.tsx", "app/(admin)/admin/leads/_components/leads-kanban.tsx"])("%s: số trống ⇒ «Chưa có số», không vẽ link gọi rỗng", (p) => {
    const src = readFileSync(resolve(process.cwd(), p), "utf8");
    expect(src.match(/telHrefVN\(lead\.phone\)/g)).toHaveLength(1);
    expect(src).toMatch(/lead\.phone === "" \? \([\s\S]{0,120}Chưa có số[\s\S]{0,160}telHrefVN\(lead\.phone\)/);
  });

  it("nhãn trên danh sách nói nguồn + mức đồng ý", () => {
    const { container } = render(<HuyHieuGocGiaDinh tt={tt("TAI_LIEU")} />);
    expect(container.textContent).toContain("Quà: DISC");
    expect(container.textContent).toContain("Chỉ nhận tài liệu");
    expect(container.textContent).not.toContain("Trial Lead");
  });

  it("dây nối: trang chi tiết vẽ cảnh báo theo DỮ LIỆU, khối thông tin sau cờ V2, cả hai SAU cổng canSeeLead", () => {
    const src = readFileSync(resolve(process.cwd(), "app/(admin)/admin/leads/[id]/page.tsx"), "utf8")
      .replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
      .replace(/^\s*\/\/.*$/gm, "");
    expect(src.match(/\{ttCanhBao && \(\s*<CanhBaoKhongMoiHoc tt=\{ttCanhBao\}>/g)).toHaveLength(1);
    expect(src.match(/const chuaDuocTuyenSinh = !duocVaoTuyenSinh\(lead\.familyConsentStage\);/g)).toHaveLength(1);
    expect(src.match(/const ttCanhBao = gocGiaDinh \?\? \(chuaDuocTuyenSinh \? thongTinGocGiaDinh\(lead, false\) : null\);/g)).toHaveLength(1);
    expect(src.indexOf("const chuaDuocTuyenSinh")).toBeGreaterThan(src.indexOf("!canSeeLead("));
    expect(src.match(/\{gocGiaDinh && <KhoiGocGiaDinhLead tt=\{gocGiaDinh\} \/>\}/g)).toHaveLength(1);
    expect(src.match(/const gocGiaDinh = isGocGiaDinhV2Enabled\(\) \? \(\(await docThongTinGocGiaDinh\(sdb, \[lead\]\)\)\.get\(lead\.id\) \?\? null\) : null;/g)).toHaveLength(1);
    expect(src.indexOf("!canSeeLead(")).toBeGreaterThan(0);
    expect(src.indexOf("docThongTinGocGiaDinh(sdb, [lead])")).toBeGreaterThan(src.indexOf("!canSeeLead("));
    // Cảnh báo đứng TRƯỚC bố cục hai cột — thấy ngay khi mở phiếu.
    expect(src.indexOf("<CanhBaoKhongMoiHoc")).toBeLessThan(src.indexOf("xl:grid-cols-10"));
  });
});

const mon = (id: string, bat: boolean) => ({ id, ten: `Món ${id}`, moTa: "mô tả", loai: "in" as const, quyMo: "2 trang", bat });
const catalog: BoQua = { nguon: "disc", ten: "Bộ thử", moTa: "m", phienBan: "7", mon: [mon("a", true), mon("an", false)] };
const BO: BoQuaChoForm[] = [{ nguon: "disc", tinhNangDangBat: true, catalog, dangBatTrongMa: { ...catalog, mon: [catalog.mon[0]!] } }];
const TRONG = { disc: { tat: false, monTat: [] as string[], tieuDe: "", moTa: "", nutNhan: "" } };
const congTac = (ten: string) => screen.getByRole("switch", { name: ten }) as HTMLButtonElement;

describe("[GGD-UI-02] form bộ quà", () => {
  it("món chưa bật trong mã: công tắc khoá + tắt, không link xem thử", () => {
    const { container } = render(<FormCauHinhQua bo={BO} banDau={TRONG} duocSua />);
    expect(congTac("Hiện món Món an").disabled).toBe(true);
    expect(congTac("Hiện món Món an").getAttribute("aria-checked")).toBe("false");
    expect(container.querySelector('[data-mon="an"] a')).toBeNull();
    // Đối chứng dương: món đang bật thì bấm được và có link.
    expect(congTac("Hiện món Món a").disabled).toBe(false);
    expect(container.querySelector('[data-mon="a"] a')!.getAttribute("href")).toBe("/goc-gia-dinh/qua/disc/a");
    expect(container.textContent).toContain("Phiên bản 7");
  });

  it("màn nói đúng tầm của hai lệnh tắt", () => {
    const { container } = render(<FormCauHinhQua bo={BO} banDau={TRONG} duocSua />);
    expect(container.textContent).toContain("Tắt thì ngừng mời và ngừng cấp mới. Gia đình đã nhận bộ quà vẫn mở được.");
    expect(container.textContent).toContain("Tắt một món thì món đó ẩn với mọi người, kể cả gia đình đã nhận");
    expect(container.textContent).toContain("khi lời mời đang tắt thì trang báo không tìm thấy");
    // Tắt lời mời ⇒ nhãn trạng thái nói «không mời» (nhãn tính bằng phép MỜI, không phải phép của người đã nhận).
    fireEvent.click(congTac("Mời nhận quà DISC"));
    expect(screen.getByText("Không mời: lời mời đã tắt")).toBeTruthy();
  });

  it("tắt một món + nhập lý do ⇒ gửi đúng lệnh tắt", () => {
    render(<FormCauHinhQua bo={BO} banDau={TRONG} duocSua />);
    const nut = screen.getByRole("button", { name: "Lưu bộ quà" }) as HTMLButtonElement;
    expect(nut.disabled).toBe(true);
    fireEvent.click(congTac("Hiện món Món a"));
    expect(screen.getByText("Không mời: mọi món đang bật đều bị tắt")).toBeTruthy();
    expect(nut.disabled).toBe(true); // chưa có lý do
    fireEvent.change(screen.getByLabelText("Lý do thay đổi"), { target: { value: "Nội dung cần soát lại" } });
    expect(nut.disabled).toBe(false);
    fireEvent.click(nut);
    expect(h.luu).toHaveBeenCalledWith({ cauHinh: { disc: { ...TRONG.disc, monTat: ["a"] } }, lyDo: "Nội dung cần soát lại" });
  });

  it("không có quyền sửa ⇒ nói rõ, không nút Lưu, mọi công tắc khoá", () => {
    const { container } = render(<FormCauHinhQua bo={BO} banDau={TRONG} duocSua={false} />);
    expect(container.textContent).toContain("Bạn chỉ xem được");
    expect(screen.queryByRole("button", { name: "Lưu bộ quà" })).toBeNull();
    expect(screen.getAllByRole("switch").every((s) => (s as HTMLButtonElement).disabled)).toBe(true);
  });

  it("đọc cấu hình lỗi ⇒ không vẽ ô sửa nào", () => {
    render(<FormCauHinhQua bo={BO} banDau={null} duocSua />);
    expect(screen.getByRole("alert").textContent).toContain("Không đọc được cấu hình");
    expect(screen.queryAllByRole("switch")).toHaveLength(0);
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("[GGD-UI-03] mục sidebar theo cờ", () => {
  const ve = (gocGiaDinhEnabled: boolean, granted: string[]) =>
    render(<Sidebar granted={granted} anMenu={[]} userId="u1" gocGiaDinhEnabled={gocGiaDinhEnabled} />).container;
  const co = (c: HTMLElement) => c.querySelector('a[href="/marketing/goc-gia-dinh"]') !== null;
  const moNhom = (c: HTMLElement) => c.querySelectorAll("button[aria-expanded='false']").forEach((b) => fireEvent.click(b));

  it("cờ bật + có quyền ⇒ thấy; cờ tắt hoặc thiếu quyền ⇒ không", () => {
    let c = ve(true, ["leads:view-all"]);
    moNhom(c);
    expect(co(c)).toBe(true);
    cleanup();
    c = ve(false, ["leads:view-all"]);
    moNhom(c);
    expect(co(c)).toBe(false);
    cleanup();
    c = ve(true, ["leads:view-own"]);
    moNhom(c);
    expect(co(c)).toBe(false);
  });
});

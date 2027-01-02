// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://test.satarobo.vn/suc-khoe"}
/**
 * [SK-QL-*] Khối quyền lợi dưới kết quả Sức khỏe (P0-04): chưa có SĐT ⇒ phiếu hiện có; đã có SĐT ⇒ KHÔNG hỏi lại, chỉ nút nhận; đã nhận ⇒ chỉ «Mở bộ quà»;
 * luôn có «Xem các bộ quà khác» (ĐẢO HF5 §3, 19/12/2026) + lời mời tài khoản. Lõi phiên (W2) và các khối (W5) được giả — test này canh việc NỐI, không canh lõi.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { NguoiDung, PhanHoiNhanTheoPhien } from "@/lib/goc-gia-dinh/phien-nguoi-dung-hop-dong";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";

const gia = vi.hoisted(() => ({
  nguoiDung: { daCoSdt: false, daNhanQuyenLoi: false, boQuaDaNhan: [], soCuoi4: null, daCoEmail: false } as NguoiDung,
  dangTai: false,
  nhan: vi.fn<(loai: string) => Promise<PhanHoiNhanTheoPhien>>(),
  guiProps: [] as { daCoQuyenLoi?: boolean }[],
}));

vi.mock("@/lib/goc-gia-dinh/dung-nguoi-dung", () => ({
  useNguoiDung: () => ({ nguoiDung: gia.nguoiDung, dangTai: gia.dangTai, taiLai: async () => gia.nguoiDung }),
  nhanQuyenLoiTheoPhien: (loai: string) => gia.nhan(loai),
}));
vi.mock("@/components/public/goc-gia-dinh/khoi-nhan-qua", () => ({ KhoiNhanQua: () => <div data-testid="phieu-sdt" /> }));
vi.mock("@/components/public/goc-gia-dinh/khoi-gui-tai-lieu", () => ({
  KhoiGuiTaiLieu: (p: { daCoQuyenLoi?: boolean }) => (gia.guiProps.push(p), (<div data-testid="gui-email" data-co-quyen-loi={String(!!p.daCoQuyenLoi)} />)),
}));

import { KhoiQuyenLoi, MUC_DICH_SUC_KHOE, MUC_DICH_SUC_KHOE_PH } from "./khoi-quyen-loi";
import { CungCapTaiKhoan } from "@/components/public/goc-gia-dinh/tai-khoan-context";
import { DanhDauPhNhanDuocKetQua } from "@/components/public/goc-gia-dinh/ph-nhan-ket-qua-tin-hieu";

const BO_QUA = { nguon: "suc-khoe", ten: "Cẩm nang sức khỏe cả nhà", mon: [] } as unknown as BoQua;
const trong = (): NguoiDung => ({ daCoSdt: false, daNhanQuyenLoi: false, boQuaDaNhan: [], soCuoi4: null, daCoEmail: false });

beforeEach(() => {
  gia.nguoiDung = trong();
  gia.dangTai = false;
  gia.nhan.mockReset();
  gia.guiProps.length = 0;
});
afterEach(cleanup);

describe("[SK-QL-01] chưa có SĐT", () => {
  it("hiện phiếu SĐT hiện có, không hiện nút nhận theo phiên; vẫn có «Xem các bộ quà khác» và lời mời tài khoản", () => {
    render(<KhoiQuyenLoi boQua={BO_QUA} nguoiLon={false} />);
    expect(screen.getByTestId("phieu-sdt")).not.toBeNull();
    expect(screen.queryByTestId("khoi-nhan-theo-phien")).toBeNull();
    expect(screen.getByRole("link", { name: /Xem các bộ quà khác/ }).getAttribute("href")).toBe("/goc-gia-dinh"); // ĐẢO HF5 §3 (19/12/2026): không còn sang Cổng PH
    expect(screen.getByTestId("khoi-tai-khoan-gia-dinh")).not.toBeNull();
  });

  it("đang tải phiên ⇒ coi như chưa có (an toàn): vẫn là phiếu SĐT", () => {
    gia.dangTai = true;
    gia.nguoiDung = { ...trong(), daCoSdt: true };
    render(<KhoiQuyenLoi boQua={BO_QUA} nguoiLon={false} />);
    expect(screen.getByTestId("phieu-sdt")).not.toBeNull();
    expect(gia.nhan).not.toHaveBeenCalled();
  });
});

describe("[SK-QL-02] đã có SĐT: không hỏi lại", () => {
  beforeEach(() => {
    gia.nguoiDung = { ...trong(), daCoSdt: true, soCuoi4: "0001" };
  });

  it("phụ huynh ĐANG đăng nhập ⇒ dùng khối nhận vào tài khoản (`KhoiNhanQua`), không nhận theo phiên SĐT của máy", () => {
    render(
      <CungCapTaiKhoan giaTri={{ kieu: "phu-huynh", daCo: [], conThe: false }}>
        <KhoiQuyenLoi boQua={BO_QUA} nguoiLon={false} />
      </CungCapTaiKhoan>,
    );
    expect(screen.getByTestId("phieu-sdt")).not.toBeNull();
    expect(screen.queryByTestId("khoi-nhan-theo-phien")).toBeNull();
  });

  it("không có phiếu SĐT; chỉ có nút «Nhận bộ quà»; bấm ⇒ gọi API theo phiên với đúng loại «suc-khoe», rồi «Đã ghi nhận» + «Mở bộ quà»; khối email mở", async () => {
    gia.nhan.mockResolvedValue({ ok: true, duongDanQua: "/goc-gia-dinh/qua/suc-khoe" });
    render(<KhoiQuyenLoi boQua={BO_QUA} nguoiLon={false} />);
    expect(screen.queryByTestId("phieu-sdt")).toBeNull();
    expect(document.body.textContent).not.toContain("0001");
    expect(screen.getByTestId("gui-email").getAttribute("data-co-quyen-loi")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "Nhận bộ quà" }));
    await waitFor(() => expect(screen.getByTestId("da-ghi-nhan-qua")).not.toBeNull());
    expect(gia.nhan).toHaveBeenCalledWith("suc-khoe");
    expect(screen.getByRole("link", { name: "Mở bộ quà" }).getAttribute("href")).toBe("/goc-gia-dinh/qua/suc-khoe");
    expect(screen.getByTestId("gui-email").getAttribute("data-co-quyen-loi")).toBe("true");
  });

  it("phiên hết hạn giữa chừng (CHUA_CO_PHIEN) ⇒ quay về phiếu SĐT hiện có", async () => {
    gia.nhan.mockResolvedValue({ ok: false, ma: "CHUA_CO_PHIEN", thongBao: "", thuLaiDuoc: false });
    render(<KhoiQuyenLoi boQua={BO_QUA} nguoiLon={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Nhận bộ quà" }));
    await waitFor(() => expect(screen.getByTestId("phieu-sdt")).not.toBeNull());
    expect(screen.queryByTestId("khoi-nhan-theo-phien")).toBeNull();
  });

  it("lỗi tạm ⇒ nói thật, KHÔNG báo «đã ghi nhận», cho thử lại", async () => {
    gia.nhan.mockResolvedValue({ ok: false, ma: "CHUA_GHI_DUOC", thongBao: "Hệ thống đang bận.", thuLaiDuoc: true });
    render(<KhoiQuyenLoi boQua={BO_QUA} nguoiLon={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Nhận bộ quà" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Hệ thống đang bận."));
    expect(screen.queryByTestId("da-ghi-nhan-qua")).toBeNull();
    expect(screen.getByRole("button", { name: "Thử lại" })).not.toBeNull();
  });
});

describe("[SK-QL-03] đã nhận bộ quà này từ trước", () => {
  it("không hỏi gì, không gọi API: chỉ «Đã ghi nhận» + «Mở bộ quà»", () => {
    gia.nguoiDung = { ...trong(), daCoSdt: true, daNhanQuyenLoi: true, boQuaDaNhan: ["suc-khoe"] };
    render(<KhoiQuyenLoi boQua={BO_QUA} nguoiLon={false} />);
    expect(screen.queryByTestId("phieu-sdt")).toBeNull();
    expect(screen.queryByRole("button", { name: "Nhận bộ quà" })).toBeNull();
    expect(screen.getByRole("link", { name: "Mở bộ quà" })).not.toBeNull();
    expect(gia.nhan).not.toHaveBeenCalled();
  });
});

describe("[SK-QL-04] HF4-D2: khung dùng chung, tách hai chỗ trên màn công cụ", () => {
  it("phan=nhan ⇒ phiếu + email nằm TRONG KhoiQuyenLoiChung, có mục đích dùng SĐT/email ngay dưới form và «Xem các bộ quà khác»; không lời mời tài khoản", () => {
    render(<KhoiQuyenLoi boQua={BO_QUA} nguoiLon={false} phan="nhan" />);
    const chung = screen.getByTestId("khoi-quyen-loi-chung");
    expect(chung.getAttribute("data-nguon")).toBe("suc-khoe");
    expect(chung.contains(screen.getByTestId("phieu-sdt"))).toBe(true);
    expect(chung.contains(screen.getByTestId("gui-email"))).toBe(true);
    expect(screen.getByTestId("khoi-quyen-loi-muc-dich").textContent).toBe(MUC_DICH_SUC_KHOE);
    expect(screen.getAllByRole("link", { name: /Xem các bộ quà khác/ })).toHaveLength(1);
    expect(screen.queryByTestId("khoi-tai-khoan-gia-dinh")).toBeNull();
    expect(document.body.textContent).not.toMatch(/In hoặc lưu|PDF|đã nhận quà ở trang này/);
  });
  it("phan=kham-pha ⇒ chỉ lời mời tài khoản (không lặp «Khám phá», không phiếu)", () => {
    render(<KhoiQuyenLoi boQua={BO_QUA} nguoiLon={false} phan="kham-pha" />);
    expect(screen.getByTestId("khoi-tai-khoan-gia-dinh")).not.toBeNull();
    expect(screen.queryByRole("link", { name: /Khám phá bộ quà tặng/ })).toBeNull();
    expect(screen.queryByTestId("phieu-sdt")).toBeNull();
  });
});

describe("[SK-QL-T1] L5-B T1: lời cam kết «không được gửi đi» đúng sự thật ở từng nhánh", () => {
  const DAU_VAO = { ma: "giac-ngu", thang: 108, gt: "", mt: false, tl: { ngu_gio: 8 } };
  it("KHÁCH (không có dấu máy chủ) ⇒ giữ nguyên câu cam kết cũ; câu có ngoại lệ KHÔNG hiện", () => {
    render(<KhoiQuyenLoi boQua={BO_QUA} nguoiLon={false} phan="nhan" ketQua={DAU_VAO} />);
    expect(screen.getByTestId("khoi-quyen-loi-muc-dich").textContent).toBe(MUC_DICH_SUC_KHOE);
    expect(MUC_DICH_SUC_KHOE).toMatch(/không được gửi đi\.$/);
  });
  it("PH đủ điều kiện (có dấu máy chủ) ⇒ câu cam kết nói thẳng ngoại lệ «trừ khi ba mẹ tự bấm»", () => {
    render(
      <>
        <DanhDauPhNhanDuocKetQua />
        <KhoiQuyenLoi boQua={BO_QUA} nguoiLon={false} phan="nhan" ketQua={DAU_VAO} />
      </>,
    );
    expect(screen.getByTestId("khoi-quyen-loi-muc-dich").textContent).toBe(MUC_DICH_SUC_KHOE_PH);
    expect(MUC_DICH_SUC_KHOE_PH).toMatch(/trừ khi ba mẹ tự bấm/);
  });
});

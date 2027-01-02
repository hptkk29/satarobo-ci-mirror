// @vitest-environment jsdom
// [GGD-TQ-UI] Bảng từng món quà: đúng cột, «Không đo được» khác 0, đơn vị và cách tính nói ngay trong bảng, đọc hỏng thì báo.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { tinhTheoQua } from "@/lib/goc-gia-dinh/bao-cao/theo-qua-tinh";
import { tinhKhachTheoNguon, tinhTaiKhoanQua } from "@/lib/goc-gia-dinh/bao-cao/qua-tai-khoan-tinh";
import { BaoCaoTheoQuaView } from "./bao-cao-theo-qua";

afterEach(cleanup);
const XEM = "family_feature_view";

describe("[GGD-TQ-UI]", () => {
  it("18 chỉ số × 3 quà, DISC đứng cùng bảng", () => {
    const bc = tinhTheoQua({
      dem: new Map([[`disc|${XEM}`, 1200], [`tu-sach|${XEM}`, 40], ["tu-sach|experience_start", 3], ["disc|auth_start", 60], ["tu-sach|auth_start", 4]]),
      ngayDau: new Map([[`disc|${XEM}`, "2026-12-28"], [`tu-sach|${XEM}`, "2026-12-28"], ["tu-sach|experience_start", "2026-12-31"], ["disc|experience_start", "2026-12-28"], ["disc|auth_start", "2026-12-28"], ["tu-sach|auth_start", "2026-12-30"]]),
      vao: [],
      lead: [{ qua: ["disc", "tu-sach"], coSo: true }],
      tu: null,
      den: null,
    });
    const { container } = render(<BaoCaoTheoQuaView baoCao={bc} heThong={{ quaTaiKhoan: tinhTaiKhoanQua([], () => true, new Date()), khachTheoNguon: tinhKhachTheoNguon([], () => true).map((k) => (k.qua === "disc" ? { ...k, nguoi: 9, daCo: 5, daCoHocVien: 2 } : k)) }} />);
    const hang = (k: string) => [...container.querySelectorAll(`tr[data-chi-so="${k}"] td`)].map((x) => x.textContent);
    expect(container.querySelectorAll("tr[data-chi-so]")).toHaveLength(18);
    expect([...container.querySelectorAll("thead th")].map((x) => x.textContent)).toEqual(["Chỉ số", "DISC", "Sức khỏe", "Tủ sách"]);
    expect(hang("truyCap")).toEqual(["1.200", "Không đo được", "40"]);
    expect(hang("batDau")).toEqual(["0", "Không đo được", "3từ 31/12/2026"]);
    // Sức khỏe chưa đo, Tủ sách hai số không cùng ngày đầu ⇒ không in tỷ lệ.
    expect(hang("tyLeBam")).toEqual(["5%", "—", "—"]);
    expect(hang("dangNhap")).toEqual(["Không đo được", "Không đo được", "Không đo được"]);
    expect([hang("khachMoi")[0], hang("khachCu")[0], hang("khachHocVien")[0], hang("tkNhan")[0]]).toEqual(["4", "3", "2", "0"]);
    expect(hang("leadMoi")).toEqual(["1", "0", "0"]);
    expect(hang("leadNhieuQua")).toEqual(["1", "0", "0"]);
    expect(container.textContent).toMatch(/một máy một ngày tính một lần/);
    expect(container.textContent).toMatch(/chỉ quà có nút đó được tính/);
    expect([...container.querySelectorAll('th[scope="colgroup"]')].map((x) => x.textContent!.split(".")[0]!.split(",")[0])).toEqual(["Quà đã xem", "Quà dẫn đến đăng nhập", "Quà đã nhận", "Lead duy nhất"]);
    expect(screen.getByTestId("ggd-theo-qua-tong").textContent).toMatch(/đăng nhập được không đo được;.*1 lead duy nhất/);
    expect(container.textContent).toMatch(/Lead chưa gán cơ sở chỉ người xem được toàn hệ thống mới thấy/);
  });
  it("đọc hỏng ⇒ báo, không vẽ bảng số 0", () => {
    render(<BaoCaoTheoQuaView baoCao={null} heThong={null} />);
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });
});

// @vitest-environment jsdom
/** [TS-SACH-*] Mã sách đang chọn: chỉ nhận mã có trong danh mục, đọc một lần, có hạn. */
import { beforeEach, describe, expect, it } from "vitest";
import { EBOOKS } from "./ebook";
import { docMaSach, ghiSachDaChon, laySachDaChon } from "./sach-dang-chon";
import { SGK } from "./sgk";

beforeEach(() => window.sessionStorage.clear());

describe("[TS-SACH-01] kiểm mã", () => {
  it("ebook và sách giáo khoa trong danh mục ⇒ nhận đúng loại", () => {
    for (const e of EBOOKS) expect(docMaSach(String(e.so))).toEqual({ loai: "ebook", khoa: String(e.so) });
    for (const b of SGK) expect(docMaSach(b.id)).toEqual({ loai: "sgk", khoa: b.id });
  });
  it.each([undefined, null, "", "0", "01", "21", "1.5", "-1", "abc", "1 ", "4698216815999", ["1"], 1])("%j ⇒ null", (v) => {
    expect(docMaSach(v)).toBeNull();
  });
});

describe("[TS-SACH-02] giữ qua lượt đăng nhập", () => {
  it("đọc một lần rồi xoá", () => {
    ghiSachDaChon("4");
    expect(laySachDaChon()).toEqual({ loai: "ebook", khoa: "4" });
    expect(laySachDaChon()).toBeNull();
  });
  it("quá 30 phút, mốc ở tương lai hoặc mã bị sửa tay ⇒ bỏ", () => {
    const t = 1_000_000_000;
    ghiSachDaChon("4", t);
    expect(laySachDaChon(t + 30 * 60_000 + 1)).toBeNull();
    ghiSachDaChon("4", t + 5);
    expect(laySachDaChon(t)).toBeNull();
    ghiSachDaChon("999", t);
    expect(laySachDaChon(t)).toBeNull();
  });
  it("lượt bấm không chọn cuốn nào ⇒ bỏ mã cũ", () => {
    ghiSachDaChon("4");
    ghiSachDaChon(null);
    expect(laySachDaChon()).toBeNull();
  });
});

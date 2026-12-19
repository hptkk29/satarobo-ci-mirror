// @vitest-environment node
/** [HOCON-DEM-*] Đếm phần video đã phát thật: phát liên tục thì tăng; tua tới (kể cả tua rồi phát tiếp) KHÔNG tăng; tua lùi giữ nguyên. */
import { describe, expect, it } from "vitest";
import { buocXaNhat, phanTramDaPhat } from "./dem-da-phat";

/** Mô phỏng chuỗi `timeupdate` (mỗi ~0,25 giây) qua `buocXaNhat`. */
const chay = (batDau: number, viTri: number[], tua: boolean[] = []) => viTri.reduce((x, t, i) => buocXaNhat(x, t, tua[i] ?? false), batDau);
const phat = (tu: number, den: number) => Array.from({ length: Math.round((den - tu) * 4) }, (_, i) => tu + (i + 1) * 0.25);

describe("[HOCON-DEM-01] buocXaNhat", () => {
  it("phát liên tục 0 → 60 giây ⇒ xa nhất 60", () => {
    expect(chay(0, phat(0, 60))).toBeCloseTo(60);
  });
  it("🔴 tua tới 570 giây rồi PHÁT TIẾP 20 giây ⇒ vẫn chỉ phần đã phát liên tục (10), không phải 590", () => {
    expect(chay(0, [...phat(0, 10), 570, ...phat(570, 590)], [])).toBeCloseTo(10);
  });
  it("tua lùi rồi xem lại ⇒ không giảm, không cộng thêm", () => {
    expect(chay(0, [...phat(0, 30), 5, ...phat(5, 25)])).toBeCloseTo(30);
  });
  it("tua lùi rồi phát vượt qua mốc cũ ⇒ cộng tiếp từ mốc cũ", () => {
    expect(chay(0, [...phat(0, 30), 5, ...phat(5, 40)])).toBeCloseTo(40);
  });
  it("đang ở trạng thái tua ⇒ bỏ qua dù vị trí sát bên", () => {
    expect(buocXaNhat(10, 11, true)).toBe(10);
  });
  it("tiếp tục từ mốc đã ghi (quay lại trang) ⇒ phát tiếp được cộng", () => {
    expect(chay(300, phat(300, 320))).toBeCloseTo(320);
  });
  it("vị trí rác (NaN / vô cực) ⇒ giữ nguyên", () => {
    expect(buocXaNhat(10, Number.NaN, false)).toBe(10);
    expect(buocXaNhat(10, Number.POSITIVE_INFINITY, false)).toBe(10);
  });
});

describe("[HOCON-DEM-02] phanTramDaPhat", () => {
  it("làm tròn xuống, kẹp 0..100; thời lượng chưa biết ⇒ null", () => {
    expect(phanTramDaPhat(539.9, 600)).toBe(89);
    expect(phanTramDaPhat(700, 600)).toBe(100);
    expect(phanTramDaPhat(10, Number.NaN)).toBeNull();
    expect(phanTramDaPhat(10, 0)).toBeNull();
  });
});

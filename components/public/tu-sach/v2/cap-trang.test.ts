import { describe, expect, it } from "vitest";
import { capTrang } from "./cap-trang";

describe("[TS-CAP] cặp trang của trình đọc mở hai trang", () => {
  it("bìa đứng riêng, rồi (2,3), (4,5)…", () => {
    expect(capTrang(1, 22, true)).toEqual({ trang: [1], truoc: null, sau: 2, nhan: "1" });
    expect(capTrang(2, 22, true)).toEqual({ trang: [2, 3], truoc: 1, sau: 4, nhan: "2–3" });
    expect(capTrang(4, 22, true)).toEqual({ trang: [4, 5], truoc: 2, sau: 6, nhan: "4–5" });
  });

  it("đang ở trang lẻ (vd chuyển từ màn hẹp sang rộng, hoặc nhảy trang) ⇒ bám về đầu cặp", () => {
    expect(capTrang(3, 22, true).trang).toEqual([2, 3]);
    expect(capTrang(21, 22, true).trang).toEqual([20, 21]);
  });

  it("số trang chẵn ⇒ trang cuối đứng riêng; số trang lẻ ⇒ cặp cuối đủ hai trang", () => {
    expect(capTrang(22, 22, true)).toEqual({ trang: [22], truoc: 20, sau: null, nhan: "22" });
    expect(capTrang(20, 21, true)).toEqual({ trang: [20, 21], truoc: 18, sau: null, nhan: "20–21" });
  });

  it("trang bên phải vượt giới hạn đọc ⇒ không hiện; lật sau vẫn trả đích để cổng đọc tiếp xử lý", () => {
    expect(capTrang(4, 22, true, 4)).toEqual({ trang: [4], truoc: 2, sau: 6, nhan: "4" });
  });

  it("một trang (màn hẹp) ⇒ lật từng trang như cũ", () => {
    expect(capTrang(1, 22, false)).toEqual({ trang: [1], truoc: null, sau: 2, nhan: "1" });
    expect(capTrang(3, 22, false)).toEqual({ trang: [3], truoc: 2, sau: 4, nhan: "3" });
    expect(capTrang(22, 22, false)).toEqual({ trang: [22], truoc: 21, sau: null, nhan: "22" });
  });

  it("đầu vào lệch (0, vượt số trang, sách 1 trang) không vỡ", () => {
    expect(capTrang(0, 22, true).trang).toEqual([1]);
    expect(capTrang(99, 22, true).trang).toEqual([22]);
    expect(capTrang(1, 1, true)).toEqual({ trang: [1], truoc: null, sau: null, nhan: "1" });
  });
});

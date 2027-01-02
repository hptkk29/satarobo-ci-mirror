import { describe, expect, it } from "vitest";
import { timHoiThoaiTheoSo } from "./hoi-thoai";

// Số giả trong khoảng kiểm thử.
const so = "0900000001";
const ht = (them: object) => ({ id: "1", threadType: "user", externalThreadId: "t1", zaloAccountId: "n1", contact: { id: "c", phone: "84900000001" }, ...them });

describe("timHoiThoaiTheoSo", () => {
  it("khớp dù số viết dạng 0… hay 84…", () => {
    expect(timHoiThoaiTheoSo([ht({})], so, "n1")).toEqual({ threadId: "t1", nickId: "n1" });
  });
  it("bỏ qua nhóm, nick khác và số khác", () => {
    expect(timHoiThoaiTheoSo([ht({ threadType: "group" })], so, "n1")).toBeNull();
    expect(timHoiThoaiTheoSo([ht({ zaloAccountId: "n2" })], so, "n1")).toBeNull();
    expect(timHoiThoaiTheoSo([ht({})], "0900000002", "n1")).toBeNull();
    expect(timHoiThoaiTheoSo([ht({})], "", "n1")).toBeNull();
  });
});

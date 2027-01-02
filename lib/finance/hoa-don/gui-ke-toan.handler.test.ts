// @vitest-environment node
//
// [KT-HD3] Dây nối: handler THẬT của `hoa-don.da-xuat` (đăng ký qua `registerHoaDonHandlers`) phải gọi việc xếp thư kế toán,
// và thông báo cho sale hỏng thì bản sao kế toán VẪN đi (ngược lại cũng vậy), lỗi vẫn ném để dispatcher thử lại.
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ xep: vi.fn(async (_id: string) => "da-xep"), findHoaDon: vi.fn(async () => null as unknown) }));
vi.mock("./gui-ke-toan", () => ({ xepThuKeToan: h.xep }));
vi.mock("@/lib/db", () => ({ db: { hoaDonDienTu: { findUnique: h.findHoaDon } } }));

import { getHandlers } from "@/lib/events/registry";
import { registerHoaDonHandlers } from "./gui-email";

registerHoaDonHandlers();
const chay = () => getHandlers("hoa-don.da-xuat")[0]!({ payload: { hoaDonId: "hd1" } } as never);

beforeEach(() => {
  vi.clearAllMocks();
  h.findHoaDon.mockResolvedValue(null);
});

describe("[KT-HD3] handler `hoa-don.da-xuat`", () => {
  it("gọi xếp thư kế toán với đúng hoá đơn", async () => {
    await chay();
    expect(h.xep).toHaveBeenCalledWith("hd1");
  });

  it("thông báo sale hỏng ⇒ vẫn xếp thư kế toán, và lỗi được ném ra", async () => {
    h.findHoaDon.mockRejectedValue(new Error("db sale"));
    await expect(chay()).rejects.toThrow("db sale");
    expect(h.xep).toHaveBeenCalledWith("hd1");
  });

  it("xếp thư kế toán hỏng ⇒ việc báo sale vẫn chạy, và lỗi được ném ra", async () => {
    h.xep.mockRejectedValueOnce(new Error("hang doi"));
    await expect(chay()).rejects.toThrow("hang doi");
    expect(h.findHoaDon).toHaveBeenCalled();
  });
});

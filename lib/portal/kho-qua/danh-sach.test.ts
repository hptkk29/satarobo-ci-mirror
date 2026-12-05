import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const moi = vi.fn();
vi.mock("@/lib/goc-gia-dinh/cau-hinh", () => ({ boQuaDeMoiVaCapMoi: (n: string) => moi(n) }));

import { boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";
import { dungKhoQua } from "./danh-sach";

const BO = { disc: boQuaDangBat("disc")!, "tu-sach": boQuaDangBat("tu-sach")! };

describe("dungKhoQua", () => {
  beforeEach(() => {
    moi.mockReset().mockResolvedValue({});
  });

  it("đủ món, theo thứ tự bộ; bộ tắt cờ (không có trong `bo`) không hiện", async () => {
    const kq = await dungKhoQua({ bo: BO, quyen: { duocCap: ["disc"], daXacMinhSdt: true }, host: "test.satarobo.vn" });
    expect(kq.map((b) => b.nguon)).toEqual(["disc", "tu-sach"]);
    expect(kq.map((b) => b.mon.length)).toEqual([5, 5]);
    expect(kq[0]).toMatchObject({ duocCap: true, duongNhan: null });
    expect(kq[0].mon[0].href).toMatch(/^\/portal\/qua-tang\/disc\//);
    expect(kq[1]).toMatchObject({ duocCap: false, duongNhan: "/goc-gia-dinh/qua/tu-sach" });
  });

  it("lời mời tắt hoặc đọc cấu hình lỗi ⇒ duongNhan null (không link tới màn không có quà)", async () => {
    moi.mockResolvedValueOnce(null);
    let kq = await dungKhoQua({ bo: BO, quyen: { duocCap: [], daXacMinhSdt: true }, host: null });
    expect(kq.map((b) => b.duongNhan)).toEqual([null, "/goc-gia-dinh/qua/tu-sach"]);
    moi.mockRejectedValue(new Error("db"));
    kq = await dungKhoQua({ bo: BO, quyen: { duocCap: [], daXacMinhSdt: true }, host: null });
    expect(kq.map((b) => b.duongNhan)).toEqual([null, null]);
  });

  it("PROD host cổng ⇒ link nhận tuyệt đối về Public Site", async () => {
    const kq = await dungKhoQua({ bo: BO, quyen: { duocCap: [], daXacMinhSdt: true }, host: "hocvien.satarobo.vn" });
    expect(kq[0].duongNhan).toBe("https://satarobo.vn/goc-gia-dinh/qua/disc");
  });
});

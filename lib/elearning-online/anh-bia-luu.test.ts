// @vitest-environment node
/**
 * [ONL-ABL-*] Ảnh bìa khoá Online — phần máy chủ (Owner 22/12/2026): tải lên kho công khai dưới khoá do máy chủ sinh; ghi cột có kiểm khoá.
 * Kho và DB là giả (không gọi R2 thật, không cần Postgres).
 */
import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/storage/r2-client", () => ({
  getR2Client: () => { throw new Error("không được gọi R2 thật trong test"); },
  getR2Bucket: () => "bucket-test",
  getPublicUrl: (k: string) => `https://cdn.example/${k}`,
}));

import type { PrismaClient } from "@prisma/client";
import { datAnhBia, taiAnhBia, type GuiTep } from "./anh-bia-luu";
import { urlAnhBiaCongKhai } from "./anh-bia-url";

const UUID = "0f8fad5b-d9cb-469f-a165-70867728950e";
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 9, 9]);

const dbGia = (khoa: { id: string; coverImageKey?: string | null } | null) => {
  const findFirst = vi.fn(async () => khoa);
  const update = vi.fn(async () => ({}));
  return { db: { onlCourse: { findFirst, update } } as unknown as PrismaClient, findFirst, update };
};

let gui: Mock<GuiTep>;
beforeEach(() => {
  gui = vi.fn<GuiTep>(async () => undefined);
});

describe("[ONL-ABL-01] taiAnhBia", () => {
  it("[ONL-ABL-01a] ảnh PNG + khoá còn ⇒ ghi kho đúng khoá + MIME theo BYTE, trả URL công khai", async () => {
    const { db, findFirst } = dbGia({ id: "khoa1" });
    const r = await taiAnhBia(db, { courseId: "khoa1", bytes: PNG }, { gui, uuid: () => UUID });
    expect(r).toEqual({ ok: true, key: `onl/anh-bia/khoa1/${UUID}.png`, url: `https://cdn.example/onl/anh-bia/khoa1/${UUID}.png` });
    expect(gui).toHaveBeenCalledWith({ key: `onl/anh-bia/khoa1/${UUID}.png`, body: PNG, mime: "image/png" });
    expect(findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "khoa1", deletedAt: null } }));
  });

  it("[ONL-ABL-01b] 🔴 tệp không phải ảnh (vd SVG/HTML đặt tên .png) ⇒ TEP_KHONG_PHAI_ANH, không chạm DB, không ghi kho", async () => {
    const { db, findFirst } = dbGia({ id: "khoa1" });
    const svg = new TextEncoder().encode("<svg onload=alert(1)>");
    expect(await taiAnhBia(db, { courseId: "khoa1", bytes: svg }, { gui })).toEqual({ ok: false, ma: "TEP_KHONG_PHAI_ANH" });
    expect(findFirst).not.toHaveBeenCalled();
    expect(gui).not.toHaveBeenCalled();
  });

  it("[ONL-ABL-01c] tệp > 5 MB ⇒ TEP_QUA_LON; khoá đã xoá / không có ⇒ KHOA_KHONG_TON_TAI; cả hai không ghi kho", async () => {
    const to = new Uint8Array(5 * 1024 * 1024 + 1);
    to.set(PNG);
    expect(await taiAnhBia(dbGia({ id: "khoa1" }).db, { courseId: "khoa1", bytes: to }, { gui })).toEqual({ ok: false, ma: "TEP_QUA_LON" });
    expect(await taiAnhBia(dbGia(null).db, { courseId: "khoa-x", bytes: PNG }, { gui })).toEqual({ ok: false, ma: "KHOA_KHONG_TON_TAI" });
    expect(gui).not.toHaveBeenCalled();
  });

  it("[ONL-ABL-01d] kho lỗi ⇒ KHO_LOI (không ném ra route)", async () => {
    gui.mockRejectedValueOnce(new Error("R2 down"));
    const loiLog = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await taiAnhBia(dbGia({ id: "khoa1" }).db, { courseId: "khoa1", bytes: PNG }, { gui, uuid: () => UUID })).toEqual({ ok: false, ma: "KHO_LOI" });
    loiLog.mockRestore();
  });
});

describe("[ONL-ABL-02] datAnhBia", () => {
  const KHOA = `onl/anh-bia/khoa1/${UUID}.webp`;
  it("[ONL-ABL-02a] ghi khoá mới, trả trước/sau cho audit; gỡ = null", async () => {
    const g = dbGia({ id: "khoa1", coverImageKey: null });
    expect(await datAnhBia(g.db, { courseId: "khoa1", coverImageKey: KHOA })).toEqual({ ok: true, truoc: null, sau: KHOA });
    expect(g.update).toHaveBeenCalledWith({ where: { id: "khoa1" }, data: { coverImageKey: KHOA } });
    const g2 = dbGia({ id: "khoa1", coverImageKey: KHOA });
    expect(await datAnhBia(g2.db, { courseId: "khoa1", coverImageKey: null })).toEqual({ ok: true, truoc: KHOA, sau: null });
  });

  it("[ONL-ABL-02b] 🔴 khoá ảnh của khoá học KHÁC ⇒ từ chối, không ghi (chốt chặn thứ hai sau schema)", async () => {
    const g = dbGia({ id: "khoa2", coverImageKey: null });
    const r = await datAnhBia(g.db, { courseId: "khoa2", coverImageKey: KHOA });
    expect(r.ok).toBe(false);
    expect(g.update).not.toHaveBeenCalled();
  });

  it("[ONL-ABL-02c] khoá học đã xoá ⇒ KHOA_KHONG_TON_TAI, không ghi", async () => {
    const g = dbGia(null);
    const r = await datAnhBia(g.db, { courseId: "khoa1", coverImageKey: KHOA });
    expect(r).toMatchObject({ ok: false, ma: "KHOA_KHONG_TON_TAI" });
    expect(g.update).not.toHaveBeenCalled();
  });
});

describe("[ONL-ABL-03] urlAnhBiaCongKhai", () => {
  it("khoá đúng ⇒ URL CDN; khoá lạ / video riêng / rỗng ⇒ null (không đẩy khoá lạ ra HTML)", () => {
    expect(urlAnhBiaCongKhai(`onl/anh-bia/khoa1/${UUID}.jpg`)).toBe(`https://cdn.example/onl/anh-bia/khoa1/${UUID}.jpg`);
    expect(urlAnhBiaCongKhai("online/video/khoa1/b/x.mp4")).toBeNull();
    expect(urlAnhBiaCongKhai("uploads/images/a.png")).toBeNull();
    expect(urlAnhBiaCongKhai(null)).toBeNull();
  });
});

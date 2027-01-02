// @vitest-environment node
/** [KS-HD-*] Hợp đồng kệ sách: khoá phải có trong danh mục thật, SGK không có trang, ô lạ bị từ chối. */
import { describe, expect, it } from "vitest";
import { EBOOKS } from "./ebook";
import { trangDocTiep, yeuCauKeSachSchema } from "./ke-sach";
import { SGK } from "./sgk";

const nhan = (x: unknown) => yeuCauKeSachSchema.safeParse(x).success;
const sgk = SGK[0]!.id;

describe("[KS-HD-01] yêu cầu", () => {
  it.each([
    { viec: "yeu-thich", loai: "ebook", khoa: "20", bat: true },
    { viec: "yeu-thich", loai: "sgk", khoa: sgk, bat: false },
    { viec: "mo", loai: "ebook", khoa: "1", trang: EBOOKS[0]!.soTrang },
    { viec: "mo", loai: "sgk", khoa: sgk },
  ])("NHẬN %o", (x) => expect(nhan(x)).toBe(true));
  it.each([
    { viec: "yeu-thich", loai: "ebook", khoa: "21", bat: true },
    { viec: "yeu-thich", loai: "ebook", khoa: "01", bat: true },
    { viec: "yeu-thich", loai: "ebook", khoa: sgk, bat: true },
    { viec: "yeu-thich", loai: "sgk", khoa: "1", bat: true },
    { viec: "yeu-thich", loai: "phim", khoa: "1", bat: true },
    { viec: "mo", loai: "ebook", khoa: "1" },
    { viec: "mo", loai: "ebook", khoa: "1", trang: 0 },
    { viec: "mo", loai: "ebook", khoa: "1", trang: 1.5 },
    { viec: "mo", loai: "ebook", khoa: "1", trang: EBOOKS[0]!.soTrang + 1 },
    { viec: "mo", loai: "sgk", khoa: sgk, trang: 3 },
    { viec: "mo", loai: "sgk", khoa: sgk, userId: "nguoi-khac" },
    { viec: "xoa", loai: "sgk", khoa: sgk },
    null,
  ])("TỪ CHỐI %o", (x) => expect(nhan(x)).toBe(false));
});

it("[KS-HD-02] mở lại: đúng trang đang đọc; chưa đọc hoặc đã tới cuối sách ⇒ từ đầu", () => {
  expect([null, 1, 2, 27, 28, 29, 99].map((t) => trangDocTiep(t, 29))).toEqual([1, 1, 2, 27, 1, 1, 1]);
});

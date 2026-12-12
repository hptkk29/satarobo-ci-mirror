import "server-only";

import { z } from "zod";
import { anhRef, dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { lienKet } from "../../chung/truong";
import { CamNhan, ChiSo, DanhMuc, DauDanhSach, PhuongPhap, ThiDau, UuDai } from "./index";

const nut = lienKet;

/** Dải bốn chỉ số dưới hero `/khoa-hoc` (Figma 246:111048). Chữ tĩnh, cùng câu V2 đang hiển thị. */
export const khoiKhoaHocChiSo = dinhNghiaKhoi({
  key: "pub.khoa-hoc.chi-so",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({
    muc: z.array(z.strictObject({ so: z.string().min(1).max(20), chuThich: z.string().min(1).max(80) })).min(1).max(4),
  }),
  bindings: [],
  locked: false,
  yeuCau: null,
  Component: ChiSo,
});

/** Đầu trang `/khoa-hoc` (Figma 246:111049). */
export const khoiKhoaHocDauDanhSach = dinhNghiaKhoi({
  key: "pub.khoa-hoc.dau-danh-sach",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({
    nhan: z.string().min(1).max(100),
    tieuDe: z.string().min(1).max(120),
    moTa: z.string().max(400),
    anh: anhRef,
    anhAlt: z.string().min(1).max(160),
    nutChinh: nut,
    nutPhu: nut,
  }),
  bindings: [],
  locked: false,
  yeuCau: null,
  Component: DauDanhSach,
});

/** Danh mục khoá + bộ lọc theo lớp (Figma 246:111166, 246:128150). Giá qua cổng ẩn học phí ở binding. */
export const khoiKhoaHocDanhMuc = dinhNghiaKhoi({
  key: "pub.khoa-hoc.danh-muc",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({ tieuDe: z.string().min(1).max(80) }),
  bindings: ["khoa-hoc.danh-sach"],
  locked: false,
  yeuCau: null,
  Component: DanhMuc,
});

/** Phương pháp ODAMPCA (Figma 246:111448). */
export const khoiKhoaHocPhuongPhap = dinhNghiaKhoi({
  key: "pub.khoa-hoc.phuong-phap",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({
    tieuDe: z.string().min(1).max(100),
    moTa: z.string().max(300),
    buoc: z.array(z.strictObject({ chu: z.string().min(1).max(2), ten: z.string().min(1).max(60) })).min(1).max(8),
    nguyenTac: z.array(z.strictObject({ tieuDe: z.string().min(1).max(80), moTa: z.string().max(240) })).min(1).max(4),
    chot: z.string().max(200),
  }),
  bindings: [],
  locked: false,
  yeuCau: null,
  Component: PhuongPhap,
});

/** Thi đấu & giải thưởng (Figma 246:111485). */
export const khoiKhoaHocThiDau = dinhNghiaKhoi({
  key: "pub.khoa-hoc.thi-dau",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({ tieuDe: z.string().min(1).max(100) }),
  bindings: ["khoa-hoc.danh-sach"],
  locked: false,
  yeuCau: null,
  Component: ThiDau,
});

/** Ưu đãi + quà khai trương (Figma 246:111516). */
export const khoiKhoaHocUuDai = dinhNghiaKhoi({
  key: "pub.khoa-hoc.uu-dai",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({ tieuDe: z.string().min(1).max(100) }),
  bindings: ["khoa-hoc.danh-sach"],
  locked: false,
  yeuCau: null,
  Component: UuDai,
});

/** Phụ huynh nói (Figma 246:111557). */
export const khoiKhoaHocCamNhan = dinhNghiaKhoi({
  key: "pub.khoa-hoc.cam-nhan",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({}),
  bindings: ["khoa-hoc.danh-sach"],
  locked: false,
  yeuCau: null,
  Component: CamNhan,
});

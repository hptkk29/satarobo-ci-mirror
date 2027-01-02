import "server-only";

import { z } from "zod";
import { anhRef, dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { KHOA_BINDING_TRANG_CHU } from "@/lib/public-site/bindings/trang-chu";
import { duongDan } from "../../chung/truong";
import { Hero } from "./index";

const hanhDong = z.strictObject({ nhan: z.string().min(1).max(40), href: duongDan });

/** Điểm căn ảnh (`object-position`) dạng «x% y%», 0–100. Owner 07/12: ảnh hero phải căn vào CHỦ THỂ (học viên), không vào trần nhà. */
const phanTram = /^(100|[1-9]?\d)% (100|[1-9]?\d)%$/;
const tieuDiem = z.strictObject({
  /** Máy tính / máy tính bảng (khung ngang). */
  pc: z.string().regex(phanTram),
  /** Điện thoại (khung dọc ≤ 640px); vắng ⇒ dùng `pc`. */
  mb: z.string().regex(phanTram).optional(),
});

const anhXoay = z.strictObject({
  anh: anhRef,
  alt: z.string().min(1).max(160),
  chuThich: z.string().min(1).max(80),
  tieuDiem: tieuDiem.optional(),
});

export const khoiHeroTrangChu = dinhNghiaKhoi({
  key: "pub.trang-chu.hero",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({
    nhan: z.string().min(1).max(120),
    tieuDe: z.array(z.string().min(1).max(40)).min(1).max(4),
    moTa: z.string().min(1).max(300),
    anh: anhRef,
    anhAlt: z.string().min(1).max(160),
    chuThichAnh: z.string().min(1).max(80),
    /** Điểm căn ảnh chính (tuỳ chọn — vắng ⇒ CSS mặc định). */
    tieuDiemAnh: tieuDiem.optional(),
    /** Hero nhiều ảnh (Owner 07/12): tối đa 2 ảnh xoay sau ảnh chính, chuyển mờ bằng CSS. Vắng ⇒ hero một ảnh như cũ. */
    anhThem: z.array(anhXoay).max(2).optional(),
    /** Owner 09/12: trên điện thoại (≤ 640px) ảnh thứ N (2 hoặc 3) đứng ĐẦU thay ảnh chính, vòng xoay đảo thứ tự với ảnh chính.
     *  Ảnh ngang có chủ thể ở dưới bị chữ che trên khung dọc ⇒ chọn ảnh hợp khung dọc. Vắng ⇒ điện thoại giống máy tính. */
    anhChinhDienThoai: z.union([z.literal(2), z.literal(3)]).optional(),
    hanhDongChinh: hanhDong,
    hanhDongPhu: hanhDong,
  }),
  /** Owner 10/12: cấu hình admin đã xuất bản (chữ, nút, thứ tự, alt, chú thích, điểm lấy nét). Vắng ⇒ props ở đây. */
  bindings: [KHOA_BINDING_TRANG_CHU.heroCauHinh],
  locked: false,
  yeuCau: null,
  Component: Hero,
});

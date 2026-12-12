import "server-only";

/**
 * PS-v3 — nối NGUỒN THẬT của trang chủ vào binding `lib/public-site/bindings/trang-chu.ts` (binding là hàm dựng thuần, không import `components/`).
 * Đây là bảng `khoá → loader` mà trang đưa vào `DungTrang` (ADR-PS-02 D-03: không có bảng toàn cục). Nguồn = những gì trang chủ V2 đang đọc.
 * KHÔNG đọc cờ / env (PS3-CO-03, GGD-KC-05).
 */
import { cache } from "react";
import { NOI_DUNG_KHOA } from "@/components/public/khoa-hoc/noi-dung-khoa";
import { layGiaTrangChu } from "@/components/public/home/home-loader";
import { BO_ROBOT, chuoiGiaThe, dungCauHoi } from "@/components/public/home/home-thuan";
import { GIO_LAM_VIEC } from "@/components/public/gio-lam-viec";
import { dungBoRobot, dungHoiDap, dungKhoaTheoLop, dungLienHe, KHOA_BINDING_TRANG_CHU } from "@/lib/public-site/bindings/trang-chu";
import type { NguCanhSite } from "@/lib/public-site/site";
import { docCauHinhHero } from "@/lib/pub-anh/hero-doc";
import type { BangNapBinding } from "../dung-trang";

/** Một lượt đọc giá cho cả trang (React `cache`): bốn khoá binding dùng chung, không đọc DB bốn lần. */
const layGia = cache(layGiaTrangChu);

export const NAP_TRANG_CHU: BangNapBinding = {
  [KHOA_BINDING_TRANG_CHU.khoaTheoLop]: async (_site: NguCanhSite) => dungKhoaTheoLop(chuoiGiaThe(await layGia()), NOI_DUNG_KHOA),
  [KHOA_BINDING_TRANG_CHU.boRobot]: async () => dungBoRobot(BO_ROBOT),
  [KHOA_BINDING_TRANG_CHU.hoiDap]: async () => dungHoiDap(dungCauHoi(await layGia()), BO_ROBOT),
  [KHOA_BINDING_TRANG_CHU.coSo]: async () => dungLienHe(GIO_LAM_VIEC),
  // Tự bắt lỗi DB (trả `null` ⇒ hero dùng cấu hình gốc) — đúng hợp đồng NapBinding.
  [KHOA_BINDING_TRANG_CHU.heroCauHinh]: async () => docCauHinhHero(),
};

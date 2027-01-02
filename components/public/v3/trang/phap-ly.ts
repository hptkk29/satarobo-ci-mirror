import "server-only";

import { khoiMucLucPhapLy } from "../sections/phap-ly/muc-luc/dinh-nghia";
import { khoiVanBanPhapLy } from "../sections/phap-ly/van-ban/dinh-nghia";
import { dinhNghiaTrang, dung } from "@/lib/public-site/kieu";

/**
 * Cấu hình trang khu «Chính sách» (PS-v3 lane B1/PHÁP-LÝ). Mười một văn bản dùng MỘT khối `pub.phap-ly.van-ban`, chỉ khác tiêu đề + dữ liệu (binding theo slug) ⇒
 * một nhà máy thay vì mười một tệp giống hệt (ADR-PS-02 §5 «mỗi route một tệp» được nới cho nhóm trang cùng khuôn). Khoá trang = slug = khoá bật cờ `daChuyenV3`.
 */
export function trangVanBanPhapLy(slug: string, tieuDe: string) {
  return dinhNghiaTrang({ key: slug, route: `/${slug}`, zones: { main: [dung(khoiVanBanPhapLy, { tieuDe })] } });
}

export const trangChinhSach = dinhNghiaTrang({
  key: "chinh-sach",
  route: "/chinh-sach",
  zones: { main: [dung(khoiMucLucPhapLy, { tieuDe: "Chính sách của website", tieuDeDanhSach: "Các trang chính sách" })] },
});

import "server-only";

/**
 * PS-v3 — trang THƯƠNG MẠI: /gio-hang và /thanh-toan. KHÔNG chạm tiền; KHÔNG đọc cờ / env (PS3-CO-03): cờ route đọc ở `page.tsx`.
 * Giỏ = trạng thái ở trình duyệt `{loai,id,soLuong}`; giá ĐỌC từ danh sách khoá online công khai (bảng giá); không khoá tại trung tâm (Offline), không học cụ.
 * /thanh-toan THẬT (13/12/2026): bước «Thông tin» đặt đơn khoá online (`khoiDatDon`) — đơn tạo qua Server Action `lib/ban-khoa-online/actions.ts`;
 * /thanh-toan/don/<mã>: QR + trạng thái (`trangDonOnline`). Màn mẫu dữ liệu giả vẫn ở `/test-ui/pub3/thanh-toan`.
 */
import { dinhNghiaTrang, dung } from "@/lib/public-site/kieu";
import { docDanhSachKhoaOnline, type KetQua, type TheKhoaOnlineDto } from "@/lib/public-site/bindings/khoa-online";
import { khoiDauTrang } from "../sections/chung/dau-trang/dinh-nghia";
import { khoiGioHang } from "../sections/thuong-mai/gio-hang/dinh-nghia";
import { khoiDatDon } from "../sections/thuong-mai/dat-don/dinh-nghia";
import { khoiDonOnline } from "../sections/thuong-mai/don-online/dinh-nghia";
import type { BangNapBinding } from "../dung-trang";
import type { MucBangGia } from "../gio-hang/gio";
import "../sections/thuong-mai/pub3-thuong-mai.css";

export function mucBangGiaTuThe(t: TheKhoaOnlineDto): MucBangGia {
  return { id: t.slug, ten: t.ten, href: t.href, nhan: ["Khoá online", t.hanThang ? `${t.hanThang} tháng` : null].filter(Boolean).join(" · "), gia: t.gia, sapMo: t.sapMo };
}

/** `coThanhToan` do `page.tsx` truyền (cờ route `thanh-toan` gọi đúng tên): TẮT ⇒ nút chính là «Nhờ tư vấn đặt khoá» → /lien-he, không liên kết tới trang đang 404. */
export function trangGioHang(coThanhToan: boolean) {
  return dinhNghiaTrang({
    key: "gio-hang",
    route: "/gio-hang",
    zones: {
      main: [
        dung(khoiDauTrang, { duongDan: [{ nhan: "Trang chủ", href: "/" }, { nhan: "Giỏ hàng" }], tieuDe: "GIỎ HÀNG" }),
        dung(khoiGioHang, { coThanhToan, hrefThanhToan: "/thanh-toan", hrefTuVan: "/lien-he?subject=khoa-online" }),
      ],
    },
  });
}

export const napGioHang: BangNapBinding = {
  "thuong-mai.bang-gia": async (): Promise<KetQua<MucBangGia[]>> => {
    const kq = await docDanhSachKhoaOnline();
    return kq.trangThai === "ok" ? { trangThai: "ok", du: kq.du.map(mucBangGiaTuThe) } : kq.trangThai === "khong-co" ? { trangThai: "ok", du: [] } : kq;
  },
};

/** `coGio` do `page.tsx` truyền (cờ route `gio-hang` gọi đúng tên): TẮT ⇒ không đường dẫn / nút tới /gio-hang, chỉ còn CTA tư vấn. */
export function trangThanhToan(coGio: boolean) {
  return dinhNghiaTrang({
    key: "thanh-toan",
    route: "/thanh-toan",
    zones: {
      main: [
        dung(khoiDauTrang, { duongDan: [{ nhan: "Trang chủ", href: "/" }, coGio ? { nhan: "Giỏ hàng", href: "/gio-hang" } : { nhan: "Giỏ hàng" }, { nhan: "Thanh toán" }], tieuDe: "THANH TOÁN" }),
        dung(khoiDatDon, { hrefGio: coGio ? "/gio-hang" : "/khoa-online", hrefTuVan: "/lien-he?subject=khoa-online", hrefDieuKhoan: "/dieu-khoan-su-dung" }),
      ],
    },
  });
}

/** Trang đơn khoá online (`/thanh-toan/don/<mã>`). DTO đưa qua binding `thuong-mai.don-online` (trang dựng sau khi xác minh mã). */
export function trangDonOnline(maDon: string) {
  return dinhNghiaTrang({
    key: "thanh-toan-don",
    route: "/thanh-toan/don",
    zones: {
      main: [
        dung(khoiDauTrang, { duongDan: [{ nhan: "Trang chủ", href: "/" }, { nhan: "Thanh toán" }, { nhan: `Đơn ${maDon}` }], tieuDe: "THANH TOÁN" }),
        dung(khoiDonOnline, {}),
      ],
    },
  });
}

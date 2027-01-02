/** Khối Đặt đơn: đưa BẢNG GIÁ (server) cho form client. Không đọc cờ, không phiên — cờ route đọc ở `page.tsx`, đơn tạo ở Server Action. */
import type { KetQua } from "@/lib/public-site/bindings/khoa-online";
import { DatDonTrenMay } from "../../../gio-hang/dat-don-tren-may";
import type { MucBangGia } from "../../../gio-hang/gio";

export function KhoiDatDon({ props, data }: { props: { hrefGio: string; hrefTuVan: string; hrefDieuKhoan: string }; data: Readonly<Record<string, unknown>> }) {
  const kq = data["thuong-mai.bang-gia"] as KetQua<MucBangGia[]> | undefined;
  return <DatDonTrenMay bangGia={kq?.trangThai === "ok" ? kq.du : []} loiBangGia={!kq || kq.trangThai !== "ok"} {...props} />;
}

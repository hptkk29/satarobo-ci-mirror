/** MÁY CHỦ: bọc phần thân của khu có khối nhận quà (`/disc`, `/suc-khoe`, `/tu-sach`, `/goc-gia-dinh/qua`). Chỉ dùng trong layout `force-dynamic` (đọc cờ + phiên lúc CHẠY). */
import { docTaiKhoanTrang } from "@/lib/goc-gia-dinh/server/tai-khoan-trang";
import { CungCapTaiKhoan } from "./tai-khoan-context";

export async function TaiKhoanGocGiaDinh({ children }: { children: React.ReactNode }) {
  return <CungCapTaiKhoan giaTri={await docTaiKhoanTrang()}>{children}</CungCapTaiKhoan>;
}

import { TaiKhoanGocGiaDinh } from "@/components/public/goc-gia-dinh/tai-khoan-goc-gia-dinh";

// 🔴 BẮT BUỘC động: đọc cờ + phiên lúc CHẠY.
export const dynamic = "force-dynamic";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <TaiKhoanGocGiaDinh>{children}</TaiKhoanGocGiaDinh>;
}

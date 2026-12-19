import { KhungTrangGocGiaDinh } from "@/components/public/goc-gia-dinh/khung-trang";

// 🔴 BẮT BUỘC động: cờ V2 phải đọc lúc CHẠY, không nướng vào bản dựng (`components/public/goc-gia-dinh/tin-hieu-v2`).
export const dynamic = "force-dynamic";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <KhungTrangGocGiaDinh>{children}</KhungTrangGocGiaDinh>;
}

import { KhungTrangGocGiaDinh } from "@/components/public/goc-gia-dinh/khung-trang";
import { BeTuHoSo } from "@/components/public/goc-gia-dinh/be-tu-ho-so";
import { DanhDauKhachGocGiaDinh } from "@/components/public/goc-gia-dinh/khach-goc-gia-dinh";
import { TaiKhoanGocGiaDinh } from "@/components/public/goc-gia-dinh/tai-khoan-goc-gia-dinh";
import { DanhDauPhNhanKetQuaGocGiaDinh } from "@/components/public/goc-gia-dinh/ph-nhan-ket-qua-goc-gia-dinh";

// 🔴 BẮT BUỘC động: cờ V2 phải đọc lúc CHẠY, không nướng vào bản dựng (`components/public/goc-gia-dinh/tin-hieu-v2`).
export const dynamic = "force-dynamic";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <KhungTrangGocGiaDinh>
      <DanhDauKhachGocGiaDinh />
      <BeTuHoSo />
      <DanhDauPhNhanKetQuaGocGiaDinh />
      <TaiKhoanGocGiaDinh>
        {/* Sentry Replay không ghi nội dung khu này (lib/observability/replay-dong-y.ts). `contents`: không đổi bố cục. */}
        <div data-sentry-block="" className="contents">{children}</div>
      </TaiKhoanGocGiaDinh>
    </KhungTrangGocGiaDinh>
  );
}

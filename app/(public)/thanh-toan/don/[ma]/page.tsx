import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DungTrang } from "@/components/public/v3/dung-trang";
import type { DonOnlineDto } from "@/components/public/v3/gio-hang/don-online-tren-may";
import { dinhDangVnd } from "@/components/public/v3/gio-hang/gio";
import { trangDonOnline } from "@/components/public/v3/trang/thuong-mai";
import { docTrangDonOnline } from "@/lib/ban-khoa-online/trang-don";
import { danhSachRouteV3, routeV3DuocGoiTen } from "@/lib/flags";
import { daChuyenV3 } from "@/lib/public-site/cutover";
import "@/app/(public)/pub-design/pub3-token.css";

// Trang ĐƠN khoá online — người mua (không phiên) cầm MÃ TRA ĐƠN đã ký HMAC (`lib/ban-khoa-online/ma-tra-don.ts`). Mã sai ⇒ 404 (không lộ đơn có tồn tại).
// Cùng cờ với /thanh-toan. Động (mỗi lần mở đọc trạng thái + phát QR nếu cần); không index; không in SĐT đầy đủ. Câu đọc DB ở `lib/ban-khoa-online/trang-don.ts`.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Đơn khoá online | Sata Robo", robots: { index: false, follow: false } };

export default async function Page({ params }: { params: Promise<{ ma: string }> }) {
  if (!daChuyenV3("thanh-toan", danhSachRouteV3()) || !routeV3DuocGoiTen("thanh-toan")) notFound();
  const ma = decodeURIComponent((await params).ma);
  const d = await docTrangDonOnline(ma, new Date());
  if (!d) notFound();
  const dto: DonOnlineDto = {
    ma,
    maDon: d.maDon,
    trangThai: d.trangThai,
    daKichHoat: d.daKichHoat,
    tenCon: d.tenCon,
    sdtChe: d.sdtChe,
    dong: d.dong.map((x) => ({ ten: x.ten, so: dinhDangVnd(x.soTien) })),
    tong: dinhDangVnd(d.tong),
    qr: d.qr ? { ...d.qr, soTien: dinhDangVnd(d.qr.soTien) } : null,
    loiQr: d.loiQr,
  };
  return <DungTrang trang={trangDonOnline(d.maDon)} nap={{ "thuong-mai.don-online": async () => dto }} />;
}

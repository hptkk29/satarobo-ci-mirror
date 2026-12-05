/**
 * Một MÓN QUÀ: xem trên web / chơi (HF4 02/12: Public Site không còn In/PDF/tải). Chưa có thẻ ⇒ về trang bộ quà. Món chưa bật trong mã / mã lạ ⇒ 404.
 * Món bị quản trị TẮT (thu hồi) ⇒ ngừng mở với mọi người, trang nói rõ «đang tạm gỡ», không dựng nội dung.
 * Tắt LỜI MỜI không chặn gia đình đã có thẻ. Người chưa có thẻ lúc đó nhận 404 ngay, không bị chuyển sang một phiếu không còn cấp quà.
 */
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { isGocGiaDinhV2Enabled } from "@/lib/flags";
import { DUONG_DAN_QUA, NGUON_QUA } from "@/lib/goc-gia-dinh/hop-dong";
import { boQuaDaNhan } from "@/lib/goc-gia-dinh/doc-the-qua";
import { boQuaChoNguoiDaNhan, boQuaDeMoiVaCapMoi, timMonChoNguoiDaNhan } from "@/lib/goc-gia-dinh/cau-hinh";
import { boQuaDangBat, timMonDangBat } from "@/lib/goc-gia-dinh/qua/catalog";
import { QuaTamGo } from "@/components/public/goc-gia-dinh/qua-tam-go";
import { RENDERER_QUA } from "@/components/public/goc-gia-dinh/qua/registry";
import { KhungMonQua } from "@/components/public/goc-gia-dinh/khung-mon-qua";
import "@/app/(public)/pub-design/goc-gia-dinh-qua.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Quà của gia đình | Sata Robo", robots: { index: false, follow: false } };

export default async function Page({ params }: { params: Promise<{ nguon: string; mon: string }> }) {
  const { nguon: tho, mon: monId } = await params;
  const nguon = NGUON_QUA.find((n) => n === tho);
  if (!nguon || !isGocGiaDinhV2Enabled()) notFound();
  // Phép «người đã nhận» (chỉ trừ món bị tắt). Cổng thẻ ở ngay dưới — chưa có thẻ thì không thấy nội dung.
  const mon = await timMonChoNguoiDaNhan(nguon, monId);
  const trongMa = timMonDangBat(nguon, monId);
  if (!mon && trongMa) {
    const conLai = await boQuaChoNguoiDaNhan(nguon);
    const daNhan = (await boQuaDaNhan()).includes(nguon);
    return <QuaTamGo nguon={nguon} tenBo={boQuaDangBat(nguon)!.ten} tenMon={trongMa.ten} conMonKhac={!!conLai && daNhan} daNhan={daNhan} />;
  }
  const NoiDung = mon ? RENDERER_QUA[nguon][mon.id] : undefined;
  if (!mon || !NoiDung) notFound();
  if (!(await boQuaDaNhan()).includes(nguon)) {
    if (!(await boQuaDeMoiVaCapMoi(nguon))) notFound();
    redirect(DUONG_DAN_QUA(nguon));
  }
  // HF4 (Owner 02/12, D1): KHÔNG dựng hồ sơ DISC đầy đủ từ cookie phiên `sr_disc_hs` trên Public Site. Hồ sơ đầy đủ chỉ qua liên kết email
  // (`/disc/xem#token`) hoặc Cổng PH; món «Hồ sơ Robot» ở đây chỉ hiện tóm tắt + lối nhận qua email (renderer của W1).
  return (
    <KhungMonQua nguon={nguon} mon={mon}>
      <NoiDung mon={mon} />
    </KhungMonQua>
  );
}

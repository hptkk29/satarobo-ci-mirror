/**
 * Trang MỞ QUÀ của một bộ. Đã có thẻ ⇒ danh sách món; chưa có ⇒ khối nhận quà (phụ huynh mở link cũ trên máy khác vẫn có lối đi tiếp).
 * Quản trị TẮT LỜI MỜI: gia đình đã có thẻ vẫn mở được; người chưa có thẻ nhận 404 (không dẫn tới một phiếu không còn cấp quà).
 * Quản trị TẮT MỘT MÓN: món đó ẩn với mọi người. Tắt HẾT món ⇒ trang nói rõ «đang tạm gỡ» (không 404 trơ).
 * Trang động + noindex: đọc cờ lúc chạy và đọc cookie.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isDiscEnabled, isGocGiaDinhV2Enabled, isSucKhoeEnabled, isTuSachEnabled } from "@/lib/flags";
import { NGUON_QUA, type NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { theQuaDaNhan } from "@/lib/goc-gia-dinh/doc-the-qua";
import type { BoTrongThe } from "@/lib/goc-gia-dinh/the-qua";
import { boQuaChoNguoiDaNhan, boQuaDeMoiVaCapMoi } from "@/lib/goc-gia-dinh/cau-hinh";
import { boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";
import { QuaTamGo } from "@/components/public/goc-gia-dinh/qua-tam-go";
import { KhoiNhanQua } from "@/components/public/goc-gia-dinh/khoi-nhan-qua";
import { TrangMoQua } from "@/components/public/goc-gia-dinh/trang-mo-qua";
import { hanMayConLaiNgay, linkMoLaiChoThe } from "@/lib/goc-gia-dinh/server/link-mo-lai";
import { getSigningSecret } from "@/lib/security/signing-key";
import "@/app/(public)/pub-design/goc-gia-dinh-qua.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Quà của gia đình | Sata Robo", robots: { index: false, follow: false } };

const CO_TINH_NANG: Record<NguonQua, () => boolean> = { disc: isDiscEnabled, "suc-khoe": isSucKhoeEnabled, "tu-sach": isTuSachEnabled };

/** Chỉ gọi cho người ĐÃ có thẻ. Thiếu khoá ký ⇒ không bày nút (trang quà vẫn mở). */
function taoLinkMoLai(nguon: NguonQua, trongThe: readonly BoTrongThe[]): { duongDan: string; hanNgay: number } | null {
  try {
    return linkMoLaiChoThe(nguon, trongThe, { bayGio: new Date(), khoa: getSigningSecret() });
  } catch {
    return null;
  }
}

export default async function Page({ params }: { params: Promise<{ nguon: string }> }) {
  const { nguon: tho } = await params;
  const nguon = NGUON_QUA.find((n) => n === tho);
  if (!nguon || !isGocGiaDinhV2Enabled() || !CO_TINH_NANG[nguon]()) notFound();
  // Hỏi THẺ trước: hai nhóm người đọc hai bộ quà khác nhau (`lib/goc-gia-dinh/cau-hinh`).
  const trongThe = await theQuaDaNhan();
  const daNhan = trongThe.some((x) => x.nguon === nguon);
  const boQua = daNhan ? await boQuaChoNguoiDaNhan(nguon) : await boQuaDeMoiVaCapMoi(nguon);
  if (!boQua) {
    // Mã còn món bật mà phép «người đã nhận» (chỉ trừ món bị tắt) không còn gì ⇒ quản trị đã gỡ HẾT. Còn lại (lời mời tắt, người chưa có thẻ) ⇒ 404.
    const goc = boQuaDangBat(nguon);
    if (goc && !(await boQuaChoNguoiDaNhan(nguon))) return <QuaTamGo nguon={nguon} tenBo={goc.ten} tenMon={null} conMonKhac={false} daNhan={daNhan} />;
    notFound();
  }
  if (!daNhan) return <KhoiNhanQua boQua={boQua} nguCanh="trang-qua" />;
  const link = taoLinkMoLai(nguon, trongThe);
  return <TrangMoQua boQua={boQua} duongDanMoLai={link?.duongDan ?? null} hanLinkNgay={link?.hanNgay} hanMayNgay={hanMayConLaiNgay(nguon, trongThe, new Date())} />;
}

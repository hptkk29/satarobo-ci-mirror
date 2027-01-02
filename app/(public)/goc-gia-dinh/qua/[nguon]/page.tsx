/**
 * Trang MỞ QUÀ của một bộ. Đã có thẻ ⇒ danh sách món (`?man=mo-qua`, ngay sau khi gửi phiếu ⇒ màn mở quà riêng);
 * chưa có ⇒ khối nhận quà (phụ huynh mở link cũ trên máy khác vẫn có lối đi tiếp); máy còn mốc ẩn 24 giờ của OD-06 (cả ba bộ, B5)
 * thì thay bằng thẻ trung tính (`ChanPhieuTheoMocAn`); người đã có thẻ không bị ảnh hưởng.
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
import { boQuaBayChoNguoiDaNhan, boQuaChoNguoiDaNhan, boQuaDeMoiVaCapMoi } from "@/lib/goc-gia-dinh/cau-hinh";
import { boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";
import { anhNhoCuaMon, monBatDau } from "@/components/public/goc-gia-dinh/mon-bat-dau";
import type { BoKhac } from "@/components/public/goc-gia-dinh/niem-vui-tiep-theo";
import { QuaTamGo } from "@/components/public/goc-gia-dinh/qua-tam-go";
import { KhoiNhanQua } from "@/components/public/goc-gia-dinh/khoi-nhan-qua";
import { TrangMoQua } from "@/components/public/goc-gia-dinh/trang-mo-qua";
import { ManMoQua } from "@/components/public/goc-gia-dinh/man-mo-qua";
import { ChanPhieuTheoMocAn } from "@/components/public/suc-khoe/chan-phieu-theo-moc";
import { MAN_MO_QUA, THAM_SO_MAN, THAM_SO_TU, TU_KET_QUA } from "@/components/public/goc-gia-dinh/nhan-bo-qua";
import { hanMayConLaiNgay, linkMoLaiChoThe } from "@/lib/goc-gia-dinh/server/link-mo-lai";
import { getSigningSecret } from "@/lib/security/signing-key";
import "@/app/(public)/pub-design/goc-gia-dinh-qua.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Quà của gia đình", robots: { index: false, follow: false } };

const CO_TINH_NANG: Record<NguonQua, () => boolean> = { disc: isDiscEnabled, "suc-khoe": isSucKhoeEnabled, "tu-sach": isTuSachEnabled };

/** Chỉ gọi cho người ĐÃ có thẻ. Thiếu khoá ký ⇒ không bày nút (trang quà vẫn mở). */
function taoLinkMoLai(nguon: NguonQua, trongThe: readonly BoTrongThe[]): { duongDan: string; hanNgay: number } | null {
  try {
    return linkMoLaiChoThe(nguon, trongThe, { bayGio: new Date(), khoa: getSigningSecret() });
  } catch {
    return null;
  }
}

/** Khu «Niềm vui chưa dừng lại»: chỉ bộ quà THẬT của tính năng KHÁC đang bật và còn mời được (cấu hình quản trị đã áp). */
async function boKhacDangBat(nguon: NguonQua): Promise<BoKhac[]> {
  const kq: BoKhac[] = [];
  for (const n of NGUON_QUA) {
    if (n === nguon || !CO_TINH_NANG[n]()) continue;
    const b = await boQuaDeMoiVaCapMoi(n);
    const dau = b ? monBatDau(b) : undefined;
    if (!b || !dau) continue;
    kq.push({ nguon: n, ten: b.ten, soMon: b.mon.length, anh: anhNhoCuaMon(n, dau.id) });
  }
  return kq;
}

export default async function Page({ params, searchParams }: { params: Promise<{ nguon: string }>; searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const { nguon: tho } = await params;
  const nguon = NGUON_QUA.find((n) => n === tho);
  if (!nguon || !isGocGiaDinhV2Enabled() || !CO_TINH_NANG[nguon]()) notFound();
  // Hỏi THẺ trước: hai nhóm người đọc hai bộ quà khác nhau (`lib/goc-gia-dinh/cau-hinh`).
  const trongThe = await theQuaDaNhan();
  const daNhan = trongThe.some((x) => x.nguon === nguon);
  const boQua = daNhan ? await boQuaBayChoNguoiDaNhan(nguon) : await boQuaDeMoiVaCapMoi(nguon);
  if (!boQua) {
    // Mã còn món bật mà phép «người đã nhận» (chỉ trừ món bị tắt) không còn gì ⇒ quản trị đã gỡ HẾT. Còn lại (lời mời tắt, người chưa có thẻ) ⇒ 404.
    const goc = boQuaDangBat(nguon);
    if (goc && !(await boQuaChoNguoiDaNhan(nguon))) return <QuaTamGo nguon={nguon} tenBo={goc.ten} tenMon={null} conMonKhac={false} daNhan={daNhan} />;
    notFound();
  }
  const thamSo = await searchParams;
  if (!daNhan) {
    const phieu = <KhoiNhanQua boQua={boQua} nguCanh={thamSo?.[THAM_SO_TU] === TU_KET_QUA ? TU_KET_QUA : "trang-qua"} trangRieng />;
    // OD-06 + B5 (Owner, 01/12): cả ba bộ đứng sau mốc ẩn 24 giờ của cảnh báo sức khỏe, mốc chỉ trình duyệt đọc được. Máy ĐÃ có quà
    // không đi qua nhánh này (đã trả về ở trên) nên vẫn mở lại được quà đã nhận.
    return <ChanPhieuTheoMocAn>{phieu}</ChanPhieuTheoMocAn>;
  }
  const dsKhac = await boKhacDangBat(nguon);
  // Màn mở quà đứng SAU mọi cổng (cờ, tính năng, thẻ, món bị gỡ): tham số chỉ chọn cách bày, không mở thêm gì.
  if (thamSo?.[THAM_SO_MAN] === MAN_MO_QUA && boQua.mon.length > 0) return <ManMoQua boQua={boQua} dsKhac={dsKhac} />;
  const link = taoLinkMoLai(nguon, trongThe);
  return <TrangMoQua boQua={boQua} duongDanMoLai={link?.duongDan ?? null} hanLinkNgay={link?.hanNgay} hanMayNgay={hanMayConLaiNgay(nguon, trongThe, new Date())} dsKhac={dsKhac} />;
}

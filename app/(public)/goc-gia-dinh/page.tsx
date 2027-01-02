/**
 * Trang tổng «Góc gia đình». Cờ V2 tắt (hoặc không công cụ nào bật) ⇒ 404 y như trước đợt này (đường dẫn này chưa từng có trang).
 * Trang động + noindex: đọc cờ lúc chạy và đọc thẻ quà. Chưa đưa vào sitemap.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isDiscEnabled, isGocGiaDinhV2Enabled, isPhTuDangKyEnabled, isSucKhoeEnabled, isTuSachEnabled } from "@/lib/flags";
import { ensureDiscEngine } from "@/lib/disc/engine-dang-ky";
import { DISC_ENGINE_READY } from "@/lib/disc/trang-thai";
import { boQuaDeMoiVaCapMoi } from "@/lib/goc-gia-dinh/cau-hinh";
import { cacBoQuaMoLaiDuoc } from "@/lib/goc-gia-dinh/qua-da-nhan";
import { docTaiKhoanTrang } from "@/lib/goc-gia-dinh/server/tai-khoan-trang";
import type { BoQua, NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { thoiLuongBaBo } from "@/lib/goc-gia-dinh/thoi-luong";
import { CungCapTaiKhoan } from "@/components/public/goc-gia-dinh/tai-khoan-context";
import { TrangTongGocGiaDinh } from "@/components/public/goc-gia-dinh/v3/trang-tong";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Góc gia đình", robots: { index: false, follow: false } };

export default async function Page() {
  if (!isGocGiaDinhV2Enabled()) notFound();
  const bat: Record<NguonQua, boolean> = { disc: isDiscEnabled(), "suc-khoe": isSucKhoeEnabled(), "tu-sach": isTuSachEnabled() };
  if (!Object.values(bat).some(Boolean)) notFound();
  if (bat.disc) ensureDiscEngine();
  // Cùng cổng với lời mời trong từng công cụ: bộ không được mời thì trang này cũng không nhắc tên.
  const moi = (n: NguonQua): Promise<BoQua | null> => (bat[n] ? boQuaDeMoiVaCapMoi(n) : Promise.resolve(null));
  const [disc, sucKhoe, tuSach, daNhan, taiKhoan] = await Promise.all([moi("disc"), moi("suc-khoe"), moi("tu-sach"), cacBoQuaMoLaiDuoc(), docTaiKhoanTrang()]);
  return (
    // Bọc để thẻ quà trên máy được gắn vào tài khoản vừa đăng nhập (đích sau đăng nhập có thể là chính trang này).
    <CungCapTaiKhoan giaTri={taiKhoan}>
      <TrangTongGocGiaDinh
        bat={bat}
        boQua={{ disc, "suc-khoe": sucKhoe, "tu-sach": tuSach }}
        daNhan={daNhan}
        trongTaiKhoan={taiKhoan?.kieu === "phu-huynh" ? taiKhoan.daCo : null}
        thoiLuong={thoiLuongBaBo(bat)}
        discMo={DISC_ENGINE_READY}
        coTuDangKy={isPhTuDangKyEnabled()}
      />
    </CungCapTaiKhoan>
  );
}

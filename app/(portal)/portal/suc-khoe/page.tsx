// app/(portal)/portal/suc-khoe/page.tsx — «Sức khỏe cả nhà» của cổng phụ huynh (08/11/2026).
//
// Gói MIỄN PHÍ, mở được cả khi tài khoản chưa có học viên (layout cho đoạn `suc-khoe` vào khi cờ bật ∧ PARENT).
// Giao diện theo artifact «Cổng Phụ Huynh — Thiết kế lại» (bảng số đo cả nhà + khảo sát thói quen). Chủ dự án chốt: dữ liệu ở lại TRÊN MÁY người dùng
// (localStorage) — Owner 27/12/2026: phụ huynh có thể TỰ bật lưu trong tài khoản khi cờ `SUC_KHOE_LUU_MAY_CHU_ENABLED` bật; khuyến nghị DÙNG CHUNG khuôn với trang công khai. Không có cổng «để lại thông tin».
import { SucKhoeCong } from "@/components/portal/suc-khoe/suc-khoe-cong";
import { SucKhoeCongChuaKiemDuoc, SucKhoeCongLoi, SucKhoeCongV2 } from "@/components/portal/suc-khoe/suc-khoe-cong-v2";
import * as BanCu from "@/components/portal/suc-khoe/ban-cu/suc-khoe-cong-v2";
import { SucKhoeCong as SucKhoeCongCu } from "@/components/portal/suc-khoe/ban-cu/suc-khoe-cong";
import { isSucKhoeBaoCaoMoiEnabled, isSucKhoeEnabled, isSucKhoeLuuMayChuEnabled } from "@/lib/flags";
import { docNguoiNhaChoSucKhoe } from "@/lib/portal/nguoi-nha-may-chu";
import { yeuCauPhienMienPhi } from "@/lib/portal/phien-mien-phi";
import { docSoKhiTamDung, docSoSucKhoe } from "@/lib/portal/so-suc-khoe";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Sức khỏe cả nhà | Sata Robo",
  robots: { index: false },
};

export default async function SucKhoePortalPage() {
  // Cờ báo cáo mới TẮT ⇒ nguyên bộ màn cũ; phần lưu trong tài khoản vẫn theo cờ riêng của nó.
  const Man = isSucKhoeBaoCaoMoiEnabled() ? { SucKhoeCong, SucKhoeCongChuaKiemDuoc, SucKhoeCongLoi, SucKhoeCongV2 } : { ...BanCu, SucKhoeCong: SucKhoeCongCu };
  const { userId } = await yeuCauPhienMienPhi(isSucKhoeEnabled());
  const nguoiNha = await docNguoiNhaChoSucKhoe(userId);
  if (!isSucKhoeLuuMayChuEnabled()) {
    // Cờ tắt: màn cũ; riêng người CÒN sổ trong tài khoản thấy màn «tạm dừng lưu mới» để tự tải, xoá, rút.
    const conLai = await docSoKhiTamDung(userId);
    if (conLai === "LOI") return <Man.SucKhoeCongChuaKiemDuoc nguoiNha={nguoiNha} />;
    return conLai === "KHONG_DUOC" ? <Man.SucKhoeCong nguoiNha={nguoiNha} /> : <Man.SucKhoeCongV2 soBanDau={conLai} tamDung nguoiNha={nguoiNha} />;
  }
  const so = await docSoSucKhoe(userId);
  if (so === "LOI") return <Man.SucKhoeCongLoi />;
  // Chế độ học sinh / không phải phụ huynh thuần: chỉ có sổ trên máy như trước.
  return so === "KHONG_DUOC" ? <Man.SucKhoeCong /> : <Man.SucKhoeCongV2 soBanDau={so} nguoiNha={nguoiNha} />;
}

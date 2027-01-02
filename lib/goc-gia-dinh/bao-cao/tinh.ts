/**
 * Phép tính báo cáo chuyển đổi «Góc gia đình» — THUẦN. Đầu vào là dòng lead THẬT đọc từ DB (`./doc.ts`).
 *
 * Giới hạn của dữ liệu, màn hình phải nói đúng như vậy:
 *  - cột đồng ý là BẬC cao nhất. Lead `TU_VAN` không ghi lại họ có tích ô nhận tin hay không ⇒ cột «Nhận nội dung» chỉ đếm bậc `NHAN_TIN`;
 *  - lead đã có từ trước rồi mới nhận quà giữ bậc NULL (`gopGiaiDoan`) ⇒ bốn cột bậc đồng ý cộng lại mới bằng số lead được cấp quà;
 *  - một lead nhận hai bộ quà được đếm ở CẢ HAI hàng; hàng tổng đếm mỗi lead MỘT lần;
 *  - học thử / ghi danh là trạng thái HIỆN TẠI, có thể đã xảy ra trước khi nhận quà ⇒ không phải «nhờ quà».
 */
import { NGUON_QUA, type NguonQua } from "../hop-dong";
import { docGiaiDoan, docNguonDaCap, laTrialLead, type DauVetTrial } from "./lead";

export type DongLeadBaoCao = DauVetTrial & {
  familyGifts: readonly string[] | null;
  familyConsentStage: string | null;
  convertedAt: Date | null;
};

export type SoLieuNhom = {
  duocCapQua: number;
  chiTaiLieu: number;
  nhanNoiDung: number;
  dongYTuVan: number;
  /** Bậc NULL (hoặc giá trị không đọc được). */
  khongGhiBac: number;
  coHocThu: number;
  daGhiDanh: number;
  coHocThuHoacGhiDanh: number;
};

export type BaoCaoGocGiaDinh = { theoBo: Record<NguonQua, SoLieuNhom>; tong: SoLieuNhom };

const rong = (): SoLieuNhom => ({
  duocCapQua: 0,
  chiTaiLieu: 0,
  nhanNoiDung: 0,
  dongYTuVan: 0,
  khongGhiBac: 0,
  coHocThu: 0,
  daGhiDanh: 0,
  coHocThuHoacGhiDanh: 0,
});

function cong(s: SoLieuNhom, l: DongLeadBaoCao): void {
  s.duocCapQua += 1;
  const bac = docGiaiDoan(l.familyConsentStage);
  if (bac === "TAI_LIEU") s.chiTaiLieu += 1;
  else if (bac === "NHAN_TIN") s.nhanNoiDung += 1;
  else if (bac === "TU_VAN") s.dongYTuVan += 1;
  else s.khongGhiBac += 1;
  const hocThu = laTrialLead(l);
  const ghiDanh = l.convertedAt !== null;
  if (hocThu) s.coHocThu += 1;
  if (ghiDanh) s.daGhiDanh += 1;
  if (hocThu || ghiDanh) s.coHocThuHoacGhiDanh += 1;
}

export function tinhBaoCao(dong: readonly DongLeadBaoCao[]): BaoCaoGocGiaDinh {
  const theoBo: Record<NguonQua, SoLieuNhom> = { disc: rong(), "suc-khoe": rong(), "tu-sach": rong() };
  const tong = rong();
  for (const l of dong) {
    const nguon = docNguonDaCap(l.familyGifts);
    if (nguon.length === 0) continue; // chưa được cấp bộ quà nào ⇒ không thuộc báo cáo
    cong(tong, l);
    for (const n of NGUON_QUA) if (nguon.includes(n)) cong(theoBo[n], l);
  }
  return { theoBo, tong };
}

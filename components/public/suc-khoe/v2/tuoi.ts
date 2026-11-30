/** Từ thông tin người dùng nhập → «người» mà động cơ cần. Chỉ hỏi thứ công thức dùng tới. */
import { dungDuocChoTuoi, nsTuThang, THANG_NGUOI_LON, type MaCongCu, type NguoiCongCu } from "@/lib/suc-khoe/cong-cu/adapter";
import type { BaiLam } from "./luu-cong-cu";

/** Từ 60 tuổi động cơ không còn xét mang thai. */
const THANG_TU_60 = 720;

/** Công cụ so bảng chuẩn hỏi THÁNG/NĂM SINH của trẻ (bảng tra theo tháng tuổi tròn). */
export const laCongCuTangTruong = (ma: MaCongCu, coWho: boolean) => ma === "chieu-cao" || (ma === "bmi" && coWho);

export type TuoiDaDoc =
  | { ok: false; loi: string | null }
  | { ok: true; thang: number; ng: NguoiCongCu; /** Trẻ ở công cụ tăng trưởng: cần giới tính. */ canGioiTinh: boolean; hoiMangThai: boolean };

const soNguyen = (s: string) => (/^\d{1,4}$/.test(s) ? Number(s) : NaN);

export function docTuoi(ma: MaCongCu, b: BaiLam, coWho: boolean, homNay: string): TuoiDaDoc {
  const tangTruong = laCongCuTangTruong(ma, coWho);
  const treTangTruong = tangTruong && (ma === "chieu-cao" || b.doiTuong === "tre");
  if (tangTruong && ma === "bmi" && !b.doiTuong) return { ok: false, loi: null };
  let thang: number;
  if (treTangTruong) {
    const t = soNguyen(b.thangSinh);
    const n = soNguyen(b.namSinh);
    if (!(t >= 1 && t <= 12) || !(n >= 1900)) return { ok: false, loi: null };
    thang = (Number(homNay.slice(0, 4)) - n) * 12 + (Number(homNay.slice(5, 7)) - t);
    if (thang < 0) return { ok: false, loi: "Tháng sinh này ở sau hôm nay. Anh chị xem lại giúp." };
    if (thang >= THANG_NGUOI_LON) return { ok: false, loi: ma === "bmi" ? "Người này từ 18 tuổi: chọn «Từ 18 tuổi» ở trên." : "Công cụ này dành cho trẻ dưới 18 tuổi." };
  } else {
    const v = soNguyen(b.tuoi);
    if (!Number.isFinite(v)) return { ok: false, loi: null };
    thang = b.donVi === "thang" ? v : v * 12;
    if (b.donVi === "thang" && v > 71) return { ok: false, loi: "Từ 6 tuổi trở lên, anh chị chọn đơn vị «tuổi»." };
    if (b.donVi === "tuoi" && (v < 1 || v > 110)) return { ok: false, loi: "Nhập tuổi từ 1 đến 110, hoặc chọn «tháng» cho em bé." };
    if (tangTruong && ma === "bmi" && thang < THANG_NGUOI_LON) return { ok: false, loi: "Dưới 18 tuổi: chọn «Dưới 18 tuổi» ở trên." };
    if (!dungDuocChoTuoi(ma, thang)) return { ok: false, loi: "Công cụ này dành cho trẻ dưới 18 tuổi." };
  }
  const hoiMangThai = thang >= THANG_NGUOI_LON && thang < THANG_TU_60;
  const mt = hoiMangThai && b.mt;
  return { ok: true, thang, ng: { ns: nsTuThang(thang, homNay), gt: mt ? "nu" : treTangTruong ? b.gt : "", mt }, canGioiTinh: treTangTruong && coWho, hoiMangThai };
}

/** Trẻ dưới 6 tuổi mà nhập theo «tuổi» thì hỏi thêm tháng sẽ chính xác hơn (mốc 12 và 24 tháng của động cơ). */
export const nenNhapThang = (b: BaiLam) => b.donVi === "tuoi" && /^[12]$/.test(b.tuoi);

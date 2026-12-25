/** Từ thông tin người dùng nhập → «người» mà động cơ cần. Chỉ hỏi thứ công thức dùng tới. */
import { dungDuocChoTuoi, nsTuThang, THANG_NGUOI_LON, type MaCongCu, type NguoiCongCu } from "@/lib/suc-khoe/cong-cu/adapter";
import { khoangNgaySinhTheoLop, ngaySinhUocTinhTuLop } from "@/lib/goc-gia-dinh/be-dang-chon";
import { phanTichUocTinh, thangTu, type PhanTichUocTinh } from "@/lib/suc-khoe/khoang-tuoi";
import type { BaiLam } from "./luu-cong-cu";

/** Từ 60 tuổi động cơ không còn xét mang thai. */
const THANG_TU_60 = 720;

/** Công cụ so bảng chuẩn hỏi THÁNG/NĂM SINH của trẻ (bảng tra theo tháng tuổi tròn). */
export const laCongCuTangTruong = (ma: MaCongCu, coWho: boolean) => ma === "chieu-cao" || (ma === "bmi" && coWho);

export type TuoiDaDoc =
  | { ok: false; loi: string | null }
  | {
      ok: true;
      thang: number;
      ng: NguoiCongCu;
      /** Trẻ ở công cụ tăng trưởng: cần giới tính. */
      canGioiTinh: boolean;
      hoiMangThai: boolean;
      /** Có khi tuổi chỉ ƯỚC TÍNH từ LỚP (ba mẹ không nhập tuổi): khoảng tuổi thật + lớp. */
      theoLop?: { lop: number; pt: PhanTichUocTinh };
    };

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
    if (thang < 0) return { ok: false, loi: "Tháng sinh này ở sau hôm nay. Ba mẹ xem lại giúp." };
    if (thang >= THANG_NGUOI_LON) return { ok: false, loi: ma === "bmi" ? "Từ 18 tuổi rồi: chọn «Người lớn (từ 18 tuổi)» ở trên." : "Công cụ này dành cho trẻ dưới 18 tuổi." };
  } else {
    const v = soNguyen(b.tuoi);
    // Chưa nhập tuổi mà đã chọn LỚP (không phải «người lớn»): tuổi ƯỚC TÍNH theo khoảng — dùng lớp bọc `dong-co-theo-khoang` (chặt: vắt biên ⇒ không ngưỡng tuổi).
    if (!Number.isFinite(v) && b.tuoi === "" && b.doiTuong !== "lon" && /^(?:[1-9]|1[0-2])$/.test(b.lop)) {
      const lop = Number(b.lop);
      const ns = ngaySinhUocTinhTuLop(lop, homNay);
      const kl = khoangNgaySinhTheoLop(lop, homNay);
      if (!ns || !kl) return { ok: false, loi: null };
      const pt = phanTichUocTinh({ ns, nsUocTinh: true, nsTu: kl.tu, nsDen: kl.den }, homNay);
      const t = thangTu(ns, homNay);
      if (!pt || t === null || t < 0) return { ok: false, loi: null };
      if (!dungDuocChoTuoi(ma, t)) return { ok: false, loi: "Công cụ này dành cho trẻ dưới 18 tuổi." };
      return { ok: true, thang: t, ng: { ns, gt: "", mt: false, nsUocTinh: true, nsTu: kl.tu, nsDen: kl.den }, canGioiTinh: false, hoiMangThai: false, theoLop: { lop, pt } };
    }
    if (!Number.isFinite(v)) return { ok: false, loi: null };
    thang = b.donVi === "thang" ? v : v * 12;
    if (b.donVi === "thang" && v > 71) return { ok: false, loi: "Từ 6 tuổi trở lên, hãy chọn đơn vị «tuổi»." };
    if (b.donVi === "tuoi" && (v < 1 || v > 110)) return { ok: false, loi: "Nhập tuổi từ 1 đến 110, hoặc chọn «tháng» cho con còn nhỏ." };
    if (tangTruong && ma === "bmi" && thang < THANG_NGUOI_LON) return { ok: false, loi: "Dưới 18 tuổi: chọn «Con (dưới 18 tuổi)» ở trên." };
    if (!dungDuocChoTuoi(ma, thang)) return { ok: false, loi: "Công cụ này dành cho trẻ dưới 18 tuổi." };
  }
  const hoiMangThai = thang >= THANG_NGUOI_LON && thang < THANG_TU_60;
  const mt = hoiMangThai && b.mt;
  return { ok: true, thang, ng: { ns: nsTuThang(thang, homNay), gt: mt ? "nu" : treTangTruong ? b.gt : "", mt }, canGioiTinh: treTangTruong && coWho, hoiMangThai };
}

/** Trẻ dưới 6 tuổi mà nhập theo «tuổi» thì hỏi thêm tháng sẽ chính xác hơn (mốc 12 và 24 tháng của động cơ). */
export const nenNhapThang = (b: BaiLam) => b.donVi === "tuoi" && /^[12]$/.test(b.tuoi);

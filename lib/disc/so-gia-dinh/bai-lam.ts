/**
 * PHÁT ĐỀ + NỘP BÀI cho một thành viên trong sổ — lớp mỏng trên `ngan-hang/de-ky.ts` (đã code & có test ở patch ngân hàng).
 *
 * Hai đường, chọn bằng cờ `DISC_NGAN_HANG_ENABLED` (doc 18, 9.2; mặc định TẮT):
 *   · TẮT ⇒ ĐỀ GỐC 104 câu (đúng thứ tự gốc, `phienBanBoDe = "1.1"`) — đường lùi một bước, không cần deploy.
 *   · BẬT ⇒ bốc từ ngân hàng 12.752 câu, KHÔNG TRÙNG với những câu người này và người nhà đã thấy (`phienBanBoDe = "nh:nh1"`).
 * Cả hai đều đi qua vé mã hoá gắn NGƯỜI LÀM và có HẠN; cả hai đều chấm bằng `cham()` gốc ⇒ điểm cùng thước.
 *
 * Nơi gọi PHẢI: (1) kiểm quyền sở hữu thành viên; (2) lấy `boDeMongDoi` từ `boDeChoBai` (MỘT chỗ định tuyến) — không tin client;
 * (3) ghi bài + nối `maCau` vào lịch sử «đã thấy» trong CÙNG giao dịch.
 *
 * Thuần (không DB, không đồng hồ thật): khoá và `bayGio` truyền vào.
 */
import { PHIEN_BAN_BO_DE } from "@/lib/disc/engine-goc/config/disc-cau-hoi";
import { NGAN_HANG } from "@/lib/disc/engine-goc/config/disc-cau-hoi";
import type { MaBoDe } from "@/lib/disc/engine-goc/modules/core/bo-de/kieu";

import { type DeDaBoc, deChoKhach } from "@/lib/disc/ngan-hang/boc-de";
import { HAN_VE_PHUT, docVe, kyDe, nopBai, phatDe, phienBanBoDeMoRong, type DePhatRa, type KetQuaNopBai, type LyDoVe } from "@/lib/disc/ngan-hang/de-ky";
import { HAU_TO_RUT_GON } from "@/lib/disc/engine-that";
import { PHIEN_BAN_KHUNG, PHIEN_BAN_KHUNG_16 } from "@/lib/disc/ngan-hang/khung";
import { oKhungTheo } from "@/lib/disc/ngan-hang/nap";

export { HAN_VE_PHUT };

/** Cờ bật ngân hàng 12.752 câu. Mặc định TẮT: dùng đề gốc. */
export function nganHangDangBat(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.DISC_NGAN_HANG_ENABLED === "true";
}

/** Đề gốc của một bộ (đầy đủ hoặc 16 câu): mã câu = mã ô khung, đúng thứ tự hiển thị. */
export function deGoc(boDe: MaBoDe, rutGon = false): DeDaBoc {
  const k = rutGon ? PHIEN_BAN_KHUNG_16 : PHIEN_BAN_KHUNG;
  return { boDe, phienBanKhung: k, maCau: oKhungTheo(boDe, k)! };
}

/** Đề này có phải ĐỀ GỐC (mọi câu là câu gốc theo đúng ô, đầy đủ hoặc 16 câu) không ⇒ phiên bản `1.1` / `1.1-r16`. */
export function laDeGoc(boDe: MaBoDe, maCau: readonly string[]): boolean {
  return [false, true].some((g) => {
    const o = deGoc(boDe, g).maCau;
    return maCau.length === o.length && maCau.every((m, i) => m === o[i]);
  });
}

function dePhatRaTuDe(de: DeDaBoc, ve: string): DePhatRa {
  const goc = NGAN_HANG[de.boDe];
  return {
    ve,
    boDe: de.boDe,
    cauDan: goc.cauDan,
    cauMoiMan: goc.cauMoiMan,
    thang: goc.thang.map((m) => ({ gia: m.giaTri, nhan: m.nhan, ...(m.mat ? { mat: m.mat } : {}) })),
    cau: deChoKhach(de),
  };
}

export function phatDeChoThanhVien(a: {
  readonly boDe: MaBoDe;
  readonly thanhVienId: string;
  /** Mã câu đã thấy, CŨ TRƯỚC — MỚI SAU. */
  readonly daThay: readonly string[];
  /** Mã câu người khác trong cùng Sổ đã gặp hoặc đang làm. */
  readonly nguoiNhaDaThay?: readonly string[];
  readonly hat: string;
  readonly khoa: string;
  readonly bayGio: Date;
  readonly dungNganHang: boolean;
  /** 16 câu thay bộ đầy đủ (DISC V3). */
  readonly rutGon?: boolean;
}): DePhatRa {
  if (a.dungNganHang) {
    return phatDe({ boDe: a.boDe, nguoiLam: a.thanhVienId, daThay: a.daThay, nguoiNhaDaThay: a.nguoiNhaDaThay, hat: a.hat, khoa: a.khoa, bayGio: a.bayGio, rutGon: a.rutGon });
  }
  const de = deGoc(a.boDe, a.rutGon);
  const hetHan = new Date(a.bayGio.getTime() + HAN_VE_PHUT * 60_000);
  return dePhatRaTuDe(de, kyDe(de, a.khoa, a.thanhVienId, hetHan));
}

/** Dựng lại đề từ một vé còn hạn (làm tiếp bản nháp). Vé hỏng/hết hạn/sai người ⇒ lý do. */
export function dePhatRaTuVe(a: {
  readonly ve: string;
  readonly thanhVienId: string;
  readonly khoa: string;
  readonly bayGio: Date;
}): { readonly ok: true; readonly de: DePhatRa; readonly maCau: readonly string[] } | { readonly ok: false; readonly lyDo: LyDoVe } {
  const d = docVe(a.ve, a.khoa, a.thanhVienId, a.bayGio);
  if (!d.ok) return d;
  return { ok: true, de: dePhatRaTuDe(d.de, a.ve), maCau: d.de.maCau };
}

/** Đề gốc bị rút còn 16 câu mang hậu tố `-r16`; bộ vốn đã 16 câu (QS) thì không. */
function phienBanDeGoc(boDe: MaBoDe, soCau: number): string {
  return soCau < deGoc(boDe).maCau.length ? `${PHIEN_BAN_BO_DE}${HAU_TO_RUT_GON}` : PHIEN_BAN_BO_DE;
}

export type LyDoNopSo = Extract<KetQuaNopBai, { ok: false }>["lyDo"] | "SAI_BO_DE";

export type KetQuaNopSo =
  | (Extract<KetQuaNopBai, { ok: true }> & { readonly laDeGoc: boolean })
  | { readonly ok: false; readonly lyDo: LyDoNopSo };

export function nopBaiChoThanhVien(a: {
  readonly ve: string;
  readonly theoViTri: unknown;
  readonly thanhVienId: string;
  /** Bộ đề do SERVER định tuyến (`boDeChoBai`) — vé phát cho bộ khác ⇒ từ chối. */
  readonly boDeMongDoi: MaBoDe;
  readonly khoa: string;
  readonly bayGio: Date;
}): KetQuaNopSo {
  const r = nopBai({ ve: a.ve, theoViTri: a.theoViTri, nguoiLam: a.thanhVienId, khoa: a.khoa, bayGio: a.bayGio });
  if (!r.ok) return r;
  if (r.boDe !== a.boDeMongDoi) return { ok: false, lyDo: "SAI_BO_DE" };
  const goc = laDeGoc(r.boDe, r.maCau);
  return { ...r, phienBanBoDe: goc ? phienBanDeGoc(r.boDe, r.maCau.length) : r.phienBanBoDe, laDeGoc: goc };
}

/**
 * Bài bị báo `TRA_LOI_PHANG`: đọc lại vé để biết đề nào, đủ cho Sổ ghi trạng thái «chưa xác định được xu hướng». Không điểm, không nhóm.
 * Vé của bộ khác với bộ máy chủ định tuyến ⇒ null.
 */
export function deCuaBaiChuaRo(a: { readonly ve: string; readonly thanhVienId: string; readonly boDeMongDoi: MaBoDe; readonly khoa: string; readonly bayGio: Date }): { readonly boDe: MaBoDe; readonly phienBanBoDe: string; readonly maCau: readonly string[] } | null {
  const d = docVe(a.ve, a.khoa, a.thanhVienId, a.bayGio);
  if (!d.ok || d.de.boDe !== a.boDeMongDoi) return null;
  const { boDe, maCau, phienBanKhung } = d.de;
  return { boDe, maCau, phienBanBoDe: laDeGoc(boDe, maCau) ? phienBanDeGoc(boDe, maCau.length) : phienBanBoDeMoRong(phienBanKhung) };
}

export const CAU_LOI_NOP: Readonly<Record<LyDoNopSo, string>> = {
  VE_HONG: "Phiên làm bài không hợp lệ. Hãy mở lại bài.",
  HET_HAN: "Phiên làm bài đã hết hạn (24 giờ). Hãy mở lại bài để làm lại.",
  SAI_NGUOI_LAM: "Phiên làm bài này không phải của thành viên đã chọn.",
  SAI_KHUNG: "Bộ câu hỏi vừa được cập nhật. Hãy mở lại bài.",
  THIEU_CAU_TRA_LOI: "Còn câu chưa trả lời. Hãy trả lời đủ các câu.",
  GIA_TRI_KHONG_HOP_LE: "Có câu trả lời không hợp lệ. Hãy mở lại bài.",
  TRA_LOI_PHANG: "Các câu trả lời gần như giống hệt nhau nên chưa tính được kết quả. Hãy đọc kỹ từng câu và làm lại.",
  SAI_BO_DE: "Bộ câu hỏi không khớp với thành viên này. Hãy mở lại bài.",
};

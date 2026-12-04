import { quyetDinhCap, trangThaiHieuLuc, type HanhDongCap, type MaLoiCap, type QuyenHienCo, type TrangThaiLuu } from "./quyen-hoc";
import type { KyHan } from "./thoi-han";

/**
 * E-LEARNING ONLINE — HAI KỲ quyền học trong MỘT dòng quyền (KC-1 «B2 mở rộng», Owner 29/11/2026). Hàm THUẦN; MỘT chỗ duy nhất hiểu 8 cột `paid*` / `free*`.
 *
 *  · KỲ TRẢ PHÍ (`PURCHASE`) và KỲ MIỄN PHÍ (`FREE_GRANT`) độc lập: ghi kỳ này không đổi một cột nào của kỳ kia, hạn không bao giờ cộng dồn sang nhau.
 *  · Cột `status` / `source` / `expiresAt` / `anchorDay` của dòng là giá trị HIỆU LỰC — học được khi MỘT trong hai kỳ còn. Mọi cổng truy cập đọc chúng, nên chúng là SỰ THẬT về truy cập.
 *      - `expiresAt` = hạn xa nhất của các kỳ CHƯA thu hồi (có kỳ trọn đời ⇒ NULL); `source` + `anchorDay` = của chính kỳ quyết định hạn đó (bằng nhau ⇒ kỳ trả phí).
 *      - Chỉ đổi lúc GHI, theo `now` của lượt ghi; không cron nào ghi quyền (AUTH-12), không giá trị nào phụ thuộc đồng hồ sau lúc ghi.
 *  · KHÔNG backfill. Dòng đời cũ (cả 8 cột NULL) đọc như MỘT kỳ theo cột hiệu lực. Dòng có hai kỳ mà cột hiệu lực KHÔNG khớp (mã cũ ghi sau khi lùi bản, hay ghi tay) cũng đọc như đời cũ:
 *    cột hiệu lực thắng ⇒ lượt ghi sau KHÔNG hồi sinh quyền đã bị thu hồi và KHÔNG đè mất hạn mà bản cũ đã gia hạn.
 */

export type NguonKy = "PURCHASE" | "FREE_GRANT";

export type Ky = { batDau: Date; hetHan: Date | null; anchorDay: number; thuHoiLuc: Date | null };
export type HaiKy = { traPhi: Ky | null; mienPhi: Ky | null };

export type CotHieuLuc = { status: TrangThaiLuu; source: NguonKy; expiresAt: Date | null; anchorDay: number };

export type CotHaiKy = {
  paidStartsAt: Date | null;
  paidExpiresAt: Date | null;
  paidAnchorDay: number | null;
  paidRevokedAt: Date | null;
  freeStartsAt: Date | null;
  freeExpiresAt: Date | null;
  freeAnchorDay: number | null;
  freeRevokedAt: Date | null;
};

export type DongQuyenHaiKy = CotHieuLuc & CotHaiKy & { startsAt: Date; revokedAt: Date | null };

/** `select` Prisma đủ để `docHaiKy` — mọi chỗ cần phân nguồn dùng đúng bộ này. */
export const CHON_HAI_KY = {
  status: true,
  source: true,
  startsAt: true,
  expiresAt: true,
  anchorDay: true,
  revokedAt: true,
  paidStartsAt: true,
  paidExpiresAt: true,
  paidAnchorDay: true,
  paidRevokedAt: true,
  freeStartsAt: true,
  freeExpiresAt: true,
  freeAnchorDay: true,
  freeRevokedAt: true,
} as const;

export const kyCuaNguon = (h: HaiKy, nguon: NguonKy): Ky | null => (nguon === "PURCHASE" ? h.traPhi : h.mienPhi);
export const datKy = (h: HaiKy, nguon: NguonKy, ky: Ky): HaiKy => (nguon === "PURCHASE" ? { ...h, traPhi: ky } : { ...h, mienPhi: ky });

/** Kỳ ĐANG cho học: có, chưa thu hồi, chưa tới hạn (trọn đời ⇒ luôn). */
export const kyConHieuLuc = (k: Ky | null, now: Date): boolean => !!k && k.thuHoiLuc === null && (k.hetHan === null || k.hetHan.getTime() > now.getTime());

/** Một kỳ dưới hình dạng `quyetDinhCap` hiểu — để luật cấp/gia hạn chạy trên ĐÚNG MỘT kỳ, không công thức thứ hai. */
export const kyNhuQuyen = (k: Ky | null): QuyenHienCo | null => (k ? { trangThai: k.thuHoiLuc ? "REVOKED" : "ACTIVE", hetHan: k.hetHan, anchorDay: k.anchorDay } : null);

/** Kỳ quyết định hạn hiệu lực trong các kỳ CHƯA thu hồi: trọn đời thắng, rồi hạn xa hơn; bằng nhau ⇒ trả phí. */
export function kyQuyetDinh(h: HaiKy): { nguon: NguonKy; ky: Ky } | null {
  const co: { nguon: NguonKy; ky: Ky }[] = [];
  if (h.traPhi && !h.traPhi.thuHoiLuc) co.push({ nguon: "PURCHASE", ky: h.traPhi });
  if (h.mienPhi && !h.mienPhi.thuHoiLuc) co.push({ nguon: "FREE_GRANT", ky: h.mienPhi });
  const moc = (k: Ky) => (k.hetHan === null ? Number.POSITIVE_INFINITY : k.hetHan.getTime());
  return co.reduce<{ nguon: NguonKy; ky: Ky } | null>((tot, x) => (!tot || moc(x.ky) > moc(tot.ky) ? x : tot), null);
}

const cungMoc = (a: Date | null, b: Date | null) => (a === null || b === null ? a === b : a.getTime() === b.getTime());

function kyTuCot(batDau: Date | null, hetHan: Date | null, anchorDay: number | null, thuHoiLuc: Date | null): Ky | null {
  return batDau && anchorDay !== null ? { batDau, hetHan, anchorDay, thuHoiLuc } : null;
}

/** Cột hiệu lực của dòng có phải do đúng hai kỳ này sinh ra không. Sai ⇒ có ai ghi dòng mà không biết hai kỳ. */
function khopHieuLuc(h: HaiKy, r: DongQuyenHaiKy): boolean {
  if (r.status === "ACTIVE") {
    const qd = kyQuyetDinh(h);
    return !!qd && cungMoc(qd.ky.hetHan, r.expiresAt) && qd.nguon === r.source;
  }
  // Đã thu hồi: không kỳ nào còn học được TẠI lúc thu hồi.
  return [h.traPhi, h.mienPhi].every((k) => !k || k.thuHoiLuc !== null || (r.revokedAt !== null && k.hetHan !== null && k.hetHan.getTime() <= r.revokedAt.getTime()));
}

/** Đọc hai kỳ của một dòng quyền. `doiCu` = suy từ cột hiệu lực (chưa tách, hoặc cột kỳ không còn đáng tin). */
export function docHaiKy(r: DongQuyenHaiKy): HaiKy & { doiCu: boolean } {
  const cot: HaiKy = {
    traPhi: kyTuCot(r.paidStartsAt, r.paidExpiresAt, r.paidAnchorDay, r.paidRevokedAt),
    mienPhi: kyTuCot(r.freeStartsAt, r.freeExpiresAt, r.freeAnchorDay, r.freeRevokedAt),
  };
  if ((cot.traPhi || cot.mienPhi) && khopHieuLuc(cot, r)) return { ...cot, doiCu: false };
  const mot: Ky = { batDau: r.startsAt, hetHan: r.expiresAt, anchorDay: r.anchorDay, thuHoiLuc: r.status === "REVOKED" ? (r.revokedAt ?? r.startsAt) : null };
  return { ...datKy({ traPhi: null, mienPhi: null }, r.source, mot), doiCu: true };
}

export const HAI_KY_RONG: HaiKy = { traPhi: null, mienPhi: null };

/** Tám cột ghi xuống DB. */
export function cotTuHaiKy(h: HaiKy): CotHaiKy {
  return {
    paidStartsAt: h.traPhi?.batDau ?? null,
    paidExpiresAt: h.traPhi?.hetHan ?? null,
    paidAnchorDay: h.traPhi?.anchorDay ?? null,
    paidRevokedAt: h.traPhi?.thuHoiLuc ?? null,
    freeStartsAt: h.mienPhi?.batDau ?? null,
    freeExpiresAt: h.mienPhi?.hetHan ?? null,
    freeAnchorDay: h.mienPhi?.anchorDay ?? null,
    freeRevokedAt: h.mienPhi?.thuHoiLuc ?? null,
  };
}

/** Giá trị hiệu lực sau một lượt CẤP (luôn có ít nhất kỳ vừa ghi). */
export function hieuLucSauCap(h: HaiKy): CotHieuLuc {
  const qd = kyQuyetDinh(h);
  if (!qd) throw new Error("[hai-ky] cấp quyền mà không có kỳ nào còn hiệu lực");
  return { status: "ACTIVE", source: qd.nguon, expiresAt: qd.ky.hetHan, anchorDay: qd.ky.anchorDay };
}

/** Giá trị hiệu lực sau một lượt THU HỒI: không còn kỳ nào học được tại `now` ⇒ `REVOKED` (giữ nguyên hạn/nguồn cũ làm lịch sử); còn ⇒ vẫn `ACTIVE` theo kỳ còn lại. */
export function hieuLucSauThuHoi(h: HaiKy, truoc: CotHieuLuc, now: Date): CotHieuLuc {
  if (!kyConHieuLuc(h.traPhi, now) && !kyConHieuLuc(h.mienPhi, now)) return { status: "REVOKED", source: truoc.source, expiresAt: truoc.expiresAt, anchorDay: truoc.anchorDay };
  return hieuLucSauCap(h);
}

/**
 * Tên của một lượt cấp (quyết định loại sự kiện + việc đi kèm). Trạng thái HIỆU LỰC trước đó đứng trước: chưa có dòng ⇒ tạo mới; quyền đã mất ⇒ MỞ LẠI (chuyển tiến độ, tiên quyết, bồi hoàn như cũ).
 * Đang học được: kỳ đích còn ⇒ gia hạn; kỳ đích chưa có / đã chết ⇒ MỞ THÊM một kỳ (tạo mới).
 */
export function hanhDongTheoKy(hieuLucTruoc: QuyenHienCo | null, kyDich: Ky | null, now: Date): HanhDongCap {
  if (!hieuLucTruoc) return "TAO_MOI";
  const t = trangThaiHieuLuc(hieuLucTruoc, now);
  if (t === "THU_HOI") return "MO_LAI_SAU_THU_HOI";
  if (t === "HET_HAN") return "MO_LAI_SAU_HET_HAN";
  return kyConHieuLuc(kyDich, now) ? "GIA_HAN" : "TAO_MOI";
}

// ───────── Quyền ĐÃ TRẢ TIỀN còn nằm trên dòng (cổng thu hồi quản trị, Owner 30/11/2026 «KC-1 mục 5») ─────────

/** Một sự kiện trong sổ quyền, đủ để biết dòng còn mang thời gian đã mua không. */
export type SuKienNguon = { kind: string; source: NguonKy | null };

const MO_LAI = new Set(["REOPENED_AFTER_EXPIRY", "REOPENED_AFTER_REVOKE"]);

/**
 * Dòng đời cũ mang nhãn MIỄN PHÍ nhưng bên trong có thời gian ĐÃ MUA (lỗi K1: mã trước KC-1 nối lượt mua vào quyền miễn phí và giữ nhãn cũ) — cột không nói được, chỉ sổ sự kiện nói.
 * `suKienMoiTruoc` = sự kiện của dòng, MỚI NHẤT TRƯỚC. Đi ngược: gặp lượt cấp từ MUA ⇒ có · gặp lượt thu hồi đã cắt phần mua (toàn bộ / trả phí) hoặc lượt MỞ LẠI (chuỗi cũ đã chết) ⇒ không.
 */
export function coThoiGianMuaAnTrongSo(suKienMoiTruoc: readonly SuKienNguon[]): boolean {
  for (const e of suKienMoiTruoc) {
    if (e.kind === "REVOKED") {
      if (e.source !== "FREE_GRANT") return false;
      continue;
    }
    if (e.source === "PURCHASE") return true;
    if (MO_LAI.has(e.kind)) return false;
  }
  return false;
}

/**
 * Dòng còn mang quyền ĐÃ TRẢ TIỀN chưa bị thu hồi? MỘT vị từ cho cổng ghi (lõi thu hồi, dưới khoá cặp) và cho màn quản trị.
 *  · có KỲ TRẢ PHÍ chưa thu hồi — KỂ CẢ đã hết hạn (cắt nó vẫn là ghi lên quyền đã mua) — gồm dòng đời cũ nguồn `PURCHASE`;
 *  · không có kỳ trả phí nào trên cột nhưng sổ cho thấy thời gian mua nằm lẫn trong kỳ đang mang nhãn miễn phí ⇒ cũng tính (chặt).
 * Kỳ trả phí ĐÃ thu hồi ⇒ false: không còn gì của phần mua để cắt.
 */
export function dongMangQuyenTraPhi(r: DongQuyenHaiKy, suKienMoiTruoc: readonly SuKienNguon[]): boolean {
  const { traPhi } = docHaiKy(r);
  if (traPhi) return traPhi.thuHoiLuc === null;
  return coThoiGianMuaAnTrongSo(suKienMoiTruoc);
}

// ───────── Cổng TRƯỚC KHI TRẢ TIỀN (tạo đơn · xem trước · danh sách mua được · kiểm tra checkout) ─────────

export const THONG_BAO_TRON_DOI_MIEN_PHI = "Học viên đang có quyền học miễn phí trọn đời khoá này — mua thêm không mang lại thêm quyền học nào nên không nhận thanh toán";

export type KetQuaXetMua =
  | {
      ok: true;
      loaiMua: "MUA" | "GIA_HAN";
      /** Hạn HIỆU LỰC nếu thanh toán ngay (null = trọn đời). */
      hetHanMoi: Date | null;
      /** Hạn của riêng KỲ TRẢ PHÍ nếu thanh toán ngay (null = trọn đời). */
      hetHanTraPhiMoi: Date | null;
      /** Kỳ miễn phí đang còn (giữ nguyên sau khi mua); null = không có. */
      kyMienPhi: { hetHan: Date | null } | null;
      /** Từng có kỳ trả phí đã hết hạn / bị thu hồi — lần này là MUA LẠI. */
      muaLai: boolean;
    }
  | { ok: false; ma: MaLoiCap; thongBao: string };

/**
 * «Có nhận tiền cho lượt mua này không, giá nào, mua xong hạn ra sao». CHỈ đứng TRƯỚC khi có tiền — lúc tiền đã về, `capQuyenHoc` xét ĐÚNG KỲ TRẢ PHÍ và không bao giờ từ chối vì kỳ miễn phí.
 *  · đang có quyền MIỄN PHÍ TRỌN ĐỜI ⇒ từ chối (khách sẽ trả tiền mà không thêm được ngày học nào);
 *  · còn lại: `quyetDinhCap(MUA)` trên KỲ TRẢ PHÍ — kỳ miễn phí không biến lần mua đầu thành «gia hạn» (giá bán + khuyến mãi của lần mua mới), không cộng hạn.
 */
export function xetMuaTruocKhiTraTien(input: { now: Date; quyen: DongQuyenHaiKy | null; ky: KyHan | null | undefined; choPhepGiaHan: boolean }): KetQuaXetMua {
  const h: HaiKy = input.quyen ? docHaiKy(input.quyen) : HAI_KY_RONG;
  const mienPhiCon = kyConHieuLuc(h.mienPhi, input.now) ? h.mienPhi : null;
  if (mienPhiCon && mienPhiCon.hetHan === null) return { ok: false, ma: "DA_TRON_DOI", thongBao: THONG_BAO_TRON_DOI_MIEN_PHI };
  const qd = quyetDinhCap({ now: input.now, loai: "MUA", quyen: kyNhuQuyen(h.traPhi), ky: input.ky, choPhepGiaHan: input.choPhepGiaHan });
  if (!qd.ok) return qd;
  const batDau = qd.hanhDong === "GIA_HAN" && h.traPhi ? h.traPhi.batDau : input.now;
  const sau = hieuLucSauCap(datKy(h, "PURCHASE", { batDau, hetHan: qd.hetHan, anchorDay: qd.anchorDay, thuHoiLuc: null }));
  return {
    ok: true,
    loaiMua: qd.hanhDong === "GIA_HAN" ? "GIA_HAN" : "MUA",
    hetHanMoi: sau.expiresAt,
    hetHanTraPhiMoi: qd.hetHan,
    kyMienPhi: mienPhiCon ? { hetHan: mienPhiCon.hetHan } : null,
    muaLai: !!h.traPhi && !kyConHieuLuc(h.traPhi, input.now),
  };
}

// ───────── Đọc theo NGUỒN (trần miễn phí, màn quản trị, báo cáo, app) ─────────

/** Dòng này TỪNG có kỳ miễn phí (kể cả đã hết / bị thu hồi) — trần «số khoá miễn phí một học viên được tự nhận». */
export const tungCoKyMienPhi = (r: DongQuyenHaiKy): boolean => docHaiKy(r).mienPhi !== null;
export const tungCoKyTraPhi = (r: DongQuyenHaiKy): boolean => docHaiKy(r).traPhi !== null;

/** Kỳ miễn phí ĐANG chiếm chỗ — vẫn tính dù học viên đã mua thêm khoá đó. */
export const kyMienPhiDangHieuLuc = (r: DongQuyenHaiKy, now: Date): Ky | null => {
  const k = docHaiKy(r).mienPhi;
  return r.status === "ACTIVE" && kyConHieuLuc(k, now) ? k : null;
};
export const kyTraPhiDangHieuLuc = (r: DongQuyenHaiKy, now: Date): Ky | null => {
  const k = docHaiKy(r).traPhi;
  return r.status === "ACTIVE" && kyConHieuLuc(k, now) ? k : null;
};

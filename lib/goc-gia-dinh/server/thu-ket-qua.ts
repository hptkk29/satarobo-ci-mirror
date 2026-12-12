/**
 * LÕI GỬI THƯ KẾT QUẢ THẬT (E01 DISC · E02 Sức khỏe · E03 Tủ sách) — FA2 W2. THUẦN: mọi thứ ngoài (khoá lượt, nhà cung cấp, phiên, xác minh email) đi vào qua cổng tiêm ⇒ test từ điểm kích hoạt thật không cần DB/mạng.
 * Cổng thật nằm ở `thu-ket-qua-that.ts` (server-only).
 *
 * Luật (chỉ thị Owner 03/12 §5 + quyết định Coordinator):
 *  1. Thư có KẾT QUẢ CỦA TRẺ chỉ đi khi phiên là PH (đã đổi mật khẩu khởi tạo) ∧ `User.emailVerified` khớp ĐÚNG email đích (`chonBienTheKetQua`). Mọi lỗi/thiếu ⇒ KHÔNG kết quả (fail-closed); nơi gọi gửi thư LIÊN KẾT như cũ.
 *     Phản hồi API của hai nhánh GIỐNG HỆT nhau — người ngoài không dò được «email này có tài khoản đã xác minh».
 *  2. IDEMPOTENT theo LƯỢT: khoá = băm(loại · người · email · nội dung lượt). Giành khoá NGUYÊN TỬ (hàng `IdempotencyKey` UNIQUE) trước khi chạm nhà cung cấp; lỗi ⇒ nhả khoá để PH bấm lại.
 *     Reload / bấm đúp / hai tab ⇒ đúng MỘT thư. Giới hạn nói thật: lượt Sức khỏe không có id phía máy chủ nên «cùng lượt» = cùng người + cùng email + cùng đáp án.
 *  3. KHÔNG kết quả của trẻ, KHÔNG mật khẩu, KHÔNG token trong `EmailLog`: bản LƯU là mẫu TĨNH theo loại (`mauLogKetQua`) — cả tiêu đề (tiêu đề E02 cờ đỏ tự nó là suy luận sức khỏe).
 *  4. Lỗi nhà cung cấp: chỉ lỗi TẠM THỜI mới thử lại (tối đa `TOI_DA_LAN_GUI` lần, cùng khoá nhà cung cấp trong MỘT lượt gọi ⇒ lần trước đã đi thì không gửi đôi); lỗi vĩnh viễn/chưa cấu hình ⇒ dừng. Dấu vết CHỈ có mã, không địa chỉ.
 */
import { createHash } from "node:crypto";
import type { MauEmail } from "@/lib/email/mau-goc-gia-dinh";
import type { TaiKhoanEmail } from "@/lib/email/mau-goc-gia-dinh";

export type LoaiThuKetQua = "E01" | "E02" | "E03" | "E05";

/** Nhãn nhìn thấy trong nhật ký thư (admin): TĨNH, không mang dữ liệu của lượt. */
const NHAN_LOG: Record<LoaiThuKetQua, string> = {
  E01: "Thư kết quả Robot tính cách (E01)",
  E02: "Thư kết quả Sức khỏe (E02)",
  E03: "Thư bộ tài liệu Tủ sách theo lớp (E03)",
  E05: "Thư xác nhận buổi trải nghiệm (E05)",
};
export const NGU_CANH_THU_KET_QUA: Record<LoaiThuKetQua, string> = { E01: "GGD_KQ_DISC", E02: "GGD_KQ_SUC_KHOE", E03: "GGD_KQ_TU_SACH", E05: "GGD_TRAI_NGHIEM" };
export const TOI_DA_LAN_GUI = 3;
const CHO_RETRY_MS = [250, 800] as const;

/** Khoá lượt (không PII — băm một chiều). `thanhPhan` đã chuẩn hoá bởi nơi gọi (email chữ thường, JSON đã sắp khoá). */
export function khoaLuotThuKetQua(loai: LoaiThuKetQua, ...thanhPhan: readonly string[]): string {
  return createHash("sha256")
    .update(["ggd-kq-v1", loai, ...thanhPhan].join("\u0000"))
    .digest("hex")
    .slice(0, 40);
}

/** JSON có khoá sắp xếp (đáp án cùng nội dung ⇒ cùng khoá dù thứ tự khoá khác). */
export function jsonDaSapKhoa(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(jsonDaSapKhoa).join(",")}]`;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${jsonDaSapKhoa(o[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(v) ?? "null";
}

/** Bản LƯU nhật ký cho thư kết quả: không một chữ nào của lượt (kể cả tiêu đề thật). */
export function mauLogKetQua(loai: LoaiThuKetQua): { tieuDe: string; preheader: string; html: string; text: string } {
  const chu = `[${NHAN_LOG[loai]} — nội dung đã được che khỏi nhật ký vì có thể chứa dữ liệu của trẻ hoặc thông tin đăng nhập.]`;
  return { tieuDe: NHAN_LOG[loai], preheader: "", html: `<p>${chu}</p>`, text: chu };
}

/** Lỗi nhà cung cấp có đáng thử lại không. Quota ngày/tháng, địa chỉ sai, thiếu khoá ⇒ KHÔNG. */
export function laLoiTamThoi(loi: string): boolean {
  if (/quota_exceeded|validation_error|invalid_|missing_|not_found|forbidden|unauthori[sz]ed|không khả dụng|API key/i.test(loi)) return false;
  return /rate_limit_exceeded|application_error|internal_server_error|concurrent_idempotent_requests|ECONNRESET|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|ECONNREFUSED|fetch failed|network|timed? ?out|socket hang up|\b(429|500|502|503|504)\b/i.test(loi);
}

export type GuiMotLan = (e: {
  to: string;
  mau: { tieuDe: string; text: string; html: string };
  /** Bản lưu nhật ký. Cổng thật phải đưa vào `EmailLog` bằng ĐÚNG giá trị này (cả tiêu đề). */
  mauLog: { tieuDe: string; text: string; html: string };
  context: { type: string; id: string };
  idempotencyKey: string;
}) => Promise<{ ok: true } | { ok: false; lyDo: "CHUA_CAU_HINH" | "NHA_CUNG_CAP"; tamThoi: boolean }>;

export type KhoaLuot = {
  /** NGUYÊN TỬ. `MOI` = lượt này thắng; `DA_GUI` = đã gửi xong từ trước; `DANG_GUI` = lượt khác đang giữ. */
  giu: (khoa: string, now: Date) => Promise<"MOI" | "DA_GUI" | "DANG_GUI">;
  nhaRa: (khoa: string) => Promise<void>;
  danhDauDaGui: (khoa: string) => Promise<void>;
};

export type KetQuaGuiThuKetQua =
  | { ok: true; trungLan: boolean }
  | { ok: false; loi: "DANG_GUI" | "CHUA_GUI_DUOC"; coTheGuiLai: boolean; lyDo?: "CHUA_CAU_HINH" | "NHA_CUNG_CAP" };

const nghiThat = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Gửi một thư có thử lại. Dùng chung cho E01 (qua `thanhCongGuiThu`) và E02/E03 (qua `guiThuKetQua`). */
export async function guiCoThuLai(
  gui: GuiMotLan,
  e: Parameters<GuiMotLan>[0],
  nghi: (ms: number) => Promise<void> = nghiThat,
): Promise<{ ok: true } | { ok: false; lyDo: "CHUA_CAU_HINH" | "NHA_CUNG_CAP" }> {
  let cuoi: { lyDo: "CHUA_CAU_HINH" | "NHA_CUNG_CAP" } = { lyDo: "NHA_CUNG_CAP" };
  for (let lan = 0; lan < TOI_DA_LAN_GUI; lan++) {
    if (lan > 0) await nghi(CHO_RETRY_MS[Math.min(lan - 1, CHO_RETRY_MS.length - 1)]!);
    let r: Awaited<ReturnType<GuiMotLan>>;
    try {
      r = await gui(e);
    } catch {
      r = { ok: false, lyDo: "NHA_CUNG_CAP", tamThoi: true };
    }
    if (r.ok) return { ok: true };
    cuoi = { lyDo: r.lyDo };
    if (r.lyDo === "CHUA_CAU_HINH" || !r.tamThoi) break;
  }
  return { ok: false, lyDo: cuoi.lyDo };
}

/**
 * Gửi MỘT thư kết quả, idempotent. `mau` là thư đầy đủ (có thể chứa dữ liệu trẻ/mật khẩu); nhật ký chỉ nhận `mauLogKetQua`.
 * `runId` ngẫu nhiên MỖI lượt gọi: các lần thử lại trong cùng lượt dùng chung khoá nhà cung cấp; lượt gọi sau (PH bấm lại sau lỗi) có khoá khác, không nhận lại kết quả lỗi cũ.
 */
export async function guiThuKetQua(p: {
  loai: LoaiThuKetQua;
  to: string;
  khoa: string;
  mau: MauEmail;
  gui: GuiMotLan;
  khoaLuot: KhoaLuot;
  now: Date;
  runId: string;
  nghi?: (ms: number) => Promise<void>;
}): Promise<KetQuaGuiThuKetQua> {
  let giu: Awaited<ReturnType<KhoaLuot["giu"]>>;
  try {
    giu = await p.khoaLuot.giu(p.khoa, p.now);
  } catch {
    return { ok: false, loi: "CHUA_GUI_DUOC", coTheGuiLai: true }; // hạ tầng khoá lỗi ⇒ fail-closed, KHÔNG gửi không khoá
  }
  if (giu === "DA_GUI") return { ok: true, trungLan: true };
  if (giu === "DANG_GUI") return { ok: false, loi: "DANG_GUI", coTheGuiLai: true };

  const r = await guiCoThuLai(
    p.gui,
    {
      to: p.to,
      mau: { tieuDe: p.mau.tieuDe, text: p.mau.text, html: p.mau.html },
      mauLog: mauLogKetQua(p.loai),
      context: { type: NGU_CANH_THU_KET_QUA[p.loai], id: p.khoa },
      idempotencyKey: `ggd-kq:${p.khoa}:${p.runId}`,
    },
    p.nghi,
  );
  if (!r.ok) {
    await p.khoaLuot.nhaRa(p.khoa).catch(() => undefined);
    return { ok: false, loi: "CHUA_GUI_DUOC", coTheGuiLai: true, lyDo: r.lyDo };
  }
  // Nhà cung cấp đã nhận: ghi dấu lỗi cũng không làm thư đã đi thành «lỗi» (khoá vẫn đang giữ ⇒ không gửi đôi trong khoảng quá hạn).
  await p.khoaLuot.danhDauDaGui(p.khoa).catch(() => undefined);
  return { ok: true, trungLan: false };
}

/** Bọc cổng `GuiMotLan` thành `CongGuiThu` của `guiHoSo` (E01): bản lưu nhật ký luôn là mẫu TĨNH, có thử lại. */
export function thanhCongGuiThuE01(gui: GuiMotLan, nghi?: (ms: number) => Promise<void>) {
  return async (e: { to: string; mau: { tieuDe: string; text: string; html: string }; context: { type: string; id: string }; idempotencyKey?: string }): Promise<{ ok: true } | { ok: false; lyDo: "CHUA_CAU_HINH" | "NHA_CUNG_CAP" }> =>
    guiCoThuLai(gui, { to: e.to, mau: e.mau, mauLog: mauLogKetQua("E01"), context: e.context, idempotencyKey: e.idempotencyKey ?? `ggd-kq:${e.context.id}` }, nghi);
}

// ── chọn biến thể (có kết quả của trẻ hay chỉ liên kết) ────────────────────────────────────

export type LyDoKhongKetQua = "khong-phien" | "khong-phai-ph" | "phai-doi-mat-khau" | "email-chua-xac-minh" | "loi-ha-tang";
export type BienTheThu = { ketQua: true; userId: string; taiKhoan: TaiKhoanEmail } | { ketQua: false; lyDo: LyDoKhongKetQua };

/**
 * Điểm DUY NHẤT quyết «thư có dữ liệu của trẻ không». Thứ tự: có phiên → vai PH → không còn bị buộc đổi mật khẩu khởi tạo → email đích ĐÃ XÁC MINH của đúng tài khoản này.
 * Biến thể tài khoản: PH đã đăng nhập ⇒ luôn `da-co` (KHÔNG BAO GIỜ `moi`: thư kết quả không bao giờ mang mật khẩu). Chữ ký `chonTaiKhoanEmail` của W1 thay vào `taiKhoanChoThuKetQua` khi có.
 */
export async function chonBienTheKetQua(p: {
  emailDich: string;
  phien: () => Promise<{ userId: string; vaiTro: string } | null>;
  phaiDoiMatKhau: (userId: string) => Promise<boolean>;
  emailDaXacMinh: (userId: string, email: string) => Promise<boolean>;
}): Promise<BienTheThu> {
  try {
    const ph = await p.phien();
    if (!ph) return { ketQua: false, lyDo: "khong-phien" };
    if (ph.vaiTro !== "PARENT") return { ketQua: false, lyDo: "khong-phai-ph" };
    if (await p.phaiDoiMatKhau(ph.userId)) return { ketQua: false, lyDo: "phai-doi-mat-khau" };
    if (!(await p.emailDaXacMinh(ph.userId, p.emailDich))) return { ketQua: false, lyDo: "email-chua-xac-minh" };
    return { ketQua: true, userId: ph.userId, taiKhoan: taiKhoanChoThuKetQua() };
  } catch {
    return { ketQua: false, lyDo: "loi-ha-tang" };
  }
}

/** Biến thể tài khoản của thư kết quả. Tạm thời cố định `da-co` (cùng chữ ký đầu ra với `chonTaiKhoanEmail` của W1: `da-co` | `khong`, không bao giờ `moi`). */
export function taiKhoanChoThuKetQua(): Extract<TaiKhoanEmail, { loai: "da-co" }> {
  return { loai: "da-co" };
}

/** Ngày hôm nay theo giờ Việt Nam (`YYYY-MM-DD`) — máy chủ truyền cho hàm dựng thuần của E02. */
export function homNayVn(now: Date): string {
  return new Date(now.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);
}

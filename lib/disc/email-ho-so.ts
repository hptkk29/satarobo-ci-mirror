/**
 * Gửi HỒ SƠ DISC qua email bằng LIÊN KẾT BẢO MẬT (Progressive Lead Capture, quyết định D1) — phần THUẦN, mọi thứ ngoài đi qua cổng tiêm vào.
 *
 * MỘT thư. Thân thư KHÔNG có tên/điểm/năm sinh/lớp của trẻ — chỉ lời chào chung + nút mở hồ sơ. Liên kết `…/disc/xem#<token>` (token ở FRAGMENT — không bao giờ tới máy chủ qua đường dẫn) là bí mật mang (bearer):
 *   · token `v2.<submissionId>.<ngẫu nhiên 192 bit>`; chỉ lưu HASH (miền băm riêng `disc-ho-so-v2:` ⇒ token xác minh cũ `v1.` không mở được hồ sơ),
 *     HẠN nằm ở cột `emailVerifyExpiresAt` (không vượt `retainUntil` của bài), gắn `submissionId` (tra theo khoá chính, so hash bằng `safeEqual`);
 *   · KHÔNG đòi OTP/mã nhận/năm sinh. MỞ liên kết = người nhận kiểm soát hộp thư ⇒ ghi `emailVerifiedAt` (CAS idempotent) nhưng KHÔNG đốt token:
 *     trình quét thư (Gmail/Outlook SafeLinks) mở trước bằng GET, token một lần sẽ làm người thật nhận «liên kết hết hạn».
 *     ⚠️ Hệ quả nói thật: bot mở liên kết cũng làm `emailVerifiedAt` có giá trị — nó chỉ chứng minh «ai đó có liên kết», không chứng minh người.
 *
 * Trạng thái nói thật (`DiscEmailStatus` tái dùng, không thêm enum):
 *   `QUEUED` = ĐANG GỬI (đã giành lượt, chưa có kết quả nhà cung cấp; quá `HAN_GIU_LUOT_PHUT` ⇒ coi là kẹt, lượt khác được giành lại);
 *   `SENT` CHỈ khi nhà cung cấp trả thành công; `FAILED` khi lỗi (kết quả bài KHÔNG mất; gửi lại/sửa email được).
 *
 * Vì sao GỬI ĐỒNG BỘ qua cổng `guiThu` mà không xếp `EmailQueue`: `enqueueEmail` lưu `bodyHtml` nguyên văn và `sendEmail` ghi `EmailLog` (màn admin) — liên kết
 * bearer nằm plaintext trong DB làm «chỉ lưu hash» vô nghĩa. Cổng thật (`email-ho-so-prisma.ts`) ghi EmailLog bằng bản ĐÃ CHE liên kết.
 *
 * CAS chống gửi trùng: chỉ MỘT lượt thắng phép giành `QUEUED`; lượt khác nhận `DANG_GUI` (không gửi). Gửi lại cùng địa chỉ ngay sau khi vừa `SENT` (< `COOLDOWN_GUI_LAI_GIAY`)
 * trả `DA_GUI` idempotent, không thêm thư. Hai trần chống lạm dụng (theo địa chỉ băm · theo bài) hỏi SAU khi thắng CAS và hoàn tác trạng thái nếu vượt.
 */
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { safeEqual } from "@/lib/security/safe-equal";
import { khoaDiaChiEmail } from "./email";

export const HAN_LIEN_KET_HO_SO_NGAY = 14;
export const HAN_GIU_LUOT_PHUT = 2;
export const COOLDOWN_GUI_LAI_GIAY = 60;
/** Trần theo địa chỉ (mọi bài cộng lại) · theo bài, mỗi ngày. Hằng cố định — thêm tham số vận hành = sửa registry (ngoài phạm vi). */
export const TRAN_HO_SO_MOI_DIA_CHI_MOI_NGAY = 3;
export const TRAN_HO_SO_MOI_BAI_MOI_NGAY = 5;
export const NGU_CANH_HO_SO = "DISC_PROFILE_LINK";

export const emailSchema = z.string().trim().toLowerCase().min(5).max(254).email();

// ── token ────────────────────────────────────────────────────────────────────

const TIEN_TO = "v2";
export const bamTokenHoSo = (token: string) => createHash("sha256").update(`disc-ho-so-v2:${token}`).digest("hex");

export function taoTokenHoSo(submissionId: string, ngauNhien: () => string = () => randomBytes(24).toString("base64url")) {
  const token = `${TIEN_TO}.${submissionId}.${ngauNhien()}`;
  return { token, hash: bamTokenHoSo(token) };
}

export function phanTichTokenHoSo(token: unknown): { submissionId: string; hash: string } | null {
  if (typeof token !== "string" || token.length < 20 || token.length > 200) return null;
  const p = token.split(".");
  if (p.length !== 3 || p[0] !== TIEN_TO) return null;
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(p[1]!) || !/^[A-Za-z0-9_-]{16,}$/.test(p[2]!)) return null;
  return { submissionId: p[1]!, hash: bamTokenHoSo(token) };
}

/** Hạn liên kết = sớm hơn của (now + 14 ngày) và `retainUntil` của bài. */
export function hanLienKet(now: Date, retainUntil: Date): Date {
  return new Date(Math.min(now.getTime() + HAN_LIEN_KET_HO_SO_NGAY * 86_400_000, retainUntil.getTime()));
}

// ── cổng ─────────────────────────────────────────────────────────────────────

export type TrangThaiEmailBai = "NONE" | "VERIFICATION_REQUIRED" | "QUEUED" | "SENT" | "FAILED";

export type BaiGuiHoSo = {
  id: string;
  emailTo: string | null;
  emailStatus: TrangThaiEmailBai;
  emailVerifiedAt: Date | null;
  emailVerifyTokenHash: string | null;
  emailVerifyExpiresAt: Date | null;
  claimStatus: "PENDING_CLAIM" | "CLAIMED" | "EXPIRED" | "REVOKED";
  deletedAt: Date | null;
  retainUntil: Date;
  /** `updatedAt` — làm đồng hồ cho «hợp đồng giữ lượt» và cooldown gửi lại (không cần cột mới). */
  capNhatLuc: Date;
};

export type TrangThaiTruoc = Pick<BaiGuiHoSo, "emailTo" | "emailStatus" | "emailVerifiedAt" | "emailVerifyTokenHash" | "emailVerifyExpiresAt">;

export type HoSoStore = {
  layBai: (id: string) => Promise<BaiGuiHoSo | null>;
  /**
   * CAS giành lượt gửi: chỉ thắng khi bài còn sống (chưa xoá · PENDING_CLAIM · retainUntil > now) VÀ trạng thái KHÔNG ĐỔI kể từ lúc đọc (`emailStatus` + `updatedAt` == `truoc`) VÀ
   * (`emailStatus ≠ QUEUED` HOẶC lượt giữ đã quá hạn `capNhatTruoc`).
   * Ghi `emailTo`, `QUEUED`, hash + hạn token mới; `xoaXacMinh` ⇒ đặt `emailVerifiedAt = null` (đổi địa chỉ). true = lượt này thắng.
   */
  gianhLuot: (p: {
    id: string;
    email: string;
    tokenHash: string;
    hetHan: Date;
    now: Date;
    capNhatTruoc: Date;
    xoaXacMinh: boolean;
    /** SNAPSHOT lượt này đã ĐỌC (`layBai`): điều kiện của phép ghi gồm cả hai ⇒ lượt đọc cũ không thắng sau khi lượt khác đã ghi xong (SENT/FAILED/mở liên kết đều đổi `updatedAt`). */
    truoc: { emailStatus: TrangThaiEmailBai; capNhatLuc: Date };
  }) => Promise<boolean>;
  /** CAS theo token: `QUEUED ∧ hash khớp` ⇒ `SENT`. true = đổi được. */
  danhDauDaGui: (id: string, tokenHash: string) => Promise<boolean>;
  /** CAS theo token: `QUEUED ∧ hash khớp` ⇒ `FAILED` và GỠ token (liên kết chưa tới ai). */
  danhDauLoi: (id: string, tokenHash: string) => Promise<boolean>;
  /** CAS theo token: khôi phục trạng thái trước (khi vượt trần, hoặc gửi lại lỗi mà bản gửi trước còn hiệu lực). */
  hoanTac: (id: string, tokenHash: string, truoc: TrangThaiTruoc) => Promise<boolean>;
};

export type GioiHanHoSo = {
  /** Khoá nhận vào đã BĂM — không đưa email thô vào bộ đếm. true = còn hạn mức. */
  theoDiaChi: (khoaDiaChi: string) => Promise<boolean>;
  theoBai: (submissionId: string) => Promise<boolean>;
};

export type MauThuHoSo = { tieuDe: string; preheader: string; html: string; text: string };

export type LyDoGuiLoi = "CHUA_CAU_HINH" | "NHA_CUNG_CAP";
export type CongGuiThu = (e: {
  to: string;
  mau: MauThuHoSo;
  /** Bản LƯU log: liên kết đã che. Bản gửi thật dùng `mau`. */
  mauLog: MauThuHoSo;
  context: { type: string; id: string };
  /** Tuỳ chọn: chỉ đặt khi khoá duy nhất cho MỖI lượt (E01 dùng hash token mới); đừng đặt khoá theo thời gian — lượt lỗi sẽ bị nhận lại kết quả lỗi cũ. */
  idempotencyKey?: string;
}) => Promise<{ ok: true } | { ok: false; lyDo: LyDoGuiLoi }>;

export const CHE_LIEN_KET = "[liên kết bảo mật — đã che khỏi nhật ký]";

// ── gửi ──────────────────────────────────────────────────────────────────────

export type LoiGuiHoSo = "EMAIL_KHONG_HOP_LE" | "KHONG_TIM_THAY_BAI" | "THIEU_GOC" | "CHUA_BAT_GUI" | "DANG_GUI" | "QUA_HAN_MUC" | "CHUA_GUI_DUOC";
export type KetQuaGuiHoSo =
  | { ok: true; trangThai: "DA_GUI"; /** true = không gửi thêm (vừa gửi cho đúng địa chỉ này) */ trungLan: boolean }
  | { ok: false; loi: LoiGuiHoSo; /** có nên cho PH bấm gửi lại / sửa email */ coTheGuiLai: boolean; lyDo?: LyDoGuiLoi };

const truocTu = (b: BaiGuiHoSo): TrangThaiTruoc => ({
  emailTo: b.emailTo,
  // Lượt giữ cũ bị kẹt ở QUEUED (tiến trình chết giữa chừng) ⇒ không biết thư có đi không: khôi phục về FAILED, không về QUEUED.
  emailStatus: b.emailStatus === "QUEUED" ? "FAILED" : b.emailStatus,
  emailVerifiedAt: b.emailVerifiedAt,
  emailVerifyTokenHash: b.emailVerifyTokenHash,
  emailVerifyExpiresAt: b.emailVerifyExpiresAt,
});

export async function guiHoSo(p: {
  submissionId: string;
  email: unknown;
  goc: string | null;
  now: Date;
  store: HoSoStore;
  gioiHan: GioiHanHoSo;
  guiThu: CongGuiThu;
  /**
   * Cổng «được phép gửi thư thật» (cấu hình nhà cung cấp + allowlist ở TEST — `email-cho-phep-gui.ts`). BẮT BUỘC (không mặc định): hỏi TRƯỚC khi chạm DB/giành lượt/tiêu hạn mức,
   * để PH nhận lời nói thật «chưa thể gửi lúc này» và KHÔNG bao giờ thấy «đã gửi».
   */
  choPhep: (emailDaChuanHoa: string) => { ok: boolean };
  /** Dựng thư từ liên kết + hạn. Ném (vd. gốc không phải https) ⇒ KHÔNG gửi, trả THIEU_GOC. */
  dungMau: (p: { link: string; hetHan: Date }) => MauThuHoSo;
  ngauNhien?: () => string;
}): Promise<KetQuaGuiHoSo> {
  const e = emailSchema.safeParse(p.email);
  if (!e.success) return { ok: false, loi: "EMAIL_KHONG_HOP_LE", coTheGuiLai: true };
  const email = e.data;
  if (!p.goc) return { ok: false, loi: "THIEU_GOC", coTheGuiLai: true };
  if (!p.choPhep(email).ok) return { ok: false, loi: "CHUA_BAT_GUI", coTheGuiLai: false };

  const bai = await p.store.layBai(p.submissionId);
  if (!bai || bai.deletedAt || bai.claimStatus !== "PENDING_CLAIM" || bai.retainUntil.getTime() <= p.now.getTime()) {
    return { ok: false, loi: "KHONG_TIM_THAY_BAI", coTheGuiLai: false };
  }

  // Bấm đúp / gửi lại ngay sau khi VỪA gửi xong cho đúng địa chỉ này ⇒ idempotent, KHÔNG thêm thư.
  const vuaGui = bai.emailStatus === "SENT" && bai.emailTo === email && p.now.getTime() - bai.capNhatLuc.getTime() < COOLDOWN_GUI_LAI_GIAY * 1000;
  if (vuaGui) return { ok: true, trangThai: "DA_GUI", trungLan: true };

  const t = taoTokenHoSo(bai.id, p.ngauNhien);
  const hetHan = hanLienKet(p.now, bai.retainUntil);
  // Dựng thư TRƯỚC khi giành lượt: gốc URL hỏng ⇒ không đụng trạng thái bài, không tiêu hạn mức.
  // Token ở FRAGMENT (`#`): trình duyệt KHÔNG gửi phần sau `#` lên máy chủ ⇒ không vào access log của proxy/Caddy, URL Sentry phía máy chủ, Referer. Trang `/disc/xem` đọc `location.hash`.
  const link = `${p.goc}/disc/xem#${t.token}`;
  let mau: MauThuHoSo;
  try {
    mau = p.dungMau({ link, hetHan });
  } catch {
    return { ok: false, loi: "THIEU_GOC", coTheGuiLai: true };
  }
  const truoc = truocTu(bai);
  const capNhatTruoc = new Date(p.now.getTime() - HAN_GIU_LUOT_PHUT * 60_000);
  // Lượt giữ còn hạn ⇒ không cần chạm DB (kết quả như nhau).
  if (bai.emailStatus === "QUEUED" && bai.capNhatLuc.getTime() >= capNhatTruoc.getTime()) return { ok: false, loi: "DANG_GUI", coTheGuiLai: true };
  const thang = await p.store.gianhLuot({
    id: bai.id,
    email,
    tokenHash: t.hash,
    hetHan,
    now: p.now,
    capNhatTruoc,
    xoaXacMinh: bai.emailTo !== email,
    truoc: { emailStatus: bai.emailStatus, capNhatLuc: bai.capNhatLuc },
  });
  if (!thang) return { ok: false, loi: "DANG_GUI", coTheGuiLai: true };

  // Trần hỏi SAU khi thắng CAS: bấm đúp/đua không tiêu hạn mức hai lần; vượt ⇒ trả trạng thái cũ.
  let duocGui: boolean;
  try {
    duocGui = (await p.gioiHan.theoBai(bai.id)) && (await p.gioiHan.theoDiaChi(khoaDiaChiEmail(email)));
  } catch {
    duocGui = false; // hạ tầng giới hạn lỗi ⇒ fail-closed
  }
  if (!duocGui) {
    await p.store.hoanTac(bai.id, t.hash, truoc);
    return { ok: false, loi: "QUA_HAN_MUC", coTheGuiLai: false };
  }

  const mauLog: MauThuHoSo = { ...mau, html: mau.html.split(link).join(CHE_LIEN_KET), text: mau.text.split(link).join(CHE_LIEN_KET) };
  let r: Awaited<ReturnType<CongGuiThu>>;
  try {
    r = await p.guiThu({ to: email, mau, mauLog, context: { type: NGU_CANH_HO_SO, id: bai.id }, idempotencyKey: `disc-ho-so:${bai.id}:${t.hash.slice(0, 32)}` });
  } catch {
    r = { ok: false, lyDo: "NHA_CUNG_CAP" };
  }

  if (!r.ok) {
    // Bản gửi trước còn sống (đã SENT, token còn hạn) ⇒ khôi phục để liên kết cũ vẫn mở được; nếu không thì FAILED.
    const truocConSong = truoc.emailStatus === "SENT" && !!truoc.emailVerifyTokenHash && !!truoc.emailVerifyExpiresAt && truoc.emailVerifyExpiresAt.getTime() > p.now.getTime();
    if (truocConSong) await p.store.hoanTac(bai.id, t.hash, truoc);
    else await p.store.danhDauLoi(bai.id, t.hash);
    return { ok: false, loi: "CHUA_GUI_DUOC", coTheGuiLai: true, lyDo: r.lyDo };
  }
  // Nhà cung cấp đã nhận: dù CAS ghi nhận thất bại (cực hiếm), thư ĐÃ đi — nói thật là đã gửi.
  await p.store.danhDauDaGui(bai.id, t.hash);
  return { ok: true, trangThai: "DA_GUI", trungLan: false };
}

// ── mở hồ sơ ─────────────────────────────────────────────────────────────────

export type BaiMoHoSo<S> = {
  id: string;
  emailStatus: TrangThaiEmailBai;
  emailVerifiedAt: Date | null;
  emailVerifyTokenHash: string | null;
  emailVerifyExpiresAt: Date | null;
  claimStatus: BaiGuiHoSo["claimStatus"];
  deletedAt: Date | null;
  retainUntil: Date;
  /** Phần dữ liệu để dựng hồ sơ (do cổng quyết định kiểu). */
  duLieu: S;
};

export type MoHoSoStore<S> = {
  layBaiDeMo: (id: string) => Promise<BaiMoHoSo<S> | null>;
  /** CAS idempotent: `emailVerifiedAt = now` CHỈ khi đang null. Không đổi token, không đổi trạng thái. */
  ghiDaXacMinh: (id: string, now: Date) => Promise<void>;
};

/** Một lỗi cho MỌI nguyên nhân (token lạ · sai hash · hết hạn · chưa gửi · bài bị xoá/đã nhận) — không thành oracle. */
export type KetQuaMoHoSo<S> = { ok: true; submissionId: string; duLieu: S } | { ok: false; loi: "LIEN_KET_KHONG_DUNG_DUOC" };
const TU_CHOI = { ok: false, loi: "LIEN_KET_KHONG_DUNG_DUOC" } as const;

export async function moHoSo<S>(p: { token: unknown; now: Date; store: MoHoSoStore<S> }): Promise<KetQuaMoHoSo<S>> {
  const t = phanTichTokenHoSo(p.token);
  if (!t) return TU_CHOI;
  const bai = await p.store.layBaiDeMo(t.submissionId);
  if (!bai || !bai.emailVerifyTokenHash || !bai.emailVerifyExpiresAt) return TU_CHOI;
  // Hash do nơi gọi tra theo PK (cột không có chỉ mục theo hash) ⇒ so hằng thời gian ở đây.
  if (!safeEqual(bai.emailVerifyTokenHash, t.hash)) return TU_CHOI;
  // `QUEUED` được chấp nhận: thư có thể đã tới người nhận trong lúc ghi `SENT` chưa xong. `FAILED`/`NONE`/`VERIFICATION_REQUIRED` thì liên kết chưa từng được gửi.
  if (bai.emailStatus !== "SENT" && bai.emailStatus !== "QUEUED") return TU_CHOI;
  if (bai.emailVerifyExpiresAt.getTime() <= p.now.getTime() || bai.retainUntil.getTime() <= p.now.getTime()) return TU_CHOI;
  // Giống F-11 của bearer tải báo cáo: bài đã được NHẬN vào tài khoản thì bearer cũ không còn là cách đọc (đọc ở cổng phụ huynh).
  if (bai.deletedAt || bai.claimStatus !== "PENDING_CLAIM") return TU_CHOI;
  if (!bai.emailVerifiedAt) {
    try {
      await p.store.ghiDaXacMinh(bai.id, p.now);
    } catch {
      /* không chặn việc xem hồ sơ: người nhận đã chứng minh có liên kết */
    }
  }
  return { ok: true, submissionId: bai.id, duLieu: bai.duLieu };
}

// ── xác định ĐÚNG LƯỢT làm bài (chống gửi nhầm hồ sơ khi mở nhiều tab) ──────────────────────────────────────────────────────────────────────────────────

/** Khoá lượt do client sinh ở `/api/disc/luu` (22–128 ký tự `[A-Za-z0-9_-]`). Hỏng hình dạng ⇒ null. */
export const khoaLuotSchema = z.string().min(22).max(128).regex(/^[A-Za-z0-9_-]+$/);

export type KetQuaXacDinhLuot = { ok: true; submissionId: string } | { ok: false; loi: "PHIEN_KHONG_HOP_LE" | "LUOT_KHONG_KHOP" };

/**
 * Cookie `sr_disc_hs` là MỘT cookie cho cả trình duyệt: tab B làm xong sau sẽ GHI ĐÈ cookie của tab A ⇒ gửi hồ sơ theo cookie ở tab A sẽ gửi nhầm bài B tới email gõ ở tab A.
 * Nên bài được chọn bằng KHOÁ LƯỢT (`idempotencyKey` của đúng lượt, chỉ tab đó biết, UNIQUE trong DB), còn cookie chỉ làm chứng «cùng trình duyệt»:
 *   - `sr_disc_hs` trỏ ĐÚNG bài này (lượt mới nhất của trình duyệt), HOẶC
 *   - `sr_disc_tt` (lead của phiên, cả hai tab dùng chung) trỏ ĐÚNG lead mà bài này đã nối ⇒ tab A vẫn gửi được bài A dù cookie `hs` đã bị tab B đè.
 * Chỉ biết khoá mà không có cookie hợp lệ của trình duyệt ⇒ KHÔNG gửi; có cookie mà khoá không phải của phiên này (hoặc không có bài) ⇒ `LUOT_KHONG_KHOP`, cùng một mã cho cả hai (không oracle).
 * Không cookie nào hợp lệ (hết hạn/thiếu) ⇒ `PHIEN_KHONG_HOP_LE`.
 */
export function xacDinhLuot(p: { bai: { id: string; leadId: string | null } | null; cookieBaiId: string | null; cookieLeadId: string | null }): KetQuaXacDinhLuot {
  if (!p.cookieBaiId && !p.cookieLeadId) return { ok: false, loi: "PHIEN_KHONG_HOP_LE" };
  const b = p.bai;
  if (!b) return { ok: false, loi: "LUOT_KHONG_KHOP" };
  const cungBai = p.cookieBaiId !== null && p.cookieBaiId === b.id;
  const cungLead = p.cookieLeadId !== null && b.leadId !== null && p.cookieLeadId === b.leadId;
  return cungBai || cungLead ? { ok: true, submissionId: b.id } : { ok: false, loi: "LUOT_KHONG_KHOP" };
}

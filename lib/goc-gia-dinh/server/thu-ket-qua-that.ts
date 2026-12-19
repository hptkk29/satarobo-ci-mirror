import "server-only";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { docPhaiDoiMatKhau } from "@/lib/auth/phai-doi-mat-khau";
import { sendEmail } from "@/lib/email/send";
import { kiemTraDuocGui } from "@/lib/disc/email-cho-phep-gui";
import { emailDaXacMinhChoTaiKhoan } from "@/lib/parents/email-da-xac-minh";
import { phoneKeyCuaSdt } from "@/lib/disc/phone-key";
import type { BanTai } from "@/lib/disc/tai-bao-cao";
import { chonBienTheKetQua, laLoiTamThoi, type BienTheThu, type GuiMotLan, type KhoaLuot } from "./thu-ket-qua";

/**
 * Cổng THẬT của `thu-ket-qua.ts`: khoá lượt trên hàng `IdempotencyKey` (UNIQUE sẵn có — KHÔNG đổi schema), nhà cung cấp qua `sendEmail` (EmailLog ghi bằng bản che), phiên PH qua `auth()`.
 */

const SCOPE_DANG = "ggd-kq:dang-gui";
const SCOPE_DA_GUI = "ggd-kq:da-gui";
/** Lượt giữ quá hạn (tiến trình chết giữa chừng) ⇒ lượt khác được giành lại. Ngắn hơn nữa thì có nguy cơ gửi đôi khi nhà cung cấp chậm. */
export const HAN_GIU_KHOA_PHUT = 10;

const laTrungKhoa = (e: unknown) => typeof e === "object" && e !== null && (e as { code?: unknown }).code === "P2002";

export const khoaLuotDb: KhoaLuot = {
  async giu(khoa, now) {
    const key = `ggd-kq:${khoa}`;
    const thu = async (): Promise<"MOI" | "TRUNG"> => {
      try {
        await db.idempotencyKey.create({ data: { key, scope: SCOPE_DANG } });
        return "MOI";
      } catch (e) {
        if (laTrungKhoa(e)) return "TRUNG";
        throw e;
      }
    };
    if ((await thu()) === "MOI") return "MOI";
    const hang = await db.idempotencyKey.findUnique({ where: { key }, select: { scope: true, createdAt: true } });
    if (!hang) return (await thu()) === "MOI" ? "MOI" : "DANG_GUI"; // vừa được nhả
    if (hang.scope === SCOPE_DA_GUI) return "DA_GUI";
    // Đang giữ: chỉ giành lại khi QUÁ HẠN — phép xoá mang đủ điều kiện nên chỉ MỘT lượt thắng.
    const han = new Date(now.getTime() - HAN_GIU_KHOA_PHUT * 60_000);
    const xoa = await db.idempotencyKey.deleteMany({ where: { key, scope: SCOPE_DANG, createdAt: { lt: han } } });
    if (xoa.count === 1) return (await thu()) === "MOI" ? "MOI" : "DANG_GUI";
    return "DANG_GUI";
  },
  async nhaRa(khoa) {
    await db.idempotencyKey.deleteMany({ where: { key: `ggd-kq:${khoa}`, scope: SCOPE_DANG } });
  },
  async danhDauDaGui(khoa) {
    await db.idempotencyKey.updateMany({ where: { key: `ggd-kq:${khoa}`, scope: SCOPE_DANG }, data: { scope: SCOPE_DA_GUI, result: { daGui: true } } });
  },
};

/**
 * Một lần gọi nhà cung cấp. Lớp phòng thủ thứ hai: ngoài allowlist/chưa cấu hình ⇒ KHÔNG chạm nhà cung cấp, KHÔNG ghi EmailLog.
 * Bản lưu (tiêu đề + thân) là `mauLog` NGUYÊN VĂN do lõi truyền — không bao giờ suy từ thư thật.
 */
export const guiMotLanThat: GuiMotLan = async (e) => {
  if (!kiemTraDuocGui(e.to).ok) return { ok: false, lyDo: "CHUA_CAU_HINH", tamThoi: false };
  const r = await sendEmail({
    to: e.to,
    subject: e.mau.tieuDe,
    bodyText: e.mau.text,
    bodyHtml: e.mau.html,
    logSubject: e.mauLog.tieuDe,
    logBodyText: e.mauLog.text,
    logBodyHtml: e.mauLog.html,
    contextType: e.context.type,
    contextId: e.context.id,
    triggerType: "USER_ACTION",
    idempotencyKey: e.idempotencyKey,
  });
  if (r.ok) return { ok: true };
  const chuaCauHinh = /không khả dụng|API key/i.test(r.error);
  return { ok: false, lyDo: chuaCauHinh ? "CHUA_CAU_HINH" : "NHA_CUNG_CAP", tamThoi: !chuaCauHinh && laLoiTamThoi(r.error) };
};

/** Phiên PH hiện tại (nếu có). Không phiên / lỗi ⇒ null. KHÔNG trả gì ngoài id + vai. */
async function phienHienTai(): Promise<{ userId: string; vaiTro: string } | null> {
  const s = await auth();
  const u = s?.user as { id?: string; role?: string } | undefined;
  return u?.id && u.role ? { userId: u.id, vaiTro: u.role } : null;
}

/** Quyết biến thể thư cho email đích bằng cổng thật. */
export function chonBienTheThat(emailDich: string): Promise<BienTheThu> {
  return chonBienTheKetQua({ emailDich, phien: phienHienTai, phaiDoiMatKhau: docPhaiDoiMatKhau, emailDaXacMinh: emailDaXacMinhChoTaiKhoan });
}

/**
 * Bài DISC cho thư E01 kết quả: CHỈ khi bài thuộc ĐÚNG tài khoản đang đăng nhập — `DiscSubmission.phoneKey` (HMAC SĐT) == phoneKey của `User.phone` — và còn PENDING_CLAIM, chưa xoá.
 * «Cùng trình duyệt» (cookie) chưa đủ để đưa kết quả của trẻ vào hộp thư của người đang đăng nhập. Lỗi/khoá thiếu ⇒ null (fail-closed ⇒ thư liên kết).
 */
export async function docBaiChoThuKetQua(submissionId: string, userId: string): Promise<Pick<BanTai, "createdAt" | "subjects"> | null> {
  try {
    const u = await db.user.findUnique({ where: { id: userId }, select: { phone: true } });
    const khoaSdt = phoneKeyCuaSdt(u?.phone);
    if (!khoaSdt) return null;
    const b = await db.discSubmission.findFirst({
      where: { id: submissionId, phoneKey: khoaSdt, deletedAt: null, claimStatus: "PENDING_CLAIM" },
      select: { createdAt: true, subjects: { select: { role: true, fullName: true, birthYear: true, grade: true, observedByAdult: true, result: true } } },
    });
    return b ?? null;
  } catch {
    return null;
  }
}

/**
 * L5-B T1 — tín hiệu DƯƠNG cho giao diện: «phiên hiện tại ĐỦ điều kiện nhận thư kết quả thật» = PH đã đăng nhập ∧ chưa bị buộc đổi MK ∧ tài khoản có email ĐÃ XÁC MINH.
 * Cùng cổng `chonBienTheKetQua` mà API dùng (không viết cổng thứ hai). Mặc định `false`; mọi lỗi ⇒ `false` (fail-closed). Chỉ trả đúng/sai — KHÔNG trả email.
 * Giao diện dùng nó để quyết có VẼ nút «Gửi kết quả của bé» hay không; API vẫn kiểm lại, không tin giao diện.
 */
export async function phDuDieuKienNhanKetQua(): Promise<boolean> {
  try {
    const ph = await phienHienTai();
    if (!ph) return false;
    const u = await db.user.findUnique({ where: { id: ph.userId }, select: { email: true } });
    if (!u?.email) return false;
    return (await chonBienTheThat(u.email)).ketQua;
  } catch {
    return false;
  }
}

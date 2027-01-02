import "server-only";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import {
  TRAN_HO_SO_MOI_BAI_MOI_NGAY,
  TRAN_HO_SO_MOI_DIA_CHI_MOI_NGAY,
  type GioiHanHoSo,
  type HoSoStore,
  type MoHoSoStore,
} from "./email-ho-so";
import type { BanTai } from "./tai-bao-cao";

const MOT_NGAY_MS = 24 * 60 * 60_000;

/** Hai trần (địa chỉ BĂM · bài) mỗi ngày. Khoá riêng `disc-ho-so:*` — không tiêu hạn mức của luồng xác minh cũ. */
export const gioiHanHoSoThat: GioiHanHoSo = {
  theoDiaChi: async (khoa) => (await rateLimit({ key: `disc-ho-so:dia-chi:${khoa}`, max: TRAN_HO_SO_MOI_DIA_CHI_MOI_NGAY, windowMs: MOT_NGAY_MS })).success,
  theoBai: async (id) => (await rateLimit({ key: `disc-ho-so:bai:${id}`, max: TRAN_HO_SO_MOI_BAI_MOI_NGAY, windowMs: MOT_NGAY_MS })).success,
};

const CHON_GUI = {
  id: true,
  emailTo: true,
  emailStatus: true,
  emailVerifiedAt: true,
  emailVerifyTokenHash: true,
  emailVerifyExpiresAt: true,
  claimStatus: true,
  deletedAt: true,
  retainUntil: true,
  updatedAt: true,
} as const;

/** Mọi điều kiện của CAS nằm TRONG phép ghi (`updateMany … count`) — không đọc-rồi-ghi. */
export const hoSoStore: HoSoStore = {
  async layBai(id) {
    const r = await db.discSubmission.findUnique({ where: { id }, select: CHON_GUI });
    return r ? { ...r, capNhatLuc: r.updatedAt } : null;
  },

  async gianhLuot(p) {
    const r = await db.discSubmission.updateMany({
      where: {
        id: p.id,
        deletedAt: null,
        claimStatus: "PENDING_CLAIM",
        retainUntil: { gt: p.now },
        // SNAPSHOT đã đọc: trạng thái + `updatedAt` phải CÒN NGUYÊN — lượt đọc trước khi lượt khác ghi SENT/FAILED/mở liên kết sẽ thua dù lúc này trạng thái không còn QUEUED.
        emailStatus: p.truoc.emailStatus,
        // Lượt giữ (QUEUED) chỉ giành lại được khi đã quá hạn.
        AND: [{ updatedAt: p.truoc.capNhatLuc }, ...(p.truoc.emailStatus === "QUEUED" ? [{ updatedAt: { lt: p.capNhatTruoc } }] : [])],
      },
      data: {
        emailTo: p.email,
        emailStatus: "QUEUED",
        emailVerifyTokenHash: p.tokenHash,
        emailVerifyExpiresAt: p.hetHan,
        ...(p.xoaXacMinh ? { emailVerifiedAt: null } : {}),
      },
    });
    return r.count === 1;
  },

  async danhDauDaGui(id, tokenHash) {
    const r = await db.discSubmission.updateMany({ where: { id, emailStatus: "QUEUED", emailVerifyTokenHash: tokenHash }, data: { emailStatus: "SENT" } });
    return r.count === 1;
  },

  async danhDauLoi(id, tokenHash) {
    const r = await db.discSubmission.updateMany({
      where: { id, emailStatus: "QUEUED", emailVerifyTokenHash: tokenHash },
      data: { emailStatus: "FAILED", emailVerifyTokenHash: null, emailVerifyExpiresAt: null },
    });
    return r.count === 1;
  },

  async hoanTac(id, tokenHash, truoc) {
    const r = await db.discSubmission.updateMany({
      where: { id, emailStatus: "QUEUED", emailVerifyTokenHash: tokenHash },
      data: {
        emailTo: truoc.emailTo,
        emailStatus: truoc.emailStatus,
        emailVerifiedAt: truoc.emailVerifiedAt,
        emailVerifyTokenHash: truoc.emailVerifyTokenHash,
        emailVerifyExpiresAt: truoc.emailVerifyExpiresAt,
      },
    });
    return r.count === 1;
  },
};

export { guiThuThat } from "./email-gui-that";

// ── mở hồ sơ ─────────────────────────────────────────────────────────────────

export type DuLieuHoSo = Pick<BanTai, "createdAt" | "engineVersion" | "subjects">;

export const moHoSoStore: MoHoSoStore<DuLieuHoSo> = {
  async layBaiDeMo(id) {
    const r = await db.discSubmission.findUnique({
      where: { id },
      select: {
        id: true,
        emailStatus: true,
        emailVerifiedAt: true,
        emailVerifyTokenHash: true,
        emailVerifyExpiresAt: true,
        claimStatus: true,
        deletedAt: true,
        retainUntil: true,
        createdAt: true,
        engineVersion: true,
        subjects: { select: { role: true, fullName: true, birthYear: true, grade: true, observedByAdult: true, result: true } },
      },
    });
    if (!r) return null;
    const { createdAt, engineVersion, subjects, ...bai } = r;
    return { ...bai, duLieu: { createdAt, engineVersion, subjects } };
  },

  async ghiDaXacMinh(id, now) {
    await db.discSubmission.updateMany({ where: { id, emailVerifiedAt: null }, data: { emailVerifiedAt: now } });
  },

};

/**
 * Bài theo KHOÁ LƯỢT (`idempotencyKey`, UNIQUE) — chỉ để chọn đúng bài; quyền gửi do `xacDinhLuot` (cookie cùng trình duyệt) quyết định.
 * Bài đã xoá ⇒ null. KHÔNG trả gì khác ngoài id + leadId.
 */
export async function timBaiTheoKhoaLuot(khoa: string): Promise<{ id: string; leadId: string | null } | null> {
  const b = await db.discSubmission.findUnique({ where: { idempotencyKey: khoa }, select: { id: true, leadId: true, deletedAt: true } });
  return b && !b.deletedAt ? { id: b.id, leadId: b.leadId } : null;
}

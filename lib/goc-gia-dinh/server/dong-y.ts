import "server-only";
/**
 * ĐỒNG Ý của phiếu «Góc gia đình» — MỘT chỗ ghi bậc lead + vết đồng ý (phiếu quà, cổng Tủ sách/Sức khoẻ, đường DISC).
 *
 *  - ba cột trên `Lead` + dòng audit đi CÙNG giao dịch; lỗi ghi ⇒ cả lượt lỗi (không báo «đã nhận» khi lời đồng ý chưa được ghi);
 *  - phiên bản + hash văn bản do MÁY CHỦ gắn, không nhận từ trình duyệt;
 *  - người gõ ẩn danh: chỉ NÂNG bậc (`gopGiaiDoan`), cộng dồn quà, chỉ điền mốc tư vấn khi còn trống;
 *  - `subjectVerified: false`: người gõ SĐT chưa chứng minh là chủ số (`consentMarketing` của Lead vẫn false — F-09).
 */
import { createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { logLeadAudit } from "@/lib/audit/log";
import { recordLeadActivity } from "@/lib/lead/activity-write";
import { SYSTEM_ACTIVITY_META } from "@/lib/lead/activity-clock";
import { autoAssignNewLead } from "@/lib/lead/auto-assign";
import { chiaChoLead } from "@/lib/lead/assign-lead";
import { giaoLeadChoSaleGioiThieu } from "@/lib/lead/giao-lead-sale-gioi-thieu";
import type { AffiliateActor } from "@/lib/lead/assign-resolve";
import { orgUnitIdForCenter } from "@/lib/org/org-service";
import { maLoiAnToan } from "@/lib/disc/crm";
import { rateLimit } from "@/lib/rate-limit";
import type { YeuCauTuVan } from "@/lib/lead/yeu-cau-tu-van";
import { duocVaoTuyenSinh, giaiDoanTuDongY, gopGiaiDoan, type GiaiDoanLead, type NguonQua } from "../hop-dong";
import { KENH_TU_LIEN_HE, vetNangBac, type CuaNangBac, type KenhTuLienHe } from "./ke-thua-bac";

export { KENH_TU_LIEN_HE, type KenhTuLienHe };

export type VanBanDaHien = { phienBan: string; xuLy: string; nhanTin: string; tuVan: string };

export type DongYGhi = {
  nhanTin: boolean;
  tuVan: boolean;
  /** Nơi thu lời đồng ý. */
  nguon: NguonQua;
  /** Bộ quà được cấp ở lượt này; null = lượt không cấp bộ quà (tải ebook, lưu bài DISC). BẮT BUỘC khai (không mặc định). */
  boQua: { nguon: NguonQua; phienBan: string } | null;
  /** Văn bản giao diện đã hiện; null = máy chủ không giữ văn bản của màn đó (không bịa hash). */
  vanBan: VanBanDaHien | null;
};

export function hashVanBan(v: VanBanDaHien): string {
  return createHash("sha256").update(JSON.stringify([v.phienBan, v.xuLy, v.nhanTin, v.tuVan])).digest("hex");
}

/** Ba cột của lead MỚI. */
export function cotLeadMoi(d: DongYGhi, now: Date) {
  return {
    familyConsentStage: giaiDoanTuDongY(d),
    familyConsultConsentAt: d.tuVan ? now : null,
    familyGifts: d.boQua ? [d.boQua.nguon] : [],
  };
}

/** Lượt gửi mang lời đồng ý: kênh + mã lượt (IP + User-Agent nằm ở cột của AuditLog). BẮT BUỘC khai ở mọi nơi ghi. */
/** `nhan-theo-phien`: nhận thêm bộ quà bằng phiên SĐT đã có (không gõ lại SĐT) — `lib/goc-gia-dinh/phien-nguoi-dung.ts`. `nhan-bang-tai-khoan`: tài khoản chưa có số — `./lead-tai-khoan.ts`. */
export type LuotDongY = { kenh: "phieu-nhan-qua" | "hop-de-lai-thong-tin" | "luu-ket-qua-disc" | "nhan-theo-phien" | "nhan-bang-tai-khoan"; maLuot: string };

export async function ghiVetDongY(
  tx: Prisma.TransactionClient,
  p: { leadId: string; dongY: DongYGhi; luot: LuotDongY; giaiDoanTruoc: string | null; giaiDoanSau: string | null; laLeadMoi: boolean },
): Promise<void> {
  const d = p.dongY;
  await logLeadAudit({
    leadId: p.leadId,
    action: "UPDATE",
    actorId: null,
    actorName: "Phụ huynh (biểu mẫu công khai)",
    oldValues: { familyConsentStage: p.giaiDoanTruoc },
    newValues: {
      familyConsentStage: p.giaiDoanSau,
      dongY: { xuLyDuLieu: true, nhanTin: d.nhanTin, tuVan: d.tuVan },
      phienBanDongY: d.vanBan?.phienBan ?? null,
      hashVanBan: d.vanBan ? hashVanBan(d.vanBan) : null,
      nguon: d.nguon,
      boQua: d.boQua?.nguon ?? null,
      phienBanBoQua: d.boQua?.phienBan ?? null,
      laLeadMoi: p.laLeadMoi,
      kenh: p.luot.kenh,
      maLuot: p.luot.maLuot,
      luc: new Date().toISOString(),
      subjectVerified: false,
    },
    changedFields: ["familyConsentStage"],
    reason: "Đồng ý ở biểu mẫu Góc gia đình",
    tx,
  });
}

/**
 * Gộp một lượt gửi vào lead ĐÃ CÓ. Khoá dòng lead trước khi đọc ⇒ hai lượt đua không cùng thấy bậc cũ: đúng MỘT lượt nhận
 * `vuaVaoTuyenSinh = true`, nên lead chỉ được chia một lần.
 */
export async function gopDongYLeadCu(leadId: string, d: DongYGhi, now: Date, luot: LuotDongY): Promise<{ vuaVaoTuyenSinh: boolean }> {
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM "Lead" WHERE "id" = ${leadId} FOR UPDATE`;
    const lead = await tx.lead.findUnique({
      where: { id: leadId },
      select: { familyConsentStage: true, familyConsultConsentAt: true, familyGifts: true },
    });
    if (!lead) throw new Error("LeadKhongTonTai");
    const cu = lead.familyConsentStage as GiaiDoanLead | null;
    const sau = gopGiaiDoan(cu, giaiDoanTuDongY(d), false);
    const quaMoi = d.boQua && !lead.familyGifts.includes(d.boQua.nguon) ? [...lead.familyGifts, d.boQua.nguon] : null;
    const mocTuVan = d.tuVan && !lead.familyConsultConsentAt ? now : null;
    if (sau !== cu || quaMoi || mocTuVan) {
      await tx.lead.update({
        where: { id: leadId },
        data: {
          ...(sau !== cu ? { familyConsentStage: sau } : {}),
          ...(quaMoi ? { familyGifts: quaMoi } : {}),
          ...(mocTuVan ? { familyConsultConsentAt: mocTuVan } : {}),
        },
      });
    }
    await ghiVetDongY(tx, { leadId, dongY: d, luot, giaiDoanTruoc: cu, giaiDoanSau: sau, laLeadMoi: false });
    const vuaVaoTuyenSinh = !duocVaoTuyenSinh(cu) && duocVaoTuyenSinh(sau);
    // Ghi chú lúc tạo lead còn nói «chưa đồng ý» ⇒ người đọc hồ sơ phải thấy dòng mới hơn.
    if (vuaVaoTuyenSinh) {
      await recordLeadActivity({
        tx,
        leadId,
        actorName: "Hệ thống (Góc gia đình)",
        type: "NOTE",
        content: "Phụ huynh VỪA đồng ý được Sata Robo liên hệ tư vấn khóa học (chưa xác thực chủ số).",
        metadata: SYSTEM_ACTIVITY_META,
      });
    }
    return { vuaVaoTuyenSinh };
  });
}

/**
 * Người nhận theo link giới thiệu của LƯỢT TẠO LEAD, dựng lại từ referral đã lưu — cùng điều kiện đường lead mới dùng
 * (`chuanBiReferral(...).nguoiNhanLead`: lượt HỢP LỆ + đối tác nối nhân sự có tài khoản đang hoạt động).
 *  - đúng lượt tạo: `AffiliateReferral.idempotencyKey` = `Lead.eventId` (lượt trùng SĐT về sau mang khoá khác ⇒ không cướp được);
 *  - lượt HỢP LỆ lúc đó ⇔ bản chụp có `tu` (chỉ ghi khi quyết định HOP_LE);
 *  - người xử lý đã TỪ CHỐI / đang tranh chấp ⇒ không dùng.
 */
export async function nguoiNhanTheoLinkLuotDau(leadId: string, eventId: string | null): Promise<AffiliateActor | null> {
  if (!eventId) return null;
  const r = await db.affiliateReferral.findUnique({
    where: { idempotencyKey: eventId },
    select: { leadId: true, status: true, sourceSnapshot: true, party: { select: { employeeId: true } } },
  });
  if (!r || r.leadId !== leadId || r.status === "REJECTED" || r.status === "DISPUTED") return null;
  const chup = r.sourceSnapshot as { tu?: unknown } | null;
  if (!chup?.tu || !r.party.employeeId) return null;
  const u = await db.user.findFirst({
    where: { employeeId: r.party.employeeId, isActive: true },
    select: { id: true, centerId: true, roles: true },
    orderBy: { createdAt: "asc" },
  });
  return u ? { userId: u.id, centerId: u.centerId, isSale: u.roles.includes("SALES_CSM") } : null;
}

/**
 * Lead vừa quay lại tuyển sinh ⇒ chia NHƯ LEAD MỚI (chỉ khi chưa ai phụ trách): link của Sale ở lượt đầu trước, không có thì vòng chia.
 * Lỗi nuốt: lead đã ở bậc đúng, quản lý vẫn thấy và giao được.
 */
export async function chiaSauKhiDongYTuVan(leadId: string, actorName: string, nhanLog: string): Promise<void> {
  try {
    const lead = await db.lead.findUnique({ where: { id: leadId }, select: { assignedToId: true, centerId: true, deletedAt: true, eventId: true } });
    if (!lead || lead.deletedAt || lead.assignedToId) return;
    const sale = await nguoiNhanTheoLinkLuotDau(leadId, lead.eventId);
    if (await giaoLeadChoSaleGioiThieu({ leadId, coSoKhachChon: lead.centerId, nguoiGioiThieu: sale, nhanLog })) return;
    if (lead.centerId) await chiaChoLead(leadId, { targetCenterId: lead.centerId, createdById: null, entryPoint: "LANDING", aff: null });
    else await autoAssignNewLead(leadId, { actorId: null, actorName });
  } catch (e) {
    const ma = maLoiAnToan(e);
    console.error("[goc-gia-dinh] chia sau đồng ý tư vấn:", nhanLog, ma);
  }
}

type VetNang = ReturnType<typeof vetNangBac>;

/**
 * Lõi đưa lead chỉ-nhận-quà quay lại tuyển sinh và chia ĐÚNG MỘT lần. Lead thường (NULL) / đã TƯ VẤN: không đụng gì.
 * Vết riêng cho từng loại, KHÔNG mang phiên bản/hash văn bản phiếu quà. `coSoKhachChon` chỉ điền khi lead chưa có cơ sở.
 * Lỗi ghi bậc thì NÉM: nơi gọi không được báo «đã nhận» khi lời đề nghị chưa vào hồ sơ.
 */
async function nangLenTuVan(p: { leadId: string; coSoKhachChon: string | null; now: Date; vet: VetNang; nhanLog: string }): Promise<boolean> {
  // Đọc rẻ trước: gần như mọi lead trùng là lead thường ⇒ không mở giao dịch.
  const truoc = await db.lead.findUnique({ where: { id: p.leadId }, select: { familyConsentStage: true } });
  if (duocVaoTuyenSinh(truoc?.familyConsentStage)) return false;
  const orgUnitId = p.coSoKhachChon ? await orgUnitIdForCenter(p.coSoKhachChon).catch(() => null) : null;
  const nang = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM "Lead" WHERE "id" = ${p.leadId} FOR UPDATE`;
    const lead = await tx.lead.findUnique({
      where: { id: p.leadId },
      select: { familyConsentStage: true, familyConsultConsentAt: true, centerId: true, deletedAt: true },
    });
    if (!lead || lead.deletedAt || duocVaoTuyenSinh(lead.familyConsentStage)) return false;
    await tx.lead.update({
      where: { id: p.leadId },
      data: {
        familyConsentStage: "TU_VAN",
        ...(lead.familyConsultConsentAt ? {} : { familyConsultConsentAt: p.now }),
        ...(!lead.centerId && p.coSoKhachChon ? { centerId: p.coSoKhachChon, ...(orgUnitId ? { orgUnitId } : {}) } : {}),
      },
    });
    await logLeadAudit({
      leadId: p.leadId,
      action: "UPDATE",
      actorId: p.vet.actorId,
      actorName: p.vet.actorName,
      oldValues: { familyConsentStage: lead.familyConsentStage },
      newValues: { familyConsentStage: "TU_VAN", ...p.vet.chiTiet },
      changedFields: ["familyConsentStage"],
      reason: p.vet.lyDo,
      tx,
    });
    await recordLeadActivity({
      tx,
      leadId: p.leadId,
      actorName: "Hệ thống (Góc gia đình)",
      type: "NOTE",
      content: `${p.vet.lyDo} — được liên hệ tư vấn.`,
      metadata: SYSTEM_ACTIVITY_META,
    });
    return true;
  });
  if (nang) await chiaSauKhiDongYTuVan(p.leadId, p.vet.actorName, p.nhanLog);
  return nang;
}

/**
 * CHÍNH PHỤ HUYNH tự đề nghị được liên hệ (biểu mẫu, quảng cáo, tin nhắn do họ gửi). Nơi gọi chịu trách nhiệm là lượt này đi qua
 * nguồn xác minh được: biểu mẫu web phải gửi từ chính trang của mình (`lib/security/cung-nguon`), webhook phải qua khoá/chữ ký.
 */
export async function nangDoPhuHuynhLienHe(p: { leadId: string; kenh: KenhTuLienHe; maLuot: string; coSoKhachChon: string | null; now: Date }): Promise<boolean> {
  return nangLenTuVan({
    leadId: p.leadId,
    coSoKhachChon: p.coSoKhachChon,
    now: p.now,
    nhanLog: p.kenh,
    vet: vetNangBac({ loai: "PHU_HUYNH_TU_LIEN_HE", kenh: p.kenh }, p),
  });
}

/**
 * Có người đề nghị nâng bậc mà KHÔNG xác minh được (biểu mẫu web gửi từ ngoài trang): giữ nguyên bậc, không chia — chỉ để dấu cho quản lý.
 * Câu cố định (không chép chữ của người gửi), chỉ ghi khi hồ sơ đang bị cổng chặn, tối đa một lần mỗi hồ sơ mỗi ngày. Nuốt lỗi:
 * phản hồi công khai không được khác đi.
 */
export async function ghiDeNghiNangBacKhongXacMinh(p: { leadId: string; kenh: KenhTuLienHe; maLuot: string; now: Date }): Promise<void> {
  try {
    const lead = await db.lead.findUnique({ where: { id: p.leadId }, select: { familyConsentStage: true } });
    if (!lead || duocVaoTuyenSinh(lead.familyConsentStage)) return;
    if (!(await rateLimit({ key: `ggd-nang-kxm:${p.leadId}`, max: 1, windowMs: 86_400_000 })).success) return;
    const lyDo = "Đề nghị nâng mức đồng ý từ nguồn không xác minh được";
    await db.$transaction(async (tx) => {
      await logLeadAudit({
        leadId: p.leadId,
        action: "UPDATE",
        actorId: null,
        actorName: "Hệ thống (Góc gia đình)",
        newValues: { deNghiNangBac: "NGUON_KHONG_XAC_MINH", kenh: p.kenh, maLuot: p.maLuot, luc: p.now.toISOString(), subjectVerified: false },
        changedFields: ["deNghiNangBac"],
        reason: lyDo,
        tx,
      });
      await recordLeadActivity({
        tx,
        leadId: p.leadId,
        actorName: "Hệ thống (Góc gia đình)",
        type: "NOTE",
        content: `${lyDo} (${KENH_TU_LIEN_HE[p.kenh]} nhưng không gửi từ trang của Sata Robo). Hồ sơ GIỮ NGUYÊN «chưa đồng ý tư vấn»: không chia, không gọi. Quản lý xem lại; chỉ ghi nhận yêu cầu khi chính phụ huynh nói với mình.`,
        metadata: SYSTEM_ACTIVITY_META,
      });
    });
  } catch (e) {
    console.error("[goc-gia-dinh] ghi đề nghị không xác minh:", maLoiAnToan(e));
  }
}

/** NHÂN VIÊN khai tường minh «phụ huynh trực tiếp yêu cầu tư vấn» — audit đủ người khai, thời điểm, kênh, lý do (OD-04). */
export async function nangDoNhanVienGhiNhan(p: {
  leadId: string;
  khai: YeuCauTuVan;
  actorId: string;
  actorName: string;
  maLuot: string;
  coSoKhachChon: string | null;
  now: Date;
}): Promise<boolean> {
  const cua: CuaNangBac = { loai: "NHAN_VIEN_GHI_NHAN", khai: p.khai, actorId: p.actorId, actorName: p.actorName };
  return nangLenTuVan({
    leadId: p.leadId,
    coSoKhachChon: p.coSoKhachChon,
    now: p.now,
    nhanLog: "nhan-vien-ghi-nhan",
    vet: vetNangBac(cua, p),
  });
}

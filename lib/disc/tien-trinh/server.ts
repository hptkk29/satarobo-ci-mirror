import "server-only";
/**
 * PHÍA MÁY CHỦ của tiến trình DISC — đọc/đặt cookie ký + ghi tiến độ lên lead (vai trò, bước hành trình, «đã yêu cầu hồ sơ»).
 *
 * Luật cứng (Owner 01/12/2026, CRM-03):
 *  - lead được định danh bằng COOKIE KÝ do server đặt ở bước 1, KHÔNG bằng SĐT/leadId của client;
 *  - CHỈ BỔ SUNG chỗ trống: `familyRole` chỉ ghi khi đang NULL (một người khác dùng cùng SĐT không đè được vai của lead sẵn có);
 *    `familyJourney` chỉ đi LÊN; `familyProfileRequestedAt` chỉ ghi khi NULL;
 *  - KHÔNG đụng `parentName`, `email`, bậc đồng ý, người phụ trách; KHÔNG ghi câu trả lời / điểm DISC;
 *  - lỗi hạ tầng ⇒ ném (bước 2/3) để giao diện nói thật «chưa lưu được»; riêng `danhDauDaYeuCauHoSo` là best-effort, không ném;
 *  - log chỉ ghi MÃ lỗi (`maLoiAnToan`), không đối tượng lỗi.
 */
import { db } from "@/lib/db";
import { logLeadAudit } from "@/lib/audit/log";
import { maLoiAnToan } from "@/lib/disc/crm";
import { getSigningSecret } from "@/lib/security/signing-key";
import { isDiscMoiEnabled } from "@/lib/flags";
import { canonicalPhone } from "@/lib/phone";
import type { PhienLuu } from "@/lib/disc/luu";
import { VAI_NGUOI_LAM, type VaiNguoiLam } from "./hop-dong";
import { gopHanhTrinh, type BuocHanhTrinh } from "./hanh-trinh";
import { TEN_COOKIE, docCookieHeader, docPhien, kyPhien, tuyChonCookie, type LoaiPhien } from "./phien";

const NGUOI_GHI = { id: null, name: "Phụ huynh (luồng DISC)" } as const;

function docMa(loai: LoaiPhien, req: Request, now: Date): string | null {
  try {
    return docPhien(loai, docCookieHeader(req.headers.get("cookie"), TEN_COOKIE[loai]), { bayGio: now, khoa: getSigningSecret() });
  } catch {
    return null; // thiếu/yếu khoá ký ⇒ đóng cổng, không ném ra phản hồi công khai
  }
}

/** `leadId` trong cookie tiến trình `sr_disc_tt` còn hiệu lực, ngược lại null. */
export async function docLeadIdTuCookie(req: Request, now: Date = new Date()): Promise<string | null> {
  return docMa("tt", req, now);
}

/** `submissionId` trong cookie hồ sơ `sr_disc_hs` còn hiệu lực, ngược lại null. W4 `gui-ho-so` dùng hàm này. */
export async function docSubmissionIdTuCookie(req: Request, now: Date = new Date()): Promise<string | null> {
  return docMa("hs", req, now);
}

type CoCookie = { cookies: { set: (ten: string, gia: string, tuyChon: ReturnType<typeof tuyChonCookie>) => unknown } };

/** Đặt cookie ký lên phản hồi. Ném nếu thiếu khoá ký (nơi gọi phải coi là «chưa lưu được»). */
export function datCookiePhien(res: CoCookie, loai: LoaiPhien, ma: string, now: Date = new Date()): void {
  res.cookies.set(TEN_COOKIE[loai], kyPhien(loai, ma, { bayGio: now, khoa: getSigningSecret() }), tuyChonCookie(loai, process.env.NODE_ENV === "production"));
}

export function laVaiNguoiLam(v: unknown): v is VaiNguoiLam {
  return typeof v === "string" && (VAI_NGUOI_LAM as readonly string[]).includes(v);
}

/** Đưa `familyJourney` lên `buoc` (chỉ đi lên). CAS theo giá trị cũ: hai lượt đua thì lượt thua thử lại một lần rồi bỏ. */
export async function ghiBuocHanhTrinh(leadId: string, buoc: BuocHanhTrinh): Promise<void> {
  for (let lan = 0; lan < 2; lan++) {
    const lead = await db.lead.findFirst({ where: { id: leadId, deletedAt: null }, select: { familyJourney: true } });
    if (!lead) return;
    const sau = gopHanhTrinh(lead.familyJourney, buoc);
    if (sau === lead.familyJourney) return;
    const r = await db.lead.updateMany({ where: { id: leadId, deletedAt: null, familyJourney: lead.familyJourney }, data: { familyJourney: sau } });
    if (r.count > 0) return;
  }
}

/**
 * Bước 2: vai người làm khảo sát. Chỉ điền khi lead CHƯA có vai (không đè). Trả `true` nếu đã điền (nơi gọi KHÔNG đưa giá trị này ra phản hồi).
 * Luôn đưa hành trình lên `DA_CHON_VAI`.
 */
export async function ghiVaiChoLead(leadId: string, vai: VaiNguoiLam): Promise<boolean> {
  const dien = await db.$transaction(async (tx) => {
    const r = await tx.lead.updateMany({ where: { id: leadId, deletedAt: null, familyRole: null }, data: { familyRole: vai } });
    if (r.count > 0) {
      await logLeadAudit({
        leadId,
        action: "UPDATE",
        actorId: NGUOI_GHI.id,
        actorName: NGUOI_GHI.name,
        oldValues: { familyRole: null },
        newValues: { familyRole: vai },
        changedFields: ["familyRole"],
        reason: "Vai trò người làm khảo sát DISC (không phải họ tên)",
        tx,
      });
    }
    return r.count > 0;
  });
  await ghiBuocHanhTrinh(leadId, "DA_CHON_VAI");
  return dien;
}

/** Bước 3: lớp KHÔNG vào CRM (chỉ chọn bộ đề); chỉ ghi tiến độ. */
export async function ghiDaChonLop(leadId: string): Promise<void> {
  await ghiBuocHanhTrinh(leadId, "DA_CHON_LOP");
}

/** Bài đã lưu và nối vào lead của phiên ⇒ `DA_CO_HO_SO`. Best-effort: không ném (dữ liệu bài đã an toàn). */
export async function danhDauDaCoHoSo(leadId: string): Promise<void> {
  try {
    await ghiBuocHanhTrinh(leadId, "DA_CO_HO_SO");
  } catch (e) {
    const ma = maLoiAnToan(e);
    console.error("[disc/tien-trinh] da-co-ho-so:", ma);
  }
}

/**
 * W4 gọi SAU khi nhà cung cấp thư trả OK: ghi «đã yêu cầu hồ sơ» lên lead của bài (nếu bài nối lead). Best-effort, KHÔNG ném.
 * KHÔNG ghi email vào `Lead.email` (CRM-03: chỉ sau khi mở liên kết xác minh, qua `crm-email.ts`).
 */
export async function danhDauDaYeuCauHoSo(submissionId: string, now: Date = new Date()): Promise<void> {
  try {
    const bai = await db.discSubmission.findFirst({ where: { id: submissionId, deletedAt: null }, select: { leadId: true } });
    if (!bai?.leadId) return;
    const r = await db.lead.updateMany({ where: { id: bai.leadId, deletedAt: null, familyProfileRequestedAt: null }, data: { familyProfileRequestedAt: now } });
    await ghiBuocHanhTrinh(bai.leadId, "DA_YEU_CAU_HO_SO");
    if (r.count > 0) {
      await logLeadAudit({
        leadId: bai.leadId,
        action: "UPDATE",
        actorId: NGUOI_GHI.id,
        actorName: NGUOI_GHI.name,
        newValues: { familyProfileRequestedAt: now.toISOString() },
        changedFields: ["familyProfileRequestedAt"],
        reason: "Phụ huynh yêu cầu gửi hồ sơ DISC qua email",
      });
    }
  } catch (e) {
    const ma = maLoiAnToan(e);
    console.error("[disc/tien-trinh] da-yeu-cau-ho-so:", ma);
  }
}

/**
 * Phiên cho `/api/disc/luu`: cookie `sr_disc_tt` hợp lệ + lead còn sống ⇒ `PhienLuu` (SĐT lấy TỪ LEAD, không từ body). Không cookie / lead đã xoá ⇒ null
 * (nơi gọi rơi về đường cũ: SĐT trong body, hoặc `PHIEN_KHONG_CO` nếu body cũng không có).
 *
 * CỔNG CỜ DISC MỚI (W14 → W15): cờ `DISC_MOI_ENABLED` TẮT ⇒ luôn null, KHÔNG đọc cookie, KHÔNG chạm DB (bất kể cờ Góc gia đình V2). Cookie `sr_disc_tt`
 * thuộc luồng DISC MỚI (cấp ở `/api/disc/bat-dau`, và ở `/api/goc-gia-dinh/nhan-qua` khi DISC MỚI bật), sống ≤ 6 giờ; sau khi tắt cờ nó vẫn có thể còn trên
 * trình duyệt ⇒ không được mở luồng DISC mới (nối lead, `familyJourney`). Đặt ở ĐÂY (không ở route) để phủ MỌI người gọi — hiện chỉ `/api/disc/luu`.
 */
export async function docPhienLuu(req: Request, now: Date = new Date()): Promise<PhienLuu | null> {
  if (!isDiscMoiEnabled()) return null;
  const leadId = await docLeadIdTuCookie(req, now);
  if (!leadId) return null;
  const lead = await db.lead.findFirst({ where: { id: leadId, deletedAt: null }, select: { phone: true } });
  const sdt = lead ? canonicalPhone(lead.phone) : null;
  if (!lead || !sdt) return null;
  return {
    leadId,
    soDienThoai: sdt,
    async lienKetLead(submissionId, id) {
      // Chỉ nối khi bài chưa có lead — lead đầu tiên của bài là lead giữ (cùng luật `datLeadChoBai` của crm-that).
      await db.discSubmission.updateMany({ where: { id: submissionId, leadId: null }, data: { leadId: id } });
      await danhDauDaCoHoSo(id);
    },
  };
}

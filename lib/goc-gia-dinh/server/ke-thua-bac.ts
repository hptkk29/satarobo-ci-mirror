/**
 * Bậc đồng ý đi theo SỐ ĐIỆN THOẠI, không chỉ theo từng hồ sơ (kiểm toán W13/F2, 30/11/2026). Không có lớp này thì chỉ cần đóng hồ sơ
 * chỉ-nhận-quà là «đã mất» (hoặc xoá mềm) rồi nhập lại số: đường tạo lead đẻ hồ sơ MỚI bậc NULL ⇒ được chia, được gọi.
 *
 * QUY TẮC cho lead MỚI, xét MỌI hồ sơ cùng số (kể cả «đã mất», đã xoá mềm, ngoài cửa sổ chống trùng):
 *  - không hồ sơ nào chưa-đồng-ý ⇒ không đổi gì (lead thường NULL giữ nguyên);
 *  - MỨC CHẶT (tạm, chờ Owner — `docs/goc-gia-dinh/nghiem-thu/05-quyet-dinh-cho-xac-nhan.md`): chỉ một lời «đồng ý tư vấn» trên hồ sơ
 *    CHƯA xoá, có MỐC ĐỒNG Ý mới hơn mọi hồ sơ chưa-đồng-ý, mới gỡ được ⇒ khi đó không đổi gì;
 *  - còn lại (kể cả khi có hồ sơ NULL — NULL không phải bằng chứng đồng ý) ⇒ lead mới GIỮ bậc chưa-đồng-ý,
 *    trừ khi chính lượt này là một CỬA NÂNG BẬC hợp lệ (OD-04) ⇒ «đồng ý tư vấn» + vết.
 * Biểu mẫu có ô đồng ý (phiếu quà, DISC) tự mang bậc của lượt đó (`cotLeadMoi`) nên không đi qua đây.
 *
 * Không đặt `import "server-only"`: các đường đồng bộ hồ sơ dùng tệp này cũng nằm trong chuỗi import của script `tsx`.
 */
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { logLeadAudit } from "@/lib/audit/log";
import { recordLeadActivity } from "@/lib/lead/activity-write";
import { SYSTEM_ACTIVITY_META } from "@/lib/lead/activity-clock";
import { phoneVariants } from "@/lib/phone";
import { KENH_NHAN_VIEN_GHI_NHAN, yeuCauTuVanSchema, type YeuCauTuVan } from "@/lib/lead/yeu-cau-tu-van";
import { duocVaoTuyenSinh, type GiaiDoanLead } from "../hop-dong";

/**
 * Kênh mà CHÍNH PHỤ HUYNH tự đề nghị được liên hệ. `null` ở nơi gọi = lượt này KHÔNG phải lời đề nghị (import, đồng bộ, tải tài liệu,
 * nguồn không chắc ai gõ).
 */
export const KENH_TU_LIEN_HE = {
  "form-web": "biểu mẫu trên website",
  "quang-cao-facebook": "biểu mẫu quảng cáo Facebook",
  "tin-nhan-zalo": "tin nhắn Zalo",
  "tin-nhan-messenger": "tin nhắn Messenger",
} as const;
export type KenhTuLienHe = keyof typeof KENH_TU_LIEN_HE;

/** Một cửa nâng bậc hợp lệ ngoài ô tích: phụ huynh tự liên hệ, hoặc nhân viên khai tường minh. */
export type CuaNangBac =
  | { loai: "PHU_HUYNH_TU_LIEN_HE"; kenh: KenhTuLienHe }
  | { loai: "NHAN_VIEN_GHI_NHAN"; khai: YeuCauTuVan; actorId: string; actorName: string };

/** `maLuot` = mã của LƯỢT GỬI (eventId của biểu mẫu/webhook; không có thì mã ngẫu nhiên). IP + User-Agent nằm ở cột của AuditLog. */
export type LuotGui = { maLuot: string; now: Date };

/** MỘT khuôn vết cho mọi lượt nâng bậc: thời điểm, kênh, mã lượt, «chưa xác thực chủ số»; nhân viên khai thì thêm người khai. */
export function vetNangBac(cua: CuaNangBac, p: LuotGui) {
  const chung = { maLuot: p.maLuot, luc: p.now.toISOString(), subjectVerified: false };
  if (cua.loai === "PHU_HUYNH_TU_LIEN_HE") {
    return {
      lyDo: `Nâng lên tư vấn do phụ huynh liên hệ qua ${KENH_TU_LIEN_HE[cua.kenh]}`,
      actorId: null,
      actorName: "Hệ thống (phụ huynh tự liên hệ)",
      chiTiet: { nangDo: cua.loai, kenh: cua.kenh, ...chung },
    };
  }
  // Kiểm lại ở lõi: nơi gọi nào quên zod thì vẫn không lách được.
  const khai = yeuCauTuVanSchema.parse(cua.khai);
  return {
    lyDo: `Nhân viên ghi nhận phụ huynh trực tiếp yêu cầu tư vấn (${KENH_NHAN_VIEN_GHI_NHAN[khai.kenh]}): ${khai.lyDo}`,
    actorId: cua.actorId,
    actorName: cua.actorName,
    chiTiet: { nangDo: cua.loai, kenh: khai.kenh, khaiBoi: cua.actorId, khaiLuc: p.now.toISOString(), phuHuynhTrucTiepYeuCau: true, ...chung },
  };
}

type BacChuaDongY = Exclude<GiaiDoanLead, "TU_VAN">;
export type ThuaKeBac =
  | { kieu: "KHONG" }
  | { kieu: "GIU"; bac: BacChuaDongY; tuLeadId: string }
  | { kieu: "NANG"; cua: CuaNangBac; bacCu: BacChuaDongY; tuLeadId: string };

/**
 * Hỏi TRƯỚC khi tạo lead. Đọc bằng `db` KHÔNG scope (hồ sơ cũ có thể thuộc cơ sở khác hoặc chưa có cơ sở) và TRƯỚC giao dịch của nơi gọi.
 * `cua = null` = lượt này không phải cửa nâng bậc (nhập tệp, đồng bộ, gửi từ nguồn không xác minh được…).
 */
export async function xetThuaKeBac(phone: string, cua: CuaNangBac | null, boLeadId?: string): Promise<ThuaKeBac> {
  const bienThe = phoneVariants(phone);
  if (!bienThe.length) return { kieu: "KHONG" };
  return phanXu((await docHoSoCung(bienThe)).filter((l) => l.id !== boLeadId), cua);
}

/**
 * ĐỔI SỐ trên hồ sơ CÓ SẴN sang số đang giữ mức chưa đồng ý (kiểm toán W13 lượt 2 / N3). Gọi TRONG giao dịch của nơi đổi số, SAU câu
 * ghi số mới.
 *
 * ⛔ CHỈ GHI DẤU (nhật ký + một ghi chú cho quản lý). KHÔNG BAO GIỜ đổi `familyConsentStage`, `familyConsultConsentAt`, `assignedToId`,
 * `assignedAt` — với MỌI hồ sơ. Tự hạ mức / gỡ Sale từng được thử và gỡ bỏ: không nhận diện được chắc một gia đình đã là khách (học viên
 * nối hồ sơ, đơn chỉ gắn con, dòng hoa hồng, hồ sơ bị lùi bước), mà người phụ trách gắn với hoa hồng. Đó là luật nghiệp vụ mới, Owner
 * quyết (`docs/goc-gia-dinh/nghiem-thu/05-quyet-dinh-cho-xac-nhan.md` mục 6). N3 CÒN MỞ.
 */
export async function ghiDauKhiDoiSo(
  tx: Prisma.TransactionClient,
  p: { leadId: string; sdtCu: string | null; sdtMoi: string | null | undefined; actorId: string | null; actorName: string; now: Date },
): Promise<void> {
  if (!p.sdtMoi) return;
  const bienMoi = phoneVariants(p.sdtMoi);
  // Cùng một số viết khác cách ⇒ không phải đổi số.
  if (!bienMoi.length || phoneVariants(p.sdtCu ?? "").some((s) => bienMoi.includes(s))) return;
  const keThua = await xetThuaKeBac(p.sdtMoi, null, p.leadId);
  if (keThua.kieu !== "GIU") return;
  const lead = await tx.lead.findUnique({ where: { id: p.leadId }, select: { familyConsentStage: true } });
  // Hồ sơ vốn đã bị cổng «không gọi» chặn thì không có gì để báo.
  if (!lead || !duocVaoTuyenSinh(lead.familyConsentStage)) return;

  const lyDo = "Số điện thoại mới đang giữ mức chưa đồng ý tư vấn theo hồ sơ khác cùng số";
  await logLeadAudit({
    leadId: p.leadId,
    action: "UPDATE",
    actorId: p.actorId,
    actorName: p.actorName,
    newValues: { mucDangGiu: keThua.bac, thuaKeTu: keThua.tuLeadId, luc: p.now.toISOString() },
    changedFields: ["mucDangGiu"],
    reason: lyDo,
    tx,
  });
  await recordLeadActivity({
    tx,
    leadId: p.leadId,
    actorName: "Hệ thống (Góc gia đình)",
    type: "NOTE",
    content: `${lyDo}. Hệ thống KHÔNG tự đổi mức đồng ý hay người phụ trách: quản lý xem lại trước khi liên hệ ngoài việc chăm sóc học viên.`,
    metadata: SYSTEM_ACTIVITY_META,
  });
}

/** Bản theo lô cho nhập tệp: MỘT câu đọc cho cả tệp. Nhập tệp không bao giờ là cửa nâng bậc. */
export async function xetThuaKeBacTheoLo(phones: string[]): Promise<(phone: string) => ThuaKeBac> {
  const tatCa = [...new Set(phones.flatMap((p) => phoneVariants(p)))];
  const rows = tatCa.length ? await docHoSoCung(tatCa) : [];
  return (phone) => {
    const bienThe = new Set(phoneVariants(phone));
    return phanXu(rows.filter((r) => r.phone !== null && bienThe.has(r.phone)), null);
  };
}

type HoSoCung = {
  id: string;
  phone: string | null;
  familyConsentStage: string | null;
  familyConsultConsentAt: Date | null;
  createdAt: Date;
  deletedAt: Date | null;
};

function docHoSoCung(bienThe: string[]): Promise<HoSoCung[]> {
  return db.lead.findMany({
    where: { phone: { in: bienThe } },
    select: { id: true, phone: true, familyConsentStage: true, familyConsultConsentAt: true, createdAt: true, deletedAt: true },
    orderBy: { createdAt: "desc" },
  });
}

function phanXu(cu: HoSoCung[], cua: CuaNangBac | null): ThuaKeBac {
  const chuaDongY = cu.filter((l) => !duocVaoTuyenSinh(l.familyConsentStage));
  if (!chuaDongY.length) return { kieu: "KHONG" };
  // Hồ sơ chưa-đồng-ý mới nhất; lời đồng ý phải SAU mốc đó. Hồ sơ TU_VAN không ghi mốc ⇒ lấy ngày tạo.
  const chanMoiNhat = Math.max(...chuaDongY.map((l) => l.createdAt.getTime()));
  const daGo = cu.some(
    (l) => l.familyConsentStage === "TU_VAN" && !l.deletedAt && (l.familyConsultConsentAt ?? l.createdAt).getTime() > chanMoiNhat,
  );
  if (daGo) return { kieu: "KHONG" };
  // Đồng ý nhận tin cộng dồn như mọi chỗ khác (`gopGiaiDoan`); giá trị lạ ⇒ mức thấp nhất.
  const bac: BacChuaDongY = chuaDongY.some((l) => l.familyConsentStage === "NHAN_TIN") ? "NHAN_TIN" : "TAI_LIEU";
  const tuLeadId = chuaDongY[0]!.id;
  return cua ? { kieu: "NANG", cua, bacCu: bac, tuLeadId } : { kieu: "GIU", bac, tuLeadId };
}

/** Cột đưa vào câu tạo lead. */
export function cotThuaKe(k: ThuaKeBac, now: Date) {
  if (k.kieu === "KHONG") return {};
  return k.kieu === "GIU" ? { familyConsentStage: k.bac } : { familyConsentStage: "TU_VAN", familyConsultConsentAt: now };
}

/** Câu hiện cho người nhập tay / nhập tệp khi hồ sơ mới giữ mức chưa đồng ý. */
export const GHI_CHU_GIU_BAC =
  "Số điện thoại này có hồ sơ cũ chưa đồng ý tư vấn — hồ sơ mới giữ mức đó: không gán tư vấn viên, không gọi. Nếu chính phụ huynh yêu cầu tư vấn, hãy ghi nhận yêu cầu trên hồ sơ.";

/** Vết đi CÙNG giao dịch tạo lead. */
export async function ghiVetThuaKe(tx: Prisma.TransactionClient, leadId: string, k: ThuaKeBac, p: LuotGui): Promise<void> {
  if (k.kieu === "KHONG") return;
  const nang = k.kieu === "NANG" ? vetNangBac(k.cua, p) : null;
  await logLeadAudit({
    leadId,
    action: "UPDATE",
    actorId: nang?.actorId ?? null,
    actorName: nang?.actorName ?? "Hệ thống (thừa kế mức đồng ý)",
    oldValues: { familyConsentStage: k.kieu === "NANG" ? k.bacCu : k.bac },
    newValues: nang
      ? { familyConsentStage: "TU_VAN", ...nang.chiTiet, thuaKeTu: k.tuLeadId }
      : { familyConsentStage: k.kieu === "GIU" ? k.bac : null, thuaKeTu: k.tuLeadId, maLuot: p.maLuot, luc: p.now.toISOString() },
    changedFields: ["familyConsentStage"],
    reason: nang?.lyDo ?? "Giữ mức chưa đồng ý tư vấn theo hồ sơ cũ cùng số điện thoại",
    tx,
  });
  await recordLeadActivity({
    tx,
    leadId,
    actorName: "Hệ thống (Góc gia đình)",
    type: "NOTE",
    content: nang ? `${nang.lyDo} — được liên hệ tư vấn.` : GHI_CHU_GIU_BAC,
    metadata: SYSTEM_ACTIVITY_META,
  });
}

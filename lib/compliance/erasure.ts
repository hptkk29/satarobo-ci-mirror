import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { writeAudit, type AuditActor } from "@/lib/audit/audit-log";
import { TIEN_TO_TEN_DA_AN_DANH } from "@/lib/students/da-an-danh";
import {
  TEN_TEP_DA_XOA,
  anDanhSnapshotChungNhan,
  type DemAnDanhOnline,
} from "@/lib/compliance/erasure-online";

// =============================================================================
// C6 / NĐ13 — Quyền XÓA (ẩn danh) dữ liệu cá nhân học viên.
// Ẩn danh PII (tên/SĐT/email/ngày sinh/địa chỉ/ghi chú) NHƯNG GIỮ bản ghi nghiệp
// vụ/tài chính (enrollment/payment) theo nghĩa vụ lưu trữ — chỉ cắt liên kết PII.
// Không hard-delete (tránh mất toàn vẹn sổ sách). Audit bắt buộc.
// =============================================================================

export type StudentPiiErasure = {
  name: string;
  dateOfBirth: null;
  gender: null;
  phone: null;
  email: null;
  avatarUrl: null;
  parentName: null;
  parentPhone: null;
  parentEmail: null;
  // 25/09/2026 — 3 ô người lớn mới trên hồ sơ HV (cùng nghĩa Lead.parentGender/parentDob/
  // facebookUrl). Ngày sinh + link Facebook định danh được một người ⇒ xoá theo NĐ13.
  parentGender: null;
  parentDob: null;
  parentFacebookUrl: null;
  address: null;
  // 01/11/2026 — giấy tờ tùy thân: CCCD học viên (cột mới) + CCCD phụ huynh (trước đây KHÔNG nằm trong
  // luồng xoá dù là PII nhạy cảm nhất của hồ sơ).
  nationalId: null;
  parentNationalId: null;
  notes: null;
  // 25/09/2026 — liên kết về LEAD nguồn. Lead còn giữ tên + SĐT phụ huynh, nên để nguyên
  // cột này là để hồ sơ đã ẩn danh vẫn TRỎ về danh tính gia đình (khối "Lead nguồn" trên
  // màn học viên in ra ngay cạnh tên "[Đã xoá …]"). Cắt ở đây đúng tinh thần "cắt liên kết
  // PII" ở đầu file. Chiều NGƯỢC (không nối lại) do `lib/students/da-an-danh.ts` canh.
  leadId: null;
  leadChildId: null;
};

/** PURE — giá trị ẩn danh cho 1 student (tên thay bằng mã ngắn để truy vết nội bộ). */
export function buildErasureData(studentId: string): StudentPiiErasure {
  return {
    // Tiền tố lấy từ hằng DÙNG CHUNG: mọi đường nối lead nhận ra học viên đã ẩn danh bằng
    // đúng chuỗi này — gõ lại ở đây là hai nơi có ngày lệch nhau (NFC/NFD, dấu cách…).
    name: `${TIEN_TO_TEN_DA_AN_DANH} ${studentId.slice(0, 6)}]`,
    dateOfBirth: null,
    gender: null,
    phone: null,
    email: null,
    avatarUrl: null,
    parentName: null,
    parentPhone: null,
    parentEmail: null,
    parentGender: null,
    parentDob: null,
    parentFacebookUrl: null,
    address: null,
    nationalId: null,
    parentNationalId: null,
    notes: null,
    leadId: null,
    leadChildId: null,
  };
}

/**
 * E-LEARNING ONLINE (`Onl*`) — cùng giao dịch, cùng mô hình: GHI ĐÈ cột PII, KHÔNG xoá dòng (nên khoá ngoại
 * `ON DELETE RESTRICT` về Student không bao giờ kích hoạt). Danh sách cột + cột GIỮ có lý do nằm ở
 * `erasure-online.ts` (lưới `erasure-online.test.ts` canh sổ ↔ mã ghi). Chỉ chạm dòng của ĐÚNG học viên này.
 * KHÔNG ghi `OnlEntitlementEvent` (sổ bất biến — trigger sẽ ROLLBACK cả lượt xoá).
 */
async function anDanhDuLieuOnline(
  tx: Prisma.TransactionClient,
  studentId: string,
  tenAnDanh: string,
): Promise<DemAnDanhOnline> {
  const chungNhan = await tx.onlCertificate.updateMany({
    where: { studentId },
    data: { studentName: tenAnDanh },
  });

  // `renderSnapshotJson.texts.hoTen` — `dungPdfTheoMa` ưu tiên bản chụp hơn cột `studentName`.
  const chup = await tx.onlCertificate.findMany({
    where: { studentId },
    select: { id: true, renderSnapshotJson: true },
  });
  let banChupChungNhan = 0;
  let banChupHong = 0;
  for (const c of chup) {
    const kq = anDanhSnapshotChungNhan(c.renderSnapshotJson, tenAnDanh);
    if (!kq.doi) continue;
    await tx.onlCertificate.update({
      where: { id: c.id },
      data: {
        renderSnapshotJson: kq.snapshot === null ? Prisma.DbNull : (kq.snapshot as Prisma.InputJsonObject),
      },
    });
    banChupChungNhan += 1;
    if (kq.hong) banChupHong += 1;
  }

  const baiNop = await tx.onlSubmission.updateMany({
    where: { studentId },
    data: { fileName: TEN_TEP_DA_XOA },
  });
  const nhapLuot = await tx.onlAttemptDraft.updateMany({
    where: { studentId },
    data: { deviceId: null },
  });

  return {
    chungNhan: chungNhan.count,
    banChupChungNhan,
    banChupHong,
    baiNop: baiNop.count,
    nhapLuot: nhapLuot.count,
  };
}

/**
 * Áp dụng ẩn danh: cập nhật Student + ẩn nội dung tự do liên quan (tin nhắn, nhận
 * xét buổi, ghi chú đánh giá kỹ năng). Ghi AuditLog. SUPER_ADMIN gọi (gate ở action).
 */
export async function applyStudentErasure(
  studentId: string,
  actor: AuditActor,
  reason: string,
): Promise<{ ok: boolean; error?: string }> {
  const student = await db.student.findUnique({
    where: { id: studentId },
    select: { id: true, name: true, centerId: true, leadId: true, leadChildId: true },
  });
  if (!student) return { ok: false, error: "Không tìm thấy học viên" };

  const data = buildErasureData(studentId);
  await db.$transaction(async (tx) => {
    await tx.student.update({ where: { id: studentId }, data });
    // 20/12/2026 — phiếu lead nay cũng giữ CCCD (nhập lúc tạo đơn). Xoá trước khi liên kết bị cắt, kẻo không còn đường tìm lại.
    if (student.leadChildId) await tx.leadChild.updateMany({ where: { id: student.leadChildId }, data: { nationalId: null } });
    if (student.leadId) await tx.lead.updateMany({ where: { id: student.leadId }, data: { parentNationalId: null } });

    // Ẩn nội dung tự do gắn HV (best-effort trong tx).
    await tx.studentSkillAssessment.updateMany({ where: { studentId }, data: { note: null } });
    // D6 (reconcile) — nhắn tin dùng ConversationMessage per-enrollment (main).
    const enrolls = await tx.enrollment.findMany({
      where: { studentId },
      select: { id: true },
    });
    if (enrolls.length) {
      await tx.conversationMessage.updateMany({
        where: { enrollmentId: { in: enrolls.map((e) => e.id) } },
        data: { body: "[Đã xoá theo yêu cầu]" },
      });
    }

    // E-learning Online: tên chụp trên chứng nhận + tên tệp bài nộp + mã thiết bị nháp (cùng tx).
    const online = await anDanhDuLieuOnline(tx, studentId, data.name);

    await writeAudit({
      actor,
      module: "compliance",
      entityType: "Student",
      entityId: studentId,
      action: "ERASE_PII",
      oldValues: { name: student.name },
      // Chỉ ĐẾM số dòng đã ghi đè — không đưa giá trị PII vào nhật ký.
      newValues: { erased: true, online },
      reason,
      orgUnitId: student.centerId,
      tx,
    });
  });

  return { ok: true };
}

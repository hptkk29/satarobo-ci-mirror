// lib/hoc-bu/phan-loai-case-db.ts — ghi PHÂN LOẠI BUỔI (BU / VUOT) của case dạy bù.
//
// Một case chứa được cả bé học bù lẫn học vượt (27/11/2026) nên cột này KHÔNG còn đúng mãi từ lúc tạo: thêm / gỡ mục làm đổi thành phần ⇒ phải đóng dấu lại
// trong CÙNG giao dịch, nếu không lưới phân công GV và công dạy gọi tên buổi theo thành phần cũ.
import { db } from "@/lib/db";
import { loaiGhiPhanLoai, loaiTuNguon, MA_PHAN_LOAI_THEO_LOAI, type LoaiBuVuot } from "@/lib/hoc-bu/loai-bu-vuot";
import { danhDauCanDongBo } from "@/lib/parttime/dong-bo";
import type { NguoiThaoTac } from "@/lib/parttime/phan-cong-db";

type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];

/**
 * Mã phân loại buổi theo loại: học VƯỢT ⇒ `VUOT`, học bù ⇒ `BU`. Danh mục `VUOT` bị tắt / chưa có ⇒ rơi về `BU` (đúng hành vi trước 17/11) chứ không để trống:
 * trống nghĩa là "học chính thức" và sẽ đổi cách tính công dạy.
 */
export async function phanLoaiBu(loai: LoaiBuVuot): Promise<string | null> {
  const dm = await db.sessionCategory.findUnique({ where: { code: MA_PHAN_LOAI_THEO_LOAI[loai] }, select: { id: true, isActive: true } });
  if (dm?.isActive) return dm.id;
  if (loai === "BU") return null;
  const bu = await db.sessionCategory.findUnique({ where: { code: MA_PHAN_LOAI_THEO_LOAI.BU }, select: { id: true, isActive: true } });
  return bu?.isActive ? bu.id : null;
}

/**
 * Đọc các mục còn sống của case rồi ghi lại phân loại buổi nếu lệch. Gọi SAU phép thêm / gỡ mục, trong giao dịch người gọi.
 * Đổi thật trên case đã là lịch ⇒ đánh dấu phân công parttime cần đồng bộ lại (trả `true`). Case không còn mục nào ⇒ giữ nguyên.
 */
export async function dongDauPhanLoaiCase(tx: Tx, caseId: string, nguoi: NguoiThaoTac): Promise<boolean> {
  const muc = await tx.makeupCaseStudent.findMany({ where: { caseId, status: { not: "RELEASED" } }, select: { makeupNeed: { select: { sourceType: true } } } });
  if (muc.length === 0) return false;
  const moi = await phanLoaiBu(loaiGhiPhanLoai(muc.map((m) => loaiTuNguon(m.makeupNeed.sourceType))));
  const cu = await tx.makeupCase.findUnique({ where: { id: caseId }, select: { sessionCategoryId: true, status: true } });
  if (!cu || cu.sessionCategoryId === moi) return false;
  await tx.makeupCase.update({ where: { id: caseId }, data: { sessionCategoryId: moi } });
  // Case chờ duyệt chưa có phân công parttime (duyệt xong mới đánh dấu) ⇒ không có gì để đồng bộ.
  if (cu.status !== "SCHEDULED") return false;
  return danhDauCanDongBo(tx, [{ sourceType: "MAKEUP_CASE", sourceId: caseId }], "HOC_BU_PHAN_LOAI", nguoi);
}

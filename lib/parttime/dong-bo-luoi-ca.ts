// lib/parttime/dong-bo-luoi-ca.ts — Phân công (OperationsDutyAssignment) GHI NGƯỢC vào lưới ca (ShiftAssignment).
//
// Chủ dự án chốt 11/12/2026 (phương án B): lưới ca không được hiện lịch cũ chênh với màn Phân công.
// ⚠️ Đây là NGOẠI LỆ CÓ CHỦ ĐÍCH của D-Q3 ("công trực không đọc lưới ca"): tiền trực VẪN chỉ sinh từ dòng trực;
// lưới chỉ được CẬP NHẬT THEO để chấm công / hiển thị không nói khác Phân công.
//
// Luật (đều ở hàm thuần `quyetDinhDongBo`, test không cần DB):
//   · mã lưới = các ca trực còn sống của người đó trong ngày, ghép theo thứ tự S, C, T (S+C → SC, C+T → CT, S+C+T → SCT);
//   · ô lưới đang là NGHỈ/ĐỔI CA do đơn đã duyệt (nguồn LEAVE/SWAP) ⇒ KHÔNG đụng;
//   · ô lưới đang là mã KHÁC họ S/C/T (HC, LD, X…) ⇒ KHÔNG đụng (người hành chính / nghỉ không bị biến thành ca dạy);
//   · ô do chính đường này ghi mang `note = GHI_CHU_PHAN_CONG`; hết trực thì CHỈ ô mang dấu này mới bị xoá —
//     ô nhập tay/Excel của người khác không bị xoá nhầm. Ô Excel cũ bị thay thì mã cũ không khôi phục được (đã nói với chủ dự án);
//   · ghi qua `chayLenhO` (khoá advisory, chỉ mục một ô ACTIVE, cổng kỳ chốt, xếp hàng tính lại công) trong CÙNG transaction của dòng trực.
import { GHI_CHU_O_THEO_PHAN_CONG } from "@/lib/cham-cong/o-theo-phan-cong";
import type { Prisma } from "@prisma/client";
import { chayLenhO, type KetO } from "@/lib/cham-cong/ghi-o";
import { loadCenterMap, resolveHomeCenter } from "@/lib/cham-cong/home-center";

export const GHI_CHU_PHAN_CONG = GHI_CHU_O_THEO_PHAN_CONG;
const THU_TU = ["S", "C", "T"] as const;
const HO_CA = new Set(["S", "C", "T", "SC", "CS", "CT", "ST", "SCT"]);
const TRANG_THAI_SONG = ["PROPOSED", "WAITING_ACCEPTANCE", "ACCEPTED", "ACTIVE", "COMPLETED"] as const;

/** Mã ô lưới từ các ca trực (null = không có ca nào hợp lệ). Thứ tự cố định S, C, T. */
export function maLuoiTuTruc(caTruc: readonly string[]): string | null {
  const co = THU_TU.filter((c) => caTruc.includes(c));
  return co.length ? co.join("") : null;
}

export type ODangCo = { source: string; templateCode: string; note: string | null } | null;
export type QuyetDinhDongBo = { loai: "GHI"; code: string } | { loai: "XOA" } | { loai: "BO_QUA"; lyDo: string };

export function quyetDinhDongBo(caTruc: readonly string[], o: ODangCo): QuyetDinhDongBo {
  const code = maLuoiTuTruc(caTruc);
  if (o && (o.source === "LEAVE" || o.source === "SWAP")) return { loai: "BO_QUA", lyDo: "ô nghỉ/đổi ca do đơn đã duyệt" };
  const laCuaPhanCong = o?.note === GHI_CHU_PHAN_CONG;
  if (o && !laCuaPhanCong && !HO_CA.has(o.templateCode)) return { loai: "BO_QUA", lyDo: `ô "${o.templateCode}" không thuộc họ ca dạy` };
  if (!code) return o && laCuaPhanCong ? { loai: "XOA" } : { loai: "BO_QUA", lyDo: "không còn trực và ô không do Phân công ghi" };
  return { loai: "GHI", code };
}

/** Gọi SAU khi giao/huỷ trực, TRONG cùng transaction. `ngay` = "YYYY-MM-DD". Trả kết quả của `chayLenhO` (null = luật bỏ qua, không gọi) để backfill đếm được ô bị cổng kỳ chốt chặn. */
export async function dongBoLuoiTuTruc(tx: Prisma.TransactionClient, p: { userId: string; ngay: string; actorId: string | null }): Promise<KetO | null> {
  const workDate = new Date(`${p.ngay}T00:00:00Z`);
  const [dong, o, home, centerMap] = await Promise.all([
    tx.operationsDutyAssignment.findMany({ where: { userId: p.userId, workDate, status: { in: [...TRANG_THAI_SONG] } }, select: { shiftCode: true } }),
    tx.shiftAssignment.findFirst({ where: { userId: p.userId, workDate, status: "ACTIVE" }, select: { source: true, templateCode: true, note: true } }),
    resolveHomeCenter(p.userId),
    loadCenterMap(),
  ]);
  const q = quyetDinhDongBo(dong.map((d) => d.shiftCode), o);
  if (q.loai === "BO_QUA") return null;
  const r = await chayLenhO({
    tx,
    ghiThat: true,
    ctx: { centerMap, canWriteCenter: () => true, actorUserId: p.actorId, homNay: null, ghiDeNhapTay: false, boQuaKyDaChot: false },
    lenhs: [{ userId: p.userId, workDate, code: q.loai === "GHI" ? q.code : null, homeUnit: home.centerCode, source: "MANUAL", note: GHI_CHU_PHAN_CONG }],
  });
  return r.ketQua[0]?.ket ?? null;
}

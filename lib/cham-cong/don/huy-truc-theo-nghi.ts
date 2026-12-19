// lib/cham-cong/don/huy-truc-theo-nghi.ts — duyệt đơn nghỉ ⇒ HUỶ ca trực trùng giờ nghỉ (chủ dự án chốt 18/12/2026: «tự huỷ luôn»).
// Luật (ca nào trùng) ở `truc-theo-nghi.ts` — thuần, có test. File này chỉ lo: tìm dòng trực sống → qua các cổng → `huyTruc`.
//
// THỨ TỰ trong handler: gọi SAU khi đã ghi ô nghỉ lên lưới (đơn cả ngày). `huyTruc` ghi ngược lưới (`dongBoLuoiTuTruc`) và luật của nó
// (`quyetDinhDongBo`) BỎ QUA ô nguồn LEAVE/SWAP ⇒ ô nghỉ vừa ghi không bị đụng, ảnh chụp `o` của đơn còn nguyên để hoàn tác. Gọi TRƯỚC thì
// ô «Theo Phân công» cũ bị xoá và ô nghỉ ghi vào chỗ trống: hoàn tác không còn ô cũ để trả.
//
// KHÔNG huỷ (GIỮ + nói rõ lý do trong câu duyệt, không im lặng) khi:
//   · kỳ chấm công của cơ sở trực đã CHỐT SỔ (LOCKED) — cùng luật `lyDoKhongGiaoDuoc` của màn Phân công: gỡ trong kỳ khoá là đổi số đã chốt;
//   · dòng trực đã có đơn vị công (WorkUnit) — tiền đã chốt thành bản ghi, đổi nó là việc của luồng xác nhận công, không phải của đơn nghỉ;
//   · người duyệt không có quyền ghi ở cơ sở của dòng trực (đơn cơ sở A, trực ở cơ sở B);
//   · ngày không thuộc SR.QD.238 hoặc ca không còn trong chính sách (không đoán giờ);
//   · khung nghỉ chỉ chạm một góc ca (< nửa) — xem `TY_LE_PHU_TOI_THIEU`.
// HUỶ thật bại (`huyTruc` trả ok:false — chỉ khi dòng vừa đổi giữa chừng) ⇒ NÉM `DecideError`: cả lượt duyệt rollback, đơn giữ nguyên chờ duyệt.
import type { Prisma } from "@prisma/client";
import { chinhSachTaiNgay } from "@/lib/parttime/chinh-sach";
import { docChinhSach } from "@/lib/parttime/phan-cong-db";
import { huyTruc } from "@/lib/parttime/truc-van-hanh-db";
import { DecideError } from "./kieu";
import { nhanCaTruc, phanLoaiTruc, type KhungNghi } from "./truc-theo-nghi";

const SONG = ["PROPOSED", "WAITING_ACCEPTANCE", "ACCEPTED", "ACTIVE", "COMPLETED"] as const;
const ymd = (d: Date) => d.toISOString().slice(0, 10);

export type TrucDaHuy = { id: string; ngay: string; ca: string; centerId: string; nguonGiao: string };
export type TrucGiu = { id: string; ngay: string; ca: string; lyDo: string };
export type KetQuaHuyTruc = { daHuy: TrucDaHuy[]; giu: TrucGiu[] };

type ThamSoDon = {
  userId: string;
  donId: string;
  /** Ngày đầu / cuối của đơn (cột `@db.Date` = nửa đêm UTC). */
  tu: Date;
  den: Date;
  /** Khung nghỉ của từng ngày "YYYY-MM-DD": cả ngày, hoặc các khoảng phút. */
  khungNghi: (ngay: string) => KhungNghi;
  canWriteCenter: (centerId: string) => boolean;
};
type DongTruc = { id: string; workDate: Date; shiftCode: string; centerId: string; nguonGiao: string };

/**
 * Bước CHỈ ĐỌC: dòng trực nào sẽ huỷ, dòng nào GIỮ (kèm lý do). Đường duyệt đơn và script dọn dữ liệu cũ dùng CHUNG hàm này — một bộ cổng,
 * không bản sao điều kiện thứ hai.
 */
export async function lapKeHoachHuyTruc(tx: Prisma.TransactionClient, p: ThamSoDon): Promise<{ huy: DongTruc[]; giu: TrucGiu[] }> {
  const giu: TrucGiu[] = [];
  const dong = await tx.operationsDutyAssignment.findMany({
    where: { userId: p.userId, workDate: { gte: p.tu, lte: p.den }, status: { in: [...SONG] } },
    select: { id: true, workDate: true, shiftCode: true, centerId: true, nguonGiao: true },
  });
  if (dong.length === 0) return { huy: [], giu };
  // Thứ tự TRONG NGÀY (Sáng → Chiều → Tối) để câu duyệt đọc xuôi; sắp theo chữ cái sẽ ra «Chiều, Sáng».
  const thuTuCa = (ma: string) => ["S", "C", "T"].indexOf(ma) + 1 || 9;
  dong.sort((a, b) => a.workDate.getTime() - b.workDate.getTime() || thuTuCa(a.shiftCode) - thuTuCa(b.shiftCode));

  const [chinhSach, ky, donViCong] = await Promise.all([
    docChinhSach(tx),
    tx.attendancePeriod.findMany({
      where: { centerId: { in: [...new Set(dong.map((d) => d.centerId))] }, periodKey: { in: [...new Set(dong.map((d) => ymd(d.workDate).slice(0, 7)))] } },
      select: { centerId: true, periodKey: true, status: true },
    }),
    // VOIDED = đơn vị đã bị huỷ, không còn là tiền ⇒ không chặn. CONFIRMED và STALE (bằng chứng đã đổi, chờ xác nhận lại) thì chặn.
    tx.workUnit.findMany({ where: { assignmentId: { in: dong.map((d) => d.id) }, status: { not: "VOIDED" } }, select: { assignmentId: true } }),
  ]);
  const kyKhoa = new Set(ky.filter((k) => k.status === "LOCKED").map((k) => `${k.centerId}|${k.periodKey}`));
  const coDonViCong = new Set(donViCong.map((w) => w.assignmentId));

  const huy: DongTruc[] = [];
  for (const d of dong) {
    const ngay = ymd(d.workDate);
    const nhan = nhanCaTruc(ngay, d.shiftCode);
    const cs = chinhSachTaiNgay(chinhSach, ngay);
    const caChinhSach = cs && cs.thamSo.loai === "SR_QD_238" ? cs.thamSo.ca : null;
    if (!caChinhSach) {
      giu.push({ id: d.id, ngay, ca: d.shiftCode, lyDo: `ca trực ${nhan}: ngày này không thuộc SR.QD.238 — không tự huỷ` });
      continue;
    }
    const pl = phanLoaiTruc({ khungNghi: p.khungNghi(ngay), caTruc: d.shiftCode, caChinhSach });
    if (pl.loai === "KHONG_TRUNG") continue;
    if (pl.loai === "KHONG_RO_GIO") {
      giu.push({ id: d.id, ngay, ca: d.shiftCode, lyDo: `ca trực ${nhan}: ca không còn trong chính sách, không rõ giờ — rà tay` });
      continue;
    }
    if (pl.loai === "GIU_CHI_CHAM") {
      giu.push({ id: d.id, ngay, ca: d.shiftCode, lyDo: `ca trực ${nhan} chỉ trùng ${pl.phutTrung}/${pl.phutCa} phút giờ nghỉ — giữ, QLCS tự quyết` });
      continue;
    }
    if (kyKhoa.has(`${d.centerId}|${ngay.slice(0, 7)}`)) {
      giu.push({ id: d.id, ngay, ca: d.shiftCode, lyDo: `ca trực ${nhan}: kỳ ${ngay.slice(0, 7)} đã chốt sổ — không tự huỷ` });
      continue;
    }
    if (coDonViCong.has(d.id)) {
      giu.push({ id: d.id, ngay, ca: d.shiftCode, lyDo: `ca trực ${nhan}: đã có đơn vị công được xác nhận — không tự huỷ` });
      continue;
    }
    if (!p.canWriteCenter(d.centerId)) {
      giu.push({ id: d.id, ngay, ca: d.shiftCode, lyDo: `ca trực ${nhan}: không có quyền ghi ở cơ sở của ca trực — không tự huỷ` });
      continue;
    }
    huy.push(d);
  }
  return { huy, giu };
}

export async function huyTrucTheoDonNghi(
  tx: Prisma.TransactionClient,
  p: ThamSoDon & {
    actor: { id: string | null; name: string };
    /** Mặc định `Theo đơn nghỉ đã duyệt <donId>`; script dọn dữ liệu cũ ghi rõ nguồn của nó. */
    lyDo?: string;
  },
): Promise<KetQuaHuyTruc> {
  // Quyết định TẤT CẢ trước, ghi sau — mọi lý do từ chối đứng trước phép ghi đầu tiên (luật rollback của repo).
  const { huy, giu } = await lapKeHoachHuyTruc(tx, p);
  const kq: KetQuaHuyTruc = { daHuy: [], giu };
  for (const d of huy) {
    const ngay = ymd(d.workDate);
    const r = await huyTruc(tx, { dutyId: d.id, lyDo: p.lyDo ?? `Theo đơn nghỉ đã duyệt ${p.donId}`, actor: p.actor });
    if (!r.ok) throw new DecideError(`Không huỷ được ca trực ${nhanCaTruc(ngay, d.shiftCode)} theo đơn nghỉ: ${r.loi}`);
    kq.daHuy.push({ id: d.id, ngay, ca: d.shiftCode, centerId: d.centerId, nguonGiao: d.nguonGiao });
  }
  return kq;
}

/** Câu cho người duyệt / người nộp. Rỗng ⇒ đơn không đụng tới ca trực nào (không thêm chữ thừa). */
export function cauTrucTheoNghi(kq: KetQuaHuyTruc): string[] {
  const dong: string[] = [];
  if (kq.daHuy.length) dong.push(`Huỷ ${kq.daHuy.length} ca trực trùng giờ nghỉ: ${kq.daHuy.map((x) => nhanCaTruc(x.ngay, x.ca)).join(", ")}`);
  for (const g of kq.giu) dong.push(`GIỮ ${g.lyDo}`);
  return dong;
}

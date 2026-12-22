// lib/cham-cong/don/huy-truc-don-cu.ts — DỌN dữ liệu cũ: ca trực còn sống dưới đơn nghỉ ĐÃ DUYỆT từ trước khi duyệt đơn biết huỷ trực
// (`huy-truc-theo-nghi.ts`, 18/12/2026). Dùng bởi `scripts/parttime/huy-truc-theo-don-nghi.ts` (chạy tay, owner ký — cổng ghi Wave 1).
//
// Phạm vi KHAI TƯỜNG MINH theo CẶP `idCaTruc:idDon` (đo trên prod rồi khai), không quét, không suy. Mỗi đơn được kiểm lại bằng CHÍNH luật + cổng của
// đường duyệt đơn (`lapKeHoachHuyTruc`): đơn còn APPROVED, khung nghi dựng lại từ đơn, và tập ca trực SẼ huỷ phải TRÙNG KHÍT tập đã khai —
// thừa hay thiếu một dòng là dừng cả lượt (dữ liệu đã đổi giữa lúc đo và lúc ghi).
import type { Prisma } from "@prisma/client";
import { REQ_SELECT } from "../requests";
import { DecideError, type DonCanDuyet } from "./kieu";
import { laNghiMotPhan, phutNghiTrongCa } from "./nghi-mot-phan";
import { lapKeHoachHuyTruc, type TrucGiu } from "./huy-truc-theo-nghi";
import type { KhungNghi } from "./truc-theo-nghi";

const RE_ID = /^[a-z0-9]{20,32}$/;

export type CapTrucDon = { dutyId: string; donId: string };

/** `idCaTruc:idDon,idCaTruc:idDon` → danh sách cặp. Từ chối id sai khuôn cuid, cặp trùng, ca trực khai hai lần. */
export function docDanhSachCap(raw: string): { ok: true; cap: CapTrucDon[] } | { ok: false; loi: string } {
  const phan = raw.split(/[\s,;]+/).filter(Boolean);
  if (phan.length === 0) return { ok: false, loi: "Thiếu danh sách cặp ca trực:đơn nghỉ (--cap=<idCaTruc:idDon,…>)." };
  const cap: CapTrucDon[] = [];
  const daThay = new Set<string>();
  for (const p of phan) {
    const [dutyId, donId, thua] = p.split(":");
    if (thua !== undefined || !dutyId || !donId) return { ok: false, loi: `cặp «${p}» không đúng khuôn idCaTruc:idDon.` };
    const hong = [dutyId, donId].find((x) => !RE_ID.test(x));
    if (hong) return { ok: false, loi: `id «${hong}» không đúng khuôn cuid.` };
    if (daThay.has(dutyId)) return { ok: false, loi: `ca trực ${dutyId} khai hai lần.` };
    daThay.add(dutyId);
    cap.push({ dutyId, donId });
  }
  return { ok: true, cap };
}

/** Một dòng đầu ra để owner ký / đối khớp. Chỉ id — không tên, không lý do nghỉ. */
export function dongDauRaHuyTruc(cap: readonly CapTrucDon[]): string[] {
  return cap.map((c) => ["huy-truc-theo-nghi/v1", c.dutyId, c.donId].join("|"));
}

export type KeHoachMotDon = { ok: true; donId: string; dutyIds: string[]; khungNghi: KhungNghi } | { ok: false; donId: string; loi: string };

/** Kiểm MỘT đơn: còn hiệu lực, dựng khung nghỉ, và tập ca trực sẽ huỷ == tập đã khai. CHỈ ĐỌC. */
export async function lapKeHoachMotDon(tx: Prisma.TransactionClient, donId: string, daKhai: ReadonlySet<string>): Promise<KeHoachMotDon> {
  const loi = (l: string): KeHoachMotDon => ({ ok: false, donId, loi: l });
  const don = await tx.workRequest.findUnique({ where: { id: donId }, select: REQ_SELECT });
  if (!don) return loi("không tìm thấy đơn");
  if (don.kind !== "LEAVE") return loi(`đơn không phải đơn nghỉ phép (kind=${don.kind})`);
  if (don.status !== "APPROVED") return loi(`đơn không còn ở trạng thái đã duyệt (status=${don.status}) — đơn đã huỷ/đổi thì dọn bằng tay`);
  if (!don.centerId || !don.fromDate) return loi("đơn thiếu cơ sở hoặc ngày");

  let khungNghi: KhungNghi;
  if (laNghiMotPhan(don)) {
    const lt = don.leaveTypeId ? await tx.leaveType.findUnique({ where: { id: don.leaveTypeId }, select: { paidRatio: true } }) : null;
    try {
      const donCD: DonCanDuyet = { ...don, centerId: don.centerId };
      khungNghi = (await phutNghiTrongCa(tx, donCD, (lt?.paidRatio ?? 0) > 0)).khungNghi;
    } catch (e) {
      if (e instanceof DecideError) return loi(`không dựng được khung nghỉ: ${e.message}`);
      throw e;
    }
  } else {
    khungNghi = "CA_NGAY";
  }

  const { huy, giu } = await lapKeHoachHuyTruc(tx, {
    userId: don.requesterId,
    donId,
    tu: don.fromDate,
    den: don.toDate ?? don.fromDate,
    khungNghi: () => khungNghi,
    // Script chạy bằng chữ ký owner (cổng Wave 1), không đi qua phạm vi cơ sở của một người duyệt cụ thể.
    canWriteCenter: () => true,
  });
  const sapHuy = new Set(huy.map((h) => h.id));
  const thieu = [...daKhai].filter((id) => !sapHuy.has(id));
  const thua = [...sapHuy].filter((id) => !daKhai.has(id));
  if (thieu.length || thua.length) {
    const lyDoGiu = (giu as TrucGiu[]).filter((g) => thieu.includes(g.id)).map((g) => g.lyDo);
    return loi(`tập ca trực sẽ huỷ ≠ tập đã khai — thiếu [${thieu.join(",")}] thừa [${thua.join(",")}]${lyDoGiu.length ? ` · lý do giữ: ${lyDoGiu.join("; ")}` : ""}`);
  }
  return { ok: true, donId, dutyIds: [...sapHuy], khungNghi };
}

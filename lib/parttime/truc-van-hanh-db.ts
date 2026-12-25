// lib/parttime/truc-van-hanh-db.ts — P5b · GHI / ĐỌC trực vận hành tường minh + xác nhận đơn vị trả (OPERATIONS_DUTY).
//
// Nơi gọi (server action) đã kiểm quyền: QLCS = `hr_attendance:assign` ở cơ sở trực; người trực = `userId` từ PHIÊN.
// Đơn vị trả tính bằng MỘT hàm `danhGiaTruc`; tiết dạy trong ca lấy từ đối soát P5a (`docDoiSoatThucHien`, CÙNG định nghĩa
// với màn xác nhận dạy) — không đếm lại tiết theo đường thứ hai. Không ĐỌC ShiftAssignment để tính tiền (D-Q3); từ 11/12/2026
// giao/huỷ trực còn GHI NGƯỢC ô lưới cho khớp (`dong-bo-luoi-ca.ts`) — chủ dự án chốt phương án B.
import { docKyLuatMoi } from "@/lib/phan-cong/ky-luat-db";
import { luatNgay } from "@/lib/phan-cong/cong-o";
import { TRANG_THAI_CON_HIEU_LUC } from "@/lib/cham-cong/don-trong-ngay-db";
import { gomMuonSomDaDuyet } from "@/lib/cham-cong/muon-som-da-duyet";
import "server-only";
import { Prisma, type AssignmentDecision } from "@prisma/client";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit/audit-log";
import { LUOT_CON_TINH } from "@/lib/cham-cong/sua-gio-quet";
import { khoangCoMatTrongNgay } from "./bang-chung-cong";
import { dungSaiTheoCoSo } from "./bang-chung-cong-db";
import { chinhSachTaiNgay, phutTrongNgay } from "./chinh-sach";
import { chamTheoPhanCong } from "./cham-theo-phan-cong";
import { docLoaiHopDong } from "./viec-ngay-db";
import { dongBoLuoiTuTruc } from "./dong-bo-luoi-ca";
import { docChinhSach, type NguoiThaoTac } from "./phan-cong-db";
import { trucDaNhan } from "./phan-cong";
import { danhGiaTruc, dauVanTruc, type DanhGiaTruc, type DauVaoTruc, type LopTruc, type TietTrongNgay } from "./truc-van-hanh";
import { docDoiSoatThucHien } from "./workunit-db";
import { kiemXacNhan, trangThaiHieuLuc, type LopUngVien, type QuyetDinhThucHien } from "./workunit";
import { docTruTienTruc } from "./luoi-tuan-db";
import { canQlcsQuyetSoCa, loiTienTru, tienTruGoiY, xetXacNhanTruc, type KetQuaXacNhanTruc } from "./xac-nhan-cong";

type Tx = Prisma.TransactionClient;
const MODULE = "hr_attendance";
const ENTITY = "OperationsDutyAssignment";
export const HANH_DONG_TRUC = {
  TAO: "PT_DUTY_CREATED",
  HUY: "PT_DUTY_CANCELLED",
  NHAN: "PT_DUTY_ACCEPTED",
  TU_CHOI: "PT_DUTY_DECLINED",
} as const;
const SONG = ["PROPOSED", "WAITING_ACCEPTANCE", "ACCEPTED", "ACTIVE", "COMPLETED"] as const;
const ngayDate = (ymd: string) => new Date(`${ymd}T00:00:00Z`);
const ymd = (d: Date) => d.toISOString().slice(0, 10);

export type KetQua<T = object> = ({ ok: true } & T) | { ok: false; loi: string };

// ─── Giao / huỷ / nhận ──────────────────────────────────────────────────────────────────────

export async function giaoTruc(
  tx: Tx,
  p: {
    userId: string;
    centerId: string;
    ngay: string;
    shiftCode: string;
    note: string | null;
    /** TAY = QLCS giao · AP_KHUNG = áp khung lịch (GĐ4). BẮT BUỘC (luật 7). */
    nguonGiao: "TAY" | "AP_KHUNG";
    actor: NguoiThaoTac;
  },
): Promise<KetQua<{ id: string }>> {
  const cs = chinhSachTaiNgay(await docChinhSach(tx), p.ngay);
  if (!cs || cs.thamSo.loai !== "SR_QD_238") return { ok: false, loi: "Ngày này không thuộc SR.QD.238 — không giao trực." };
  if (!cs.thamSo.ca.some((c) => c.ma === p.shiftCode)) return { ok: false, loi: `Ca "${p.shiftCode}" không có trong chính sách tại ngày này.` };
  const trung = await tx.operationsDutyAssignment.findFirst({ where: { userId: p.userId, workDate: ngayDate(p.ngay), shiftCode: p.shiftCode, status: { in: [...SONG] } }, select: { id: true } });
  if (trung) return { ok: false, loi: "Người này đã được giao trực ca này rồi." };
  const d = await tx.operationsDutyAssignment.create({
    // orgUnitId KHÔNG truyền: ghi kép (`lib/org/dual-write.ts`) tự điền từ centerId — truyền `null` là chặn nó.
    // Chốt GĐ0 số 1: giao là có hiệu lực — không còn bước người trực nhận / từ chối.
    data: { userId: p.userId, centerId: p.centerId, workDate: ngayDate(p.ngay), shiftCode: p.shiftCode, policyVersionId: cs.id, assignedById: p.actor.id, note: p.note, nguonGiao: p.nguonGiao, status: "ACCEPTED" },
    select: { id: true, orgUnitId: true },
  });
  await writeAudit({ actor: p.actor, module: MODULE, entityType: ENTITY, entityId: d.id, action: HANH_DONG_TRUC.TAO, newValues: { userId: p.userId, ngay: p.ngay, shiftCode: p.shiftCode, centerId: p.centerId, nguonGiao: p.nguonGiao, status: "ACCEPTED" }, orgUnitId: d.orgUnitId, tx });
  await dongBoLuoiTuTruc(tx, { userId: p.userId, ngay: p.ngay, actorId: p.actor.id });
  return { ok: true, id: d.id };
}

export async function huyTruc(tx: Tx, p: { dutyId: string; lyDo: string; actor: NguoiThaoTac }): Promise<KetQua> {
  const d = await tx.operationsDutyAssignment.findUnique({ where: { id: p.dutyId }, select: { status: true, orgUnitId: true, userId: true, workDate: true } });
  if (!d) return { ok: false, loi: "Không tìm thấy dòng trực." };
  if (!(SONG as readonly string[]).includes(d.status)) return { ok: false, loi: "Dòng trực đã không còn hiệu lực." };
  const u = await tx.operationsDutyAssignment.updateMany({ where: { id: p.dutyId, status: d.status }, data: { status: "CANCELLED" } });
  if (u.count === 0) return { ok: false, loi: "Dòng trực vừa thay đổi — tải lại trang." };
  await writeAudit({ actor: p.actor, module: MODULE, entityType: ENTITY, entityId: p.dutyId, action: HANH_DONG_TRUC.HUY, oldValues: { status: d.status }, newValues: { status: "CANCELLED" }, reason: p.lyDo, orgUnitId: d.orgUnitId, tx });
  await dongBoLuoiTuTruc(tx, { userId: d.userId, ngay: ymd(d.workDate), actorId: p.actor.id });
  return { ok: true };
}

/** Người trực tự nhận / từ chối (KHÔNG có đường nhận thay). Chỉ trước khi ca kết thúc. */
export async function quyetDinhTruc(
  tx: Tx,
  p: { dutyId: string; nguoiBam: { id: string; name: string }; quyetDinh: AssignmentDecision; phienBanDaXem: number; lyDo: string | null; now: Date },
): Promise<KetQua> {
  const d = await tx.operationsDutyAssignment.findUnique({ where: { id: p.dutyId } });
  if (!d) return { ok: false, loi: "Không tìm thấy dòng trực." };
  if (d.userId !== p.nguoiBam.id) return { ok: false, loi: "Chỉ người được giao mới nhận / từ chối được trực này." };
  if (d.status !== "WAITING_ACCEPTANCE") return { ok: false, loi: "Dòng trực không ở trạng thái chờ xác nhận." };
  if (d.assignmentVersion !== p.phienBanDaXem) return { ok: false, loi: "Dòng trực vừa thay đổi — tải lại trang." };
  const lyDo = p.lyDo?.trim() ?? "";
  if (p.quyetDinh === "DECLINED" && lyDo.length < 5) return { ok: false, loi: "Ghi lý do từ chối (tối thiểu 5 ký tự)." };
  const cs = chinhSachTaiNgay(await docChinhSach(tx), ymd(d.workDate));
  const ca = cs && cs.thamSo.loai === "SR_QD_238" ? cs.thamSo.ca.find((c) => c.ma === d.shiftCode) : null;
  if (!ca) return { ok: false, loi: "Ca trực không còn trong chính sách." };
  if (p.now.getTime() >= new Date(`${ymd(d.workDate)}T${ca.den}:00+07:00`).getTime()) return { ok: false, loi: "Ca trực đã kết thúc — không nhận được nữa." };
  const u = await tx.operationsDutyAssignment.updateMany({ where: { id: d.id, status: "WAITING_ACCEPTANCE", assignmentVersion: d.assignmentVersion }, data: { status: p.quyetDinh } });
  if (u.count === 0) return { ok: false, loi: "Dòng trực vừa thay đổi — tải lại trang." };
  await tx.operationsDutyAcceptance.create({
    data: { dutyId: d.id, assignmentVersion: d.assignmentVersion, userId: d.userId, decision: p.quyetDinh, decisionNote: lyDo || null, decidedAt: p.now, centerId: d.centerId, orgUnitId: d.orgUnitId },
  });
  await writeAudit({ actor: p.nguoiBam, module: MODULE, entityType: ENTITY, entityId: d.id, action: p.quyetDinh === "ACCEPTED" ? HANH_DONG_TRUC.NHAN : HANH_DONG_TRUC.TU_CHOI, newValues: { phienBan: d.assignmentVersion }, reason: lyDo || undefined, orgUnitId: d.orgUnitId, tx });
  return { ok: true };
}

// ─── Đọc ────────────────────────────────────────────────────────────────────────────────────

const CHON_TRUC = {
  id: true,
  userId: true,
  centerId: true,
  orgUnitId: true,
  workDate: true,
  shiftCode: true,
  status: true,
  assignmentVersion: true,
  acceptances: { select: { assignmentVersion: true, decision: true } },
} satisfies Prisma.OperationsDutyAssignmentSelect;
type TrucDoc = Prisma.OperationsDutyAssignmentGetPayload<{ select: typeof CHON_TRUC }>;

export type DongTruc = {
  dutyId: string;
  userId: string;
  centerId: string;
  ngay: string;
  shiftCode: string;
  status: string;
  phienBan: number;
  danhGia: DanhGiaTruc;
  dauVan: string;
  policyVersionId: string | null;
  kyKhoa: boolean;
  xacNhan: { decision: string; reason: string | null; decidedAt: Date } | null;
  /**
   * Muộn/sớm của ca so với khung ca, ĐÃ trừ giờ được phép theo đơn muộn/sớm đã duyệt (chốt 11/12/2026: hệ thống chỉ ĐỀ XUẤT, QLCS quyết).
   * null = không xét được (ca chưa hết / không có khung). MỘT nguồn cho màn chờ quyết, cổng `xacNhanTruc` và kế hoạch chốt kỳ.
   */
  deXuat: KetQuaXacNhanTruc | null;
  /** Tiền của ca khi không trừ gì (đơn vị trả × đơn giá ca), đồng. null = chưa tính được. */
  tienCa: number | null;
  /**
   * Số tiền trừ điền sẵn cho QLCS (`tienTruGoiY`), GỒM phần đã trừ theo đơn muộn/sớm. Phần theo đơn rải lần lượt qua các ca của ngày như
   * `ghepLuoi`, nên chỉ đúng khi đọc ĐỦ ca trong ngày của cơ sở (`docTrucCoSo` / `docTrucDeGhi`) — `xacNhanTruc` không dùng số này.
   */
  tienTruGoiY: number | null;
  /** Công của người này NGÀY này tính theo phân công (parttime, ngày luật mới) — chỉ nhóm này mới có quyết định số ca ở ngày luật mới. */
  theoPhanCong: boolean;
  donVi: { id: string; quantity: string; rateSnapshot: number; status: "CONFIRMED" | "STALE" | "VOIDED"; hieuLuc: "CONFIRMED" | "STALE" | "VOIDED" } | null;
};

/**
 * Trực của MỘT cơ sở × khoảng ngày (mọi trạng thái — dòng huỷ hiện KHONG_AP_DUNG). Số câu tra không phụ thuộc số dòng trực:
 * tiết dạy đọc bằng đối soát P5a theo TỪNG CƠ SỞ có tiết (số cơ sở, không phải số tiết).
 */
export async function docTrucCoSo(p: { centerId: string; tu: string; den: string; now: Date }): Promise<DongTruc[]> {
  const truc = await db.operationsDutyAssignment.findMany({
    where: { centerId: p.centerId, workDate: { gte: ngayDate(p.tu), lte: ngayDate(p.den) } },
    orderBy: [{ workDate: "asc" }, { shiftCode: "asc" }],
    select: CHON_TRUC,
  });
  return danhGiaDanhSach(truc, p);
}

async function danhGiaDanhSach(truc: TrucDoc[], p: { tu: string; den: string; now: Date }): Promise<DongTruc[]> {
  if (!truc.length) return [];
  const nguoi = [...new Set(truc.map((t) => t.userId))];
  const thang = [...new Set([p.tu.slice(0, 7), p.den.slice(0, 7)])];
  const [chinhSach, tietPc, luot, donViRaw, xacNhanRaw, kyKhoaRaw, dungSai, loaiHd, tuKy, donMuonSom] = await Promise.all([
    docChinhSach(),
    db.sessionStaffAssignment.findMany({
      where: { userId: { in: nguoi }, ngay: { gte: ngayDate(p.tu), lte: ngayDate(p.den) }, role: { in: ["MAIN_TEACHER", "TEACHING_ASSISTANT"] } },
      select: { centerId: true },
      distinct: ["centerId"],
    }),
    db.staffTimeLog.findMany({ where: { userId: { in: nguoi }, workDate: { gte: ngayDate(p.tu), lte: ngayDate(p.den) }, ...LUOT_CON_TINH }, select: { id: true, userId: true, workDate: true, loggedAt: true, direction: true, centerId: true, flags: true } }),
    db.workUnit.findMany({ where: { assignmentId: { in: truc.map((t) => t.id) }, workUnitType: "OPERATIONS_DUTY", status: { not: "VOIDED" } }, select: { id: true, assignmentId: true, assignmentVersion: true, evidenceFingerprint: true, status: true, quantity: true, rateSnapshot: true } }),
    db.workConfirmation.findMany({ where: { assignmentId: { in: truc.map((t) => t.id) } }, orderBy: [{ decidedAt: "desc" }, { id: "desc" }], select: { assignmentId: true, assignmentVersion: true, evidenceFingerprint: true, decision: true, reason: true, decidedAt: true } }),
    db.attendancePeriod.findMany({ where: { centerId: { in: [...new Set(truc.map((t) => t.centerId))] }, periodKey: { in: thang }, status: "LOCKED" }, select: { centerId: true, periodKey: true } }),
    dungSaiTheoCoSo([...new Set(truc.map((t) => t.centerId))]),
    docLoaiHopDong(nguoi),
    docKyLuatMoi(),
    db.workRequest.findMany({
      where: { requesterId: { in: nguoi }, kind: "LATE_EARLY", status: { in: [...TRANG_THAI_CON_HIEU_LUC] }, effectVersion: { gte: 1 }, fromDate: { gte: ngayDate(p.tu), lte: ngayDate(p.den) } },
      select: { requesterId: true, fromDate: true, detail: true, startTime: true },
    }),
  ]);
  const donTheoNgay = new Map<string, { detail: string | null; startTime: string | null }[]>();
  for (const d of donMuonSom) {
    if (!d.fromDate) continue;
    const k = `${d.requesterId}|${ymd(d.fromDate)}`;
    donTheoNgay.set(k, [...(donTheoNgay.get(k) ?? []), { detail: d.detail, startTime: d.startTime }]);
  }
  // Tiết dạy: CÙNG đối soát P5a — một lượt cho mỗi cơ sở có tiết của những người trực này.
  const doiSoat = await Promise.all(tietPc.map((c) => docDoiSoatThucHien({ centerId: c.centerId, tu: p.tu, den: p.den, now: p.now })));
  const tietCua = new Map<string, TietTrongNgay[]>();
  for (const ds of doiSoat)
    for (const d of ds.dong) {
      if (!nguoi.includes(d.bc.userId)) continue;
      // Không phải tiết DẠY được trả (LEGACY, TRIAL, buổi huỷ) ⇒ không đếm, không chặn.
      if (d.ungVien.lop === "KHONG_AP_DUNG") continue;
      // Q1 ↔ Q2: tiết LỆCH chuẩn — kể cả đã có ghi đè số tiết — vẫn KHÔNG đếm vào ca trực (1 / 0,5 / 0): ghi đè nói "buổi = mấy
      // tiết", không nói "chiếm bao nhiêu ca trực". Chưa ai quyết điều đó ⇒ giữ chặn (docs 13-CUTOVER-DECISIONS §Q1).
      const quyet: TietTrongNgay["quyet"] = d.ungVien.lyDo.includes("THOI_LUONG_KHONG_CHUAN") || d.ungVien.donViTiet?.trangThai === "GHI_DE"
        ? "Q1_KHONG_CHUAN"
        : d.donVi?.hieuLuc === "CONFIRMED"
          ? "XAC_NHAN"
          : d.xacNhan?.decision === "REJECTED"
            ? "TU_CHOI"
            : "CHUA";
      const k = `${d.bc.userId}|${d.bc.workDate}`;
      if (!d.bc.requiredTo || d.ungVien.thoiLuongDayPhut == null) continue;
      // Giờ DẠY (không gồm 10' chuẩn bị): kết thúc − thời lượng dạy.
      const batDau = new Date(d.bc.requiredTo.getTime() - d.ungVien.thoiLuongDayPhut * 60_000);
      tietCua.set(k, [...(tietCua.get(k) ?? []), { assignmentId: d.bc.assignmentId, gioBatDau: hhmm(batDau), gioKetThuc: hhmm(d.bc.requiredTo), quyet }]);
    }
  const luotCua = new Map<string, typeof luot>();
  for (const l of luot) {
    const k = `${l.userId}|${ymd(l.workDate)}`;
    luotCua.set(k, [...(luotCua.get(k) ?? []), l]);
  }
  const khoa = new Set(kyKhoaRaw.map((k) => `${k.centerId}|${k.periodKey}`));
  const conTruDon = new Map<string, number>();
  for (const centerId of new Set(truc.map((t) => t.centerId)))
    for (const [k, x] of await docTruTienTruc({ nguoi, centerId, khoang: { gte: ngayDate(p.tu), lte: ngayDate(p.den) } })) conTruDon.set(`${centerId}|${k}`, x);
  const ds = truc.map((t): DongTruc => {
    const ngay = ymd(t.workDate);
    const cs = chinhSachTaiNgay(chinhSach, ngay);
    const bamTrung = dungSai.get(t.centerId)?.bamTrungPhut ?? 2;
    const v: DauVaoTruc = {
      thamSo: cs?.thamSo ?? null,
      ngay,
      shiftCode: t.shiftCode,
      centerId: t.centerId,
      conSong: (SONG as readonly string[]).includes(t.status),
      // Chốt GĐ0 số 1 (giống phân công 20/10): dòng trực ĐÃ GÁN là đã nhận; lời mời cũ chờ nhận thì còn bản ghi xác nhận làm bằng chứng.
      daNhan: trucDaNhan(t),
      tiet: tietCua.get(`${t.userId}|${ngay}`) ?? [],
      khoang: khoangCoMatTrongNgay(luotCua.get(`${t.userId}|${ngay}`) ?? [], bamTrung),
      now: p.now,
    };
    const danhGia = danhGiaTruc(v);
    const dauVan = dauVanTruc({ dutyId: t.id, phienBan: t.assignmentVersion, v, d: danhGia });
    const kyKhoa = khoa.has(`${t.centerId}|${ngay.slice(0, 7)}`);
    const w = donViRaw.find((x) => x.assignmentId === t.id);
    const xn = xacNhanRaw.find((x) => x.assignmentId === t.id && x.assignmentVersion === t.assignmentVersion && x.evidenceFingerprint === dauVan) ?? null;
    const ht = (SONG as readonly string[]).includes(t.status) ? { assignmentVersion: t.assignmentVersion, dauVan } : null;
    const cuaSo = gomMuonSomDaDuyet(donTheoNgay.get(`${t.userId}|${ngay}`) ?? []);
    const deXuat =
      danhGia.khung && !danhGia.lyDo.includes("CHUA_HET_CA")
        ? xetXacNhanTruc({ ca: { tu: phutTrongNgay(danhGia.khung.tu), den: phutTrongNgay(danhGia.khung.den) }, vao: danhGia.luotVao, ra: danhGia.luotRa, duocDenLuc: cuaSo.denLuc, duocVeLuc: cuaSo.veLuc })
        : null;
    return {
      dutyId: t.id,
      userId: t.userId,
      centerId: t.centerId,
      ngay,
      shiftCode: t.shiftCode,
      status: t.status,
      phienBan: t.assignmentVersion,
      danhGia,
      dauVan,
      policyVersionId: cs?.id ?? null,
      kyKhoa,
      xacNhan: xn && { decision: xn.decision, reason: xn.reason, decidedAt: xn.decidedAt },
      deXuat,
      tienCa: danhGia.donViTra == null || danhGia.donGiaCa == null ? null : Number(danhGia.donViTra) * danhGia.donGiaCa,
      tienTruGoiY: null,
      theoPhanCong: chamTheoPhanCong({ contractType: loaiHd.get(t.userId) ?? null, ngay, tuKy }),
      donVi: w
        ? { id: w.id, quantity: w.quantity.toString(), rateSnapshot: w.rateSnapshot, status: w.status, hieuLuc: trangThaiHieuLuc({ status: w.status, assignmentVersion: w.assignmentVersion, evidenceFingerprint: w.evidenceFingerprint }, ht, kyKhoa) }
        : null,
    };
  });
  // Rải phần trừ theo đơn từ ca sớm tới ca muộn (cùng thứ tự `ghepLuoi`) rồi mới ra số gợi ý của từng ca.
  const theoGio = ds.filter((x) => (SONG as readonly string[]).includes(x.status)).sort((a, b) => (a.danhGia.khung?.tu ?? "").localeCompare(b.danhGia.khung?.tu ?? ""));
  for (const x of theoGio) {
    if (x.tienCa == null) continue;
    const k = `${x.centerId}|${x.userId}|${x.ngay}`;
    const truTheoDon = Math.min(conTruDon.get(k) ?? 0, x.tienCa);
    conTruDon.set(k, (conTruDon.get(k) ?? 0) - truTheoDon);
    x.tienTruGoiY = tienTruGoiY({ tienCa: x.tienCa, truDeXuat: x.deXuat?.truDeXuat ?? 0, truTheoDon });
  }
  return ds;
}

const hhmm = (d: Date) => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Ho_Chi_Minh" });

// ─── Xác nhận đơn vị trực ───────────────────────────────────────────────────────────────────

const LOP_CONG: Record<LopTruc, LopUngVien> = { TU_DONG: "TU_DONG", XEM_TAY: "XEM_TAY", CHAN: "CHAN", CHO: "CHUA_XONG", KHONG_AP_DUNG: "KHONG_AP_DUNG" };

/**
 * Dòng trực + đánh giá của MỘT cơ sở × khoảng ngày, kèm bản ghi gốc (để ghi). Dùng cho ghi cứng lúc chốt kỳ (GĐ6) — cùng đánh giá
 * `danhGiaDanhSach` với màn đối soát và với `xacNhanTruc`.
 */
export async function docTrucDeGhi(p: { centerId: string; tu: string; den: string; now: Date }): Promise<{ t: TrucDoc; dong: DongTruc }[]> {
  const truc = await db.operationsDutyAssignment.findMany({
    where: { centerId: p.centerId, workDate: { gte: ngayDate(p.tu), lte: ngayDate(p.den) } },
    orderBy: [{ workDate: "asc" }, { shiftCode: "asc" }],
    select: CHON_TRUC,
  });
  const ds = await danhGiaDanhSach(truc, p);
  return truc.map((t, i) => ({ t, dong: ds[i]! }));
}

/**
 * Ca trực này có đang CHỜ QLCS quyết số ca không (muộn/sớm vượt ngưỡng sau khi trừ giờ đã xin, hoặc thiếu một lượt quét) — chỉ cho GV
 * parttime ở NGÀY LUẬT MỚI. MỘT vị từ cho màn chờ quyết, cổng `xacNhanTruc` và kế hoạch chốt kỳ (đừng viết lại điều kiện ở chỗ gọi).
 * Không có lượt quét nào (lớp CHAN) KHÔNG nằm trong đây: ca không có bằng chứng làm thì không có tiền để quyết.
 */
export function choQlcsQuyetSoCa(d: Pick<DongTruc, "danhGia" | "deXuat" | "theoPhanCong" | "xacNhan" | "donVi">): boolean {
  return canQlcsQuyetSoCa({ theoPhanCong: d.theoPhanCong, deXuat: d.deXuat, lop: d.danhGia.lop, donViHieuLuc: d.donVi?.hieuLuc ?? null, quyetDinh: d.xacNhan?.decision ?? null });
}

/** Lý do không ghi được đơn vị trực (null = ghi được). Dùng chung cho cổng xác nhận tay và kế hoạch chốt kỳ. */
export function lyDoKhongGhiTruc(dong: DongTruc): string | null {
  const dg = dong.danhGia;
  return dg.donViTra == null || dg.donGiaCa == null || !dong.policyVersionId ? "Chưa tính được đơn vị trả cho ca này." : null;
}

/**
 * PHÉP GHI một quyết định ca trực, TRONG giao dịch của nơi gọi (mọi cổng đã đứng trước). Hai cửa: `xacNhanTruc` (QLCS, kỳ cũ) và ghi
 * cứng lúc chốt kỳ (GĐ6, người chốt). CONFIRMED trên đúng dữ liệu đã có đơn vị ⇒ không ghi gì (idempotent).
 */
export async function ghiQuyetDinhTrucTrongTx(
  tx: Prisma.TransactionClient,
  p: {
    t: TrucDoc;
    dong: DongTruc;
    quyetDinh: QuyetDinhThucHien;
    lyDo: string | null;
    hangLoat: boolean;
    actor: NguoiThaoTac & { id: string };
    now: Date;
    /**
     * Đơn vị trả do NƠI GỌI quyết: ghi cứng lúc chốt kỳ theo PHÂN CÔNG (chủ dự án chốt 09/11/2026) truyền đúng số ca trực quy đổi + đơn
     * giá của engine Lương dự kiến (lượt quét không còn là điều kiện). null = đánh giá P5 (`danhGia.donViTra` / `donGiaCa`) — đường xác
     * nhận tay kỳ cũ. BẮT BUỘC (luật 7).
     */
    donViTheoPhanCong: { soCa: number; donGia: number } | null;
    /** Số tiền QLCS trừ ở ca này (đã nằm trong `donViTheoPhanCong.donGia`) — chỉ để lưu vết. null = không qua quyết định trừ tiền. BẮT BUỘC (luật 7). */
    tienTru: number | null;
  },
): Promise<{ daCo: boolean; workUnitId: string | null }> {
  const { t, dong } = p;
  const dg = p.donViTheoPhanCong
    ? { ...dong.danhGia, donViTra: String(p.donViTheoPhanCong.soCa), donGiaCa: p.donViTheoPhanCong.donGia }
    : dong.danhGia;
  const snapshot = { lop: dg.lop, lyDo: dg.lyDo, khung: dg.khung, soTietTrongCa: dg.soTietTrongCa, tietTrongCa: dg.tietTrongCa, tietVuotCa: dg.tietVuotCa, donViTra: dg.donViTra, phutCoMatTrongCa: dg.phutCoMatTrongCa, ...(p.tienTru == null ? {} : { tienCa: dong.tienCa, tienTru: p.tienTru }) };
  const song = await tx.workUnit.findMany({ where: { assignmentId: t.id, workUnitType: "OPERATIONS_DUTY", status: { not: "VOIDED" } }, select: { id: true, status: true, assignmentVersion: true, evidenceFingerprint: true } });
  const trung = song.find((w) => w.status === "CONFIRMED" && w.assignmentVersion === t.assignmentVersion && w.evidenceFingerprint === dong.dauVan);
  if (p.quyetDinh === "CONFIRMED" && trung) return { daCo: true, workUnitId: trung.id };
  const daQuyet0 = p.quyetDinh === "CONFIRMED" && dg.donViTra === "0" && dong.xacNhan?.decision === "CONFIRMED";
  if (daQuyet0) return { daCo: true, workUnitId: null };

  const xn = await tx.workConfirmation.create({
    data: { assignmentId: t.id, assignmentVersion: t.assignmentVersion, evidenceFingerprint: dong.dauVan, decision: p.quyetDinh, reason: p.lyDo?.trim() || null, evidenceSnapshot: snapshot, decidedById: p.actor.id, decidedAt: p.now, centerId: t.centerId, orgUnitId: t.orgUnitId },
    select: { id: true },
  });
  await writeAudit({ actor: p.actor, module: MODULE, entityType: ENTITY, entityId: t.id, action: p.quyetDinh === "CONFIRMED" ? "PT_WORK_CONFIRMED" : p.quyetDinh === "REJECTED" ? "PT_WORK_REJECTED" : "PT_WORK_NEEDS_INFO", newValues: { workConfirmationId: xn.id, phienBan: t.assignmentVersion, dauVan: dong.dauVan, hangLoat: p.hangLoat, ...snapshot }, reason: p.lyDo ?? undefined, orgUnitId: t.orgUnitId, tx });
  if (p.quyetDinh === "NEEDS_INFO") return { daCo: false, workUnitId: null };
  for (const w of song) {
    await tx.workUnit.update({ where: { id: w.id }, data: { status: "VOIDED", voidedAt: p.now, voidedById: p.actor.id, voidReason: p.quyetDinh === "REJECTED" ? "QLCS từ chối" : "Thay bằng xác nhận mới" } });
    await writeAudit({ actor: p.actor, module: MODULE, entityType: "WorkUnit", entityId: w.id, action: "PT_WORKUNIT_VOIDED", oldValues: { status: w.status }, newValues: { status: "VOIDED", workConfirmationId: xn.id }, orgUnitId: t.orgUnitId, tx });
  }
  if (p.quyetDinh === "REJECTED" || dg.donViTra === "0") return { daCo: false, workUnitId: null };
  const wu = await tx.workUnit.create({
    data: {
      userId: t.userId,
      centerId: t.centerId,
      orgUnitId: t.orgUnitId,
      workDate: t.workDate,
      assignmentId: t.id,
      assignmentVersion: t.assignmentVersion,
      role: "OPERATIONS_SUPPORT",
      workUnitType: "OPERATIONS_DUTY",
      quantity: new Prisma.Decimal(dg.donViTra!),
      // Đơn vị trực KHÔNG quy phút chuẩn — phút có mặt thực là thước đo riêng (báo cáo), không đổi sang đơn vị.
      standardMinutes: 0,
      policyVersionId: dong.policyVersionId!,
      rankSnapshot: null,
      rateSnapshot: dg.donGiaCa!,
      evidenceFingerprint: dong.dauVan,
      evidenceStatus: dg.lop,
      confirmationId: xn.id,
      confirmedById: p.actor.id,
      confirmedAt: p.now,
    },
    select: { id: true },
  });
  await writeAudit({ actor: p.actor, module: MODULE, entityType: "WorkUnit", entityId: wu.id, action: "PT_WORKUNIT_CREATED", newValues: { dutyId: t.id, phienBan: t.assignmentVersion, loai: "OPERATIONS_DUTY", quantity: dg.donViTra, rateSnapshot: dg.donGiaCa, soTietTrongCa: dg.soTietTrongCa }, orgUnitId: t.orgUnitId, tx });
  return { daCo: false, workUnitId: wu.id };
}

/**
 * QLCS xác nhận đơn vị trả của MỘT ca trực. Đơn vị "0" (≥ 2 tiết) ⇒ ghi quyết định, KHÔNG sinh WorkUnit (không có gì để trả).
 * Cùng cổng `kiemXacNhan` với xác nhận dạy (tự xác nhận, kỳ khoá, phiên bản / dấu vân đã xem, hàng loạt, lý do, kỳ luật mới).
 */
export async function xacNhanTruc(p: {
  dutyId: string;
  phienBanDaXem: number;
  dauVanDaXem: string;
  quyetDinh: QuyetDinhThucHien;
  lyDo: string | null;
  hangLoat: boolean;
  actor: NguoiThaoTac & { id: string };
  now: Date;
  /**
   * 24/12/2026 — QLCS nhập SỐ TIỀN TRỪ (đồng, 0 … tiền ca) khi ca về sớm / muộn; số hệ thống điền sẵn chỉ là gợi ý. Có trừ ⇒ BẮT BUỘC lý
   * do. Số ca giữ nguyên, đơn giá ghi = tiền thực trả / số ca (cùng cách với trừ tiền theo đơn — `keHoachGhiTheoPhanCong`). Bỏ trống = trả
   * đủ (chỉ ngày luật cũ).
   */
  tienTru?: number | null;
}): Promise<KetQua<{ daCo: boolean; workUnitId: string | null }>> {
  const t = await db.operationsDutyAssignment.findUnique({ where: { id: p.dutyId }, select: CHON_TRUC });
  if (!t) return { ok: false, loi: "Không tìm thấy dòng trực." };
  const ngay = ymd(t.workDate);
  const [dong] = await danhGiaDanhSach([t], { tu: ngay, den: ngay, now: p.now });
  const tuKyLuatMoi = await docKyLuatMoi();
  const loi = kiemXacNhan({
    ungVien: { lop: LOP_CONG[dong.danhGia.lop], lyDo: dong.danhGia.lyDo },
    phienBanHienTai: t.assignmentVersion,
    dauVanHienTai: dong.dauVan,
    phienBanDaXem: p.phienBanDaXem,
    dauVanDaXem: p.dauVanDaXem,
    quyetDinh: p.quyetDinh,
    lyDo: p.lyDo,
    nguoiXacNhanId: p.actor.id,
    nguoiLamId: t.userId,
    kyKhoa: dong.kyKhoa,
    hangLoat: p.hangLoat,
    ngay,
    tuKyLuatMoi,
    choPhepNgayLuatMoi: luatNgay(ngay, tuKyLuatMoi) === "MOI" && choQlcsQuyetSoCa(dong),
  });
  if (loi) return { ok: false, loi };
  let donViTheoPhanCong: { soCa: number; donGia: number } | null = null;
  if (p.quyetDinh === "CONFIRMED") {
    const k = lyDoKhongGhiTruc(dong);
    if (k) return { ok: false, loi: k };
    // Ngày luật mới: đây là QUYẾT SỐ TIỀN TRỪ — bắt buộc có số (không để "xác nhận" lọt thành trả đủ ca).
    if (luatNgay(ngay, tuKyLuatMoi) === "MOI" && p.tienTru == null) return { ok: false, loi: "Nhập số tiền trừ (0 nếu không trừ)." };
    if (p.tienTru != null) {
      const tienCa = dong.tienCa!;
      const loiTru = loiTienTru({ tienCa, tienTru: p.tienTru, lyDo: p.lyDo });
      if (loiTru) return { ok: false, loi: loiTru };
      const soCa = Number(dong.danhGia.donViTra);
      // soCa là 1 hoặc 0,5 ⇒ đơn giá luôn nguyên đồng. Ca 0 đồng (đủ tiết dạy) ⇒ giữ đường cũ: ghi quyết định, không sinh đơn vị.
      if (soCa > 0) donViTheoPhanCong = { soCa, donGia: (tienCa - p.tienTru) / soCa };
    }
  }
  try {
    return await db.$transaction(async (tx) => ({ ok: true as const, ...(await ghiQuyetDinhTrucTrongTx(tx, { t, dong, quyetDinh: p.quyetDinh, lyDo: p.lyDo, hangLoat: p.hangLoat, actor: p.actor, tienTru: p.tienTru ?? null, now: p.now, donViTheoPhanCong })) }));
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002" && p.quyetDinh === "CONFIRMED") {
      const co = await db.workUnit.findFirst({ where: { assignmentId: t.id, assignmentVersion: t.assignmentVersion, evidenceFingerprint: dong.dauVan, status: "CONFIRMED" }, select: { id: true } });
      if (co) return { ok: true, daCo: true, workUnitId: co.id };
    }
    throw e;
  }
}

/** Ghi STALE cho đơn vị TRỰC đã lệch (tiết trong ca đổi quyết định, nhận lại…) — kỳ chưa khoá. Idempotent. Cùng nghĩa
 *  `danhDauDonViCu` của đơn vị dạy; hai hàm tách vì đơn vị trực không thuộc đối soát dạy. */
export async function danhDauTrucCu(p: { centerId: string; tu: string; den: string; now: Date; actor: NguoiThaoTac & { id: string } }): Promise<number> {
  const cu = (await docTrucCoSo(p)).filter((t) => t.donVi && t.donVi.status === "CONFIRMED" && t.donVi.hieuLuc === "STALE");
  if (!cu.length) return 0;
  return db.$transaction(async (tx) => {
    let n = 0;
    for (const t of cu) {
      const u = await tx.workUnit.updateMany({ where: { id: t.donVi!.id, status: "CONFIRMED" }, data: { status: "STALE", staleAt: p.now, staleReason: "BANG_CHUNG_DOI" } });
      if (u.count === 0) continue;
      n++;
      await writeAudit({ actor: p.actor, module: MODULE, entityType: "WorkUnit", entityId: t.donVi!.id, action: "PT_WORKUNIT_STALE", oldValues: { status: "CONFIRMED" }, newValues: { status: "STALE", dutyId: t.dutyId }, tx });
    }
    return n;
  });
}

/** Ca trực ĐANG CHỜ chính người đó nhận, ca chưa kết thúc — cho "Công việc của tôi". `userId` PHẢI lấy từ phiên ở nơi gọi. */
export async function docTrucChoNhan(p: { userId: string; now: Date }): Promise<{ dutyId: string; phienBan: number; ngay: string; shiftCode: string; tu: string; den: string }[]> {
  const homNay = new Date(`${new Date(p.now.getTime() + 7 * 3_600_000).toISOString().slice(0, 10)}T00:00:00Z`);
  const [ds, chinhSach] = await Promise.all([
    db.operationsDutyAssignment.findMany({ where: { userId: p.userId, status: "WAITING_ACCEPTANCE", workDate: { gte: homNay } }, orderBy: [{ workDate: "asc" }, { shiftCode: "asc" }], select: { id: true, assignmentVersion: true, workDate: true, shiftCode: true } }),
    docChinhSach(),
  ]);
  return ds.flatMap((d) => {
    const ngay = ymd(d.workDate);
    const cs = chinhSachTaiNgay(chinhSach, ngay);
    const ca = cs && cs.thamSo.loai === "SR_QD_238" ? cs.thamSo.ca.find((c) => c.ma === d.shiftCode) : null;
    if (!ca || p.now.getTime() >= new Date(`${ngay}T${ca.den}:00+07:00`).getTime()) return [];
    return [{ dutyId: d.id, phienBan: d.assignmentVersion, ngay, shiftCode: d.shiftCode, tu: ca.tu, den: ca.den }];
  });
}

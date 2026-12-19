// lib/cham-cong/don/ca-nghi-cong.ts — handler duyệt đơn CA / NGHỈ / CHỈNH CÔNG / MUỘN-SỚM /
// chỉ-ghi-nhận (đợt 3 đơn từ, 08/10/2026). Thân từng nhánh CHUYỂN NGUYÊN từ chuỗi if/else cũ của
// `decideRequest` — đổi duy nhất: trả thêm `hieuQua` (giá trị cũ → mới) để audit ghi trong giao dịch.
//
// Mọi phép ghi đi qua `ctx.tx` (KHÔNG scope): ghi đè chỉnh công phải thấy MỌI lượt của ngày, kể cả
// lượt quét ở cơ sở khác (xem `ghiDongChinhTay`).
import { maNghiTrenLuoi } from "@/lib/work-request";
import { vnYmd } from "@/lib/time/vn";
import { setAssignmentCell } from "../cells";
import { chuCong, laSoTruCongHopLe, laSoTruTienHopLe } from "../tru-cong";
import { docChamTheoPhanCong } from "@/lib/parttime/cham-theo-phan-cong-db";
import { resolveHomeCenter } from "../home-center";
import { markAttendanceDayDirty } from "../recompute";
import { docCauHinhSoPhep, orgUnitCuaCoSo, truPhepKhiDuyet } from "../so-phep";
import { SO_MOC_TOI_DA, cheDoChoDon, dungDongChinhTay, ghiDongChinhTay, moTaMoc, soMocCuaCa } from "../sua-gio-quet";
import { cauTrucTheoNghi, huyTrucTheoDonNghi } from "./huy-truc-theo-nghi";
import { DecideError, ghiNhanO, HREF_DON_CUA_TOI, templateCode, type DecideNotify, type HandlerDon, type ODaThay } from "./kieu";
import { duyetNghiMotPhan, laNghiMotPhan } from "./nghi-mot-phan";

export const duyetDoiCa: HandlerDon = async ({ tx, don, actor, map, canWriteCenter, boQuaKyDaChot, dateLabel }) => {
  if (!don.fromDate) throw new DecideError("Đơn thiếu ngày");
  const messages: string[] = [];
  const notify: DecideNotify[] = [];
  const ca: { userId: string; truoc: string | null; sau: string }[] = [];
  const o: ODaThay[] = [];
  const newCode = await templateCode(tx, don.requesterNewTemplateId);
  if (!newCode) throw new DecideError("Mã ca mới không còn trong danh mục");
  const home = await resolveHomeCenter(don.requesterId);
  const r = await setAssignmentCell({ tx, userId: don.requesterId, workDate: don.fromDate, code: newCode, homeUnit: home.centerCode, centerMap: map, source: "SWAP", sourceRequestId: don.id, note: `Đơn đổi ca ${don.id}`, actorUserId: actor.id, canWriteCenter, boQuaKyDaChot });
  if (r.error) throw new DecideError(r.error);
  ghiNhanO(o, don.requesterId, don.fromDate, r);
  ca.push({ userId: don.requesterId, truoc: r.before?.templateCode ?? null, sau: newCode });
  messages.push(`Ca của người nộp ${dateLabel}: ${r.before?.templateCode ?? "—"} → ${newCode}`);
  notify.push({ userId: don.requesterId, title: `Ca ${dateLabel} đổi: ${r.before?.templateCode ?? "—"} → ${newCode}`, body: `${actor.name} đã duyệt đơn đổi ca của bạn.`, href: "/cham-cong/lich-ca" });
  if (don.targetUserId && don.targetNewTemplateId) {
    const tCode = await templateCode(tx, don.targetNewTemplateId);
    if (!tCode) throw new DecideError("Mã ca của người nhận thay không còn trong danh mục");
    const tHome = await resolveHomeCenter(don.targetUserId);
    const r2 = await setAssignmentCell({ tx, userId: don.targetUserId, workDate: don.fromDate, code: tCode, homeUnit: tHome.centerCode, centerMap: map, source: "SWAP", sourceRequestId: don.id, note: `Nhận ca theo đơn ${don.id}`, actorUserId: actor.id, canWriteCenter, boQuaKyDaChot });
    if (r2.error) throw new DecideError(`Người nhận ca: ${r2.error}`);
    ghiNhanO(o, don.targetUserId, don.fromDate, r2);
    ca.push({ userId: don.targetUserId, truoc: r2.before?.templateCode ?? null, sau: tCode });
    messages.push(`Ca người nhận: ${r2.before?.templateCode ?? "—"} → ${tCode}`);
    notify.push({ userId: don.targetUserId, title: `Bạn nhận ca ${dateLabel}: ${r2.before?.templateCode ?? "—"} → ${tCode}`, body: `${actor.name} duyệt đơn đổi ca — bạn nhận ca thay.`, href: "/cham-cong/lich-ca" });
  }
  return { applied: true, messages, notify, hieuQua: { ngay: dateLabel, ca, o } };
};

export const duyetNghiPhep: HandlerDon = async (ctx) => {
  // Nửa buổi / theo giờ (đợt 7) KHÔNG ghi ô ca — đi đường riêng. Cả ngày (và đơn cũ, NULL) như dưới.
  if (laNghiMotPhan(ctx.don)) return duyetNghiMotPhan(ctx);
  const { tx, don, actor, map, canWriteCenter, boQuaKyDaChot, dateLabel } = ctx;
  if (!don.fromDate) throw new DecideError("Đơn thiếu ngày");
  const notify: DecideNotify[] = [];
  const to = don.toDate ?? don.fromDate;
  const lt = don.leaveTypeId ? await tx.leaveType.findUnique({ where: { id: don.leaveTypeId }, select: { id: true, code: true, paidRatio: true, isActive: true } }) : null;
  // Mã ca ghi lên lưới: nghỉ có lương ⇒ "P", không lương ⇒ "X" (mã Sheet — K-06 theo MISA).
  // Luật ở MỘT chỗ (`maNghiTrenLuoi`) — câu "Khi duyệt sẽ: …" trên màn duyệt đọc cùng hàm.
  const code = maNghiTrenLuoi(lt?.paidRatio);
  const home = await resolveHomeCenter(don.requesterId);
  const ngay: { ngay: string; truoc: string | null; sau: string }[] = [];
  const o: ODaThay[] = [];
  // Sổ phép (P2.1A): ô ca TRƯỚC khi ghi P của từng ngày — để chỉ trừ ngày LÀM VIỆC.
  const oTruoc: { ngay: Date; oId: string | null }[] = [];
  for (let d = new Date(don.fromDate); d <= to; d = new Date(d.getTime() + 86_400_000)) {
    const ymd = vnYmd(new Date(d.getTime() + 12 * 3_600_000));
    const r = await setAssignmentCell({ tx, userId: don.requesterId, workDate: d, code, homeUnit: home.centerCode, centerMap: map, source: "LEAVE", sourceRequestId: don.id, note: lt ? `Nghỉ ${lt.code}` : "Nghỉ", actorUserId: actor.id, canWriteCenter, boQuaKyDaChot });
    if (r.error) throw new DecideError(`${ymd}: ${r.error}`);
    ghiNhanO(o, don.requesterId, d, r);
    ngay.push({ ngay: ymd, truoc: r.before?.templateCode ?? null, sau: code });
    oTruoc.push({ ngay: d, oId: r.before?.id ?? null });
  }
  const n = ngay.length;
  const messages = [`Đã ghi ${code} cho ${n} ngày`];
  // ── Sổ phép năm (P2.1A) — công tắc `shift.soPhepBat`, mặc định TẮT ⇒ khối này không làm gì. ──
  const kindCuaO = new Map(
    (await tx.shiftAssignment.findMany({
      where: { id: { in: oTruoc.map((x) => x.oId).filter((x): x is string => !!x) } },
      select: { id: true, template: { select: { kind: true } } },
    })).map((a) => [a.id, a.template.kind]),
  );
  const soPhep = await truPhepKhiDuyet(tx, {
    cauHinh: await docCauHinhSoPhep(),
    leaveType: lt ? { id: lt.id, code: lt.code } : null,
    don: { id: don.id, requesterId: don.requesterId, fromDate: don.fromDate },
    centerId: home.centerId,
    orgUnitId: orgUnitCuaCoSo(map, home.centerId),
    actorId: actor.id,
    phan: {
      kieu: "CA_NGAY",
      ngay: oTruoc.map((x) => {
        const k = x.oId ? kindCuaO.get(x.oId) : undefined;
        // Chưa xếp ca ⇒ null (không trừ, đếm riêng). Ô nghỉ / ô phép sẵn ⇒ không phải ngày làm việc.
        return { ngay: x.ngay, laNgayLamViec: k === undefined ? null : k !== "OFF" && k !== "LEAVE" };
      }),
    },
    loiNem: (m) => new DecideError(m),
  });
  if (soPhep) {
    const tong = soPhep.theoNam.reduce((s, x) => s + x.phut, 0);
    messages.push(`Trừ quỹ phép ${tong} phút${soPhep.soNgayChuaXepCa ? ` — ${soPhep.soNgayChuaXepCa} ngày chưa xếp ca KHÔNG trừ, cần rà` : ""}`);
  }
  // Ca trực cùng ngày ⇒ huỷ theo (chủ dự án chốt 18/12/2026). SAU khi đã ghi ô nghỉ: `huyTruc` ghi ngược lưới nhưng bỏ qua ô nguồn LEAVE,
  // nên ô nghỉ vừa ghi + ảnh chụp `o` để hoàn tác không bị đụng (xem đầu `huy-truc-theo-nghi.ts`).
  const truc = await huyTrucTheoDonNghi(tx, { userId: don.requesterId, donId: don.id, tu: don.fromDate, den: to, khungNghi: () => "CA_NGAY", actor, canWriteCenter });
  const cauTruc = cauTrucTheoNghi(truc);
  messages.push(...cauTruc);
  notify.push({ userId: don.requesterId, title: `Đơn nghỉ ${dateLabel} đã duyệt`, body: `${actor.name} đã duyệt — ${n} ngày ghi mã ${code}.${cauTruc.length ? ` ${cauTruc.join(". ")}.` : ""}`, href: "/cham-cong/lich-ca" });
  let nguoiThay: { userId: string; truoc: string | null; sau: string } | null = null;
  if (don.targetUserId && don.targetNewTemplateId) {
    const tCode = await templateCode(tx, don.targetNewTemplateId);
    if (!tCode) throw new DecideError("Mã ca của người làm thay không còn trong danh mục");
    const tHome = await resolveHomeCenter(don.targetUserId);
    const r2 = await setAssignmentCell({ tx, userId: don.targetUserId, workDate: don.fromDate, code: tCode, homeUnit: tHome.centerCode, centerMap: map, source: "SWAP", sourceRequestId: don.id, note: `Làm thay theo đơn nghỉ ${don.id}`, actorUserId: actor.id, canWriteCenter, boQuaKyDaChot });
    if (r2.error) throw new DecideError(`Người làm thay: ${r2.error}`);
    ghiNhanO(o, don.targetUserId, don.fromDate, r2);
    nguoiThay = { userId: don.targetUserId, truoc: r2.before?.templateCode ?? null, sau: tCode };
    notify.push({ userId: don.targetUserId, title: `Bạn làm thay ${dateLabel}: ca ${tCode}`, body: `${actor.name} duyệt đơn nghỉ — bạn làm thay ca ${tCode}.`, href: "/cham-cong/lich-ca" });
  }
  return { applied: true, messages, notify, hieuQua: { loaiNghi: lt?.code ?? null, ngay, nguoiThay, o, soPhep, truc } };
};

export const duyetChinhCong: HandlerDon = async ({ tx, don, actor, note, now, map, canWriteCenter, dateLabel }) => {
  if (!don.fromDate) throw new DecideError("Đơn thiếu ngày");
  const home = await resolveHomeCenter(don.requesterId);
  const a = await tx.shiftAssignment.findFirst({ where: { userId: don.requesterId, workDate: don.fromDate, status: "ACTIVE" }, select: { centerId: true, orgUnitId: true, soCapQuetKyVong: true } });
  const centerId = a?.centerId ?? don.centerId ?? home.centerId;
  if (!canWriteCenter(centerId)) throw new DecideError("Không có quyền chỉnh công ở cơ sở này");
  const orgUnitId = a?.orgUnitId ?? Object.values(map.byCode).find((c) => c.centerId === centerId)?.orgUnitId ?? null;
  // Dựng + ghi dòng đi qua LÕI DÙNG CHUNG (`sua-gio-quet.ts`) — cùng bản với đường quản lý sửa giờ
  // ngoài luồng đơn. Khác biệt: `canCu` (qua đơn thì `adjustRequestId = <id đơn>`) và chế độ.
  //
  // CHẾ ĐỘ (chủ dự án chốt 06/10/2026): đơn khai ĐỦ BỘ mốc của ca (2 mốc với ca một cặp quét, 4 mốc
  // với ca hai cặp) ⇒ GHI ĐÈ — lượt quét cũ của ngày giữ lại để xem nhưng thôi tính công. Thiếu ⇒
  // GHI THÊM như cũ: đơn "quên quét ra" chỉ khai một đầu, ghi đè ở đó là xoá luôn lượt vào thật.
  const moc = [don.requestedInAt, don.requestedOutAt, don.requestedIn2At, don.requestedOut2At];
  const cheDo = cheDoChoDon(moc, soMocCuaCa(a?.soCapQuetKyVong));
  const dung = dungDongChinhTay({
    userId: don.requesterId,
    centerId,
    orgUnitId,
    workDate: don.fromDate,
    moc,
    cheDo,
    // Đơn chỉ chở 4 ô giờ (vào/ra × 2) ⇒ trần cũ; ngày Parttime nhiều cặp hơn đi đường QLCS sửa tay / phản ánh ô (GĐ6).
    tranMoc: SO_MOC_TOI_DA,
    actorId: actor.id,
    now,
    lyDo: note,
    canCu: { kieu: "DON", requestId: don.id },
  });
  if (!dung.ok) throw new DecideError(dung.error);
  const { thayThe } = await ghiDongChinhTay(tx, {
    userId: don.requesterId,
    workDate: don.fromDate,
    cheDo,
    rows: dung.rows,
    actorId: actor.id,
    now,
    lyDo: note,
    canCu: { kieu: "DON", requestId: don.id },
  });
  await markAttendanceDayDirty(don.requesterId, don.fromDate, { tx, reason: "TIMESHEET_FIX" });
  const thayCu = cheDo === "GHI_DE" ? ` (ghi đè — ${thayThe.length} lượt quét cũ giữ để xem, không còn tính công)` : "";
  return {
    applied: true,
    messages: [`Đã ghi ${dung.rows.length} mốc giờ chỉnh tay cho ${dateLabel}${thayCu}`],
    notify: [
      {
        userId: don.requesterId,
        title: `Đơn chỉnh công ${dateLabel} đã duyệt`,
        body: `${actor.name} đã ghi ${moTaMoc(moc)}${cheDo === "GHI_DE" ? " — thay cho các lượt quét cũ của ngày" : ""}.`,
        href: HREF_DON_CUA_TOI,
      },
    ],
    hieuQua: {
      ngay: dateLabel,
      cheDo,
      mocMoi: moTaMoc(moc),
      soLuotBiThay: thayThe.length,
      // Đợt 11 — đủ để huỷ đơn trả các lượt bị thay về ĐÚNG trạng thái cũ, và gỡ đúng số dòng đơn tạo.
      soDongMoi: dung.rows.length,
      thayThe: thayThe.map((l) => ({ id: l.id, reviewStatus: l.reviewStatus, reviewNote: l.reviewNote, reviewedById: l.reviewedById, reviewedAt: l.reviewedAt?.toISOString() ?? null })),
    },
  };
};

/**
 * Đi muộn / về sớm (đợt 2, Q-5 "miễn trừ"): engine đọc đơn đã duyệt mỗi lần tính lại công
 * (`muon-som-da-duyet.ts`), nên duyệt chỉ ĐÁNH DẤU ngày để tính lại — không chụp số phút ở đây (đơn
 * thường nộp trước ngày, lúc này chưa có lượt nào để so).
 */
export const duyetMuonSom: HandlerDon = async ({ tx, don, actor, note, dateLabel, kindLabel, dieuChinh }) => {
  if (!don.fromDate) throw new DecideError("Đơn thiếu ngày");
  // 29/11/2026 — GV parttime (ngày tính công theo phân công) trừ bằng TIỀN TRỰC; người khác trừ CÔNG (28/11/2026). Cả hai: quản lý
  // phải chọn, không mặc định "giữ nguyên".
  const theoPhanCong = (await docChamTheoPhanCong([don.requesterId]))(don.requesterId, don.fromDate);
  let ve: string;
  let tru: { truCong: number } | { truTienTruc: number };
  if (theoPhanCong) {
    const x = dieuChinh.truTienTruc;
    if (dieuChinh.truCong !== null) throw new DecideError("Giáo viên parttime trừ bằng tiền trực, không trừ công");
    if (x === null) throw new DecideError("Chọn không trừ hay trừ tiền trực trước khi duyệt");
    if (!laSoTruTienHopLe(x)) throw new DecideError("Số tiền trừ không hợp lệ");
    ve = x > 0 ? `trừ ${x.toLocaleString("vi-VN")}đ tiền trực` : "không trừ tiền trực";
    tru = { truTienTruc: x };
  } else {
    const x = dieuChinh.truCong;
    if (dieuChinh.truTienTruc !== null) throw new DecideError("Chỉ giáo viên parttime mới trừ bằng tiền trực");
    if (x === null) throw new DecideError("Chọn giữ nguyên công hay trừ công trước khi duyệt");
    if (!laSoTruCongHopLe(x)) throw new DecideError("Công trừ phải là bội số của 0,25, từ 0 đến 3");
    ve = x > 0 ? `trừ ${chuCong(x)} công` : "giữ nguyên công";
    tru = { truCong: x };
  }
  await markAttendanceDayDirty(don.requesterId, don.fromDate, { tx, reason: "LATE_EARLY" });
  return {
    applied: true,
    messages: [`Ngày ${dateLabel}: phần đi muộn / về sớm trong khung đã xin không tính vi phạm — ${ve}`],
    notify: [{ userId: don.requesterId, title: `Đơn ${kindLabel} ${dateLabel} đã duyệt`, body: `${actor.name} đã duyệt — phần muộn/sớm trong khung bạn xin không tính vi phạm, ${ve}${note ? ` — ${note}` : ""}.`, href: HREF_DON_CUA_TOI }],
    hieuQua: { ngayTinhLai: dateLabel, ...tru },
  };
};

/**
 * OT / làm từ xa / công tác / đổi lớp: đơn là CĂN CỨ — duyệt không đổi lưới, lượt quét hay lịch lớp
 * (đợt 4, 7 của kế hoạch sẽ cho OT/công tác hệ quả thật; đổi lớp do quản lý làm trên màn lớp học).
 */
export const duyetChiGhiNhan: HandlerDon = async ({ don, actor, note, dateLabel, kindLabel }) => ({
  applied: false,
  messages: [],
  notify: [{ userId: don.requesterId, title: `Đơn ${kindLabel} ${dateLabel} đã duyệt`, body: `${actor.name} đã duyệt đơn của bạn${note ? ` — ${note}` : ""}.`, href: HREF_DON_CUA_TOI }],
  hieuQua: null,
});

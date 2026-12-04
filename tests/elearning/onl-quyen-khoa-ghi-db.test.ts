// @vitest-environment node
/**
 * MOBILE-27 — QUYỀN HỌC PHẢI ĐƯỢC ĐỌC LẠI DƯỚI KHOÁ TRONG GIAO DỊCH GHI + MỘT THỨ TỰ KHOÁ (P1-01 / P2-01 của MOBILE-24). Postgres THẬT.
 *
 *  `[ONL-KQ-*]`  lời gọi đã qua cổng quyền NGOÀI giao dịch, quyền bị thu hồi (hoàn tiền) TRƯỚC khi giao dịch ghi lấy được khoá ⇒ không ghi bài, không cấp chứng nhận.
 *  `[ONL-TTK-*]` các cặp đường ghi từng khoá NGƯỢC chiều nhau (40P01) nay xếp hàng.
 *
 * Đua TẤT ĐỊNH: một kết nối ngoài giữ khoá, các lời gọi được phóng LẦN LƯỢT (lời sau chỉ phóng khi lời trước đã xếp hàng hoặc đã xong), rồi mới thả.
 */
import { PrismaClient, type Prisma } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "../../lib/db";
import { capChungNhanTay, capChungNhanTuDong } from "../../lib/elearning-online/chung-nhan";
import { batDauLamBai, chamLaiTay, chamTay, nopBai } from "../../lib/elearning-online/danh-gia-db";
import { capBuLoiHeThong } from "../../lib/elearning-online/gian-doan-db";
import { ghiTienDoBai } from "../../lib/elearning-online/hoc-tap";
import { docTrangThaiLuot, doiSoatLuotQuaHan, luuNhap } from "../../lib/elearning-online/luot-nhap-db";
import { moBanNhap } from "../../lib/elearning-online/noi-dung";
import { phatHanh, xemTruocPhatHanh } from "../../lib/elearning-online/phien-ban";
import { capQuyenHoc, thuHoiQuyenHoc } from "../../lib/elearning-online/quyen-hoc-db";
import { nopSanPham } from "../../lib/elearning-online/san-pham-db";
import { RUN_DB_TESTS } from "../_helpers/db-gate";
import { tepHopLe } from "./_onl-13-fixture";
import { donP0, dungKhoaP0, khoaYeuCau, sau, type KhoaP0 } from "./_onl-p0-fixture";

/** Quá hạn lượt (giới hạn 120 phút + dung sai 60 giây) — dùng cho mọi ca chốt tự động. */
const QUA_HAN = sau(3 * 60 * 60);
const dung = (k: KhoaP0) => ({ [k.q.chonMot!]: "a", [k.q.dungSai!]: true, [k.q.ngan!]: "Hà Nội", [k.q.nhapSo!]: 5 });
const khoaMau = (o: Parameters<typeof dungKhoaP0>[0] = {}) => dungKhoaP0({ timeLimitMin: 120, passPercent: 0, ...o });

async function bat(k: KhoaP0, now: Date = sau(2)) {
  const r = await batDauLamBai(db, k.args(now));
  if (!r.ok) throw new Error(`batDauLamBai: ${r.ma} ${r.thongBao}`);
  return r.luot.attemptId;
}
const luu = (k: KhoaP0, attemptId: string, now: Date, answer: unknown = "Hà Nội", base = 0) =>
  luuNhap(db, { ...k.args(now), attemptId, yeuCau: { requestId: khoaYeuCau("kq"), items: [{ questionId: k.q.ngan!, answer, baseRevision: base }] } });
const nop = (k: KhoaP0, attemptId: string, now: Date, traLoi: Record<string, unknown> = dung(k)) => nopBai(db, { ...k.args(now), attemptId, traLoi, baseRevision: 1 });
const sanPham = (k: KhoaP0, attemptId: string, now: Date, ten = "v.mp4") => nopSanPham(db, { ...k.args(now), attemptId, questionId: k.q.sanPham!, file: tepHopLe(k.courseId, k.studentId, ten) as never });
const docBai = (k: KhoaP0, now: Date) => ghiTienDoBai(db, { ...k.args(now), lessonStableId: k.baiDocStableId!, daDoc: true, now });
const docLuot = (k: KhoaP0, attemptId: string, now: Date) => docTrangThaiLuot(db, { ...k.args(now), attemptId });
const worker = (now: Date = QUA_HAN) => doiSoatLuotQuaHan(db, { now });

/**
 * Thu hồi bằng ĐÚNG tham số của chuỗi hoàn tiền (`dieuChinhQuyenSauHoan`: phạm vi `TRA_PHI`, không khai loại thu hồi).
 * `choPhepCatTraPhi: true` = như hoàn tiền hệ thống (tham số BẮT BUỘC từ nhánh mobile-quyen-3011; MOBILE-31 bỏ cách truyền qua spread `as object` vì typecheck không nhận).
 */
const thuHoi = (k: KhoaP0, pham: "TAT_CA" | "TRA_PHI" | "MIEN_PHI", now: Date, loaiThuHoi?: "ADMIN") =>
  thuHoiQuyenHoc(db, { studentId: k.studentId, courseId: k.courseId, reason: "MOBILE-27 thu hồi để đo đua", idempotencyKey: khoaYeuCau("kq-thu"), now, actorUserId: null, pham, ...(loaiThuHoi ? { loaiThuHoi } : {}), choPhepCatTraPhi: true });
const hoanTien = (k: KhoaP0, now: Date) => thuHoi(k, "TRA_PHI", now);
const tang = (k: KhoaP0, now: Date) => capQuyenHoc(db, { studentId: k.studentId, courseId: k.courseId, loai: "CAP_MIEN_PHI", now, idempotencyKey: khoaYeuCau("kq-tang"), reason: "MOBILE-27 tặng miễn phí" });

const quyen = (k: KhoaP0) => db.onlEntitlement.findUniqueOrThrow({ where: { id: k.entitlementId } });
const luot = (id: string) => db.onlAttempt.findUniqueOrThrow({ where: { id } });
const soCn = (k: KhoaP0) => db.onlCertificate.count({ where: { entitlementId: k.entitlementId } });
const soTienDo = (k: KhoaP0) => db.onlLessonProgress.count({ where: { entitlementId: k.entitlementId } });
const nhapCua = async (attemptId: string) => (await db.onlAttemptDraft.findMany({ where: { attemptId }, orderBy: { questionId: "asc" }, select: { questionId: true, revision: true, answerJson: true } }));

// ───────── Dựng đua tất định ─────────

async function soDangCho(c: PrismaClient) {
  const [r] = await c.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
  return r?.n ?? 0;
}
type Ra = PromiseSettledResult<unknown>[];
/** Một kết nối ngoài chạy `giu` (lấy khoá) rồi giữ; phóng từng việc — việc sau chỉ phóng khi việc trước ĐÃ XẾP HÀNG chờ khoá hoặc ĐÃ XONG (vd worker bỏ qua dòng khoá); thả; chờ hết. */
async function xepHang(giu: (tx: Prisma.TransactionClient) => Promise<unknown>, viec: (() => Promise<unknown>)[]): Promise<Ra> {
  const ngoai = new PrismaClient();
  let tha!: () => void;
  const choTha = new Promise<void>((r) => (tha = r));
  let daKhoa!: () => void;
  const choKhoa = new Promise<void>((r) => (daKhoa = r));
  const dangGiu = ngoai.$transaction(async (tx) => {
    await giu(tx);
    daKhoa();
    await choTha;
  }, { timeout: 60_000, maxWait: 10_000 });
  const ds: Promise<PromiseSettledResult<unknown>>[] = [];
  try {
    await Promise.race([choKhoa, dangGiu]);
    for (const v of viec) {
      const truoc = await soDangCho(ngoai);
      let xong = false;
      ds.push(v().then((value) => ({ status: "fulfilled" as const, value }), (reason: unknown) => ({ status: "rejected" as const, reason })).finally(() => (xong = true)));
      let ok = false;
      for (let i = 0; i < 300 && !ok; i++) {
        ok = xong || (await soDangCho(ngoai)) > truoc;
        if (!ok) await new Promise((r) => setTimeout(r, 20));
      }
      if (!ok) throw new Error("lời gọi không xếp hàng và cũng không xong");
    }
  } finally {
    tha();
    await dangGiu;
    await ngoai.$disconnect();
  }
  return Promise.all(ds);
}
const khoaQuyen = (k: KhoaP0) => (tx: Prisma.TransactionClient) => tx.$queryRaw`SELECT "id" FROM "OnlEntitlement" WHERE "id" = ${k.entitlementId} FOR UPDATE`;
const khoaKhoaHoc = (k: KhoaP0) => (tx: Prisma.TransactionClient) => tx.$queryRaw`SELECT "id" FROM "OnlCourse" WHERE "id" = ${k.courseId} FOR UPDATE`;

/** GIỮ NGUYÊN cả câu lỗi: mã 40P01 có thể nằm ở đầu hay giữa thông điệp Prisma. */
const moTaLoi = (e: unknown) => String((e as { message?: string })?.message ?? e).replace(/\s+/g, " ");
const laDeadlock = (m: string) => /40P01|deadlock|P2034|write conflict/i.test(m);
/** Vòng 14 lời gọi xếp hàng trên MỘT dòng: máy chậm có thể chạm trần 5 giây của giao dịch / hàng đợi kết nối (P2028 · P2024). Đó không phải vòng chờ — đếm riêng, in ra, không làm đỏ. */
const laHetGio = (m: string) => /P2028|P2024|Transaction API error|Unable to start a transaction|expired transaction|Timed out fetching a new connection/i.test(m);
const phanLoai = (ds: string[]) => ({ deadlock: ds.filter(laDeadlock), khac: ds.filter((m) => !laDeadlock(m) && !laHetGio(m)).map((m) => m.slice(-400)), hetGio: ds.filter((m) => !laDeadlock(m) && laHetGio(m)).length });
/** Giá trị của một lời gọi; ném (deadlock, timeout…) ⇒ trả chuỗi lỗi để assert in ra đúng thứ đã xảy ra. */
const gt = (r: PromiseSettledResult<unknown>) => (r.status === "fulfilled" ? r.value : `NÉM: ${moTaLoi(r.reason)}`);
/** Mọi lỗi ném + lỗi nằm trong báo cáo của worker. Phải rỗng. */
const loiCua = (rs: Ra): string[] =>
  rs.flatMap((r) => (r.status === "rejected" ? [moTaLoi(r.reason)] : (((r.value as { loi?: { thongBao: string }[] } | null)?.loi ?? []).map((x) => moTaLoi(x.thongBao)))));

/** Không lời gọi nào được ném. Lỗi ⇒ IN phân loại trước khi đỏ (thông báo của vitest rút gọn mảng). */
function khongLoi(ten: string, rs: Ra) {
  const ds = loiCua(rs).map((m) => (laDeadlock(m) ? "40P01 deadlock" : m.slice(-400)));
  if (ds.length) console.log(ten, JSON.stringify(ds));
  expect(ds).toEqual([]);
}

describe.skipIf(!RUN_DB_TESTS)("[ONL-KQ] quyền học đọc lại DƯỚI khoá trong giao dịch ghi (Postgres thật)", () => {
  beforeAll(donP0, 120_000);
  beforeEach(donP0, 120_000);
  afterAll(donP0, 120_000);

  it("[ONL-KQ-01] 🔴 hoàn tiền commit sau khi NỘP đã qua cổng ⇒ nộp bị từ chối DA_THU_HOI: không chấm, không tiến độ, không chứng nhận, nháp còn nguyên", async () => {
    const k = await khoaMau();
    const att = await bat(k);
    expect(await luu(k, att, sau(5))).toMatchObject({ ok: true });
    const truoc = await nhapCua(att);
    const [rThu, rNop] = await xepHang(khoaQuyen(k), [() => hoanTien(k, sau(8)), () => nop(k, att, sau(9))]);
    expect(gt(rThu!)).toMatchObject({ ok: true, conQuyen: false });
    expect(gt(rNop!)).toMatchObject({ ok: false, ma: "DA_THU_HOI" });
    expect(await luot(att)).toMatchObject({ status: "IN_PROGRESS", scorePercent: null, finalizedAt: null, answersJson: {} }); // {} = mặc định của cột: chưa có bài nào được chốt
    expect(await nhapCua(att)).toEqual(truoc);
    expect([await soCn(k), await soTienDo(k)]).toEqual([0, 0]);
  });

  it("[ONL-KQ-02] 🔴 hoàn tiền commit sau khi LƯU NHÁP đã qua cổng ⇒ không báo «đã lưu», nháp cũ không đổi, không ghi sổ yêu cầu", async () => {
    const k = await khoaMau();
    const att = await bat(k);
    expect(await luu(k, att, sau(5), "bản trước hoàn")).toMatchObject({ ok: true });
    const truoc = await nhapCua(att);
    const [rThu, rLuu] = await xepHang(khoaQuyen(k), [() => hoanTien(k, sau(8)), () => luu(k, att, sau(9), "bản chen sau hoàn", 1)]);
    expect(gt(rThu!)).toMatchObject({ ok: true, conQuyen: false });
    expect(gt(rLuu!)).toMatchObject({ ok: false, ma: "DA_THU_HOI" });
    expect(await nhapCua(att)).toEqual(truoc);
    expect(await db.onlAttemptDraftOp.count({ where: { attemptId: att } })).toBe(1);
    expect((await luot(att)).draftRevision).toBe(1);
  });

  it("[ONL-KQ-03] 🔴 hoàn tiền commit sau khi NỘP SẢN PHẨM đã qua cổng ⇒ không tạo bài nộp", async () => {
    const k = await khoaMau({ sanPham: true });
    const att = await bat(k);
    const [rThu, rSp] = await xepHang(khoaQuyen(k), [() => hoanTien(k, sau(8)), () => sanPham(k, att, sau(9))]);
    expect(gt(rThu!)).toMatchObject({ ok: true, conQuyen: false });
    expect(gt(rSp!)).toMatchObject({ ok: false, ma: "DA_THU_HOI" });
    expect(await db.onlSubmission.count({ where: { attemptId: att } })).toBe(0);
  });

  it("[ONL-KQ-04] 🔴 hoàn tiền commit sau khi BẮT ĐẦU LÀM BÀI đã qua cổng ⇒ không tạo lượt trên quyền đã thu hồi", async () => {
    const k = await khoaMau();
    const [rThu, rBat] = await xepHang(khoaQuyen(k), [() => hoanTien(k, sau(8)), () => batDauLamBai(db, k.args(sau(9)))]);
    expect(gt(rThu!)).toMatchObject({ ok: true, conQuyen: false });
    expect(gt(rBat!)).toMatchObject({ ok: false, ma: "DA_THU_HOI" });
    expect(await db.onlAttempt.count({ where: { entitlementId: k.entitlementId } })).toBe(0);
  });

  it("[ONL-KQ-05] 🔴 hoàn tiền commit sau khi GHI TIẾN ĐỘ (bài đọc/video) đã qua cổng ⇒ không ghi tiến độ", async () => {
    const k = await khoaMau({ baiDoc: true });
    const [rThu, rTd] = await xepHang(khoaQuyen(k), [() => hoanTien(k, sau(8)), () => docBai(k, sau(9))]);
    expect(gt(rThu!)).toMatchObject({ ok: true, conQuyen: false });
    expect(gt(rTd!)).toMatchObject({ ok: false, ma: "DA_THU_HOI" });
    expect(await soTienDo(k)).toBe(0);
  });

  it("[ONL-KQ-06] 🔴 hoàn tiền commit sau khi ĐỌC LƯỢT QUÁ HẠN đã qua cổng ⇒ chốt lười KHÔNG ghi: lượt còn nguyên, nháp còn, không chứng nhận", async () => {
    const k = await khoaMau();
    const att = await bat(k);
    expect(await luu(k, att, sau(5))).toMatchObject({ ok: true });
    const truoc = await nhapCua(att);
    const [rThu, rDoc] = await xepHang(khoaQuyen(k), [() => hoanTien(k, QUA_HAN), () => docLuot(k, att, QUA_HAN)]);
    expect(gt(rThu!)).toMatchObject({ ok: true, conQuyen: false });
    expect(gt(rDoc!)).toMatchObject({ ok: false, ma: "DA_THU_HOI" });
    expect(await luot(att)).toMatchObject({ status: "IN_PROGRESS", finalizedAt: null });
    expect(await nhapCua(att)).toEqual(truoc);
    expect(await soCn(k)).toBe(0);
  });

  it.each(["luuNhap", "nopBai"] as const)("[ONL-KQ-06b] 🔴 %s SAU HẠN đua hoàn tiền: nhánh chốt lười bên trong cũng không chạy trên quyền đã thu hồi", async (duong) => {
    const k = await khoaMau();
    const att = await bat(k);
    expect(await luu(k, att, sau(5))).toMatchObject({ ok: true });
    const [, r] = await xepHang(khoaQuyen(k), [() => hoanTien(k, QUA_HAN), () => (duong === "luuNhap" ? luu(k, att, QUA_HAN, "muộn", 1) : nop(k, att, QUA_HAN))]);
    expect(gt(r!)).toMatchObject({ ok: false, ma: "DA_THU_HOI" });
    expect((await luot(att)).status).toBe("IN_PROGRESS");
    expect(await soCn(k)).toBe(0);
  });

  it("[ONL-KQ-07] bài nộp HỢP LỆ trước hoàn tiền KHÔNG mất: nộp xếp TRƯỚC ⇒ chấm + chứng nhận; hoàn sau đó giữ nguyên bài, điểm, chứng nhận; phát lại sau thu hồi theo luật cũ (DA_THU_HOI)", async () => {
    const k = await khoaMau();
    const att = await bat(k);
    await luu(k, att, sau(5));
    const [rNop, rThu] = await xepHang(khoaQuyen(k), [() => nop(k, att, sau(9)), () => hoanTien(k, sau(10))]);
    expect(gt(rNop!)).toMatchObject({ ok: true, daNopTruocDo: false, trangThai: "GRADED", vuaCapChungNhan: true });
    expect(gt(rThu!)).toMatchObject({ ok: true, conQuyen: false });
    const l = await luot(att);
    expect(l).toMatchObject({ status: "GRADED", finalizeReason: "SUBMIT", scorePercent: 100 });
    expect(l.answersJson).toMatchObject({ [k.q.ngan!]: "Hà Nội" });
    expect(await db.onlCertificate.findMany({ where: { entitlementId: k.entitlementId }, select: { status: true } })).toEqual([{ status: "ISSUED" }]);
    // chứng nhận đã cấp HỢP LỆ trước thu hồi: đường tự động vẫn trả đúng giấy đó, không đụng
    expect(await capChungNhanTuDong(db, k.entitlementId, sau(20))).toMatchObject({ ok: true, daCo: true });
    expect(await nop(k, att, sau(30))).toMatchObject({ ok: false, ma: "DA_THU_HOI" });
    expect(await luot(att)).toEqual(l);
  });

  it("[ONL-KQ-08] KC-1: hoàn tiền xếp TRƯỚC nhưng CÒN kỳ miễn phí ⇒ nháp, sản phẩm, nộp, chứng nhận đều chạy", async () => {
    const k = await khoaMau({ sanPham: false });
    expect(await tang(k, sau(1))).toMatchObject({ ok: true });
    const att = await bat(k);
    const [rThu, rLuu] = await xepHang(khoaQuyen(k), [() => hoanTien(k, sau(8)), () => luu(k, att, sau(9))]);
    expect(gt(rThu!)).toMatchObject({ ok: true, conQuyen: true });
    expect(gt(rLuu!)).toMatchObject({ ok: true });
    expect(await nop(k, att, sau(12))).toMatchObject({ ok: true, trangThai: "GRADED", vuaCapChungNhan: true });
    expect((await quyen(k)).status).toBe("ACTIVE");

    const k2 = await khoaMau({ sanPham: true, baiDoc: true });
    expect(await tang(k2, sau(1))).toMatchObject({ ok: true });
    const att2 = await bat(k2);
    const [, rSp, rTd] = await xepHang(khoaQuyen(k2), [() => hoanTien(k2, sau(8)), () => sanPham(k2, att2, sau(9)), () => docBai(k2, sau(9))]);
    expect(gt(rSp!)).toMatchObject({ ok: true, conHieuLuc: true });
    expect(gt(rTd!)).toMatchObject({ ok: true, trangThai: "COMPLETED" });
  });

  it("[ONL-KQ-09] 🔴 worker chốt lượt quá hạn SAU hoàn tiền: chốt từ nháp đã ACK như luật cũ (EX-02), nháp giữ, KHÔNG cấp chứng nhận", async () => {
    const k = await khoaMau();
    const att = await bat(k);
    await luu(k, att, sau(5));
    const truoc = await nhapCua(att);
    expect(await hoanTien(k, sau(8))).toMatchObject({ ok: true, conQuyen: false });
    expect(await worker()).toMatchObject({ daChot: 1, loi: [] });
    expect(await luot(att)).toMatchObject({ status: "GRADED", finalizeReason: "DEADLINE_AUTO", passed: true });
    expect(await nhapCua(att)).toEqual(truoc);
    expect(await soCn(k)).toBe(0);
  });

  it("[ONL-KQ-09b] 🔴 hoàn tiền ĐANG giữ dòng quyền lúc worker chạy ⇒ worker bỏ qua, không lỗi, không ghi; vòng sau chốt và KHÔNG cấp chứng nhận", async () => {
    const k = await khoaMau();
    const att = await bat(k);
    await luu(k, att, sau(5));
    const [rThu, rW] = await xepHang(khoaQuyen(k), [() => hoanTien(k, QUA_HAN), () => worker()]);
    expect(gt(rThu!)).toMatchObject({ ok: true, conQuyen: false });
    expect(gt(rW!)).toMatchObject({ daChot: 0, hetHanKhongNhap: 0, boQua: 1, loi: [] });
    expect((await luot(att)).status).toBe("IN_PROGRESS");
    expect(await worker()).toMatchObject({ daChot: 1, loi: [] });
    expect(await soCn(k)).toBe(0);
  });

  /** Lượt đã nộp, chờ chấm tay. */
  async function choCham() {
    const k = await khoaMau({ tuLuan: true });
    const att = await bat(k);
    const r = await nopBai(db, { ...k.args(sau(9)), attemptId: att, traLoi: { ...dung(k), [k.q.tuLuan!]: "Robot đi theo vạch" } });
    if (!r.ok || r.trangThai !== "SUBMITTED") throw new Error("không dựng được lượt chờ chấm");
    return { k, att };
  }
  const cham = (k: KhoaP0, att: string, diem = 4, now: Date = sau(20)) => chamTay(db, { attemptId: att, diem: { [k.q.tuLuan!]: diem }, graderUserId: "g", now });
  const chamLai = (k: KhoaP0, att: string, diem = 4, now: Date = sau(40)) => chamLaiTay(db, { attemptId: att, diem: { [k.q.tuLuan!]: diem }, lyDo: "Chấm lại theo đề nghị của học viên", graderUserId: "g", now });

  it("[ONL-KQ-10] 🔴 chấm tay sau hoàn tiền: bài đã nộp hợp lệ VẪN được chấm, KHÔNG cấp chứng nhận; đối chứng: không hoàn thì cấp", async () => {
    const { k, att } = await choCham();
    const [rThu, rCham] = await xepHang(khoaQuyen(k), [() => hoanTien(k, sau(15)), () => cham(k, att)]);
    expect(gt(rThu!)).toMatchObject({ ok: true, conQuyen: false });
    expect(gt(rCham!)).toMatchObject({ ok: true, passed: true, vuaCapChungNhan: false });
    expect(await luot(att)).toMatchObject({ status: "GRADED", passed: true });
    expect(await soCn(k)).toBe(0);
    await donP0();
    const dc = await choCham();
    expect(await cham(dc.k, dc.att)).toMatchObject({ ok: true, vuaCapChungNhan: true });
  });

  it("[ONL-KQ-11] 🔴 chấm LẠI (lên đạt) sau hoàn tiền: ghi điểm mới + lịch sử, KHÔNG cấp chứng nhận", async () => {
    const k = await khoaMau({ tuLuan: true, passPercent: 90 });
    const att = await bat(k);
    await nopBai(db, { ...k.args(sau(9)), attemptId: att, traLoi: { ...dung(k), [k.q.tuLuan!]: "Robot" } });
    expect(await cham(k, att, 0)).toMatchObject({ ok: true, passed: false });
    const [, r] = await xepHang(khoaQuyen(k), [() => hoanTien(k, sau(30)), () => chamLai(k, att, 4)]);
    expect(gt(r!)).toMatchObject({ ok: true, passed: true, vuaCapChungNhan: false });
    expect(await soCn(k)).toBe(0);
  });

  it("[ONL-KQ-12] 🔴 cấp chứng nhận TAY đua hoàn tiền ⇒ từ chối QUYEN_DA_THU_HOI, không tạo giấy; quyền còn thì cấp được", async () => {
    const k = await khoaMau();
    const tay = () => capChungNhanTay(db, { courseId: k.courseId, studentId: k.studentId, actorUserId: "ad", reason: "Hoàn thành ngoài hệ thống", now: sau(20) });
    const [rThu, rTay] = await xepHang(khoaQuyen(k), [() => hoanTien(k, sau(15)), tay]);
    expect(gt(rThu!)).toMatchObject({ ok: true, conQuyen: false });
    expect(gt(rTay!)).toMatchObject({ ok: false, ma: "QUYEN_DA_THU_HOI" });
    expect(await soCn(k)).toBe(0);
    expect(await tang(k, sau(30))).toMatchObject({ ok: true });
    expect(await tay()).toMatchObject({ ok: true });
  });

  it("[ONL-KQ-13] HẾT HẠN tự nhiên không đổi: worker vẫn chốt từ nháp đã lưu trước hạn và cấp chứng nhận như trước", async () => {
    const k = await khoaMau();
    const att = await bat(k);
    await luu(k, att, sau(5));
    await db.onlEntitlement.update({ where: { id: k.entitlementId }, data: { expiresAt: sau(60) } });
    expect(await worker()).toMatchObject({ daChot: 1, loi: [] });
    expect(await soCn(k)).toBe(1);
  });

  // ───────────── Thứ tự khoá: hết 40P01 ─────────────

  it.each(["docTrangThaiLuot", "worker"] as const)("[ONL-TTK-01] 🔴 QUẢN TRỊ thu hồi × chốt lượt quá hạn (%s): không deadlock", async (duong) => {
    const k = await khoaMau();
    const att = await bat(k);
    await luu(k, att, sau(5));
    const rs = await xepHang(khoaQuyen(k), [() => thuHoi(k, "TAT_CA", QUA_HAN, "ADMIN"), () => (duong === "worker" ? worker() : docLuot(k, att, QUA_HAN))]);
    khongLoi(expect.getState().currentTestName ?? "", rs);
    expect(gt(rs[0]!)).toMatchObject({ ok: true });
  });

  it("[ONL-TTK-02] đối chứng thứ tự ngược — worker xếp trước, quản trị thu hồi xếp sau: không deadlock (trên mã cũ thứ tự này cũng không tạo vòng chờ)", async () => {
    const k = await khoaMau();
    const att = await bat(k);
    await luu(k, att, sau(5));
    const rs = await xepHang(khoaQuyen(k), [() => worker(), () => thuHoi(k, "TAT_CA", QUA_HAN, "ADMIN")]);
    khongLoi(expect.getState().currentTestName ?? "", rs);
  });

  it("[ONL-TTK-03] 🔴 lưu nháp × CHẤM TAY cùng lượt: không deadlock (chấm tay lấy khoá quyền TRƯỚC khoá lượt)", async () => {
    const { k, att } = await choCham();
    const rs = await xepHang(khoaQuyen(k), [() => luu(k, att, sau(20)), () => cham(k, att)]);
    khongLoi(expect.getState().currentTestName ?? "", rs);
    expect(gt(rs[1]!)).toMatchObject({ ok: true });
  });

  it("[ONL-TTK-04] 🔴 lưu nháp × CHẤM LẠI cùng lượt: không deadlock", async () => {
    const k = await khoaMau({ tuLuan: true, passPercent: 90 });
    const att = await bat(k);
    await nopBai(db, { ...k.args(sau(9)), attemptId: att, traLoi: { ...dung(k), [k.q.tuLuan!]: "Robot" } });
    expect(await cham(k, att, 0)).toMatchObject({ ok: true, passed: false });
    const rs = await xepHang(khoaQuyen(k), [() => luu(k, att, sau(30)), () => chamLai(k, att, 4)]);
    khongLoi(expect.getState().currentTestName ?? "", rs);
    expect(gt(rs[1]!)).toMatchObject({ ok: true, vuaCapChungNhan: true });
  });

  it("[ONL-TTK-05] 🔴 lưu nháp × CẤP BÙ lỗi hệ thống cùng lượt đã đóng: không deadlock", async () => {
    const { k, att } = await choCham();
    const rs = await xepHang(khoaQuyen(k), [
      () => luu(k, att, sau(20)),
      () => capBuLoiHeThong(db, { attemptId: att, actorUserId: "ad", lyDo: "Lỗi hệ thống đã xác minh", bangChung: "SU-CO-01", now: sau(21) }),
    ]);
    khongLoi(expect.getState().currentTestName ?? "", rs);
    expect(gt(rs[1]!)).toMatchObject({ ok: true });
  });

  it("[ONL-TTK-06] 🔴 PHÁT HÀNH bản mới (đặt lại tiến độ) × chấm đạt cấp chứng nhận: không deadlock", async () => {
    const k = await khoaMau({ baiDoc: true });
    const att1 = await bat(k);
    // đạt (ngưỡng 0) với 0 điểm ⇒ tiến độ bài kiểm tra COMPLETED, khoá chưa xong vì còn bài đọc
    expect(await nopBai(db, { ...k.args(sau(9)), attemptId: att1, traLoi: {} })).toMatchObject({ ok: true, vuaCapChungNhan: false });
    expect(await docBai(k, sau(10))).toMatchObject({ ok: true });
    const att2 = await bat(k, sau(20));
    expect(await moBanNhap(db, k.courseId, null)).toMatchObject({ ok: true });
    const chinhSach = { loai: "RESET_BY_SCOPE" as const, chuongStableIds: [k.chuongStableId] };
    const xt = await xemTruocPhatHanh(db, k.courseId, chinhSach);
    if (!xt.ok) throw new Error(xt.thongBao);
    const rs = await xepHang(khoaKhoaHoc(k), [
      () => phatHanh(db, { courseId: k.courseId, chinhSach, dauVet: xt.xemTruoc.dauVet, xacNhan: "PHAT HANH" }, null, sau(25)),
      () => nopBai(db, { ...k.args(sau(30)), attemptId: att2, traLoi: dung(k) }),
    ]);
    khongLoi(expect.getState().currentTestName ?? "", rs);
    expect(gt(rs[0]!)).toMatchObject({ ok: true });
    expect(gt(rs[1]!)).toMatchObject({ ok: true });
  });

  it("[ONL-TTK-07] VÒNG đồng thời (không tất định): hoàn tiền · quản trị thu hồi · tặng lại · worker · đọc lượt · nháp · nộp · sản phẩm · tiến độ · chấm tay · cấp bù · cấp tay trên CÙNG quyền — 0 deadlock", async () => {
    const loi: string[] = [];
    for (let v = 0; v < 20; v++) {
      const k = await khoaMau({ tuLuan: true, baiDoc: true });
      const daNop = await bat(k);
      await nopBai(db, { ...k.args(sau(9)), attemptId: daNop, traLoi: { ...dung(k), [k.q.tuLuan!]: "Robot" } });
      const dang = await bat(k, sau(10));
      await luu(k, dang, sau(11));
      const t = v % 2 ? QUA_HAN : sau(60);
      const viec: (() => Promise<unknown>)[] = [
        () => (v % 3 === 0 ? thuHoi(k, "TAT_CA", t, "ADMIN") : hoanTien(k, t)),
        () => worker(t),
        () => worker(t),
        () => docLuot(k, dang, t),
        () => docLuot(k, daNop, t),
        () => luu(k, dang, t, "n1", 1),
        () => luu(k, daNop, t),
        () => nop(k, dang, t),
        () => docBai(k, t),
        () => batDauLamBai(db, k.args(t)),
        () => cham(k, daNop, 4, t),
        () => capBuLoiHeThong(db, { attemptId: daNop, actorUserId: "ad", lyDo: "Lỗi hệ thống đã xác minh", bangChung: "SU-CO-07", now: t }),
        () => capChungNhanTay(db, { courseId: k.courseId, studentId: k.studentId, actorUserId: "ad", reason: "Hoàn thành ngoài hệ thống", now: t }),
        () => tang(k, t),
      ];
      // thứ tự phóng xáo theo vòng (tất định, không dùng Math.random)
      const thuTu = viec.map((f, i) => ({ f, khoa: (i * 7 + v * 5) % viec.length })).sort((a, b) => a.khoa - b.khoa);
      const rs = await Promise.allSettled(thuTu.map(({ f }) => f()));
      for (const m of loiCua(rs)) loi.push(`v${v}: ${m}`);
      await donP0();
    }
    const kq = phanLoai(loi);
    console.log(`[ONL-TTK-07] 20 vòng × 14 lời gọi · deadlock ${kq.deadlock.length} · lỗi khác ${kq.khac.length} · hết giờ giao dịch ${kq.hetGio}`);
    expect(kq.deadlock).toEqual([]);
    expect(kq.khac).toEqual([]);
  }, 600_000);

  it("[ONL-TTK-08] nhiều lượt quá hạn, hai worker + hoàn tiền xen giữa nhiều vòng: không lỗi, mỗi lượt chốt đúng một lần", async () => {
    const k = await khoaMau();
    const ds = [k, await k.themHocVien("b"), await k.themHocVien("c"), await k.themHocVien("d")].map((x) => ({ ...k, ...x }));
    const luotDs: string[] = [];
    for (const h of ds) {
      const a = await bat(h);
      await luu(h, a, sau(5));
      luotDs.push(a);
    }
    const rs = await Promise.allSettled([worker(), hoanTien(ds[0]!, QUA_HAN), worker(), hoanTien(ds[2]!, QUA_HAN), worker()]);
    expect(phanLoai(loiCua(rs))).toMatchObject({ deadlock: [], khac: [] });
    for (let i = 0; i < 3; i++) expect(await worker()).toMatchObject({ loi: [] });
    for (const a of luotDs) expect(await luot(a)).toMatchObject({ status: "GRADED", finalizeReason: "DEADLINE_AUTO" });
    for (const i of [1, 3]) expect(await soCn(ds[i]!)).toBe(1);
  });
});

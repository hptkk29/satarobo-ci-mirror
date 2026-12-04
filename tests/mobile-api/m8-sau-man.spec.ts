import bcrypt from "bcryptjs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ auth: vi.fn(async () => null), signIn: vi.fn(), signOut: vi.fn(), handlers: {} }));
vi.mock("@/lib/rate-limit", async (goc) => {
  const that = await goc<typeof import("@/lib/rate-limit")>();
  return { ...that, rateLimit: () => Promise.resolve({ success: true, remaining: 999, resetAt: Date.now() + 1000 } as Awaited<ReturnType<typeof that.rateLimit>>) };
});
// R2 GIẢ cho đường PHÁT (trailer): không lệnh nào tới R2 thật.
const R2 = vi.hoisted(() => {
  const lenh: Array<{ loai: string; khoa: string; bucket: string }> = [];
  const noiDung = Buffer.from("0123456789");
  return {
    lenh,
    send: async (c: { constructor: { name: string }; input: Record<string, unknown> }) => {
      const loai = c.constructor.name === "HeadObjectCommand" ? "HEAD" : "GET";
      lenh.push({ loai, khoa: String(c.input.Key), bucket: String(c.input.Bucket) });
      if (loai === "HEAD") return { ContentLength: noiDung.length };
      const r = /^bytes=(\d+)-(\d+)$/.exec(String(c.input.Range ?? ""));
      const phan = r ? noiDung.subarray(Number(r[1]), Number(r[2]) + 1) : noiDung;
      return { Body: { transformToWebStream: () => new ReadableStream({ start(k) { k.enqueue(new Uint8Array(phan)); k.close(); } }) } };
    },
  };
});
vi.mock("@/lib/storage/r2-client", async (goc) => ({ ...(await goc<typeof import("@/lib/storage/r2-client")>()), getR2Client: () => R2 }));
// Ký URL: giả lập bộ ký theo ĐÚNG hình dạng endpoint kho giả (origin của `R2_ENDPOINT_URL`) — việc ký thật được đo ở bước HTTP trên máy chủ local.
const KY = vi.hoisted(() => ({ goi: [] as Array<{ khoa: string; ttl: number }>, origin: "http://127.0.0.1:9199" }));
vi.mock("@/lib/storage/signed-url", async (goc) => ({
  ...(await goc<typeof import("@/lib/storage/signed-url")>()),
  signedMediaUrl: async (khoa: string, ttl: number) => {
    KY.goi.push({ khoa, ttl });
    return `${KY.origin}/bucket-cong-khai/${khoa}?X-Amz-Expires=${ttl}&X-Amz-Signature=gia`;
  },
}));

import { POST as dangNhapRoute } from "@/app/api/mobile/v1/auth/login/route";
import { GET as danhMucGet } from "@/app/api/mobile/v1/online/catalog/[slug]/route";
import { GET as trailerGet, HEAD as trailerHead } from "@/app/api/mobile/v1/online/catalog/[slug]/trailer/route";
import { GET as diaGioiGet } from "@/app/api/mobile/v1/parent/library/wards/route";
import { GET as chiTietDonGet } from "@/app/api/mobile/v1/parent/online-orders/[orderId]/route";
import { POST as huyDonPost } from "@/app/api/mobile/v1/parent/online-orders/[orderId]/cancel/route";
import { POST as taoDonPost } from "@/app/api/mobile/v1/parent/online-orders/route";
import { POST as quyDinhDongY } from "@/app/api/mobile/v1/parent/policy/accept/route";
import { POST as maPost } from "@/app/api/mobile/v1/student-mode/code/route";
import { POST as vaoPost } from "@/app/api/mobile/v1/student-mode/enter/route";
import { GET as lienKetGet } from "@/app/api/mobile/v1/students/[studentId]/learning/assignments/[assignmentId]/files/[fileId]/link/route";
import { GET as dsKhoaGet } from "@/app/api/mobile/v1/students/[studentId]/online/courses/route";
import { GET as ctKhoaGet } from "@/app/api/mobile/v1/students/[studentId]/online/courses/[courseId]/route";
import { GET as mucLucGet } from "@/app/api/mobile/v1/students/[studentId]/online/courses/[courseId]/outline/route";
import { GET as quyenGet } from "@/app/api/mobile/v1/students/[studentId]/online/entitlements/route";
import { GET as noiDungBuoiGet } from "@/app/api/mobile/v1/students/[studentId]/sessions/[sessionId]/content/route";
import { db } from "@/lib/db";
import { caiDatKhoiDauChoBanNhap } from "@/lib/elearning-online/cai-dat-hoc-tap";
import { batDauLamBai, luuCauHoi, luuDeThi, nopBai } from "@/lib/elearning-online/danh-gia-db";
import { doiTrangThaiBan, gioiThieuKhoaSchema, suaGioiThieuKhoa, suaKhoa, taoKhoa } from "@/lib/elearning-online/khoa-hoc";
import { themBai, themChuong } from "@/lib/elearning-online/noi-dung";
import { luuCaiDat, phatHanh, xemTruocPhatHanh } from "@/lib/elearning-online/phien-ban";
import { capQuyenHoc } from "@/lib/elearning-online/quyen-hoc-db";
import { ingestPayosWebhook } from "@/lib/payments/payos-ingest";
import { laDbCucBo, laTenDbLaDbTest, tenDbCuaUrl } from "@/lib/security/url-db-cuc-bo";
import { clearSettingsCache } from "@/lib/settings/service";
import { donBangOnl } from "../elearning/_onl-don";

/**
 * [M8D] SÁU MÀN MOBILE (Owner 28/11/2026) — route handler + Postgres thật; kho video/ký URL là bản GIẢ (mức DB_SCRATCH_VERIFIED).
 *   [M8D-TS]  FM-Tu-sach: phường/xã từ backend · cờ · chế độ học sinh
 *   [M8D-BUOI] HL-Buoi: nhãn chương trình · chặng
 *   [M8D-TL]  tài liệu bài tập theo file ID: sở hữu · quyền học · bài khác · liên kết ngoài · vùng cấm · origin
 *   [M8D-CON] PL-Onl-Con: bốn mốc ngày tách bạch · sắp hết hạn theo cấu hình
 *   [M8D-CT]  PL-Onl-Chi-tiet: kết quả đầu ra · chuẩn bị học · mô tả bài · trailer; không lộ khoá lưu trữ
 *   [M8D-TT]  PL-TT-Loi: chỉ suy từ sự kiện đã ghi; không bao giờ FAILED; không đổi dữ liệu
 */
const URL_DB = process.env.DATABASE_URL ?? "";
const TEN_DB = tenDbCuaUrl(URL_DB);
const RUN = laDbCucBo(URL_DB) && TEN_DB !== null && (TEN_DB === "mobile_b1_nhap" || TEN_DB === "satarobo_vitest" || laTenDbLaDbTest(TEN_DB));

const NS = "m8d-";
const MK = "Mat-khau-test-2026";
const NGAY = 86_400_000;
const KHOA_TRAILER = "online/video/m8d-khoa/trailer/gioi-thieu.mp4";
const KHOA_TRA_PHI = "online/video/m8d-khoa/bai/tra-phi.mp4";
let dem = 0;
let n = 0;
const ip = () => `10.111.0.${(++dem % 250) + 1}`;
const req = (method: string, url: string, body?: unknown, auth?: string, them: Record<string, string> = {}) =>
  new Request(`http://localhost${url}`, { method, headers: { "content-type": "application/json", "x-forwarded-for": ip(), ...(auth ? { authorization: auth } : {}), ...them }, body: body === undefined ? undefined : JSON.stringify(body) });
type Tra = { ok: boolean; data?: any; error?: { code: string; message: string } }; // eslint-disable-line @typescript-eslint/no-explicit-any
const json = async (r: Response) => (await r.json()) as Tra;
const bearer = (t: string) => `Bearer ${t}`;
const ma = async (r: Response) => [r.status, (await json(r)).error?.code];
const P = (o: Record<string, string>) => ({ params: Promise.resolve(o) as never });

async function don() {
  await donBangOnl(db);
  const us = await db.user.findMany({ where: { email: { startsWith: NS } }, select: { id: true } });
  const uids = us.map((u) => u.id);
  const orders = await db.order.findMany({ where: { createdById: { in: uids } }, select: { id: true } });
  const oid = orders.map((o) => o.id);
  if (oid.length) {
    await db.productReservation.deleteMany({ where: { orderItem: { orderId: { in: oid } } } });
    await db.orderOnlineGrant.deleteMany({ where: { orderId: { in: oid } } });
    await db.paymentAllocation.deleteMany({ where: { paymentRequest: { orderId: { in: oid } } } });
    await db.receipt.deleteMany({ where: { payment: { orderId: { in: oid } } } });
    await db.payment.deleteMany({ where: { orderId: { in: oid } } });
    await db.paymentRequest.deleteMany({ where: { orderId: { in: oid } } });
    await db.orderStatusHistory.deleteMany({ where: { orderId: { in: oid } } });
    await db.orderItem.deleteMany({ where: { orderId: { in: oid } } });
    await db.order.deleteMany({ where: { id: { in: oid } } });
  }
  await db.product.deleteMany({ where: { sku: { startsWith: NS } } });
  await db.bankTransaction.deleteMany({ where: { providerTxnId: { startsWith: NS } } });
  await db.assignmentAttachment.deleteMany({ where: { assignmentId: { startsWith: NS } } });
  await db.assignmentDocument.deleteMany({ where: { assignmentId: { startsWith: NS } } });
  await db.assignment.deleteMany({ where: { id: { startsWith: NS } } });
  await db.document.deleteMany({ where: { id: { startsWith: NS } } });
  await db.classSession.deleteMany({ where: { id: { startsWith: NS } } });
  await db.lesson.deleteMany({ where: { id: { startsWith: NS } } });
  await db.curriculum.deleteMany({ where: { id: { startsWith: NS } } });
  await db.enrollment.deleteMany({ where: { id: { startsWith: NS } } });
  await db.mobileSession.deleteMany({ where: { userId: { in: uids } } });
  await db.sitePolicyAcceptance.deleteMany({ where: { userId: { in: uids } } });
  await db.student.deleteMany({ where: { OR: [{ id: { startsWith: NS } }, { parentUserId: { in: uids } }] } });
  await db.class.deleteMany({ where: { id: { startsWith: NS } } });
  await db.course.deleteMany({ where: { id: { startsWith: NS } } });
  await db.center.deleteMany({ where: { id: { startsWith: NS } } });
  await db.lead.deleteMany({ where: { parentName: { startsWith: NS } } });
  await db.systemSetting.deleteMany({ where: { key: "onlineCourse.expiringSoonDays" } });
  await db.authAttemptCounter.deleteMany({});
  await db.user.deleteMany({ where: { id: { in: uids } } });
}

type KhoaThu = { courseId: string; slug: string; video: string; doc: string };
async function dungKhoa(gia = 500_000): Promise<KhoaThu> {
  const t = await taoKhoa(db, { code: `M8D-${Date.now().toString(36).toUpperCase()}-${++n}`, name: `${NS}Khoá ${n}`, listPrice: gia, salePrice: gia, validityMonths: 6, renewalEnabled: false }, null);
  if (!t.ok) throw new Error(t.thongBao);
  const ch = await themChuong(db, { versionId: t.draftVersionId, title: "C1" });
  if (!ch.ok) throw new Error("chuong");
  const v = await themBai(db, { versionId: t.draftVersionId, chapterId: ch.chapterId, kind: "VIDEO", title: "Bài video", description: "Con làm quen động cơ", contentJson: { mediaRef: KHOA_TRA_PHI } });
  const r = await themBai(db, { versionId: t.draftVersionId, chapterId: ch.chapterId, kind: "READ", title: "Bài đọc", contentJson: { body: "nội dung trả phí" } });
  if (!v.ok || !r.ok) throw new Error("bai");
  const l = await luuCaiDat(db, { versionId: t.draftVersionId, caiDat: { ...caiDatKhoiDauChoBanNhap(), moBaiTiepTheo: "MO_HET" } });
  if (!l.ok) throw new Error(l.thongBao);
  const xt = await xemTruocPhatHanh(db, t.courseId, null);
  if (!xt.ok) throw new Error(xt.thongBao);
  const ph = await phatHanh(db, { courseId: t.courseId, dauVet: xt.xemTruoc.dauVet, xacNhan: "PHAT HANH" }, null, new Date());
  if (!ph.ok) throw new Error(ph.thongBao);
  await doiTrangThaiBan(db, { courseId: t.courseId, saleStatus: "ON_SALE" });
  const k = await db.onlCourse.findUniqueOrThrow({ where: { id: t.courseId }, select: { slug: true } });
  return { courseId: t.courseId, slug: k.slug, video: v.stableId, doc: r.stableId };
}

describe.skipIf(!RUN)("[M8D] sáu màn Mobile — route handler + Postgres thật", () => {
  const ids: Record<string, string> = {};
  let tA = "";
  let tB = "";
  const S1 = `${NS}s1`;
  const S2 = `${NS}s2`;
  const S3 = `${NS}s3`;
  const moi: Record<string, string> = {};
  const ENV = ["ELEARNING_ONLINE_ENABLED", "TU_SACH_ENABLED", "PORTAL_BAI_TAP_BAI_THI_ENABLED", "R2_ONLINE_VIDEO_BUCKET_NAME", "R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET_NAME", "R2_PUBLIC_URL", "R2_ENDPOINT_URL"] as const;
  const cu: Record<string, string | undefined> = {};

  const dangNhap = async (sdt: string, nn: number) => {
    const r = await dangNhapRoute(req("POST", "/x", { dinhDanh: sdt, matKhau: MK, thietBi: { maThietBi: `00000000-0000-4000-9d8d-${String(nn).padStart(12, "0")}`, nenTang: "android", tenMay: "Pixel", phienBanApp: "1.0.0" } }));
    if (r.status !== 200) throw new Error(`đăng nhập ${r.status}`);
    return ((await json(r)).data as { accessToken: string }).accessToken;
  };
  /** Phiên CHẾ ĐỘ HỌC SINH của một con nhà A (thiết bị riêng). */
  const phienHocSinh = async (studentId: string, nn: number) => {
    const t = await dangNhap("0966980001", nn);
    const tao = await maPost(req("POST", "/x", { ma: "4827", xacNhan: "4827" }, bearer(t)));
    if (tao.status !== 200 && tao.status !== 409) throw new Error(`đặt mã thoát ${tao.status} ${JSON.stringify(await json(tao))}`);
    const r = await vaoPost(req("POST", "/x", { studentId }, bearer(t)));
    if (r.status !== 200) throw new Error(`vào chế độ học sinh ${r.status} ${JSON.stringify(await json(r))}`);
    return t;
  };

  beforeAll(async () => {
    for (const k of ENV) cu[k] = process.env[k];
    Object.assign(process.env, {
      MOBILE_API_ENABLED: "true",
      ELEARNING_ONLINE_ENABLED: "true",
      TU_SACH_ENABLED: "true",
      PORTAL_BAI_TAP_BAI_THI_ENABLED: "true",
      R2_ONLINE_VIDEO_BUCKET_NAME: "bucket-video-test",
      R2_ACCOUNT_ID: "acc-test",
      R2_ACCESS_KEY_ID: "key-test",
      R2_SECRET_ACCESS_KEY: "secret-test",
      R2_BUCKET_NAME: "bucket-cong-khai",
      R2_PUBLIC_URL: "https://cdn.test.invalid",
      R2_ENDPOINT_URL: KY.origin,
    });
    delete process.env.LOGIN_RATELIMIT_DISABLED;
    if ((process.env.NEXTAUTH_SECRET ?? process.env.AUTH_SECRET ?? "").length < 32) process.env.NEXTAUTH_SECRET = "ci-build-only-secret-do-not-use-in-prod-32chars";
    await don();
    const hash = await bcrypt.hash(MK, 4);
    const mk = async (k: string, sdt: string) => (ids[k] = (await db.user.create({ data: { email: `${NS}${k}@seed.invalid`, name: `${NS}PH ${k}`, phone: sdt, password: hash, role: "PARENT", roles: ["PARENT"] } as never, select: { id: true } })).id);
    await mk("A", "84966980001");
    await mk("B", "84966980002");

    // Lớp ở trung tâm: giáo trình CÓ học phần.
    await db.center.create({ data: { id: `${NS}cs`, name: "Cơ sở M8", slug: `${NS}cs`, address: "Địa chỉ" } });
    await db.course.create({ data: { id: `${NS}kh`, name: "Sata Thử 3", slug: `${NS}kh`, totalSessions: 48 } });
    await db.curriculum.create({ data: { id: `${NS}ct`, courseId: `${NS}kh`, name: "Giáo trình thử", version: 1 } as never });
    await db.lesson.create({ data: { id: `${NS}bai7`, curriculumId: `${NS}ct`, order: 7, title: "Cánh tay gắp", moduleCode: "HP1", moduleName: "Học phần 1", description: "Làm cánh tay gắp" } });
    for (const l of [`${NS}l1`, `${NS}l2`]) await db.class.create({ data: { id: l, name: `Lớp ${l}`, classCode: l, courseId: `${NS}kh`, centerId: `${NS}cs`, status: "ACTIVE", isActive: true, startTime: "18:00" } as never });
    for (const [s, ph] of [[S1, "A"], [S2, "A"], [S3, "B"]] as const) await db.student.create({ data: { id: s, name: `${NS}${s}`, parentUserId: ids[ph], centerId: `${NS}cs` } as never });
    for (const [e, s, l] of [["dk1", S1, `${NS}l1`], ["dk2", S2, `${NS}l2`], ["dk3", S3, `${NS}l2`]] as const) await db.enrollment.create({ data: { id: `${NS}${e}`, studentId: s, classId: l, courseId: `${NS}kh`, status: "ACTIVE", centerId: `${NS}cs` } as never });
    await db.classSession.create({ data: { id: `${NS}buoi`, classId: `${NS}l1`, centerId: `${NS}cs`, date: new Date(Date.now() - NGAY), lessonId: `${NS}bai7` } as never });
    await db.classSession.create({ data: { id: `${NS}buoi-trong`, classId: `${NS}l1`, centerId: `${NS}cs`, date: new Date(Date.now() + NGAY) } as never });

    // Bài tập + tài liệu.
    const bt = (id: string, lop: string, status = "PUBLISHED") => db.assignment.create({ data: { id: `${NS}${id}`, title: `BT ${id}`, description: "Mô tả", classId: lop, totalPoints: 10, status } as never });
    await bt("bt1", `${NS}l1`);
    await bt("bt-nhap", `${NS}l1`, "DRAFT");
    await bt("bt-lop2", `${NS}l2`);
    const taiLieu = (id: string, fileUrl: string) => db.document.create({ data: { id: `${NS}${id}`, title: `TL ${id}`, type: "PDF", fileUrl, fileName: `${id}.pdf`, fileSize: 1234, mimeType: "application/pdf" } as never });
    await taiLieu("tl-ok", "https://cdn.test.invalid/uploads/documents/phieu-bai-tap.pdf");
    await taiLieu("tl-ngoai", "https://nguoi-la.example/tai-lieu.pdf");
    await taiLieu("tl-video", "https://cdn.test.invalid/online/video/m8d-khoa/bai/tra-phi.mp4");
    await taiLieu("tl-bai-nop", "https://cdn.test.invalid/uploads/submissions/2026/11/bai-cua-em-khac.pdf");
    await taiLieu("tl-lop2", "https://cdn.test.invalid/uploads/documents/lop-hai.pdf");
    await taiLieu("tl-le", "https://cdn.test.invalid/uploads/documents/khong-dinh-bai-nao.pdf");
    for (const [a, d] of [["bt1", "tl-ok"], ["bt1", "tl-ngoai"], ["bt1", "tl-video"], ["bt1", "tl-bai-nop"], ["bt-lop2", "tl-lop2"], ["bt-nhap", "tl-ok"]] as const) await db.assignmentDocument.create({ data: { assignmentId: `${NS}${a}`, documentId: `${NS}${d}` } });
    moi.dinhKem = (await db.assignmentAttachment.create({ data: { assignmentId: `${NS}bt1`, fileUrl: "uploads/documents/de-bai.pdf", fileName: "de-bai.pdf", mimeType: "application/pdf" }, select: { id: true } })).id;

    // Hồ sơ khách (Lead cùng SĐT) CHƯA có phường — cho bộ chọn phường của Tủ sách.
    await db.lead.create({ data: { parentName: `${NS}PH A`, phone: "84966980001", source: "web", status: "MOI" } as never });

    tA = await dangNhap("0966980001", 1);
    tB = await dangNhap("0966980002", 2);
    for (const t of [tA, tB]) await quyDinhDongY(req("POST", "/x", {}, bearer(t)));
  }, 180_000);

  afterAll(async () => {
    await don();
    for (const k of ENV) {
      if (cu[k] === undefined) delete process.env[k];
      else process.env[k] = cu[k];
    }
  }, 180_000);

  // ───────── FM-Tu-sach ─────────
  it("[M8D-TS-01] phường/xã lấy từ danh mục của hệ thống; daCoPhuong theo hồ sơ; không đổi hồ sơ", async () => {
    const goi = () => diaGioiGet(req("GET", "/api/mobile/v1/parent/library/wards", undefined, bearer(tA)));
    const r = await goi();
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("no-store");
    const d = (await json(r)).data;
    expect(Object.keys(d).sort()).toEqual(["daCoPhuong", "phuong", "tinh"]);
    expect(d.tinh).toBe("Tp Đà Nẵng");
    expect(d.phuong.length).toBeGreaterThan(20);
    expect(d.phuong).toContain("Phường Hải Châu");
    expect(d.daCoPhuong).toBe(false);
    await db.lead.updateMany({ where: { phone: "84966980001" }, data: { ward: "Phường Hải Châu" } });
    expect((await json(await goi())).data.daCoPhuong).toBe(true);
  });

  it("[M8D-TS-02] cờ TU_SACH_ENABLED tắt ⇒ 404; chưa đăng nhập ⇒ 401; chế độ học sinh ⇒ 403", async () => {
    const goi = (t?: string) => diaGioiGet(req("GET", "/api/mobile/v1/parent/library/wards", undefined, t ? bearer(t) : undefined));
    expect(await ma(await goi())).toEqual([401, "UNAUTHENTICATED"]);
    process.env.TU_SACH_ENABLED = "false";
    try {
      expect(await ma(await goi(tA))).toEqual([404, "NOT_FOUND"]);
    } finally {
      process.env.TU_SACH_ENABLED = "true";
    }
    const hs = await phienHocSinh(S1, 31);
    expect(await ma(await goi(hs))).toEqual([403, "FORBIDDEN"]);
  });

  // ───────── HL-Buoi ─────────
  it("[M8D-BUOI-01] nhãn chương trình · chặng theo bài của buổi; buổi chưa gắn bài ⇒ nhãn khoá của lớp, không chặng; không đẻ SataCoin", async () => {
    const goi = (sid: string, buoi: string, t = tA) => noiDungBuoiGet(req("GET", `/api/mobile/v1/students/${sid}/sessions/${buoi}/content`, undefined, bearer(t)), P({ studentId: sid, sessionId: buoi }));
    const coinTruoc = await db.sataCoinTransaction.count();
    const a = (await json(await goi(S1, `${NS}buoi`))).data;
    expect(a.chuongTrinh).toEqual({ tenKhoa: "Sata Thử 3", maHocPhan: "HP1", tenHocPhan: "Học phần 1", thuTuBai: 7, nhan: "Sata Thử 3 · Học phần 1" });
    expect(a.baiGiang).toMatchObject({ tieuDe: "Cánh tay gắp" });
    const b = (await json(await goi(S1, `${NS}buoi-trong`))).data;
    expect(b.chuongTrinh).toEqual({ tenKhoa: "Sata Thử 3", maHocPhan: null, tenHocPhan: null, thuTuBai: null, nhan: "Sata Thử 3" });
    expect(b.baiGiang).toBeNull();
    expect(await ma(await goi(S3, `${NS}buoi`, tB))).toEqual([404, "NOT_FOUND"]);
    expect(await db.sataCoinTransaction.count()).toBe(coinTruoc);
  });

  // ───────── Tài liệu bài tập ─────────
  const lienKet = (sid: string, bt: string, tep: string, t: string) =>
    lienKetGet(req("GET", `/api/mobile/v1/students/${sid}/learning/assignments/${bt}/files/${tep}/link`, undefined, bearer(t)), P({ studentId: sid, assignmentId: bt, fileId: tep }));

  it("[M8D-TL-01] tệp đính vào bài của lớp con đang học ⇒ URL ký 300 s thuộc origin cấu hình; cả tài liệu ngân hàng lẫn tệp giáo viên tải", async () => {
    KY.goi.length = 0;
    const r = await lienKet(S1, `${NS}bt1`, `${NS}tl-ok`, tA);
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("no-store");
    const d = (await json(r)).data;
    expect(d).toMatchObject({ tepId: `${NS}tl-ok`, tenTep: "tl-ok.pdf", loaiMime: "application/pdf", kichThuoc: 1234, hetHanSauGiay: 300, originChoPhep: [KY.origin] });
    expect(d.originChoPhep).toContain(new URL(d.url).origin);
    expect((await json(await lienKet(S1, `${NS}bt1`, moi.dinhKem!, tA))).data).toMatchObject({ tenTep: "de-bai.pdf" });
    expect(KY.goi).toEqual([{ khoa: "uploads/documents/phieu-bai-tap.pdf", ttl: 300 }, { khoa: "uploads/documents/de-bai.pdf", ttl: 300 }]);
  });

  it("[M8D-TL-02] 🔴 sở hữu + quyền học: nhà khác · con khác lớp · bài nháp · tệp của bài khác · tệp không đính bài nào ⇒ cùng 404, KHÔNG ký", async () => {
    KY.goi.length = 0;
    const cam: Array<[string, string, string, string]> = [
      [S1, `${NS}bt1`, `${NS}tl-ok`, tB], // phụ huynh khác cầm id học viên
      [S3, `${NS}bt1`, `${NS}tl-ok`, tB], // con nhà B xin bài của lớp nhà A
      [S2, `${NS}bt1`, `${NS}tl-ok`, tA], // em ruột học lớp khác
      [S1, `${NS}bt-nhap`, `${NS}tl-ok`, tA], // bài nháp
      [S1, `${NS}bt-lop2`, `${NS}tl-lop2`, tA], // bài của lớp khác
      [S1, `${NS}bt1`, `${NS}tl-lop2`, tA], // tệp thật nhưng của bài khác
      [S1, `${NS}bt1`, `${NS}tl-le`, tA], // tệp không đính bài nào
    ];
    for (const [s, b, f, t] of cam) expect(await ma(await lienKet(s, b, f, t)), `${s}/${b}/${f}`).toEqual([404, "NOT_FOUND"]);
    expect(KY.goi).toEqual([]);
  });

  it("[M8D-TL-03] 🔴 liên kết ngoài ⇒ 409 không kèm địa chỉ; khoá vùng video trả phí ⇒ 404; URL ký lệch origin ⇒ 503 không trả URL", async () => {
    KY.goi.length = 0;
    const ngoai = await lienKet(S1, `${NS}bt1`, `${NS}tl-ngoai`, tA);
    expect(ngoai.status).toBe(409);
    const than = await ngoai.text();
    expect(than).toContain("LIEN_KET_NGOAI");
    expect(than).not.toContain("nguoi-la.example");
    expect(await ma(await lienKet(S1, `${NS}bt1`, `${NS}tl-video`, tA))).toEqual([404, "NOT_FOUND"]);
    // Bài NỘP của học viên nằm cùng gốc `uploads/` — đính vào bài tập cũng không ký.
    expect(await ma(await lienKet(S1, `${NS}bt1`, `${NS}tl-bai-nop`, tA))).toEqual([404, "NOT_FOUND"]);
    expect(KY.goi).toEqual([]);
    const goc = KY.origin;
    KY.origin = "https://kho-la.example";
    try {
      const r = await lienKet(S1, `${NS}bt1`, `${NS}tl-ok`, tA);
      expect(r.status).toBe(503);
      expect(await r.text()).not.toContain("kho-la.example");
    } finally {
      KY.origin = goc;
    }
  });

  it("[M8D-TL-04] chế độ học sinh: tài liệu của CHÍNH em ⇒ 200 (liên kết ngoài vẫn 409); của anh/chị/em ⇒ 403", async () => {
    const hs = await phienHocSinh(S1, 32);
    expect((await lienKet(S1, `${NS}bt1`, `${NS}tl-ok`, hs)).status).toBe(200);
    expect((await lienKet(S1, `${NS}bt1`, `${NS}tl-ngoai`, hs)).status).toBe(409);
    expect(await ma(await lienKet(S2, `${NS}bt-lop2`, `${NS}tl-lop2`, hs))).toEqual([403, "FORBIDDEN"]);
  });

  // ───────── PL-Onl-Chi-tiet ─────────
  const ctDanhMuc = (slug: string, t = tA) => danhMucGet(req("GET", `/api/mobile/v1/online/catalog/${slug}`, undefined, bearer(t)), P({ slug }));
  const trailer = (slug: string, t: string | undefined, range?: string, method: "GET" | "HEAD" = "GET") =>
    (method === "GET" ? trailerGet : trailerHead)(req(method, `/api/mobile/v1/online/catalog/${slug}/trailer`, undefined, t ? bearer(t) : undefined, range ? { range } : {}), P({ slug }));

  it("[M8D-CT-01] chưa cấu hình ⇒ mảng rỗng + trailer null (không bịa); mô tả bài lấy từ ô «Mô tả» của bài; không lộ nội dung/khoá", async () => {
    const k = await dungKhoa();
    const d = (await json(await ctDanhMuc(k.slug))).data;
    expect(d).toMatchObject({ ketQuaDauRa: [], canChuanBi: [], trailer: null, trailerKey: null });
    expect(d.chuong[0].bai.map((b: { moTa: string | null }) => b.moTa)).toEqual(["Con làm quen động cơ", null]);
    expect(JSON.stringify(d)).not.toMatch(/online\/video\/|nội dung trả phí|mediaRef/);
    expect(await ma(await trailer(k.slug, tA))).toEqual([404, "NOT_FOUND"]);
  });

  it("[M8D-CT-02] Admin lưu giới thiệu ⇒ app đọc đúng; trailer phát 206 qua máy chủ; khoá lưu trữ không ra phản hồi; sửa thông tin khoá KHÔNG xoá giới thiệu", async () => {
    const k = await dungKhoa();
    const kq = await suaGioiThieuKhoa(db, gioiThieuKhoaSchema.parse({ courseId: k.courseId, ketQuaDauRa: [" Lắp được robot hai bánh "], canChuanBi: ["Máy tính có trình duyệt"], trailerKey: KHOA_TRAILER }));
    expect(kq.ok).toBe(true);
    const d = (await json(await ctDanhMuc(k.slug))).data;
    expect(d).toMatchObject({ ketQuaDauRa: ["Lắp được robot hai bánh"], canChuanBi: ["Máy tính có trình duyệt"], trailer: { duongPhat: `/api/mobile/v1/online/catalog/${k.slug}/trailer`, loaiTep: "video/mp4" }, trailerKey: null });
    expect(JSON.stringify(d)).not.toContain("online/video/");
    expect(await ma(await trailer(k.slug, undefined))).toEqual([401, "UNAUTHENTICATED"]);
    R2.lenh.length = 0;
    const p = await trailer(k.slug, tA, "bytes=2-5");
    expect([p.status, p.headers.get("content-range"), p.headers.get("content-type"), p.headers.get("cache-control")]).toEqual([206, "bytes 2-5/10", "video/mp4", "no-store"]);
    expect(await p.text()).toBe("2345");
    expect(R2.lenh.map((x) => [x.loai, x.khoa, x.bucket])).toEqual([["HEAD", KHOA_TRAILER, "bucket-video-test"], ["GET", KHOA_TRAILER, "bucket-video-test"]]);
    const dau = await trailer(k.slug, tA, undefined, "HEAD");
    expect([dau.status, dau.headers.get("content-length")]).toEqual([200, "10"]);

    const khoa = await db.onlCourse.findUniqueOrThrow({ where: { id: k.courseId } });
    const sua = await suaKhoa(db, { courseId: k.courseId, name: "Tên mới của khoá", listPrice: khoa.listPrice, salePrice: khoa.salePrice, validityMonths: 6, renewalEnabled: false });
    expect(sua.ok).toBe(true);
    expect(await db.onlCourse.findUniqueOrThrow({ where: { id: k.courseId }, select: { learningOutcomes: true, preparationItems: true, trailerKey: true } })).toEqual({ learningOutcomes: ["Lắp được robot hai bánh"], preparationItems: ["Máy tính có trình duyệt"], trailerKey: KHOA_TRAILER });

    // Khoá ngừng bán ⇒ không còn công khai ⇒ trailer đóng, R2 không bị chạm.
    await doiTrangThaiBan(db, { courseId: k.courseId, saleStatus: "PAUSED" });
    R2.lenh.length = 0;
    expect(await ma(await trailer(k.slug, tA))).toEqual([404, "NOT_FOUND"]);
    expect(R2.lenh).toEqual([]);
  });

  it("[M8D-CT-04] 🔴 gắn video của trailer vào một bài TRẢ PHÍ sau khi đã lưu ⇒ trailer đóng NGAY (kiểm lại ở mỗi lượt), R2 không bị chạm", async () => {
    const k = await dungKhoa();
    const rieng = "online/video/m8d-khoa/trailer/sau-nay-thanh-bai.mp4";
    expect((await suaGioiThieuKhoa(db, { courseId: k.courseId, ketQuaDauRa: [], canChuanBi: [], trailerKey: rieng })).ok).toBe(true);
    expect((await trailer(k.slug, tA, "bytes=0-1")).status).toBe(206); // đối chứng dương
    const khac = await dungKhoa();
    await db.onlLesson.updateMany({ where: { version: { courseId: khac.courseId }, stableId: khac.video }, data: { contentJson: { mediaRef: rieng } } });
    R2.lenh.length = 0;
    expect(await ma(await trailer(k.slug, tA))).toEqual([404, "NOT_FOUND"]);
    expect((await json(await ctDanhMuc(k.slug))).data.trailer).toBeNull();
    expect(R2.lenh).toEqual([]);
    await db.onlLesson.updateMany({ where: { version: { courseId: khac.courseId }, stableId: khac.video }, data: { contentJson: { mediaRef: KHOA_TRA_PHI } } });
  });

  it("[M8D-CT-03] 🔴 không lấy video bài TRẢ PHÍ làm trailer; khoá ngoài vùng video / URL / quá số dòng ⇒ lược đồ từ chối", async () => {
    const k = await dungKhoa();
    const r = await suaGioiThieuKhoa(db, { courseId: k.courseId, ketQuaDauRa: [], canChuanBi: [], trailerKey: KHOA_TRA_PHI });
    expect(r).toMatchObject({ ok: false, ma: "TRAILER_LA_VIDEO_TRA_PHI" });
    expect((await db.onlCourse.findUniqueOrThrow({ where: { id: k.courseId }, select: { trailerKey: true } })).trailerKey).toBeNull();
    const sai = (o: Record<string, unknown>) => gioiThieuKhoaSchema.safeParse({ courseId: k.courseId, ketQuaDauRa: [], canChuanBi: [], trailerKey: null, ...o }).success;
    expect(sai({})).toBe(true);
    for (const trailerKey of ["https://cdn.test.invalid/online/video/a/b/c.mp4", "scorm/a/b.mp4", "online/video/../x/y.mp4", "documents/a.pdf"]) expect(sai({ trailerKey }), trailerKey).toBe(false);
    expect(sai({ ketQuaDauRa: Array.from({ length: 13 }, (_, i) => `muc ${i}`) })).toBe(false);
    expect(sai({ canChuanBi: ["x".repeat(201)] })).toBe(false);
    expect(sai({ trailerUrl: "x" })).toBe(false);
  });

  // ───────── PL-Onl-Con ─────────
  const dsKhoa = async (sid: string) => (await json(await dsKhoaGet(req("GET", `/api/mobile/v1/students/${sid}/online/courses`, undefined, bearer(tA)), P({ studentId: sid })))).data;
  const muc = async (sid: string, courseId: string) => (await dsKhoa(sid)).muc.find((m: { courseId: string }) => m.courseId === courseId);

  it("[M8D-CON-01] quyền cấp MIỄN PHÍ chưa học: ngayMua · ngayBatDauHoc · hoanThanhLuc đều null (không lấy ngày cấp thế vào)", async () => {
    const k = await dungKhoa();
    const g = await capQuyenHoc(db, { studentId: S1, courseId: k.courseId, loai: "CAP_MIEN_PHI", idempotencyKey: `${NS}free-${k.courseId}`, reason: "Cấp thử trong ca test", actorUserId: null, now: new Date() });
    expect((g as { ok: boolean }).ok, JSON.stringify(g)).toBe(true);
    const m = await muc(S1, k.courseId);
    expect(m).toMatchObject({ ngayMua: null, ngayBatDauHoc: null, hoanThanhLuc: null, sapHetHan: false });
    expect(m.batDauLuc).not.toBeNull(); // mốc cấp quyền VẪN còn ở trường cũ, tách khỏi «bắt đầu học»
    expect(m.hetHanLuc).not.toBeNull();
  });

  it("[M8D-CON-02] MUA qua đơn rồi học: ngayMua = ngày thu của đơn · ngayBatDauHoc = bài đầu tiên · hoanThanhLuc = mốc xong bài bắt buộc cuối; bốn mốc khác nhau", async () => {
    const k = await dungKhoa(500_000);
    const don = (await json(await taoDonPost(req("POST", "/x", { dong: [{ studentId: S2, khoaId: k.courseId }] }, bearer(tA))))).data as { orderId: string };
    const phieu = await db.paymentRequest.findFirstOrThrow({ where: { orderId: don.orderId }, select: { matchKey: true } });
    const tien = await ingestPayosWebhook({ reference: `${NS}tt-${don.orderId}`, description: `${phieu.matchKey} HOC PHI ONLINE`, amount: 500_000, transactionDateTime: "2026-11-20 12:00:00", accountNumber: "9999000000001" }, "SEPAY");
    expect(tien.status).toBe("MATCHED");
    const thu = await db.payment.findFirstOrThrow({ where: { orderId: don.orderId, amount: { gt: 0 } }, select: { paidDate: true } });
    let m = await muc(S2, k.courseId);
    expect(m).toMatchObject({ ngayMua: thu.paidDate.toISOString(), ngayBatDauHoc: null, hoanThanhLuc: null });

    const ent = await db.onlEntitlement.findUniqueOrThrow({ where: { studentId_courseId: { studentId: S2, courseId: k.courseId } }, select: { id: true } });
    const t1 = new Date("2026-11-22T03:00:00.000Z");
    const t2 = new Date("2026-11-25T08:30:00.000Z");
    await db.onlLessonProgress.create({ data: { entitlementId: ent.id, lessonStableId: k.video, status: "IN_PROGRESS", percent: 20, createdAt: t1 } });
    m = await muc(S2, k.courseId);
    expect(m).toMatchObject({ ngayBatDauHoc: t1.toISOString(), hoanThanhLuc: null });
    await db.onlLessonProgress.update({ where: { entitlementId_lessonStableId: { entitlementId: ent.id, lessonStableId: k.video } }, data: { status: "COMPLETED", percent: 100, completedAt: t2 } });
    await db.onlLessonProgress.create({ data: { entitlementId: ent.id, lessonStableId: k.doc, status: "COMPLETED", percent: 100, createdAt: t2, completedAt: new Date(t2.getTime() - 3_600_000) } });
    m = await muc(S2, k.courseId);
    expect(m).toMatchObject({ ngayMua: thu.paidDate.toISOString(), ngayBatDauHoc: t1.toISOString(), hoanThanhLuc: t2.toISOString() });
    const ct = (await json(await ctKhoaGet(req("GET", "/x", undefined, bearer(tA)), P({ studentId: S2, courseId: k.courseId })))).data;
    expect(ct).toMatchObject({ ngayMua: thu.paidDate.toISOString(), hoanThanhLuc: t2.toISOString(), nguongSapHetHanNgay: 7, gioiThieu: { ketQuaDauRa: [], canChuanBi: [], trailer: null } });
    const ml = (await json(await mucLucGet(req("GET", "/x", undefined, bearer(tA)), P({ studentId: S2, courseId: k.courseId })))).data;
    expect(ml.bai.map((b: { moTa: string | null }) => b.moTa)).toEqual(["Con làm quen động cơ", null]);
  });

  it("[M8D-CON-04] xong bài ngay trong một lượt báo: «bắt đầu học» không bao giờ đứng SAU «hoàn thành» (createdAt giờ DB trễ hơn completedAt giờ yêu cầu)", async () => {
    const k = await dungKhoa();
    const ent = await db.onlEntitlement.create({ data: { studentId: S1, courseId: k.courseId, status: "ACTIVE", source: "FREE_GRANT", startsAt: new Date(), expiresAt: null, anchorDay: 1 }, select: { id: true } });
    const xong = new Date("2026-11-24T02:00:00.000Z");
    const tre = new Date(xong.getTime() + 14);
    for (const bai of [k.video, k.doc]) await db.onlLessonProgress.create({ data: { entitlementId: ent.id, lessonStableId: bai, status: "COMPLETED", percent: 100, createdAt: tre, completedAt: xong } });
    expect(await muc(S1, k.courseId)).toMatchObject({ ngayBatDauHoc: xong.toISOString(), hoanThanhLuc: xong.toISOString() });
  });

  it("[M8D-CON-05] bài KIỂM TRA bắt buộc đạt qua đường nộp bài THẬT ⇒ có mốc hoàn thành; dòng bị đặt lại khi phát hành bản mới vẫn giữ mốc bắt đầu học", async () => {
    const t = await taoKhoa(db, { code: `M8D-QZ-${Date.now().toString(36).toUpperCase()}-${++n}`, name: `${NS}Khoá quiz`, listPrice: 1, salePrice: 1, validityMonths: 6, renewalEnabled: false }, null);
    if (!t.ok) throw new Error(t.thongBao);
    const q1 = await luuCauHoi(db, { courseId: t.courseId, type: "TRUE_FALSE", stem: "Robot có động cơ?", correct: true }, "u");
    if (!q1.ok) throw new Error(q1.thongBao);
    const de = await luuDeThi(db, { courseId: t.courseId, kind: "QUIZ", title: "Kiểm tra", passPercent: 100, status: "ACTIVE", cau: [{ questionId: q1.id }], maxAttempts: null }, "u");
    if (!de.ok) throw new Error(de.thongBao);
    const ch = await themChuong(db, { versionId: t.draftVersionId, title: "C1" });
    if (!ch.ok) throw new Error("chuong");
    const quiz = await themBai(db, { versionId: t.draftVersionId, chapterId: ch.chapterId, kind: "QUIZ", title: "Kiểm tra", contentJson: { assessmentId: de.id } });
    if (!quiz.ok) throw new Error("bai quiz");
    const l = await luuCaiDat(db, { versionId: t.draftVersionId, caiDat: { ...caiDatKhoiDauChoBanNhap(), moBaiTiepTheo: "MO_HET" } });
    if (!l.ok) throw new Error(l.thongBao);
    const xt = await xemTruocPhatHanh(db, t.courseId, null);
    if (!xt.ok) throw new Error(xt.thongBao);
    const ph = await phatHanh(db, { courseId: t.courseId, dauVet: xt.xemTruoc.dauVet, xacNhan: "PHAT HANH" }, null, new Date());
    if (!ph.ok) throw new Error(ph.thongBao);
    const g = await capQuyenHoc(db, { studentId: S1, courseId: t.courseId, loai: "CAP_MIEN_PHI", idempotencyKey: `${NS}quiz-${t.courseId}`, reason: "Cấp thử trong ca test", actorUserId: null, now: new Date() });
    expect(g.ok).toBe(true);
    const vao = { parentUserId: ids.A!, studentId: S1, courseId: t.courseId, lessonStableId: quiz.stableId };
    const bd = await batDauLamBai(db, { ...vao, now: new Date() });
    if (!bd.ok) throw new Error(bd.thongBao);
    const lucNop = new Date();
    const nop = await nopBai(db, { ...vao, attemptId: bd.luot.attemptId, traLoi: { [q1.id]: true }, now: lucNop });
    expect(nop.ok, JSON.stringify(nop)).toBe(true);
    const m = await muc(S1, t.courseId);
    expect(m.tienDo.hoanThanh).toBe(true);
    expect(m.hoanThanhLuc).toBe(lucNop.toISOString());
    expect(m.ngayBatDauHoc).not.toBeNull();

    // Đặt lại như lúc phát hành «phải học lại» (NOT_STARTED, xoá completedAt). Lùi `createdAt` của dòng về trước lượt làm để chỉ DÒNG TIẾN ĐỘ làm chứng cho mốc sớm nhất.
    const ent = await db.onlEntitlement.findUniqueOrThrow({ where: { studentId_courseId: { studentId: S1, courseId: t.courseId } }, select: { id: true } });
    const dauTien = new Date("2026-11-10T02:00:00.000Z");
    await db.onlLessonProgress.updateMany({ where: { entitlementId: ent.id }, data: { status: "NOT_STARTED", percent: 0, completedAt: null, completedVersionNumber: null, createdAt: dauTien } });
    expect(await muc(S1, t.courseId)).toMatchObject({ hoanThanhLuc: null, ngayBatDauHoc: dauTien.toISOString() });
  });

  it("[M8D-CON-03] sắp hết hạn: mặc định 7 ngày, đổi được ở cấu hình; trọn đời và hết hạn ⇒ false", async () => {
    const k = await dungKhoa();
    const q = await db.onlEntitlement.create({ data: { studentId: S1, courseId: k.courseId, status: "ACTIVE", source: "FREE_GRANT", startsAt: new Date(), expiresAt: new Date(Date.now() + 10 * NGAY - 60_000), anchorDay: 1 }, select: { id: true } });
    expect(await dsKhoa(S1)).toMatchObject({ nguongSapHetHanNgay: 7 });
    expect(await muc(S1, k.courseId)).toMatchObject({ conLaiNgay: 10, sapHetHan: false });
    await db.onlEntitlement.update({ where: { id: q.id }, data: { expiresAt: new Date(Date.now() + 7 * NGAY - 60_000) } });
    expect(await muc(S1, k.courseId)).toMatchObject({ conLaiNgay: 7, sapHetHan: true });
    await db.onlEntitlement.update({ where: { id: q.id }, data: { expiresAt: new Date(Date.now() + 10 * NGAY - 60_000) } });
    await db.systemSetting.upsert({ where: { key: "onlineCourse.expiringSoonDays" }, create: { key: "onlineCourse.expiringSoonDays", valueJson: 14 }, update: { valueJson: 14 } });
    clearSettingsCache();
    try {
      expect(await dsKhoa(S1)).toMatchObject({ nguongSapHetHanNgay: 14 });
      expect(await muc(S1, k.courseId)).toMatchObject({ conLaiNgay: 10, sapHetHan: true });
      const quyen = (await json(await quyenGet(req("GET", "/x", undefined, bearer(tA)), P({ studentId: S1 })))).data;
      expect(quyen.nguongSapHetHanNgay).toBe(14);
      expect(quyen.muc.find((x: { courseId: string }) => x.courseId === k.courseId)).toMatchObject({ sapHetHan: true });
    } finally {
      await db.systemSetting.deleteMany({ where: { key: "onlineCourse.expiringSoonDays" } });
      clearSettingsCache();
    }
    await db.onlEntitlement.update({ where: { id: q.id }, data: { expiresAt: null } });
    expect(await muc(S1, k.courseId)).toMatchObject({ hetHanLuc: null, sapHetHan: false });
    await db.onlEntitlement.update({ where: { id: q.id }, data: { expiresAt: new Date(Date.now() - NGAY) } });
    expect(await muc(S1, k.courseId)).toMatchObject({ trangThaiQuyen: "HET_HAN", sapHetHan: false });
  });

  // ───────── PL-TT-Loi ─────────
  const donCuaToi = async (oid: string) => (await json(await chiTietDonGet(req("GET", "/x", undefined, bearer(tA)), P({ orderId: oid })))).data;
  const anhChup = async (oid: string) => ({
    don: await db.order.findUniqueOrThrow({ where: { id: oid }, select: { status: true, totalAmount: true, updatedAt: true } }),
    thu: await db.payment.count({ where: { orderId: oid } }),
    capQuyen: await db.orderOnlineGrant.findMany({ where: { orderId: oid }, select: { status: true } }),
  });

  it("[M8D-TT-01] chưa trả ⇒ PENDING (không FAILED, nói rõ vì sao); thu đủ ⇒ không báo gì", async () => {
    const k = await dungKhoa(500_000);
    const don = (await json(await taoDonPost(req("POST", "/x", { dong: [{ studentId: S1, khoaId: k.courseId }] }, bearer(tA))))).data as { orderId: string };
    expect((await donCuaToi(don.orderId)).tinhTrangGiaoDich).toEqual({ ma: "PENDING", nguon: ["CON_PHAI_THU"], hetHanLuc: null, khongSuyDuoc: [{ ma: "FAILED", lyDo: "CHUA_CO_NGUON_SU_KIEN_THAT_BAI" }] });
    const phieu = await db.paymentRequest.findFirstOrThrow({ where: { orderId: don.orderId }, select: { matchKey: true } });
    await ingestPayosWebhook({ reference: `${NS}du-${don.orderId}`, description: `${phieu.matchKey} HOC PHI ONLINE`, amount: 500_000, transactionDateTime: "2026-11-20 12:00:00", accountNumber: "9999000000001" }, "SEPAY");
    expect((await donCuaToi(don.orderId)).tinhTrangGiaoDich).toMatchObject({ ma: null, nguon: [] });
  });

  it("[M8D-TT-03] đơn CÓ HÀNG: hạn giữ hàng đã ghi đã qua + chưa nhận đồng nào ⇒ EXPIRED_INSTRUCTION (còn hạn ⇒ PENDING); đọc không đổi đơn", async () => {
    const k = await dungKhoa(500_000);
    const don = (await json(await taoDonPost(req("POST", "/x", { dong: [{ studentId: S1, khoaId: k.courseId }] }, bearer(tA))))).data as { orderId: string };
    const sp = await db.product.create({ data: { sku: `${NS}sp-1`, name: "Học cụ thử", category: "ACCESSORY", salePrice: 1000 } as never, select: { id: true } });
    const dong = await db.orderItem.create({ data: { orderId: don.orderId, type: "PRODUCT", productId: sp.id, itemName: "Học cụ thử", unitPrice: 1000, quantity: 1, totalPrice: 1000 } as never, select: { id: true } });
    const giu = await db.productReservation.create({ data: { productId: sp.id, orderItemId: dong.id, quantity: 1, status: "ACTIVE", expiresAt: new Date(Date.now() + 15 * 60_000) }, select: { id: true } });
    expect((await donCuaToi(don.orderId)).tinhTrangGiaoDich).toMatchObject({ ma: "PENDING", hetHanLuc: null });
    const han = new Date(Date.now() - 60_000);
    await db.productReservation.update({ where: { id: giu.id }, data: { expiresAt: han } });
    const truoc = await anhChup(don.orderId);
    expect((await donCuaToi(don.orderId)).tinhTrangGiaoDich).toMatchObject({ ma: "EXPIRED_INSTRUCTION", nguon: ["GIU_HANG_HET_HAN"], hetHanLuc: han.toISOString() });
    expect(await anhChup(don.orderId)).toEqual(truoc);
  });

  it("[M8D-TT-02] sự kiện bất thường ĐÃ GHI ⇒ RECONCILIATION_REQUIRED đúng nguồn; đọc không đổi đơn / sổ thu / quyền", async () => {
    const k = await dungKhoa(500_000);
    const don = (await json(await taoDonPost(req("POST", "/x", { dong: [{ studentId: S2, khoaId: k.courseId }] }, bearer(tA))))).data as { orderId: string };
    const pr = await db.paymentRequest.findFirstOrThrow({ where: { orderId: don.orderId }, select: { id: true } });
    const gd = await db.bankTransaction.create({ data: { provider: "SEPAY", providerTxnId: `${NS}cho-${don.orderId}`, amount: 900_000, transferredAt: new Date(), status: "UNMATCHED" } });
    await db.paymentAllocation.create({ data: { bankTransactionId: gd.id, paymentRequestId: pr.id, amount: 100_000 } });
    const truoc = await anhChup(don.orderId);
    expect((await donCuaToi(don.orderId)).tinhTrangGiaoDich).toMatchObject({ ma: "RECONCILIATION_REQUIRED", nguon: ["GIAO_DICH_CHUA_KHOP_HET"] });
    await db.orderOnlineGrant.updateMany({ where: { orderId: don.orderId }, data: { status: "NEEDS_REVIEW" } });
    expect((await donCuaToi(don.orderId)).tinhTrangGiaoDich.nguon).toEqual(["CAP_QUYEN_CAN_NHAN_VIEN", "GIAO_DICH_CHUA_KHOP_HET"]);
    await db.orderOnlineGrant.updateMany({ where: { orderId: don.orderId }, data: { status: "PENDING" } });
    expect(await anhChup(don.orderId)).toEqual(truoc);
    expect(await db.onlEntitlement.count({ where: { studentId: S2, courseId: k.courseId } })).toBe(0);
  });

  it("[M8D-TT-04] 🔴 tiền VỀ SAU KHI đơn đã huỷ (giao dịch nằm hàng chờ UNMATCHED, không có Payment nào) ⇒ RECONCILIATION_REQUIRED · DON_HUY_CON_TIEN, KHÔNG phải «không có gì»; đơn huỷ khác không lây; kế toán xử lý xong ⇒ hết báo; đọc không ghi", async () => {
    const taoVaHuy = async () => {
      const k = await dungKhoa(500_000);
      const don = (await json(await taoDonPost(req("POST", "/x", { dong: [{ studentId: S2, khoaId: k.courseId }] }, bearer(tA))))).data as { orderId: string };
      const phieu = await db.paymentRequest.findFirstOrThrow({ where: { orderId: don.orderId }, select: { matchKey: true } });
      expect((await huyDonPost(req("POST", "/x", undefined, bearer(tA)), P({ orderId: don.orderId }))).status).toBe(200);
      return { orderId: don.orderId, courseId: k.courseId, matchKey: phieu.matchKey! };
    };
    const x = await taoVaHuy();
    const khac = await taoVaHuy();
    expect((await donCuaToi(x.orderId)).tinhTrangGiaoDich).toMatchObject({ ma: null, nguon: [] }); // huỷ, chưa đồng nào

    // Tiền về qua ĐÚNG cửa SePay — không dựng tay dòng nào.
    const ref = `${NS}sau-huy-${x.orderId}`;
    const kq = await ingestPayosWebhook({ reference: ref, description: `${x.matchKey} HOC PHI ONLINE`, amount: 500_000, transactionDateTime: "2026-11-20 12:00:00", accountNumber: "9999000000001" }, "SEPAY");
    expect(kq.status).toBe("UNMATCHED");
    const gd = await db.bankTransaction.findFirstOrThrow({ where: { providerTxnId: ref } });
    expect([gd.status, await db.payment.count({ where: { orderId: x.orderId } }), await db.paymentAllocation.count({ where: { bankTransactionId: gd.id } })]).toEqual(["UNMATCHED", 0, 0]);

    const truoc = await anhChup(x.orderId);
    expect((await donCuaToi(x.orderId)).tinhTrangGiaoDich).toMatchObject({ ma: "RECONCILIATION_REQUIRED", nguon: ["DON_HUY_CON_TIEN"], hetHanLuc: null });
    expect((await donCuaToi(khac.orderId)).tinhTrangGiaoDich).toMatchObject({ ma: null, nguon: [] });
    expect(await anhChup(x.orderId)).toEqual(truoc);
    expect(await db.bankTransaction.findUniqueOrThrow({ where: { id: gd.id } })).toEqual(gd);
    expect(await db.onlEntitlement.count({ where: { studentId: S2, courseId: x.courseId } })).toBe(0);

    // Kế toán đã xử lý xong (rời hàng chờ) ⇒ app thôi báo — cùng cách con số ở màn đối soát tự rời.
    await db.bankTransaction.update({ where: { id: gd.id }, data: { status: "IGNORED" } });
    expect((await donCuaToi(x.orderId)).tinhTrangGiaoDich).toMatchObject({ ma: null, nguon: [] });
  });
});

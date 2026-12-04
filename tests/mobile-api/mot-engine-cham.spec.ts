import { tmpdir } from "node:os";
import { join } from "node:path";

import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const P = vi.hoisted(() => ({ nguoi: null as null | { id: string; role: string; roles: string[] }, phuHuynh: "" }));
vi.mock("@/lib/auth", () => ({ auth: vi.fn(async () => (P.nguoi ? { user: P.nguoi } : null)), signIn: vi.fn(), signOut: vi.fn(), handlers: {} }));
vi.mock("@/lib/portal/session", () => ({ requireActiveStudent: vi.fn(async () => ({ studentId: "mec-s1", ctx: { parentUserId: P.phuHuynh, children: [{ id: "mec-s1" }] } })) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), unstable_cache: (f: unknown) => f }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined, set: () => undefined }), headers: async () => new Headers() }));
vi.mock("@/lib/rate-limit", async (goc) => ({ ...(await goc<typeof import("@/lib/rate-limit")>()), rateLimit: () => Promise.resolve({ success: true, remaining: 999, resetAt: Date.now() + 1000 }) }));

import { gradeAttempt, layCauChoCham, removeQuestionFromExam } from "@/app/(admin)/admin/exams/_actions";
import { saveAnswer, startAttempt, submitAttempt } from "@/app/(portal)/portal/bai-thi/actions";
import { db } from "@/lib/db";
import { chotLuotThiHetHan } from "@/lib/lms/chot-luot-het-han";
import { docAnhChupDe } from "@/lib/lms/de-ghim";
import { batDauLuot, layLuot, luuTraLoi, nopLuot } from "@/lib/mobile-api/dich-vu/bai-thi-luot";
import type { MaHocVienDaKiem } from "@/lib/mobile-api/so-huu";
import { revisionLuot, revisionTungCau } from "@/lib/mobile-api/toan-ven-bai-nop";
import { laDbCucBo, laTenDbLaDbTest, tenDbCuaUrl } from "@/lib/security/url-db-cuc-bo";

/**
 * [MEC] MOBILE-25 — MỘT ENGINE CHẤM trên POSTGRES THẬT: web (Server Action thật) · ứng dụng (dịch vụ thật) · tác vụ hết giờ · chốt điểm của quản trị.
 *   MEC-01 đủ 13 dạng + CODE + các đầu vào lệch: CÙNG câu trả lời ⇒ ba kênh ghi y hệt nhau
 *   MEC-02…10 làm bài ĐA THIẾT BỊ · hết giờ · đua · bất biến · chấm tay · đề sửa giữa chừng
 *   MEC-11…16 (MOBILE-28, chỉ thị Owner 30/11 mục C) bảng quyết định bỏ trống (13 dạng × thiết bị × đường chốt) · bản ghim · điểm đã chốt bất biến · gỡ câu hỏi · hộp chấm tay
 * Dữ liệu tiền tố `mec-`.
 */
const URL_DB = process.env.DATABASE_URL ?? "";
const TEN_DB = tenDbCuaUrl(URL_DB);
const RUN = laDbCucBo(URL_DB) && TEN_DB !== null && (TEN_DB === "satarobo_vitest" || laTenDbLaDbTest(TEN_DB));

const NS = "mec-";
const A = (k: string) => `${NS}${k}`;
const S1 = A("s1") as MaHocVienDaKiem;
const L1 = A("l1");
const ky = async () => "https://anh.mec.test/x.png";
const BAN_DO = { rows: 4, cols: 4, walls: [[1, 1]], goal: [0, 2], start: [2, 0], dir: "N" };
const PALETTE = [{ id: "di", label: "Đi thẳng", kind: "move" }, { id: "phai", label: "Rẽ phải", kind: "turnR" }, { id: "lap2", label: "Lặp 2 lần", kind: "repeat", times: 2 }];
const NFC = "điều khiển";

/* eslint-disable @typescript-eslint/no-explicit-any */
type CauDef = { type: string; o?: Record<string, unknown>; dung?: number[]; soLc?: number; points?: number };
const lcDef = (dung: number[], soLc = 3): CauDef => ({ type: "MULTIPLE_CHOICE", dung, soLc });
const DEF: Record<string, CauDef> = {
  chon_mot: lcDef([1]),
  chon_nhieu: { ...lcDef([1, 2]), o: { meta: { ui: "multiple" } } },
  dung_sai: { type: "TRUE_FALSE", dung: [1], soLc: 2 },
  ngan: { type: "SHORT_ANSWER", o: { correctAnswer: "robot di" } },
  ngan_nfd: { type: "SHORT_ANSWER", o: { correctAnswer: NFC } },
  ngan_zwsp: { type: "SHORT_ANSWER", o: { correctAnswer: "robot\u200b di" } }, // đáp án giáo viên dán từ Word/Zalo mang U+200B
  ngan_hoa: { type: "SHORT_ANSWER", o: { correctAnswer: "hoà" } },
  tu_luan: { type: "ESSAY" },
  dien_khuyet: { type: "FILL_BLANK", o: { text: "Robot có ___ bánh", meta: { answers: ["bốn"] } } },
  ghep_cap: { type: "MATCHING", o: { meta: { pairs: [{ left: "T1", right: "P1" }, { left: "T2", right: "P2" }] } } },
  sap_xep: { type: "ORDERING", o: { meta: { items: ["B1", "B2", "B3"] } } },
  nop_san_pham: { type: "VIDEO" },
  phan_loai: { type: "CLASSIFY", o: { meta: { groups: [{ id: "g1", name: "N1" }, { id: "g2", name: "N2" }], cards: [{ id: "c1", text: "The1", group: "g1" }, { id: "c2", text: "The2", group: "g2" }] } } },
  chon_tren_hinh: { type: "HOTSPOT", o: { meta: { image: { url: "private:exam-img/a.png", w: 400, h: 300 }, regions: [{ shape: "rect", x: 0.1, y: 0.1, w: 0.2, h: 0.2 }] } } },
  nhap_so: { type: "NUMERIC", o: { meta: { value: "60" } } },
  sap_khoi_lenh: { type: "BLOCK_PROGRAM", o: { meta: { palette: PALETTE, grid: BAN_DO, maxBlocks: 6 } } },
  code: { type: "CODE", o: { correctAnswer: "print(1)" } },
};
const theoChu = (c: any, khoa: string, chu: string) => (c[khoa] as { id: string; noiDung?: string; ten?: string }[]).find((x) => (x.noiDung ?? x.ten) === chu)!.id;
/** Câu trả lời ĐÚNG như ứng dụng dựng, từ hình chiếu của chính lượt đó. */
const TRA_LOI: Record<string, (cau: any, qid: string) => any> = {
  chon_mot: (_c, q) => ({ dang: "chon_mot", luaChonId: `${q}-1` }),
  chon_nhieu: (_c, q) => ({ dang: "chon_nhieu", luaChonIds: [`${q}-2`, `${q}-1`] }),
  dung_sai: (_c, q) => ({ dang: "dung_sai", luaChonId: `${q}-1` }),
  ngan: () => ({ dang: "ngan", vanBan: "Robot di" }),
  tu_luan: () => ({ dang: "tu_luan", vanBan: "bài của em" }),
  dien_khuyet: () => ({ dang: "dien_khuyet", cho: ["bốn"] }),
  ghep_cap: (c) => ({ dang: "ghep_cap", cap: [1, 2].map((n) => ({ traiId: theoChu(c, "ve_trai", `T${n}`), phaiId: theoChu(c, "ve_phai", `P${n}`) })) }),
  sap_xep: (c) => ({ dang: "sap_xep", thuTu: ["B1", "B2", "B3"].map((t) => theoChu(c, "muc", t)) }),
  phan_loai: (c) => ({ dang: "phan_loai", gan: [1, 2].map((n) => ({ theId: theoChu(c, "the", `The${n}`), nhomId: theoChu(c, "nhom", `N${n}`) })) }),
  chon_tren_hinh: () => ({ dang: "chon_tren_hinh", diem: [{ x: 0.2, y: 0.2 }] }),
  nhap_so: () => ({ dang: "nhap_so", giaTri: "60" }),
  sap_khoi_lenh: () => ({ dang: "sap_khoi_lenh", chuongTrinh: [{ khoiId: "lap2", con: [{ khoiId: "di" }] }, { khoiId: "phai" }, { khoiId: "lap2", con: [{ khoiId: "di" }] }] }),
};

type Hang = { answerData?: unknown; selectedChoiceIds?: string[]; textAnswer?: string | null } | null;
/** Mỗi ca: đề một câu + DÒNG ĐANG LƯU (gieo thẳng, như kênh nào đó đã lưu) + kết quả MONG ĐỢI — không phụ thuộc kênh bấm Nộp. */
type Ca = { ma: string; def: string; hang: (cau: any, qid: string) => Hang; mong: string };
const app = (f: (cau: any, qid: string) => any) => (cau: any, qid: string): Hang => {
  const tl = f(cau, qid);
  return { answerData: tl, selectedChoiceIds: tl.luaChonId ? [tl.luaChonId] : (tl.luaChonIds ?? []), textAnswer: tl.dang === "ngan" || tl.dang === "tu_luan" ? tl.vanBan : null };
};
const CHAM_TAY = ["tu_luan"];
const BANG: Ca[] = [
  ...Object.keys(TRA_LOI).map((d): Ca => ({ ma: `13-${d}`, def: d, hang: app(TRA_LOI[d]!), mong: CHAM_TAY.includes(d) ? "SUBMITTED null/null null/null" : "GRADED 2/true true/2" })),
  { ma: "13-nop_san_pham", def: "nop_san_pham", hang: app(() => ({ dang: "nop_san_pham", tepIds: ["mec-ve-khong-co"] })), mong: "SUBMITTED null/null null/null" },
  { ma: "web-video", def: "nop_san_pham", hang: () => ({ textAnswer: "link web gõ" }), mong: "SUBMITTED null/null null/null" },
  { ma: "code", def: "code", hang: () => ({ textAnswer: "print(1)" }), mong: "SUBMITTED null/null null/null" },
  { ma: "web-mot", def: "chon_mot", hang: (_c, q) => ({ selectedChoiceIds: [`${q}-1`] }), mong: "GRADED 2/true true/2" },
  { ma: "web-sai", def: "chon_mot", hang: (_c, q) => ({ selectedChoiceIds: [`${q}-2`] }), mong: "GRADED 0/false false/0" },
  { ma: "hai-o", def: "chon_mot", hang: (_c, q) => ({ selectedChoiceIds: [`${q}-1`, `${q}-2`] }), mong: "SUBMITTED null/null null/null" },
  // Trả lời ngắn khớp SAU CHUẨN HOÁ ⇒ đúng; dấu / chữ khác thật ⇒ sai.
  { ma: "khoang-trang", def: "ngan", hang: () => ({ textAnswer: "robot  di" }), mong: "GRADED 2/true true/2" },
  { ma: "nbsp-tab-hoa", def: "ngan", hang: () => ({ textAnswer: "\u00a0ROBOT\t\u3000di" }), mong: "GRADED 2/true true/2" },
  { ma: "nfd", def: "ngan_nfd", hang: () => ({ textAnswer: NFC.normalize("NFD") }), mong: "GRADED 2/true true/2" },
  { ma: "khac-dau", def: "ngan", hang: () => ({ textAnswer: "robot đi" }), mong: "GRADED 0/false false/0" },
  // MOBILE-32: chỉ khác ký tự rộng-bằng-không / vị trí dấu ⇒ KHÔNG 0 oan, chờ giáo viên chấm từng câu.
  { ma: "rong-bang-khong", def: "ngan", hang: () => ({ textAnswer: "robot\u200b di" }), mong: "SUBMITTED null/null null/null" },
  { ma: "rong-bang-khong-o-dap-an-gv", def: "ngan_zwsp", hang: () => ({ textAnswer: "robot di" }), mong: "SUBMITTED null/null null/null" },
  { ma: "vi-tri-dau", def: "ngan_hoa", hang: () => ({ textAnswer: "hòa" }), mong: "SUBMITTED null/null null/null" },
  { ma: "chu-vao-cau-truc", def: "dien_khuyet", hang: () => ({ textAnswer: "bốn" }), mong: "SUBMITTED null/null null/null" },
  { ma: "trong-cau-truc", def: "dien_khuyet", hang: () => null, mong: "SUBMITTED null/null null/null" },
  { ma: "trong-mot", def: "chon_mot", hang: () => null, mong: "GRADED 0/false false/0" },
  { ma: "trong-video", def: "nop_san_pham", hang: () => null, mong: "SUBMITTED null/null null/null" },
];

async function duaSauKhoa<T>(khoa: string, soCho: number, viec: () => Promise<T>[]): Promise<T[]> {
  const ngoai = new PrismaClient();
  let tha!: () => void;
  const choTha = new Promise<void>((r) => (tha = r));
  let daKhoa!: () => void;
  const choKhoa = new Promise<void>((r) => (daKhoa = r));
  const giu = ngoai.$transaction(async (tx) => { await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${khoa}, 0))`; daKhoa(); await choTha; }, { timeout: 30_000, maxWait: 10_000 });
  const quan = new PrismaClient();
  try {
    await Promise.race([choKhoa, giu]);
    const ds = viec();
    let du = false;
    for (let i = 0; i < 400 && !du; i++) {
      const [r] = await quan.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
      du = (r?.n ?? 0) >= soCho;
      if (!du) await new Promise((res) => setTimeout(res, 25));
    }
    tha();
    await giu;
    const kq = await Promise.all(ds);
    expect(du, `không thấy đủ ${soCho} lời gọi xếp hàng sau khoá — ca đua không chứng minh được gì`).toBe(true);
    return kq;
  } finally {
    tha();
    await giu.catch(() => undefined);
    await ngoai.$disconnect();
    await quan.$disconnect();
  }
}

async function don() {
  const uids = (await db.user.findMany({ where: { email: { startsWith: NS } }, select: { id: true } })).map((u) => u.id);
  await db.examAnswer.deleteMany({ where: { attempt: { studentId: { startsWith: NS } } } });
  await db.examAttempt.deleteMany({ where: { studentId: { startsWith: NS } } });
  await db.mobileUpload.deleteMany({ where: { studentId: { startsWith: NS } } });
  await db.examQuestion.deleteMany({ where: { examId: { startsWith: NS } } });
  await db.exam.deleteMany({ where: { id: { startsWith: NS } } });
  await db.choice.deleteMany({ where: { questionId: { startsWith: NS } } });
  await db.question.deleteMany({ where: { id: { startsWith: NS } } });
  await db.enrollment.deleteMany({ where: { id: { startsWith: NS } } });
  await db.student.deleteMany({ where: { id: { startsWith: NS } } });
  await db.class.deleteMany({ where: { id: { startsWith: NS } } });
  await db.course.deleteMany({ where: { id: { startsWith: NS } } });
  await db.center.deleteMany({ where: { id: { startsWith: NS } } });
  await db.userOrgRole.deleteMany({ where: { userId: { in: uids } } });
  await db.user.deleteMany({ where: { id: { in: uids } } });
  await db.orgUnit.deleteMany({ where: { id: { startsWith: NS } } });
}

describe.skipIf(!RUN)("[MEC] một engine chấm — Postgres thật", () => {
  let so = 0;
  let adminId = "";
  const envCu = { bt: process.env.PORTAL_BAI_TAP_BAI_THI_ENABLED, mob: process.env.MOBILE_API_ENABLED };

  /** Đề mới: danh sách [mã định nghĩa, điểm]. Trả mã đề + hàm mã câu. */
  const deMoi = async (ds: [string, number?][], o: Record<string, unknown> = {}) => {
    const e = A(`e${++so}`);
    let tong = 0;
    for (const [i, [d, diem]] of ds.entries()) {
      const qid = `${e}-q${i}`;
      const def = DEF[d]!;
      await db.question.create({ data: { id: qid, type: def.type as never, text: "Đề", ...(def.o ?? {}), ...(def.soLc ? { choices: { create: Array.from({ length: def.soLc }, (_, k) => ({ id: `${qid}-${k + 1}`, order: k + 1, text: `LC ${k + 1}`, isCorrect: def.dung!.includes(k + 1) })) } } : {}) } as never });
      tong += diem ?? 2;
    }
    await db.exam.create({ data: { id: e, title: e, classId: L1, durationMinutes: 30, totalPoints: tong, passingScore: 2, status: "PUBLISHED", maxAttempts: 9, ...o, examQuestions: { create: ds.map(([, diem], i) => ({ id: `${e}-eq${i}`, questionId: `${e}-q${i}`, order: i + 1, points: diem ?? 2 })) } } as never });
    return { e, eq: (i: number) => `${e}-eq${i}`, q: (i: number) => `${e}-q${i}` };
  };
  const webBatDau = async (e: string) => {
    const r = await startAttempt(e);
    if (!r.ok) throw new Error(r.error);
    return r.attemptId;
  };
  const appBatDau = (e: string) => batDauLuot(S1, e, P.phuHuynh, { khoaGuiLai: `khoa-mec-${++so}-bd` }, new Date(), ky);
  const dong = (a: string) => db.examAnswer.findMany({ where: { attemptId: a }, orderBy: { examQuestionId: "asc" } });
  const luotDb = (a: string) => db.examAttempt.findUniqueOrThrow({ where: { id: a } });
  const tom = async (a: string) => {
    const l = await luotDb(a);
    return `${l.status} ${l.totalScore}/${l.passed} ${(await dong(a)).map((h) => `${h.isCorrect}/${h.score}`).join(" ")}`;
  };
  const nopWeb = async (a: string, daThay?: Record<string, string>) => submitAttempt(a, daThay ?? revisionTungCau(await dong(a)));
  const nopApp = async (a: string, o: Record<string, unknown> = {}) => nopLuot(S1, a, P.phuHuynh, { phienBanDe: (await luotDb(a)).contentHash!, khoaGuiLai: `khoa-mec-${++so}-nop`, ...o });
  const appLuu = async (a: string, eq: string, traLoi: unknown, thuTuGhi: number, baseRevision?: string | null) => luuTraLoi(S1, a, P.phuHuynh, { phienBanDe: (await luotDb(a)).contentHash!, cauHoiId: eq, traLoi: traLoi as never, thuTuGhi, ...(baseRevision === undefined ? {} : { baseRevision }) });
  const luiHan = (a: string) => db.examAttempt.update({ where: { id: a }, data: { deadlineAt: new Date(Date.now() - 3_600_000) } });
  const maLoi = (p: Promise<unknown>) => p.then(() => "KHONG_NEM", (x: { code?: string; status?: number }) => `${x.status} ${x.code}`);
  const laAdmin = () => (P.nguoi = { id: adminId, role: "SUPER_ADMIN", roles: ["SUPER_ADMIN"] });

  beforeAll(async () => {
    process.env.MOBILE_API_ENABLED = "true";
    process.env.PORTAL_BAI_TAP_BAI_THI_ENABLED = "true";
    if ((process.env.NEXTAUTH_SECRET ?? process.env.AUTH_SECRET ?? "").length < 32) process.env.NEXTAUTH_SECRET = "ci-build-only-secret-do-not-use-in-prod-32chars";
    await don();
    P.phuHuynh = (await db.user.create({ data: { email: `${NS}ph@seed.invalid`, name: `${NS}ph`, role: "PARENT", roles: ["PARENT"] } as never })).id;
    adminId = (await db.user.create({ data: { email: `${NS}ad@seed.invalid`, name: `${NS}ad`, role: "SUPER_ADMIN", roles: ["SUPER_ADMIN"] } as never })).id;
    const ho = (await db.orgUnit.findFirst({ where: { type: "HO" } })) ?? (await db.orgUnit.create({ data: { id: A("ho"), type: "HO", code: "MEC-HO", name: "HO MEC" } }));
    const vai = await db.roleDef.findUniqueOrThrow({ where: { code: "SUPER_ADMIN" } });
    await db.userOrgRole.create({ data: { userId: adminId, orgUnitId: ho.id, roleId: vai.id, grantedById: adminId } });
    await db.center.create({ data: { id: A("cs"), name: "Cơ sở MEC", slug: A("cs"), address: "Địa chỉ" } });
    await db.course.create({ data: { id: A("kh"), name: "Khoá MEC", slug: A("kh"), totalSessions: 12 } });
    await db.class.create({ data: { id: L1, name: L1, classCode: L1, courseId: A("kh"), centerId: A("cs"), status: "ACTIVE", isActive: true, startTime: "18:00" } as never });
    await db.student.create({ data: { id: S1, name: `${NS}An`, parentUserId: P.phuHuynh, centerId: A("cs") } as never });
    await db.enrollment.create({ data: { id: A("dk1"), studentId: S1, classId: L1, courseId: A("kh"), status: "ACTIVE", centerId: A("cs") } as never });
  }, 120_000);
  afterAll(async () => {
    for (const [k, v] of [["PORTAL_BAI_TAP_BAI_THI_ENABLED", envCu.bt], ["MOBILE_API_ENABLED", envCu.mob]] as const) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    await don();
  });
  beforeEach(() => {
    P.nguoi = null;
  });

  it("[MEC-00] bảng phủ đủ 13 dạng + CODE", () => {
    const phu = new Set(BANG.map((c) => DEF[c.def]!.type));
    // 13 dạng = 12 `Question.type` (`MULTIPLE_CHOICE` mang hai dạng chọn một / chọn nhiều) + `CODE` ở ngoài.
    expect([phu.size, phu.has("CODE")]).toEqual([13, true]);
    expect(BANG.filter((c) => c.ma.startsWith("13-"))).toHaveLength(13);
  });

  it.each(BANG.map((c) => [c.ma, c] as const))("[MEC-01] %s: web · ứng dụng · tác vụ hết giờ cho CÙNG một kết quả", async (_ma, ca) => {
    const de = await deMoi([[ca.def]]);
    const kq: string[] = [];
    for (const kenh of ["web", "app", "het-gio"] as const) {
      // Đề có `CODE` thì ứng dụng không bắt đầu LƯỢT MỚI được ⇒ bắt đầu trên web.
      const l = ca.def === "code" ? { luotId: await webBatDau(de.e), cauHoi: [] } : await appBatDau(de.e);
      const h = ca.hang((l.cauHoi as any[]).find((c) => c.id === de.eq(0)), de.q(0));
      if (h) await db.examAnswer.create({ data: { attemptId: l.luotId, examQuestionId: de.eq(0), answerData: (h.answerData ?? undefined) as never, selectedChoiceIds: h.selectedChoiceIds ?? [], textAnswer: h.textAnswer ?? null } });
      if (kenh === "web") expect((await nopWeb(l.luotId)).ok).toBe(true);
      else if (kenh === "app") await nopApp(l.luotId);
      else {
        await luiHan(l.luotId);
        expect((await chotLuotThiHetHan(new Date(), { choPhepGhi: true })).loi).toEqual([]);
        expect((await luotDb(l.luotId)).status).not.toBe("IN_PROGRESS");
      }
      kq.push(await tom(l.luotId));
    }
    expect(kq).toEqual([ca.mong, ca.mong, ca.mong]);
  });

  // ═════════ ĐA THIẾT BỊ ═════════
  it("[MEC-02] hai thiết bị cùng một lượt: bắt đầu ra MỘT lượt; bản cũ không đè bản mới; nộp từ màn cũ khi còn giờ bị từ chối; nộp xong thì máy kia không đổi được gì", async () => {
    const de = await deMoi([["chon_mot"], ["tu_luan"]]);
    const a = await webBatDau(de.e);
    const b = await appBatDau(de.e);
    expect(b.luotId).toBe(a);
    // máy A (app) lưu, máy B (web) còn nghĩ câu chưa lưu
    await appLuu(a, de.eq(1), { dang: "tu_luan", vanBan: "bản MỚI trên điện thoại" }, 1, null);
    const w = await saveAnswer({ attemptId: a, examQuestionId: de.eq(1), textAnswer: "bản CŨ trên web", baseRevision: null });
    expect(w).toMatchObject({ ok: false, ma: "REVISION_CONFLICT" });
    expect(await submitAttempt(a, {})).toMatchObject({ ok: false, ma: "REVISION_CONFLICT" });
    await appLuu(a, de.eq(0), { dang: "chon_mot", luaChonId: `${de.q(0)}-1` }, 2, null);
    expect(await maLoi(nopApp(a, { baseRevision: "t1-cu" }))).toBe("409 REVISION_CONFLICT");
    expect((await luotDb(a)).status).toBe("IN_PROGRESS");
    await nopApp(a, { baseRevision: revisionLuot(await dong(a)) });
    const sau = JSON.stringify(await dong(a));
    expect(await saveAnswer({ attemptId: a, examQuestionId: de.eq(1), textAnswer: "sửa sau khi nộp" })).toMatchObject({ ok: false, ma: "LUOT_DA_NOP" });
    expect(await submitAttempt(a, {})).toMatchObject({ ok: false, ma: "LUOT_DA_NOP" });
    expect(await maLoi(appLuu(a, de.eq(1), { dang: "tu_luan", vanBan: "sửa" }, 9, null))).toBe("409 LUOT_DA_NOP");
    expect(JSON.stringify(await dong(a))).toBe(sau);
    expect((await dong(a)).find((h) => h.examQuestionId === de.eq(1))!.textAnswer).toBe("bản MỚI trên điện thoại");
  });

  it("[MEC-03] 🔴 web và ứng dụng bấm Nộp ĐỒNG THỜI ⇒ chấm đúng MỘT lần, cả hai đều thấy thành công của cùng bài", async () => {
    const de = await deMoi([["chon_mot"]]);
    const l = await appBatDau(de.e);
    await appLuu(l.luotId, de.eq(0), { dang: "chon_mot", luaChonId: `${de.q(0)}-1` }, 1, null);
    const daThay = revisionTungCau(await dong(l.luotId));
    const hash = (await luotDb(l.luotId)).contentHash!;
    const [w, ap] = await duaSauKhoa<any>(`thi-luot:${l.luotId}`, 2, () => [submitAttempt(l.luotId, daThay), nopLuot(S1, l.luotId, P.phuHuynh, { phienBanDe: hash, khoaGuiLai: "khoa-mec-dua-1" })]);
    expect([w.ok, ap.trangThai]).toEqual([true, "DA_CHAM"]);
    expect([await tom(l.luotId), (await dong(l.luotId)).length]).toEqual(["GRADED 2/true true/2", 1]);
  });

  it("[MEC-04] hết giờ: màn web / ứng dụng đang lệch (xung đột) vẫn chốt BẢN MÁY CHỦ, không mất câu nào; đóng máy ⇒ tác vụ chốt, nộp lúc = hạn; mặc định chỉ báo cáo", async () => {
    const de = await deMoi([["tu_luan"], ["chon_mot"]]);
    // web lệch
    const a = await webBatDau(de.e);
    await saveAnswer({ attemptId: a, examQuestionId: de.eq(0), textAnswer: "bản máy chủ", baseRevision: null });
    await luiHan(a);
    expect(await saveAnswer({ attemptId: a, examQuestionId: de.eq(0), textAnswer: "gõ sau hạn" })).toMatchObject({ ok: false, ma: "HET_GIO" });
    const w = await submitAttempt(a, { [de.eq(0)]: "a1-man-khac" });
    expect(w).toMatchObject({ ok: true, late: true, cauKhacBanDaChot: [de.eq(0)] });
    expect([(await luotDb(a)).status, (await dong(a)).find((h) => h.examQuestionId === de.eq(0))!.textAnswer]).toEqual(["SUBMITTED", "bản máy chủ"]);
    // app lệch
    const b = await appBatDau(de.e);
    await appLuu(b.luotId, de.eq(0), { dang: "tu_luan", vanBan: "bản lưu" }, 1, null);
    await luiHan(b.luotId);
    expect(await nopApp(b.luotId, { baseRevision: "t1-cu" })).toMatchObject({ tre: true, khacBanDaThay: true });
    // đóng máy
    const c = await appBatDau(de.e);
    await appLuu(c.luotId, de.eq(0), { dang: "tu_luan", vanBan: "đóng máy giữa chừng" }, 1, null);
    await luiHan(c.luotId);
    const han = (await luotDb(c.luotId)).deadlineAt!;
    expect(await chotLuotThiHetHan(new Date(), { choPhepGhi: false })).toMatchObject({ cheDo: "CHI_BAO_CAO", daChot: 0 });
    expect((await luotDb(c.luotId)).status).toBe("IN_PROGRESS");
    expect((await chotLuotThiHetHan(new Date(), { choPhepGhi: true })).loi).toEqual([]);
    const lc = await luotDb(c.luotId);
    expect([lc.status, lc.submittedAt?.getTime()]).toEqual(["SUBMITTED", han.getTime()]);
    expect((await dong(c.luotId)).find((h) => h.examQuestionId === de.eq(0))!.textAnswer).toBe("đóng máy giữa chừng");
    // thiết bị mở lại sau khi tác vụ đã chốt: không đổi được, biết đúng sự thật
    expect(await nopApp(c.luotId, { baseRevision: revisionLuot(await dong(c.luotId)) })).toMatchObject({ trungLap: true, tre: false });
    expect(await maLoi(nopApp(c.luotId, { baseRevision: "t1-cu" }))).toBe("409 IDEMPOTENCY_CONFLICT");
  });

  it("[MEC-05] 🔴 tác vụ hết giờ ĐUA với ứng dụng nộp ⇒ chỉ một bên chốt", async () => {
    const de = await deMoi([["chon_mot"]]);
    const l = await appBatDau(de.e);
    await luiHan(l.luotId);
    const { contentHash, deadlineAt: han } = await luotDb(l.luotId);
    const hash = contentHash!;
    const [cron, ap] = await duaSauKhoa<any>(`thi-luot:${l.luotId}`, 2, () => [chotLuotThiHetHan(new Date(), { choPhepGhi: true }), nopLuot(S1, l.luotId, P.phuHuynh, { phienBanDe: hash, khoaGuiLai: "khoa-mec-dua-2" })]);
    expect(cron.loi).toEqual([]);
    // Bên thắng quyết giờ nộp: tác vụ ghi `submittedAt` = hạn (app đến sau nhận `trungLap`), app ghi giờ thật. Không có chuyện cả hai cùng chốt.
    expect((await luotDb(l.luotId)).submittedAt!.getTime() === han!.getTime()).toBe(ap.trungLap);
    expect((await dong(l.luotId)).length).toBe(1);
  });

  it("[MEC-06] 🔴 BẤT BIẾN: bài đã nộp TRƯỚC bản này (dòng kiểu cũ) — mọi đường chạy xong, từng byte trong DB không đổi", async () => {
    const de = await deMoi([["tu_luan"], ["ngan"]]);
    const cu = async (status: "SUBMITTED" | "GRADED", total: number | null) => {
      const x = await db.examAttempt.create({ data: { examId: de.e, studentId: S1, status, attemptNo: ++so + 100, submittedAt: new Date(Date.now() - 86_400_000), totalScore: total, passed: total === null ? null : false, gradedAt: total === null ? null : new Date(), deadlineAt: new Date(Date.now() - 86_400_000) } });
      // kiểu cũ: tự luận web ghi 0 điểm không kết luận; trả lời ngắn bị luật web cũ chấm sai dù chuẩn hoá thì đúng
      await db.examAnswer.createMany({ data: [{ attemptId: x.id, examQuestionId: de.eq(0), textAnswer: "bài cũ", isCorrect: null, score: 0 }, { attemptId: x.id, examQuestionId: de.eq(1), textAnswer: "robot  di", isCorrect: false, score: 0 }] });
      return x.id;
    };
    const dsCu = [await cu("SUBMITTED", null), await cu("GRADED", 0)];
    const chup = async () => JSON.stringify(await Promise.all(dsCu.map(async (a) => [await luotDb(a), await dong(a)])));
    const truoc = await chup();
    for (const a of dsCu) {
      await nopWeb(a);
      await submitAttempt(a, {});
      await saveAnswer({ attemptId: a, examQuestionId: de.eq(0), textAnswer: "sửa" });
    }
    await chotLuotThiHetHan(new Date(), { choPhepGhi: true });
    laAdmin();
    expect((await gradeAttempt(dsCu[0]!)).ok).toBe(false); // còn câu tự luận chờ: không tự cho 0
    expect((await gradeAttempt(dsCu[1]!)).ok).toBe(true); // đã chấm: không chấm lại
    expect(await chup()).toBe(truoc);
  });

  it("[MEC-07] chấm tay: bài chờ chỉ chốt khi người chấm cho điểm; điểm máy giữ nguyên; bấm lại không đổi; màn chấm đọc được câu trả lời + lý do", async () => {
    const de = await deMoi([["chon_mot"], ["tu_luan", 4], ["dien_khuyet", 3]]);
    const a = await webBatDau(de.e);
    await saveAnswer({ attemptId: a, examQuestionId: de.eq(0), selectedChoiceIds: [`${de.q(0)}-1`], baseRevision: null });
    await saveAnswer({ attemptId: a, examQuestionId: de.eq(1), textAnswer: "bài luận", baseRevision: null });
    await saveAnswer({ attemptId: a, examQuestionId: de.eq(2), textAnswer: "bốn bánh", baseRevision: null });
    await nopWeb(a);
    laAdmin();
    const ds = await layCauChoCham(a);
    expect(ds.ok && ds.data!.map((c) => [c.thuTu, c.toiDa, c.traLoi])).toEqual([[2, 4, "bài luận"], [3, 3, "bốn bánh"]]);
    expect((await gradeAttempt(a, [{ examQuestionId: de.eq(1), diem: 3 }])).ok).toBe(false);
    expect((await luotDb(a)).status).toBe("SUBMITTED");
    expect((await gradeAttempt(a, [{ examQuestionId: de.eq(1), diem: 3 }, { examQuestionId: de.eq(2), diem: 0 }])).ok).toBe(true);
    expect(await tom(a)).toBe("GRADED 5/true true/2 false/3 false/0");
    const sau = JSON.stringify(await dong(a));
    const l1 = await luotDb(a);
    expect((await gradeAttempt(a)).ok).toBe(true);
    expect([(await gradeAttempt(a, [{ examQuestionId: de.eq(1), diem: 0 }])).ok, JSON.stringify(await dong(a)), (await luotDb(a)).gradedAt?.getTime()]).toEqual([false, sau, l1.gradedAt!.getTime()]);
  });

  it("[MEC-08] web bắt đầu ⇒ ghim đề; giáo viên sửa đáp án + XOÁ-TẠO LẠI lựa chọn giữa chừng ⇒ lượt đang làm vẫn lưu, chấm theo bản ghim (trả lời theo đáp án mới là sai)", async () => {
    const de = await deMoi([["chon_mot"], ["ngan"]]);
    const a = await webBatDau(de.e);
    expect(docAnhChupDe((await luotDb(a)).contentSnapshot)!.cau.map((c) => c.id)).toEqual([de.eq(0), de.eq(1)]);
    await db.choice.deleteMany({ where: { questionId: de.q(0) } });
    await db.choice.create({ data: { id: `${de.q(0)}-moi`, questionId: de.q(0), order: 1, text: "mới", isCorrect: true } });
    await db.question.update({ where: { id: de.q(1) }, data: { correctAnswer: "đáp án đã sửa" } });
    expect((await saveAnswer({ attemptId: a, examQuestionId: de.eq(0), selectedChoiceIds: [`${de.q(0)}-1`], baseRevision: null })).ok).toBe(true);
    await saveAnswer({ attemptId: a, examQuestionId: de.eq(1), textAnswer: "đáp án đã sửa", baseRevision: null });
    await nopWeb(a);
    expect(await tom(a)).toBe("GRADED 2/true true/2 false/0");
  });

  it("[MEC-09] lượt bắt đầu trên web có câu CODE ⇒ ứng dụng mở được, thấy câu đó ở `cauKhongHoTro`, NỘP ĐƯỢC; câu ấy chờ giáo viên", async () => {
    const de = await deMoi([["chon_mot"], ["code"]]);
    const a = await webBatDau(de.e);
    const khoa = `khoa-mec-${++so}-tu-web`;
    const batDauCungKhoa = () => batDauLuot(S1, de.e, P.phuHuynh, { khoaGuiLai: khoa }, new Date(), ky);
    const l = await batDauCungKhoa();
    expect([l.luotId, l.cauHoi.map((c) => c.id), l.cauKhongHoTro]).toEqual([a, [de.eq(0)], [{ cauHoiId: de.eq(1), diem: 2 }]]);
    expect((await layLuot(S1, a)).cauKhongHoTro).toHaveLength(1);
    await appLuu(a, de.eq(0), { dang: "chon_mot", luaChonId: `${de.q(0)}-1` }, 1, null);
    expect((await nopApp(a)).trangThai).toBe("CHO_CHAM");
    expect(await tom(a)).toBe("SUBMITTED null/null true/2 null/null");
    // lệnh bắt đầu gửi lại sau khi đã nộp (mất phản hồi) ⇒ «đã nộp», KHÔNG đẻ lượt mới dù đề còn lượt
    expect(await maLoi(batDauCungKhoa())).toBe("409 LUOT_DA_NOP");
    expect(await db.examAttempt.count({ where: { examId: de.e, studentId: S1 } })).toBe(1);
  });

  it("[MEC-10] lượt dở TRƯỚC bản này (web, chưa ghim): nộp ⇒ chấm theo đề hiện hành + ghim lại; tác vụ hết giờ KHÔNG đụng lượt chưa ghim, chỉ đếm", async () => {
    const de = await deMoi([["chon_mot"]]);
    const tao = () => db.examAttempt.create({ data: { examId: de.e, studentId: S1, status: "IN_PROGRESS", attemptNo: ++so + 200, startedAt: new Date(Date.now() - 86_400_000) } });
    const x = await tao();
    const dem = await chotLuotThiHetHan(new Date(), { choPhepGhi: true });
    expect([dem.loi, dem.chuaGhimHan >= 1, (await luotDb(x.id)).status]).toEqual([[], true, "IN_PROGRESS"]);
    await db.examAnswer.create({ data: { attemptId: x.id, examQuestionId: de.eq(0), selectedChoiceIds: [`${de.q(0)}-1`] } });
    expect(await nopWeb(x.id)).toMatchObject({ ok: true, late: true });
    const sau = await luotDb(x.id);
    expect([sau.status, sau.totalScore, !!sau.contentSnapshot, !!sau.deadlineAt]).toEqual(["GRADED", 2, true, true]);
  });

  // ═════════ MOBILE-28 · bảng quyết định «bỏ trống» ═════════
  /** Dạng giao diện nào cũng trả lời được / dạng chấm tay / còn lại là cấu trúc. */
  const DON_GIAN = ["chon_mot", "chon_nhieu", "dung_sai", "ngan"];
  const TAY = ["tu_luan", "nop_san_pham"];
  const THIET_BI = ["chi-ung-dung", "chi-web", "ung-dung-roi-web-go-xoa-cau-bo-trong", "ung-dung-roi-web-sua-cau-da-lam", "ung-dung-chi-mo"] as const;
  const DUONG = ["web", "app", "het-gio"] as const;

  it.each([...Object.keys(TRA_LOI), "nop_san_pham"].map((d) => [d] as const))("[MEC-11] 🔴 %s BỎ TRỐNG: 5 tình huống thiết bị × 3 đường chốt ⇒ đúng bảng quyết định, đường chốt không đổi kết quả", async (d) => {
    // MOBILE-32: bốn dạng đơn giản bỏ trống = 0 ở MỌI tình huống; mọi dạng khác (cấu trúc, chọn trên hình, chấm tay) = chờ giáo viên — không còn ô nào cho 0.
    const mong = (_thietBi: (typeof THIET_BI)[number]) => (!TAY.includes(d) && DON_GIAN.includes(d) ? "false/0" : "null/null");
    const that: string[] = [];
    const muon: string[] = [];
    for (const thietBi of THIET_BI) {
      for (const duong of DUONG) {
        // Câu 1 (chọn một) có làm; câu 2 là dạng đang xét, BỎ TRỐNG.
        const de = await deMoi([["chon_mot"], [d]]);
        const a = thietBi === "chi-web" ? await webBatDau(de.e) : (await appBatDau(de.e)).luotId;
        const chon = { dang: "chon_mot", luaChonId: `${de.q(0)}-1` };
        if (thietBi === "chi-web") expect((await saveAnswer({ attemptId: a, examQuestionId: de.eq(0), selectedChoiceIds: [chon.luaChonId], baseRevision: null })).ok).toBe(true);
        else if (thietBi !== "ung-dung-chi-mo") await appLuu(a, de.eq(0), chon, 1, null);
        if (thietBi === "ung-dung-roi-web-go-xoa-cau-bo-trong") {
          // Web gõ / tích rồi xoá ở chính câu đang xét: câu vẫn trống nhưng web đã chạm vào lượt.
          const laChon = DON_GIAN.includes(d) && d !== "ngan";
          const go = await saveAnswer({ attemptId: a, examQuestionId: de.eq(1), ...(laChon ? { selectedChoiceIds: [`${de.q(1)}-1`] } : { textAnswer: "gõ thử" }), baseRevision: null });
          if (!go.ok) throw new Error(go.error);
          expect((await saveAnswer({ attemptId: a, examQuestionId: de.eq(1), selectedChoiceIds: [], textAnswer: "", baseRevision: go.revision })).ok).toBe(true);
        }
        if (thietBi === "ung-dung-roi-web-sua-cau-da-lam") {
          const rev = revisionTungCau(await dong(a))[de.eq(0)]!;
          expect((await saveAnswer({ attemptId: a, examQuestionId: de.eq(0), selectedChoiceIds: [`${de.q(0)}-2`], baseRevision: rev })).ok).toBe(true);
        }
        if (duong === "web") expect((await nopWeb(a)).ok).toBe(true);
        else if (duong === "app") await nopApp(a);
        else {
          await luiHan(a);
          expect((await chotLuotThiHetHan(new Date(), { choPhepGhi: true })).loi).toEqual([]);
        }
        const h = (await dong(a)).find((x) => x.examQuestionId === de.eq(1))!;
        that.push(`${thietBi}/${duong} ${h.isCorrect}/${h.score}`);
        muon.push(`${thietBi}/${duong} ${mong(thietBi)}`);
        // Chấm tay theo TỪNG CÂU: câu 1 máy chấm được thì luôn có điểm; lượt chờ thì chưa có tổng / đạt.
        const l = await luotDb(a);
        const cau1 = (await dong(a)).find((x) => x.examQuestionId === de.eq(0));
        if (thietBi !== "ung-dung-chi-mo") expect(cau1!.score, `${thietBi}/${duong} câu 1`).not.toBeNull();
        expect([l.status, l.totalScore === null, l.passed === null]).toEqual(mong(thietBi) === "null/null" ? ["SUBMITTED", true, true] : ["GRADED", false, false]);
      }
    }
    expect(that).toEqual(muon);
  }, 180_000);

  it("[MEC-12] 🔴 chấm theo BẢN GHIM: sau khi bắt đầu đổi đáp án + điểm câu + ngưỡng đạt ⇒ cả ba đường vẫn chấm theo bản lúc bắt đầu, kể cả khi đề mới sẽ cho đúng", async () => {
    for (const duong of DUONG) {
      const de = await deMoi([["ngan"], ["chon_mot"]]);
      const a = (await appBatDau(de.e)).luotId;
      await db.question.update({ where: { id: de.q(0) }, data: { correctAnswer: "đáp án mới" } });
      await db.choice.update({ where: { id: `${de.q(1)}-1` }, data: { isCorrect: false } });
      await db.choice.update({ where: { id: `${de.q(1)}-2` }, data: { isCorrect: true } });
      await db.examQuestion.update({ where: { id: de.eq(1) }, data: { points: 50 } });
      await db.exam.update({ where: { id: de.e }, data: { passingScore: 99 } });
      await appLuu(a, de.eq(0), { dang: "ngan", vanBan: "đáp án mới" }, 1, null); // đúng theo đề MỚI, sai theo bản ghim
      await appLuu(a, de.eq(1), { dang: "chon_mot", luaChonId: `${de.q(1)}-1` }, 2, null); // đúng theo bản ghim, sai theo đề mới
      if (duong === "web") await nopWeb(a);
      else if (duong === "app") await nopApp(a);
      else {
        await luiHan(a);
        await chotLuotThiHetHan(new Date(), { choPhepGhi: true });
      }
      expect(await tom(a), duong).toBe("GRADED 2/true false/0 true/2");
    }
  });

  it("[MEC-13] 🔴 ĐIỂM ĐÃ CHỐT bất biến: sau khi chốt, đổi đề rồi chạy lại mọi đường (nộp lại · lưu · tác vụ · nút chốt điểm) ⇒ lượt và dòng không đổi một byte", async () => {
    const de = await deMoi([["chon_mot"], ["dien_khuyet"], ["tu_luan", 4]]);
    const a = (await appBatDau(de.e)).luotId;
    await appLuu(a, de.eq(0), { dang: "chon_mot", luaChonId: `${de.q(0)}-1` }, 1, null);
    await nopApp(a);
    laAdmin();
    expect((await gradeAttempt(a, [{ examQuestionId: de.eq(2), diem: 1.5 }])).ok).toBe(true);
    expect(await tom(a)).toBe("GRADED 3.5/true true/2 false/0 false/1.5");
    const chup = async () => JSON.stringify([await luotDb(a), await dong(a)]);
    const truoc = await chup();
    await db.question.update({ where: { id: de.q(1) }, data: { meta: { answers: ["hai"] } } });
    await db.choice.update({ where: { id: `${de.q(0)}-1` }, data: { isCorrect: false } });
    await db.examQuestion.update({ where: { id: de.eq(0) }, data: { points: 50 } });
    await db.exam.update({ where: { id: de.e }, data: { passingScore: 99, totalPoints: 99 } });
    expect(await chup()).toBe(truoc); // sửa đề một mình không chạm bài đã chốt
    expect((await gradeAttempt(a)).ok).toBe(true);
    expect((await gradeAttempt(a, [{ examQuestionId: de.eq(2), diem: 0 }])).ok).toBe(false);
    await submitAttempt(a, {});
    await nopWeb(a);
    await nopApp(a);
    expect(await maLoi(appLuu(a, de.eq(1), { dang: "dien_khuyet", cho: ["bốn"] }, 9, null))).toBe("409 LUOT_DA_NOP");
    await saveAnswer({ attemptId: a, examQuestionId: de.eq(2), textAnswer: "sửa" });
    await chotLuotThiHetHan(new Date(Date.now() + 86_400_000), { choPhepGhi: true });
    expect(await chup()).toBe(truoc);
  });

  it("[MEC-14] 🔴 gỡ câu hỏi: còn lượt đang làm / chờ chấm đã ghim câu đó ⇒ bị chặn; chấm xong thì gỡ được; dữ liệu CŨ đã mất chỗ ghi ⇒ KHÔNG chốt, không lặng lẽ cho 0", async () => {
    const de = await deMoi([["chon_mot"], ["dien_khuyet", 3]]);
    const a = await webBatDau(de.e);
    laAdmin();
    const go = () => removeQuestionFromExam(de.eq(1));
    expect(await go()).toMatchObject({ ok: false, error: expect.stringContaining("đang làm hoặc chờ chấm") });
    expect(await db.examQuestion.count({ where: { examId: de.e } })).toBe(2);
    // Dữ liệu có sẵn: câu bị xoá thẳng ở DB trước khi nộp (đường cũ không có cổng).
    const de2 = await deMoi([["chon_mot"], ["dien_khuyet", 3]]);
    P.nguoi = null;
    const b = await webBatDau(de2.e);
    await saveAnswer({ attemptId: b, examQuestionId: de2.eq(0), selectedChoiceIds: [`${de2.q(0)}-1`], baseRevision: null });
    await db.examQuestion.delete({ where: { id: de2.eq(1) } });
    expect(await nopWeb(b)).toMatchObject({ ok: true, graded: false });
    laAdmin();
    expect(await layCauChoCham(b)).toMatchObject({ ok: false, error: expect.stringContaining("đã bị gỡ khỏi đề") });
    expect(await gradeAttempt(b)).toMatchObject({ ok: false, error: expect.stringContaining("đã bị gỡ khỏi đề") });
    expect([(await luotDb(b)).status, (await luotDb(b)).totalScore]).toEqual(["SUBMITTED", null]);
    // Lượt chặn được nộp + chấm xong ⇒ gỡ không còn bị cổng này chặn (khoá ngoại vẫn giữ câu đã có dòng điểm).
    P.nguoi = null;
    await nopWeb(a);
    laAdmin();
    expect((await gradeAttempt(a, [{ examQuestionId: de.eq(1), diem: 3 }])).ok).toBe(true);
    const sauCham = await go();
    expect(sauCham.ok === false && sauCham.error).not.toContain("đang làm hoặc chờ chấm");
  });

  it("[MEC-15] 🔴 hộp chấm tay đủ để chấm MỌI câu chờ: video của ứng dụng mở bằng URL ký; câu cấu trúc đọc bằng chữ + đáp án của lượt; chấm hết thì chốt được", async () => {
    const thuMuc = process.env.MOBILE_UPLOAD_LOCAL_DIR;
    process.env.MOBILE_UPLOAD_LOCAL_DIR = join(tmpdir(), "mec-kho-rieng");
    try {
      const ds = ["nop_san_pham", "tu_luan", "dien_khuyet", "ghep_cap", "sap_xep", "phan_loai", "nhap_so", "sap_khoi_lenh", "chon_tren_hinh", "code"];
      const de = await deMoi([["chon_mot"], ...ds.slice(0, -1).map((d): [string] => [d])]);
      const l = await appBatDau(de.e);
      const a = l.luotId;
      const ve = await db.mobileUpload.create({ data: { id: A(`ve-${++so}`), parentUserId: P.phuHuynh, studentId: S1, purpose: "EXAM_ANSWER", attemptId: a, examQuestionId: de.eq(1), storageKey: `mobile/mec/${so}.mp4`, fileName: "san-pham.mp4", declaredMime: "video/mp4", declaredSize: 10, status: "UPLOADED", expiresAt: new Date(Date.now() + 3_600_000) } });
      await appLuu(a, de.eq(1), { dang: "nop_san_pham", tepIds: [ve.id] }, 1, null);
      await nopApp(a);
      // Bài chờ chấm kiểu CŨ (web nộp lượt có câu trả lời cấu trúc của ứng dụng): câu cấu trúc còn chờ, đã có nội dung.
      const cauHoi = l.cauHoi as any[];
      for (const [i, d] of ds.slice(0, -1).entries()) {
        if (d === "nop_san_pham" || d === "tu_luan") continue;
        const tl = TRA_LOI[d]!(cauHoi.find((c) => c.id === de.eq(i + 1)), de.q(i + 1));
        await db.examAnswer.update({ where: { attemptId_examQuestionId: { attemptId: a, examQuestionId: de.eq(i + 1) } }, data: { answerData: tl, isCorrect: null, score: null } });
      }
      laAdmin();
      const r = await layCauChoCham(a);
      if (!r.ok) throw new Error(r.error);
      const cho = r.data!;
      const theo = (d: string) => cho.find((c) => c.examQuestionId === de.eq(ds.indexOf(d) + 1))!;
      expect(theo("nop_san_pham").lienKet).toEqual([{ nhan: "Tệp học viên nộp: san-pham.mp4", url: expect.stringContaining("http") }]);
      // DTO không mang trường khoá kho / thứ chờ ký, không mang id mờ. (URL ký đương nhiên chứa đường tới đối tượng và hết hạn sau vài phút.)
      expect(JSON.stringify(cho)).not.toMatch(/storageKey|khoaKho|canKy|"x[0-9a-f]{12}/);
      expect([theo("dien_khuyet").traLoi, theo("ghep_cap").traLoi, theo("sap_xep").traLoi, theo("phan_loai").traLoi, theo("nhap_so").traLoi]).toEqual(["Chỗ trống 1: bốn", "T1 → P1\nT2 → P2", "1. B1\n2. B2\n3. B3", "The1 → nhóm N1\nThe2 → nhóm N2", "Số đã nhập: 60"]);
      expect(theo("sap_khoi_lenh").traLoi).toContain("1.1. Đi thẳng");
      expect(theo("chon_tren_hinh").traLoi).toContain("Điểm chạm 1");
      for (const c of cho) expect(c.traLoi, c.loai).not.toMatch(/\{|x[0-9a-f]{12}/);
      expect((await gradeAttempt(a, cho.map((c) => ({ examQuestionId: c.examQuestionId, diem: 1 })))).ok).toBe(true);
      expect((await luotDb(a)).status).toBe("GRADED");
    } finally {
      if (thuMuc === undefined) delete process.env.MOBILE_UPLOAD_LOCAL_DIR;
      else process.env.MOBILE_UPLOAD_LOCAL_DIR = thuMuc;
    }
  });
});

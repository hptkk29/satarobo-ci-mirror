import { randomUUID } from "node:crypto";

import bcrypt from "bcryptjs";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Prisma } from "@prisma/client";

/** Nhóm bộ đếm bị CHẶN (theo tiền tố khoá `rateLimit`) — để dựng «đã chạm trần 20 tin/phút» mà không phải gửi 20 tin thật. */
const dem20 = vi.hoisted(() => ({ chan: [] as string[], goi: [] as string[] }));
const kho = vi.hoisted(() => ({ doiTuong: new Map<string, { size: number; contentType: string }>(), lanHead: [] as string[] }));

vi.mock("@/lib/auth", () => ({ auth: vi.fn(async () => null), signIn: vi.fn(), signOut: vi.fn(), handlers: {} }));
vi.mock("@/lib/settings/service", async (goc) => ({ ...(await goc<typeof import("@/lib/settings/service")>()), getSetting: vi.fn(async () => false) }));
vi.mock("@/lib/rate-limit", async (goc) => {
  const that = await goc<typeof import("@/lib/rate-limit")>();
  return {
    ...that,
    rateLimit: (a: { key: string }) => {
      dem20.goi.push(a.key);
      const bi = dem20.chan.some((p) => a.key.startsWith(p));
      return Promise.resolve({ success: !bi, remaining: bi ? 0 : 999, resetAt: Date.now() + 30_000 } as Awaited<ReturnType<typeof that.rateLimit>>);
    },
  };
});
// Kho chat GIẢ trong bộ nhớ (như `chat-tep.spec.ts`) — không gọi R2 thật.
vi.mock("@/lib/storage/chat-storage", () => ({
  ChatStorageConfigError: class extends Error {},
  getChatBucket: () => "bucket-chat-rieng-test",
  isChatBucketConfigured: () => true,
  signChatPutUrl: async (key: string) => `https://r2.test.invalid/put/${encodeURIComponent(key)}`,
  signChatGetUrl: async (key: string) => `https://r2.test.invalid/get/${encodeURIComponent(key)}`,
  headChatObject: async (key: string) => {
    kho.lanHead.push(key);
    return kho.doiTuong.get(key) ?? null;
  },
  docByteDauChat: async (key: string) => (kho.doiTuong.has(key) ? new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]) : null),
}));

import { POST as dangNhapRoute } from "@/app/api/mobile/v1/auth/login/route";
import { DELETE as thuHoiDelete } from "@/app/api/mobile/v1/chat/conversations/[conversationId]/messages/[messageId]/route";
import { GET as tinGet, POST as tinPost } from "@/app/api/mobile/v1/chat/conversations/[conversationId]/messages/route";
import { POST as dongYChat } from "@/app/api/mobile/v1/chat/policy/accept/route";
import { POST as quyDinhDongY } from "@/app/api/mobile/v1/parent/policy/accept/route";
import { resolveActor } from "@/lib/auth/actor";
import { sendChatMessageAsActor } from "@/lib/chat/messages";
import { db } from "@/lib/db";
import { laDbCucBo, laTenDbLaDbTest, tenDbCuaUrl } from "@/lib/security/url-db-cuc-bo";

/**
 * [CTV-DB] MOBILE-15 (P0, 29/11/2026) — TOÀN VẸN TIN NHẮN CHAT, Postgres thật.
 * Số đo gốc (MOBILE-11, `tham-do-chat.json`): cùng `khoaGuiLai` + nội dung khác ⇒ 200 `trungLap:true`, phản hồi DỘI nội dung MỚI trong khi DB giữ bản CŨ.
 *   01 sửa nội dung rồi gửi lại cùng khoá ⇒ 409, không ghi · 02 gửi lại y hệt ⇒ đúng tin đã lưu · 03 khác `traLoiId` ⇒ 409 · 04 khác tệp ⇒ 409; đảo thứ tự tệp ⇒ vẫn là tin đó
 *   05 tin đã thu hồi rồi gửi lại ⇒ không hồi sinh · 06 đường đọc trạng thái theo khoá · 07 hội thoại khoá/lưu trữ sau khi đã lưu · 08 chạm trần tần suất sau khi đã lưu
 *   09 nhiều lượt y hệt đồng thời · 10 đua thật (bên kia chưa commit) · 11 đua thật có ảnh · 12 hai máy khác khoá (đối chứng) · 13 chữ không lưu được nguyên văn · 14 đường web (lõi)
 */
const URL_DB = process.env.DATABASE_URL ?? "";
const TEN_DB = tenDbCuaUrl(URL_DB);
const RUN = laDbCucBo(URL_DB) && TEN_DB !== null && (TEN_DB === "mobile_b1_nhap" || TEN_DB === "satarobo_vitest" || laTenDbLaDbTest(TEN_DB));

const NS = "ctv-";
const MK = "Mat-khau-test-2026";
const DA_GO = "Tin nhắn đã được gỡ";
let dem = 0;
const ip = () => `10.115.0.${(++dem % 250) + 1}`;
const req = (method: string, url: string, body?: unknown, auth?: string) =>
  new Request(`http://localhost${url}`, { method, headers: { "content-type": "application/json", "x-forwarded-for": ip(), ...(auth ? { authorization: auth } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
type Tra = { ok: boolean; data?: any; error?: { code: string; message: string; chiTiet?: any; field?: string } }; // eslint-disable-line @typescript-eslint/no-explicit-any
const json = async (r: Response) => (await r.json()) as Tra;
const bearer = (t: string) => `Bearer ${t}`;
const A = (k: string) => `${NS}${k}`;

async function don() {
  const us = await db.user.findMany({ where: { email: { startsWith: NS } }, select: { id: true } });
  const uids = us.map((u) => u.id);
  const cs = await db.conversation.findMany({ where: { title: { startsWith: NS } }, select: { id: true } });
  const cids = cs.map((c) => c.id);
  await db.messageAttachment.deleteMany({ where: { message: { conversationId: { in: cids } } } });
  await db.message.deleteMany({ where: { conversationId: { in: cids } } });
  await db.conversationParticipant.deleteMany({ where: { conversationId: { in: cids } } });
  await db.conversation.deleteMany({ where: { id: { in: cids } } });
  await db.chatPolicyAcceptance.deleteMany({ where: { userId: { in: uids } } });
  await db.auditLog.deleteMany({ where: { actorId: { in: uids } } });
  await db.mobileSession.deleteMany({ where: { userId: { in: uids } } });
  await db.sitePolicyAcceptance.deleteMany({ where: { userId: { in: uids } } });
  await db.enrollment.deleteMany({ where: { id: { startsWith: NS } } });
  await db.student.deleteMany({ where: { id: { startsWith: NS } } });
  await db.class.deleteMany({ where: { id: { startsWith: NS } } });
  await db.course.deleteMany({ where: { id: { startsWith: NS } } });
  await db.center.deleteMany({ where: { id: { startsWith: NS } } });
  await db.authAttemptCounter.deleteMany({});
  await db.user.deleteMany({ where: { id: { in: uids } } });
}

/** Chờ tới khi có một kết nối của CHÍNH DB này đang đứng chờ khoá — bằng chứng yêu cầu đã chạm ràng buộc mà bên giữ chưa commit. */
async function doiBiChan(): Promise<void> {
  for (let i = 0; i < 200; i++) {
    const r = await db.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
    if ((r[0]?.n ?? 0) > 0) return;
    await new Promise((x) => setTimeout(x, 50));
  }
  throw new Error("Yêu cầu không bị chặn — dàn dựng đua hỏng");
}

/** ĐUA TẤT ĐỊNH: bên «máy kia» ghi trong giao dịch CHƯA commit → phát yêu cầu → đợi nó bị chặn → commit → lấy phản hồi. */
async function duaVoiBenChuaCommit(benKia: (tx: Prisma.TransactionClient) => Promise<void>, yeuCau: () => Promise<Response>): Promise<Response> {
  let tha!: () => void;
  const choTha = new Promise<void>((r) => (tha = r));
  let baoSan!: () => void;
  const san = new Promise<void>((r) => (baoSan = r));
  const giu = db.$transaction(
    async (tx) => {
      await benKia(tx as unknown as Prisma.TransactionClient);
      baoSan();
      await choTha;
    },
    { timeout: 30_000, maxWait: 10_000 },
  );
  await san;
  const p = yeuCau();
  try {
    await doiBiChan();
  } finally {
    tha();
    await giu;
  }
  return p;
}

describe.skipIf(!RUN)("[CTV-DB] toàn vẹn tin nhắn chat — Postgres thật", () => {
  const ids: Record<string, string> = {};
  let tA = "";
  let tA2 = ""; // máy thứ hai của cùng phụ huynh A
  let tB = "";
  let CV = ""; // nhóm lớp: A + B + GV
  let CV2 = ""; // nhóm lớp: B + GV (A không thuộc)
  const ctx = (id: string, extra: Record<string, string> = {}) => ({ params: Promise.resolve({ conversationId: id, ...extra }) as never });
  const gui = (tok: string, than: unknown, id = CV) => tinPost(req("POST", `/api/mobile/v1/chat/conversations/${id}/messages`, than, bearer(tok)), ctx(id));
  const lay = (tok: string, q = "", id = CV) => tinGet(req("GET", `/api/mobile/v1/chat/conversations/${id}/messages${q}`, undefined, bearer(tok)), ctx(id));
  const thuHoi = (tok: string, mid: string) => thuHoiDelete(req("DELETE", `/x`, undefined, bearer(tok)), ctx(CV, { messageId: mid }));
  const ok = async (r: Response) => {
    const j = await json(r);
    expect([r.status, j.error?.code ?? null]).toEqual([200, null]);
    return j.data;
  };
  const loi = async (r: Response) => {
    const j = await json(r);
    return [r.status, j.error?.code] as const;
  };
  const dongCuaKhoa = (khoa: string, cid = CV) =>
    db.message.findMany({ where: { conversationId: cid, clientMsgId: khoa }, select: { id: true, body: true, replyToId: true, createdAt: true, deletedAt: true, senderId: true, attachments: { select: { id: true, storagePath: true, fileName: true, mimeType: true, sizeBytes: true } } } });
  const chuaDocCuaGv = async () => (await db.conversationParticipant.findUniqueOrThrow({ where: { conversationId_userId: { conversationId: CV, userId: ids.GV! } }, select: { unreadCount: true } })).unreadCount;
  /** Ảnh «đã tải lên» trong kho giả, đúng tiền tố hội thoại. */
  function anh(ten = "anh.png", size = 1234, cid = CV) {
    const duongDanKho = `chat-attachments/${cid}/2026-11/${randomUUID()}.png`;
    kho.doiTuong.set(duongDanKho, { size, contentType: "image/png" });
    return { duongDanKho, tenTep: ten, loaiMime: "image/png", kichThuoc: size };
  }
  /** Mọi trường của phản hồi 200 phải đúng dòng đang nằm trong DB. */
  async function khopDb(d: any, khoa: string) { // eslint-disable-line @typescript-eslint/no-explicit-any
    const dong = await dongCuaKhoa(khoa);
    expect(dong).toHaveLength(1);
    const m = dong[0]!;
    const daGo = m.deletedAt !== null;
    expect([d.id, d.noiDung, d.traLoiId, d.khoaGuiLai, d.luc, d.daGo]).toEqual([m.id, daGo ? DA_GO : m.body, m.replyToId, khoa, m.createdAt.toISOString(), daGo]);
    const tep = (x: { id: string }[]) => [...x].sort((a, b) => a.id.localeCompare(b.id));
    expect(tep(d.tepDinhKem)).toEqual(daGo ? [] : tep(m.attachments.map((a) => ({ id: a.id, tenTep: a.fileName, loaiMime: a.mimeType, kichThuoc: a.sizeBytes }))));
  }

  beforeAll(async () => {
    process.env.MOBILE_API_ENABLED = "true";
    process.env.MOBILE_CHAT_ENABLED = "true";
    delete process.env.LOGIN_RATELIMIT_DISABLED;
    if ((process.env.NEXTAUTH_SECRET ?? process.env.AUTH_SECRET ?? "").length < 32) process.env.NEXTAUTH_SECRET = "ci-build-only-secret-do-not-use-in-prod-32chars";
    await don();
    const hash = await bcrypt.hash(MK, 4);
    const mk = async (k: string, vai: "PARENT" | "TEACHER", sdt: string) => (ids[k] = (await db.user.create({ data: { email: `${NS}${k}@seed.invalid`, name: `${vai === "TEACHER" ? "Cô" : "PH"} ${k}`, phone: sdt, password: hash, role: vai, roles: [vai] } as never, select: { id: true } })).id);
    await mk("A", "PARENT", "84966915001");
    await mk("B", "PARENT", "84966915002");
    await mk("GV", "TEACHER", "84966915003");
    await db.center.create({ data: { id: A("cs"), name: "Cơ sở CTV", slug: A("cs"), address: "Địa chỉ" } });
    await db.course.create({ data: { id: A("kh"), name: "Khoá CTV", slug: A("kh"), totalSessions: 12 } });
    for (const l of ["l1", "l2"]) await db.class.create({ data: { id: A(l), name: `Lớp ${l}`, classCode: A(l), courseId: A("kh"), centerId: A("cs"), status: "ACTIVE", isActive: true, startTime: "18:00", teacherId: ids.GV } as never });
    await db.student.create({ data: { id: A("s1"), name: "An", parentUserId: ids.A, centerId: A("cs") } as never });
    await db.student.create({ data: { id: A("s3"), name: "Cường", parentUserId: ids.B, centerId: A("cs") } as never });
    await db.enrollment.create({ data: { id: A("dk1"), studentId: A("s1"), classId: A("l1"), courseId: A("kh"), status: "ACTIVE", centerId: A("cs") } as never });
    await db.enrollment.create({ data: { id: A("dk3"), studentId: A("s3"), classId: A("l2"), courseId: A("kh"), status: "ACTIVE", centerId: A("cs") } as never });
    const hoiThoai = async (lop: string, parents: string[]) => {
      const c = await db.conversation.create({ data: { id: randomUUID(), type: "CLASS_GROUP", status: "ACTIVE", centerId: A("cs"), subjectType: "CLASS", subjectId: lop, title: `${NS}${lop}` } as never });
      await db.conversationParticipant.create({ data: { conversationId: c.id, userId: ids.GV!, role: "OWNER", derivedFrom: "CLASS_TEACHER" } as never });
      for (const p of parents) await db.conversationParticipant.create({ data: { conversationId: c.id, userId: p, role: "MEMBER", derivedFrom: "CLASS_STUDENT_PARENT" } as never });
      return c.id;
    };
    CV = await hoiThoai(A("l1"), [ids.A!, ids.B!]);
    CV2 = await hoiThoai(A("l2"), [ids.B!]);
    const dn = async (sdt: string, n: number) => {
      const r = await dangNhapRoute(req("POST", "/x", { dinhDanh: sdt, matKhau: MK, thietBi: { maThietBi: `00000000-0000-4000-9c15-${String(n).padStart(12, "0")}`, nenTang: "android", tenMay: "Pixel", phienBanApp: "1.0.0" } }));
      return ((await json(r)).data as { accessToken: string }).accessToken;
    };
    tA = await dn("0966915001", 1);
    tA2 = await dn("0966915001", 3);
    tB = await dn("0966915002", 2);
    for (const t of [tA, tB]) {
      await quyDinhDongY(req("POST", "/x", {}, bearer(t)));
      await dongYChat(req("POST", "/x", {}, bearer(t)));
    }
  }, 120_000);
  beforeEach(async () => {
    dem20.chan = [];
    if (CV) await db.conversation.update({ where: { id: CV }, data: { status: "ACTIVE" } });
  });
  afterAll(async () => {
    kho.doiTuong.clear();
    await don();
  });

  it("[CTV-DB-01] sửa nội dung rồi gửi lại cùng khoá ⇒ 409 IDEMPOTENCY_CONFLICT; DB giữ bản gốc, không ghi thêm; khoá mới ⇒ lưu bản sửa", async () => {
    const k = randomUUID();
    const truoc = await chuaDocCuaGv();
    const goc = await ok(await gui(tA, { noiDung: "bản gốc", khoaGuiLai: k }));
    const r = await gui(tA, { noiDung: "bản ĐÃ SỬA", khoaGuiLai: k });
    const j = await json(r);
    expect([r.status, j.error?.code, j.data ?? null]).toEqual([409, "IDEMPOTENCY_CONFLICT", null]);
    expect(j.error?.chiTiet).toEqual({ tinId: goc.id, daGo: false });
    expect(JSON.stringify(j)).not.toContain("bản gốc"); // mã lỗi không mang nội dung tin
    expect((await dongCuaKhoa(k)).map((m) => m.body)).toEqual(["bản gốc"]);
    expect(await chuaDocCuaGv()).toBe(truoc + 1);
    // Bản mới nhất KHÔNG mất: gửi bằng khoá mới thì được lưu đúng, bản gốc còn nguyên.
    const k2 = randomUUID();
    await khopDb(await ok(await gui(tA, { noiDung: "bản ĐÃ SỬA", khoaGuiLai: k2 })), k2);
    expect((await dongCuaKhoa(k)).map((m) => m.body)).toEqual(["bản gốc"]);
  });

  it("[CTV-DB-02] gửi lại y hệt (kể cả khác khoảng trắng hai đầu) ⇒ 200 trungLap, đúng tin trong DB, không nhân đôi", async () => {
    const goc = await ok(await gui(tA, { noiDung: "câu được trả lời", khoaGuiLai: randomUUID() }));
    const k = randomUUID();
    const truoc = await chuaDocCuaGv();
    const lan1 = await ok(await gui(tA, { noiDung: "  nội dung một  ", khoaGuiLai: k, traLoiId: goc.id }));
    expect([lan1.trungLap, lan1.noiDung]).toEqual([false, "nội dung một"]);
    await khopDb(lan1, k);
    const lan2 = await ok(await gui(tA, { traLoiId: goc.id, khoaGuiLai: k, noiDung: "nội dung một" }));
    expect([lan2.trungLap, lan2.id]).toEqual([true, lan1.id]);
    await khopDb(lan2, k);
    expect(await chuaDocCuaGv()).toBe(truoc + 1);
  });

  it("[CTV-DB-03] cùng khoá khác trả lời tin (đổi / bỏ / thêm `traLoiId`) ⇒ 409, không ghi", async () => {
    const x = await ok(await gui(tA, { noiDung: "tin X", khoaGuiLai: randomUUID() }));
    const y = await ok(await gui(tA, { noiDung: "tin Y", khoaGuiLai: randomUUID() }));
    const k = randomUUID();
    await ok(await gui(tA, { noiDung: "đồng ý", khoaGuiLai: k, traLoiId: x.id }));
    for (const than of [{ noiDung: "đồng ý", khoaGuiLai: k, traLoiId: y.id }, { noiDung: "đồng ý", khoaGuiLai: k }, { noiDung: "đồng ý", khoaGuiLai: k, traLoiId: randomUUID() }]) {
      expect(await loi(await gui(tA, than)), JSON.stringify(than)).toEqual([409, "IDEMPOTENCY_CONFLICT"]);
    }
    expect((await dongCuaKhoa(k)).map((m) => m.replyToId)).toEqual([x.id]);
    const k2 = randomUUID();
    await ok(await gui(tA, { noiDung: "không trích", khoaGuiLai: k2 }));
    expect(await loi(await gui(tA, { noiDung: "không trích", khoaGuiLai: k2, traLoiId: x.id }))).toEqual([409, "IDEMPOTENCY_CONFLICT"]);
    expect((await dongCuaKhoa(k2)).map((m) => m.replyToId)).toEqual([null]);
  });

  it("[CTV-DB-04] cùng khoá khác tệp (thêm / bỏ / đổi tệp / đổi tên) ⇒ 409; đảo thứ tự cùng bộ tệp ⇒ cùng tin, tệp trả theo thứ tự vừa gửi", async () => {
    const t1 = anh("mot.png");
    const t2 = anh("hai.png", 2222);
    const k = randomUUID();
    const lan1 = await ok(await gui(tA, { noiDung: "ảnh bài làm", khoaGuiLai: k, tepDinhKem: [t1, t2] }));
    await khopDb(lan1, k);
    const khac: Array<[string, unknown]> = [
      ["bớt một tệp", { noiDung: "ảnh bài làm", khoaGuiLai: k, tepDinhKem: [t1] }],
      ["bỏ hết tệp", { noiDung: "ảnh bài làm", khoaGuiLai: k }],
      ["thêm tệp", { noiDung: "ảnh bài làm", khoaGuiLai: k, tepDinhKem: [t1, t2, anh("ba.png")] }],
      ["thay tệp (tải lại ảnh khác)", { noiDung: "ảnh bài làm", khoaGuiLai: k, tepDinhKem: [t1, anh("hai.png", 2222)] }],
      ["đổi tên tệp", { noiDung: "ảnh bài làm", khoaGuiLai: k, tepDinhKem: [t1, { ...t2, tenTep: "khac.png" }] }],
      ["khai khác cỡ", { noiDung: "ảnh bài làm", khoaGuiLai: k, tepDinhKem: [t1, { ...t2, kichThuoc: 9 }] }],
      ["cùng tệp khác chữ", { noiDung: "ảnh bài làm (sửa)", khoaGuiLai: k, tepDinhKem: [t1, t2] }],
    ];
    for (const [ten, than] of khac) expect(await loi(await gui(tA, than)), ten).toEqual([409, "IDEMPOTENCY_CONFLICT"]);
    expect((await dongCuaKhoa(k))[0]!.attachments).toHaveLength(2);
    const dao = await ok(await gui(tA, { noiDung: "ảnh bài làm", khoaGuiLai: k, tepDinhKem: [t2, t1] }));
    expect([dao.trungLap, dao.id, dao.tepDinhKem.map((t: { tenTep: string }) => t.tenTep)]).toEqual([true, lan1.id, ["hai.png", "mot.png"]]);
    await khopDb(dao, k);
    // Tin CHỮ rồi gửi lại cùng khoá KÈM tệp chưa tải lên ⇒ vẫn là xung đột khoá (không phải lỗi tệp), không chạm kho.
    const k2 = randomUUID();
    await ok(await gui(tA, { noiDung: "chỉ chữ", khoaGuiLai: k2 }));
    const chuaTai = { duongDanKho: `chat-attachments/${CV}/2026-11/${randomUUID()}.png`, tenTep: "x.png", loaiMime: "image/png", kichThuoc: 10 };
    const soHead = kho.lanHead.length;
    expect(await loi(await gui(tA, { noiDung: "chỉ chữ", khoaGuiLai: k2, tepDinhKem: [chuaTai] }))).toEqual([409, "IDEMPOTENCY_CONFLICT"]);
    expect(kho.lanHead.length).toBe(soHead);
  });

  it("[CTV-DB-05] tin đã thu hồi rồi gửi lại cùng khoá ⇒ không hồi sinh nội dung (daGo, không tệp); khác nội dung vẫn 409", async () => {
    const k = randomUUID();
    const t = anh("rieng.png");
    const than = { noiDung: "gửi nhầm số điện thoại", khoaGuiLai: k, tepDinhKem: [t] };
    const m = await ok(await gui(tA, than));
    expect((await thuHoi(tA, m.id)).status).toBe(200);
    const lai = await ok(await gui(tA, than));
    expect([lai.trungLap, lai.id, lai.daGo, lai.noiDung, lai.tepDinhKem]).toEqual([true, m.id, true, DA_GO, []]);
    await khopDb(lai, k);
    const r = await gui(tA, { ...than, noiDung: "nội dung mới" });
    const j = await json(r);
    expect([r.status, j.error?.code, j.error?.chiTiet]).toEqual([409, "IDEMPOTENCY_CONFLICT", { tinId: m.id, daGo: true }]);
    expect(await dongCuaKhoa(k)).toHaveLength(1);
  });

  it("[CTV-DB-06] đường ĐỌC TRẠNG THÁI theo khoá: chưa lưu / đã lưu đúng nội dung; chỉ thấy tin của CHÍNH mình; tham số sai 400", async () => {
    const k = randomUUID();
    const truoc = await ok(await lay(tA, `?khoaGuiLai=${k}`));
    expect(truoc).toEqual({ tin: [], coTrangTruoc: false, conTro: null, khoa: { daGhiNhan: false } });
    const m = await ok(await gui(tA, { noiDung: "đã tới máy chủ, mất phản hồi", khoaGuiLai: k }));
    for (const t of [tA, tA2]) {
      const sau = await ok(await lay(t, `?khoaGuiLai=${k}`));
      expect([sau.khoa, sau.tin.length, sau.coTrangTruoc, sau.conTro]).toEqual([{ daGhiNhan: true }, 1, false, null]);
      expect([sau.tin[0].id, sau.tin[0].noiDung, sau.tin[0].khoaGuiLai, sau.tin[0].daGo, sau.tin[0].luc]).toEqual([m.id, "đã tới máy chủ, mất phản hồi", k, false, m.luc]);
    }
    expect(await ok(await lay(tB, `?khoaGuiLai=${k}`))).toEqual({ tin: [], coTrangTruoc: false, conTro: null, khoa: { daGhiNhan: false } }); // cùng hội thoại, khác người: không dò được khoá của nhau
    expect(await loi(await lay(tA, `?khoaGuiLai=${k}`, CV2))).toEqual([404, "NOT_FOUND"]);
    for (const q of ["?khoaGuiLai=khong-uuid", `?khoaGuiLai=${k}&truoc=abc`]) expect((await lay(tA, q)).status, q).toBe(400);
    // Đọc theo khoá một tin đã thu hồi ⇒ không lộ nội dung gốc.
    await thuHoi(tA, m.id);
    const go = await ok(await lay(tA, `?khoaGuiLai=${k}`));
    expect([go.tin[0].daGo, go.tin[0].noiDung, go.khoa]).toEqual([true, DA_GO, { daGhiNhan: true }]);
    // Danh sách thường giữ nguyên khuôn cũ (không thêm `khoa`).
    expect(Object.keys(await ok(await lay(tA))).sort()).toEqual(["coTrangTruoc", "conTro", "tin"]);
  });

  it("[CTV-DB-07] đã lưu rồi hội thoại bị khoá / lưu trữ: gửi lại y hệt ⇒ 200 trungLap; khác nội dung ⇒ 409 khoá; tin MỚI vẫn bị chặn; rời nhóm vẫn 404", async () => {
    const k = randomUUID();
    const than = { noiDung: "gửi ngay trước khi khoá", khoaGuiLai: k };
    const m = await ok(await gui(tA, than));
    for (const status of ["LOCKED", "ARCHIVED"] as const) {
      await db.conversation.update({ where: { id: CV }, data: { status } });
      const lai = await ok(await gui(tA, than));
      expect([lai.trungLap, lai.id], status).toEqual([true, m.id]);
      expect(await loi(await gui(tA, { ...than, noiDung: "sửa sau khi khoá" })), status).toEqual([409, "IDEMPOTENCY_CONFLICT"]);
      expect(await loi(await gui(tA, { noiDung: "tin mới", khoaGuiLai: randomUUID() })), status).toEqual([409, "CHAT_KHONG_GUI_DUOC"]);
    }
    const tv = { where: { conversationId_userId: { conversationId: CV, userId: ids.A! } } };
    await db.conversationParticipant.update({ ...tv, data: { leftAt: new Date() } });
    try {
      expect(await loi(await gui(tA, than))).toEqual([404, "NOT_FOUND"]);
      expect(await loi(await lay(tA, `?khoaGuiLai=${k}`))).toEqual([404, "NOT_FOUND"]);
    } finally {
      await db.conversationParticipant.update({ ...tv, data: { leftAt: null } });
    }
  });

  it("[CTV-DB-08] chạm trần 20 tin/phút sau khi tin đã lưu: gửi lại y hệt vẫn nhận đúng tin; tin mới 429; lượt gửi lại có trần RIÊNG", async () => {
    const k = randomUUID();
    const than = { noiDung: "tin thứ hai mươi", khoaGuiLai: k };
    const m = await ok(await gui(tA, than));
    dem20.chan = ["chat:send:"];
    expect(await loi(await gui(tA, { noiDung: "tin hai mốt", khoaGuiLai: randomUUID() }))).toEqual([429, "RATE_LIMITED"]);
    const lai = await ok(await gui(tA, than));
    expect([lai.trungLap, lai.id]).toEqual([true, m.id]);
    dem20.chan = ["chat:"];
    expect(await loi(await gui(tA, than))).toEqual([429, "RATE_LIMITED"]); // gửi lại không phải cửa không trần (mỗi lượt vẫn ghi nhật ký)
    expect(await dongCuaKhoa(k)).toHaveLength(1);
  });

  it("[CTV-DB-09] sáu lượt y hệt đồng thời ⇒ 200×6, đúng MỘT lượt trungLap=false, một dòng, chưa đọc +1 một lần", async () => {
    for (let v = 0; v < 3; v++) {
      const k = randomUUID();
      const truoc = await chuaDocCuaGv();
      const ds = await Promise.all(Array.from({ length: 6 }, () => gui(tA, { noiDung: `đồng thời ${v}`, khoaGuiLai: k })));
      const d = await Promise.all(ds.map(ok));
      expect(new Set(d.map((x) => x.id)).size).toBe(1);
      expect(d.filter((x) => x.trungLap === false)).toHaveLength(1);
      for (const x of d) await khopDb(x, k);
      expect(await chuaDocCuaGv()).toBe(truoc + 1);
    }
  });

  it("[CTV-DB-10] đua THẬT (bên kia chưa commit): khác nội dung ⇒ 409 và DB giữ bản của bên thắng; y hệt ⇒ 200 trungLap=true", async () => {
    const benKia = (khoa: string, body: string) => async (tx: Prisma.TransactionClient) => {
      await tx.message.create({ data: { id: randomUUID(), conversationId: CV, senderId: ids.A!, kind: "CHAT", body, clientMsgId: khoa } });
    };
    const k = randomUUID();
    const r = await duaVoiBenChuaCommit(benKia(k, "bản của máy một"), () => gui(tA2, { noiDung: "bản của máy hai", khoaGuiLai: k }));
    expect(await loi(r)).toEqual([409, "IDEMPOTENCY_CONFLICT"]);
    expect((await dongCuaKhoa(k)).map((m) => m.body)).toEqual(["bản của máy một"]);
    const k2 = randomUUID();
    const r2 = await duaVoiBenChuaCommit(benKia(k2, "cùng một bản"), () => gui(tA2, { noiDung: "cùng một bản", khoaGuiLai: k2 }));
    const d2 = await ok(r2);
    expect(d2.trungLap).toBe(true);
    await khopDb(d2, k2);
    // Hai nội dung khác nhau phát cùng lúc qua đường thật (không dàn dựng): đúng một 200, một 409; DB = bản 200 nói.
    for (let v = 0; v < 4; v++) {
      const kv = randomUUID();
      const hai = await Promise.all([gui(tA, { noiDung: `máy một ${v}`, khoaGuiLai: kv }), gui(tA2, { noiDung: `máy hai ${v}`, khoaGuiLai: kv })]);
      expect(hai.map((x) => x.status).sort()).toEqual([200, 409]);
      const thang = (await json(hai.find((x) => x.status === 200)!)).data;
      await khopDb(thang, kv);
    }
  });

  it("[CTV-DB-11] đua thật CÓ ẢNH: lượt gửi lại chạy khi lượt gốc đang ghi không bị báo oan «ảnh đã dùng cho tin khác»", async () => {
    const k = randomUUID();
    const t = anh("bai.png");
    // Bên gốc: giữ khoá bảng đính kèm TRƯỚC khi commit ⇒ lượt gửi lại qua bước tra khoá (chưa thấy gì) rồi đứng chờ đúng ở phép đếm «ảnh đã dùng».
    const r = await duaVoiBenChuaCommit(
      async (tx) => {
        const id = randomUUID();
        await tx.message.create({ data: { id, conversationId: CV, senderId: ids.A!, kind: "CHAT", body: "có ảnh", clientMsgId: k } });
        await tx.messageAttachment.create({ data: { messageId: id, storagePath: t.duongDanKho, fileName: t.tenTep, mimeType: t.loaiMime, sizeBytes: t.kichThuoc } });
        await tx.$executeRaw`LOCK TABLE "MessageAttachment" IN ACCESS EXCLUSIVE MODE`;
      },
      () => gui(tA, { noiDung: "có ảnh", khoaGuiLai: k, tepDinhKem: [t] }),
    );
    const d = await ok(r);
    expect(d.trungLap).toBe(true);
    await khopDb(d, k);
    // Dùng lại ảnh đó cho tin KHÁC khoá vẫn bị từ chối như cũ.
    expect(await loi(await gui(tA, { noiDung: "dùng lại ảnh", khoaGuiLai: randomUUID(), tepDinhKem: [t] }))).toEqual([422, "TEP_KHONG_HOP_LE"]);
  });

  it("[CTV-DB-12] đối chứng: hai máy gửi hai tin KHÁC khoá cùng lúc ⇒ cả hai được lưu đúng nguyên văn (không khử trùng theo nội dung)", async () => {
    const k1 = randomUUID();
    const k2 = randomUUID();
    const [a, b] = await Promise.all([gui(tA, { noiDung: "cùng chữ", khoaGuiLai: k1 }), gui(tA2, { noiDung: "cùng chữ", khoaGuiLai: k2 })]);
    const da = await ok(a);
    const db2 = await ok(b);
    expect([da.trungLap, db2.trungLap, da.id !== db2.id]).toEqual([false, false, true]);
    await khopDb(da, k1);
    await khopDb(db2, k2);
    // Người KHÁC dùng cùng khoá ⇒ tin riêng (khoá tính theo người gửi), không xung đột chéo.
    const cuaB = await ok(await gui(tB, { noiDung: "của B dùng trùng khoá A", khoaGuiLai: k1 }));
    expect([cuaB.trungLap, cuaB.noiDung]).toEqual([false, "của B dùng trùng khoá A"]);
    expect(await dongCuaKhoa(k1)).toHaveLength(2);
  });

  it("[CTV-DB-13] chữ Postgres không lưu được nguyên văn (nửa cặp surrogate, ký tự NUL) ⇒ 400, không lưu; emoji hợp lệ lưu đúng", async () => {
    for (const noiDung of ["a\ud800b", "nửa sau \udc00", "có\u0000nul"]) {
      const k = randomUUID();
      expect(await loi(await gui(tA, { noiDung, khoaGuiLai: k })), JSON.stringify(noiDung)).toEqual([400, "VALIDATION"]);
      expect(await dongCuaKhoa(k)).toHaveLength(0);
    }
    const kt = randomUUID();
    expect(await loi(await gui(tA, { noiDung: "ảnh", khoaGuiLai: kt, tepDinhKem: [anh("ten\ud800.png")] }))).toEqual([400, "VALIDATION"]);
    expect(await dongCuaKhoa(kt)).toHaveLength(0);
    const k = randomUUID();
    const than = { noiDung: "con làm được rồi 🤖👩‍👧 — tiếng Việt có dấu", khoaGuiLai: k };
    await khopDb(await ok(await gui(tA, than)), k);
    expect((await ok(await gui(tA, than))).trungLap).toBe(true);
    expect((await dongCuaKhoa(k))[0]!.body).toBe(than.noiDung);
  });

  it("[CTV-DB-14] đường WEB (cùng lõi): gửi lại y hệt = tin cũ; khác nội dung ⇒ IDEMPOTENCY_CONFLICT; tin đã thu hồi trả về ở trạng thái đã gỡ", async () => {
    const actor = await resolveActor(ids.A!); // phụ huynh trên portal web: vai quan hệ PARENT nạp quyền không cần UserOrgRole
    const k = randomUUID();
    const vao = { conversationId: CV, body: "gửi từ web", clientMsgId: k };
    const lan1 = await sendChatMessageAsActor(actor, "PH A", vao);
    expect(lan1.ok ? "ok" : lan1.error.code).toBe("ok");
    const lan2 = await sendChatMessageAsActor(actor, "PH A", vao);
    expect(lan2.ok && lan1.ok && lan2.data.id === lan1.data.id && lan2.data.body === "gửi từ web").toBe(true);
    const khac = await sendChatMessageAsActor(actor, "PH A", { ...vao, body: "sửa rồi gửi lại" });
    expect(khac.ok ? "ok" : khac.error.code).toBe("IDEMPOTENCY_CONFLICT");
    expect((await dongCuaKhoa(k)).map((m) => m.body)).toEqual(["gửi từ web"]);
    await db.message.updateMany({ where: { conversationId: CV, clientMsgId: k }, data: { deletedAt: new Date() } });
    const daGo = await sendChatMessageAsActor(actor, "PH A", vao);
    expect(daGo.ok ? [daGo.data.deleted, daGo.data.body, daGo.data.attachments] : daGo.error.code).toEqual([true, DA_GO, []]);
  });
});

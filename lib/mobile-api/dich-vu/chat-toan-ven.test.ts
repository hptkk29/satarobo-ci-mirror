// @vitest-environment node
/**
 * [CTV-W] MOBILE-15 — DÂY NỐI của lớp chat mobile (không DB; bản Postgres thật: tests/mobile-api/chat-toan-ven.spec.ts, KHÔNG chạy trên CI gương).
 *   W01 mọi trường nội dung của 200 lấy từ DÒNG ĐÃ LƯU, không dội lại yêu cầu · W02 tin đã gỡ + `trungLap` theo lõi
 *   W03 xung đột ⇒ 409 + chiTiet chỉ mốc đối chiếu · W04 khoá đã có tin ⇒ không kiểm kho · W05 «ảnh đã dùng» không tính chính lượt này
 *   W06 đường đọc theo khoá lấy userId từ PHIÊN · W07 lược đồ không cho `khoaGuiLai` kèm `truoc`
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  gui: vi.fn(),
  timTin: vi.fn(),
  timTep: vi.fn(),
  head: vi.fn(),
  theoKhoa: vi.fn(),
  trang: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ db: { message: { findFirst: h.timTin }, messageAttachment: { findMany: h.timTep } } }));
vi.mock("@/lib/flags", () => ({ isMobileChatEnabled: () => true }));
vi.mock("@/lib/chat/policy", () => ({ hasAcceptedChatPolicy: async () => true, recordChatPolicyAcceptance: vi.fn() }));
vi.mock("@/lib/auth/actor", () => ({ resolveActor: async (userId: string) => ({ userId }) }));
vi.mock("@/lib/chat/dm", () => ({ openDmAsActor: vi.fn() }));
vi.mock("@/lib/chat/moderation", () => ({ recallOwnMessageAsActor: vi.fn() }));
vi.mock("@/lib/chat/unread", () => ({ countChatUnreadForUser: vi.fn() }));
vi.mock("@/lib/chat/messages", () => ({ CHAT_ATTACHMENT_LOOKUP_MAX: 60, CHAT_BODY_MAX: 4000, listChatAttachments: async () => [], sendChatMessageAsActor: h.gui }));
vi.mock("@/lib/chat/queries", () => ({
  ChatQueryError: class extends Error {},
  isActiveChatParticipant: async () => true,
  getConversationMembers: async () => [],
  getMessagesPage: h.trang,
  getOwnMessageByClientMsgId: h.theoKhoa,
  listConversationsForUser: vi.fn(),
  markConversationRead: vi.fn(),
}));
vi.mock("@/lib/storage/chat-storage", () => ({ headChatObject: h.head, docByteDauChat: async () => new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]) }));

import { guiTin, layTinNhan, locTinSchema } from "./chat";

const HT = "11111111-1111-4111-8111-111111111111";
const KHOA = "44444444-4444-4444-8444-444444444401";
const GOC = "33333333-3333-4333-8333-333333333333";
const nguoi = { userId: "ph-1", name: "PH Một", email: null, hocSinhId: null } as never;
const luc = new Date("2026-08-09T02:00:00.000Z");
const daLuu = (over: Record<string, unknown> = {}) => ({ id: "msg-1", conversationId: HT, senderId: "ph-1", kind: "CHAT", body: "bản trong DB", replyToId: GOC, clientMsgId: KHOA, createdAt: luc, attachments: [{ id: "att-1", fileName: "trong-db.png", mimeType: "image/png", sizeBytes: 7 }], ...over });
const tep = { duongDanKho: `chat-attachments/${HT}/2026-11/a.png`, tenTep: "a.png", loaiMime: "image/png", kichThuoc: 10 };
const loiCua = async (p: Promise<unknown>) => {
  try {
    await p;
    return null;
  } catch (e) {
    const x = e as { code?: string; status?: number; chiTiet?: unknown };
    return { code: x.code, status: x.status, chiTiet: x.chiTiet };
  }
};

beforeEach(() => {
  vi.clearAllMocks();
  h.timTin.mockResolvedValue(null);
  h.timTep.mockResolvedValue([]);
  h.head.mockResolvedValue({ size: 10, contentType: "image/png" });
  h.gui.mockResolvedValue({ ok: true, data: daLuu() });
});

describe("[CTV-W] lớp chat mobile — toàn vẹn gửi tin", () => {
  it("[CTV-W01] 200 dựng từ dòng đã lưu, không dội lại thân yêu cầu", async () => {
    const r = await guiTin(nguoi, HT, { noiDung: "bản app gửi", khoaGuiLai: KHOA });
    expect(r).toMatchObject({ id: "msg-1", noiDung: "bản trong DB", traLoiId: GOC, khoaGuiLai: KHOA, daGo: false, trungLap: false, luc: luc.toISOString(), tepDinhKem: [{ id: "att-1", tenTep: "trong-db.png", loaiMime: "image/png", kichThuoc: 7 }] });
  });

  it("[CTV-W02] tin đã gỡ ⇒ daGo; `trungLap` theo lõi dù lượt tra trước chưa thấy gì (đua)", async () => {
    h.gui.mockResolvedValue({ ok: true, data: daLuu({ body: "Tin nhắn đã được gỡ", deleted: true, attachments: [], replayed: true }) });
    const r = await guiTin(nguoi, HT, { noiDung: "bản gốc", khoaGuiLai: KHOA });
    expect([r.daGo, r.noiDung, r.tepDinhKem, r.trungLap]).toEqual([true, "Tin nhắn đã được gỡ", [], true]);
  });

  it("[CTV-W03] lõi báo xung đột ⇒ 409 IDEMPOTENCY_CONFLICT, chiTiet chỉ có mốc đối chiếu", async () => {
    h.gui.mockResolvedValue({ ok: false, error: { code: "IDEMPOTENCY_CONFLICT", message: "x" } });
    h.timTin.mockResolvedValue({ id: "msg-1", deletedAt: null });
    expect(await loiCua(guiTin(nguoi, HT, { noiDung: "khác", khoaGuiLai: KHOA }))).toEqual({ code: "IDEMPOTENCY_CONFLICT", status: 409, chiTiet: { tinId: "msg-1", daGo: false } });
    expect(h.timTin.mock.calls[0]![0].where).toEqual({ conversationId: HT, senderId: "ph-1", clientMsgId: KHOA });
  });

  it("[CTV-W04] khoá đã có tin ⇒ không kiểm «đã dùng»/kho; khoá mới thì kiểm", async () => {
    h.timTin.mockResolvedValue({ id: "msg-1", deletedAt: null });
    await guiTin(nguoi, HT, { noiDung: "x", khoaGuiLai: KHOA, tepDinhKem: [tep] });
    expect([h.timTep.mock.calls.length, h.head.mock.calls.length]).toEqual([0, 0]);
    h.timTin.mockResolvedValue(null);
    await guiTin(nguoi, HT, { noiDung: "x", khoaGuiLai: KHOA, tepDinhKem: [tep] });
    expect([h.timTep.mock.calls.length, h.head.mock.calls.length]).toEqual([1, 1]);
  });

  it("[CTV-W05] ảnh đã gắn vào CHÍNH lượt này (lượt gốc vừa commit) ⇒ đi tiếp; gắn vào tin khác (khác khoá / người / hội thoại) ⇒ 422", async () => {
    const chu = { conversationId: HT, senderId: "ph-1", clientMsgId: KHOA };
    h.timTep.mockResolvedValue([{ message: chu }]);
    await guiTin(nguoi, HT, { noiDung: "x", khoaGuiLai: KHOA, tepDinhKem: [tep] });
    expect(h.gui).toHaveBeenCalledTimes(1);
    for (const khac of [{ ...chu, clientMsgId: GOC }, { ...chu, clientMsgId: null }, { ...chu, senderId: "ph-2" }, { ...chu, conversationId: GOC }]) {
      h.timTep.mockResolvedValue([{ message: chu }, { message: khac }]);
      expect(await loiCua(guiTin(nguoi, HT, { noiDung: "x", khoaGuiLai: KHOA, tepDinhKem: [tep] })), JSON.stringify(khac)).toMatchObject({ code: "TEP_KHONG_HOP_LE", status: 422 });
    }
    expect(h.gui).toHaveBeenCalledTimes(1);
  });

  it("[CTV-W06] đọc theo khoá: userId lấy từ phiên, trả `khoa.daGhiNhan`, không đụng đường phân trang", async () => {
    h.theoKhoa.mockResolvedValue(null);
    expect(await layTinNhan(nguoi, HT, { soLuong: 30, khoaGuiLai: KHOA })).toEqual({ tin: [], coTrangTruoc: false, conTro: null, khoa: { daGhiNhan: false } });
    h.theoKhoa.mockResolvedValue({ id: "msg-1", conversationId: HT, kind: "CHAT", senderId: "ph-1", body: "bản trong DB", deleted: false, replyToId: null, clientMsgId: KHOA, createdAt: luc });
    const r = await layTinNhan(nguoi, HT, { soLuong: 30, khoaGuiLai: KHOA });
    expect([r.khoa, r.tin.map((t) => [t.id, t.noiDung, t.khoaGuiLai])]).toEqual([{ daGhiNhan: true }, [["msg-1", "bản trong DB", KHOA]]]);
    expect(h.theoKhoa).toHaveBeenLastCalledWith(HT, "ph-1", KHOA);
    expect(h.trang).not.toHaveBeenCalled();
  });

  it("[CTV-W07] lược đồ: `khoaGuiLai` phải là UUID và không đi cùng `truoc`", () => {
    expect(locTinSchema.safeParse({ khoaGuiLai: KHOA }).success).toBe(true);
    for (const q of [{ khoaGuiLai: "abc" }, { khoaGuiLai: KHOA, truoc: "x" }, { la: "1" }]) expect(locTinSchema.safeParse(q).success, JSON.stringify(q)).toBe(false);
  });
});

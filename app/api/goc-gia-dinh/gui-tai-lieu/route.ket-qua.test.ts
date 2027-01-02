// @vitest-environment node
/**
 * [KQ-RT-*] POST /api/goc-gia-dinh/gui-tai-lieu — NHÁNH THƯ KẾT QUẢ THẬT (E02 Sức khỏe / E03 Tủ sách), chạy TỪ ĐIỂM KÍCH HOẠT THẬT (hàm `POST` của route + cổng thật của
 * `thu-ket-qua-that.ts`). Chỉ biên ngoài được giả: nhà cung cấp thư (`sendEmail`), DB (bảng `IdempotencyKey`/`User` giả trong bộ nhớ), phiên (`auth()`), tần suất. Không mạng, không DB thật,
 * không gửi thư thật. Dữ liệu GIẢ (`@example.com`, tên «Bé Minh Khôi» chỉ để bắt rò rỉ).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BoQua, NguonQua } from "@/lib/goc-gia-dinh/hop-dong";

const m = vi.hoisted(() => {
  const keys = new Map<string, { scope: string | null; createdAt: Date }>();
  const loiTrung = () => Object.assign(new Error("Unique constraint"), { code: "P2002" });
  return {
    keys,
    rateLimit: vi.fn(),
    gui: vi.fn(),
    boQua: vi.fn(),
    taoLead: vi.fn(),
    auth: vi.fn(),
    phaiDoiMk: vi.fn(),
    userTim: vi.fn(),
    db: {
      idempotencyKey: {
        create: vi.fn(async ({ data }: { data: { key: string; scope: string } }) => {
          if (keys.has(data.key)) throw loiTrung();
          keys.set(data.key, { scope: data.scope, createdAt: new Date() });
          return data;
        }),
        findUnique: vi.fn(async ({ where }: { where: { key: string } }) => keys.get(where.key) ?? null),
        deleteMany: vi.fn(async ({ where }: { where: { key: string; scope?: string; createdAt?: { lt: Date } } }) => {
          const h = keys.get(where.key);
          if (!h || (where.scope && h.scope !== where.scope) || (where.createdAt && !(h.createdAt < where.createdAt.lt))) return { count: 0 };
          keys.delete(where.key);
          return { count: 1 };
        }),
        updateMany: vi.fn(async ({ where, data }: { where: { key: string; scope: string }; data: { scope: string } }) => {
          const h = keys.get(where.key);
          if (!h || h.scope !== where.scope) return { count: 0 };
          h.scope = data.scope;
          return { count: 1 };
        }),
      },
    },
  };
});
vi.mock("server-only", () => ({}));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: m.rateLimit }));
vi.mock("@/lib/email/send", () => ({ sendEmail: m.gui }));
vi.mock("@/lib/goc-gia-dinh/cau-hinh", () => ({ boQuaBayChoNguoiDaNhan: m.boQua }));
vi.mock("@/lib/cong-thong-tin/tao-lead", () => ({ taoLeadTuCong: m.taoLead }));
vi.mock("@/lib/db", () => ({ db: { ...m.db, user: { findFirst: m.userTim, findUnique: vi.fn() }, discSubmission: { findFirst: vi.fn() } } }));
vi.mock("@/lib/auth", () => ({ auth: m.auth }));
vi.mock("@/lib/auth/phai-doi-mat-khau", () => ({ docPhaiDoiMatKhau: m.phaiDoiMk }));

import { COOKIE_QUA, kyTheQua } from "@/lib/goc-gia-dinh/the-qua";
import { DAU_VAO_XEM_TRUOC } from "@/lib/email/mau-goc-gia-dinh/du-lieu-mau-suc-khoe";
import { mauLogKetQua } from "@/lib/goc-gia-dinh/server/thu-ket-qua";
import { POST } from "./route";

/** L5-B L4: nhật ký phải LÀ ĐÚNG mẫu tĩnh theo loại — bắt cả lỗi QUÊN truyền `logSubject`/`logBodyText`/`logBodyHtml` (khi đó `sendEmail` thật sẽ ghi thân thư thật; `String(undefined)` không chứa bí mật nên phép `not.toMatch` một mình không bắt được). */
const nhatKyLaMauTinh = (t: { logSubject?: string; logBodyText?: string; logBodyHtml?: string }, loai: "E02" | "E03") => {
  expect(typeof t.logSubject).toBe("string");
  expect(typeof t.logBodyText).toBe("string");
  expect(typeof t.logBodyHtml).toBe("string");
  const mau = mauLogKetQua(loai);
  expect({ s: t.logSubject, t: t.logBodyText, h: t.logBodyHtml }).toEqual({ s: mau.tieuDe, t: mau.text, h: mau.html });
};

const KHOA = "r".repeat(48);
const EMAIL = "Phu.Huynh+x@Example.com";
const EMAIL_CHUAN = "phu.huynh+x@example.com";
const bo = (nguon: NguonQua): BoQua => ({ nguon, ten: nguon === "suc-khoe" ? "Cẩm nang sức khỏe thử" : "Bộ tài liệu thử", moTa: "x", phienBan: "7", mon: [{ id: "a", ten: "Món bật A", moTa: "a", loai: "xem", quyMo: "3 trang", bat: true }] });
const the = (boQua: NguonQua[]) => kyTheQua({ boQua, bayGio: new Date(), khoa: KHOA });
/** Mặc định gắn câu ĐỒNG Ý (`dongYGuiKetQua`) khi body có `ketQua` (= PH bấm nút «Gửi kết quả của bé»). Ca không đồng ý truyền `dongYGuiKetQua: false` rõ ràng. */
const req = (body: unknown) =>
  new Request("http://localhost/api/goc-gia-dinh/gui-tai-lieu", {
    method: "POST",
    body: JSON.stringify(typeof body === "object" && body !== null && "ketQua" in body && !("dongYGuiKetQua" in body) ? { ...body, dongYGuiKetQua: true } : body),
    headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", cookie: `${COOKIE_QUA}=${encodeURIComponent(the(["suc-khoe", "tu-sach"]))}` },
  });

const { ma: MA, thang: THANG, gt: GT, mt: MT, tl: TL } = DAU_VAO_XEM_TRUOC["e02-giac-ngu"];
const GIAC_NGU = { ma: MA, thang: THANG, gt: GT, mt: MT, tl: TL };
const CO_DO = (() => { const d = DAU_VAO_XEM_TRUOC["e02-canh-bao-co-do"]; return { ma: d.ma, thang: d.thang, gt: d.gt, mt: d.mt, tl: d.tl }; })();
const BMI_GAP = (() => { const d = DAU_VAO_XEM_TRUOC["e02-canh-bao-gap-chuyen-gia"]; return { ma: d.ma, thang: d.thang, gt: d.gt, mt: d.mt, tl: d.tl }; })();

const phienPh = () => m.auth.mockResolvedValue({ user: { id: "u1", role: "PARENT" } });
const emailDaXacMinh = (ngay: Date | null = new Date()) => m.userTim.mockResolvedValue({ email: EMAIL_CHUAN, emailVerified: ngay });
/** Các lần gọi nhà cung cấp, gom (tiêu đề, thân thư, bản lưu). */
const thuDaGui = () => m.gui.mock.calls.map((c) => c[0] as { to: string; subject: string; bodyText: string; bodyHtml: string; logSubject?: string; logBodyText?: string; logBodyHtml?: string; idempotencyKey?: string; contextType: string; contextId: string });

const env0 = { ...process.env };
beforeEach(() => {
  process.env.GOC_GIA_DINH_V2_ENABLED = "true";
  process.env.SUC_KHOE_ENABLED = "true";
  process.env.TU_SACH_ENABLED = "true";
  process.env.NEXTAUTH_SECRET = KHOA;
  process.env.NEXTAUTH_URL = "https://test.satarobo.vn";
  process.env.RESEND_API_KEY = "re_khoa_gia_cho_test";
  process.env.GGD_EMAIL_ALLOWLIST = "@example.com";
  m.keys.clear();
  m.rateLimit.mockReset().mockResolvedValue({ success: true, remaining: 1, resetAt: 0 });
  m.gui.mockReset().mockResolvedValue({ ok: true, logId: "l1", resendId: "r1" });
  m.boQua.mockReset().mockImplementation(async (n: NguonQua) => bo(n));
  m.taoLead.mockReset();
  m.auth.mockReset().mockResolvedValue(null);
  m.phaiDoiMk.mockReset().mockResolvedValue(false);
  m.userTim.mockReset().mockResolvedValue(null);
});
afterEach(() => {
  process.env = { ...env0 };
  vi.restoreAllMocks();
});

describe("[KQ-RT-01] E02 — PH đã đăng nhập + email đã xác minh ⇒ thư KẾT QUẢ THẬT, đúng người nhận, đúng nội dung, nhật ký đã che", () => {
  it("giấc ngủ: 1 thư tới ĐÚNG email, có kết quả của công cụ, biến thể `da-co` (không mật khẩu), không script/SVG, bản lưu tĩnh", async () => {
    phienPh();
    emailDaXacMinh();
    const res = await POST(req({ loai: "suc-khoe", email: EMAIL, ketQua: GIAC_NGU }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, trangThai: "da-gui", loaiThu: "ket-qua" });
    const [t, ...them] = thuDaGui();
    expect(them).toHaveLength(0);
    expect(t!.to).toBe(EMAIL_CHUAN);
    expect(t!.subject).toMatch(/Kết quả công cụ/);
    expect(t!.bodyText).toMatch(/Giấc ngủ|giấc ngủ/);
    expect(t!.bodyText).toMatch(/Gia đình mình đã có tài khoản/); // khối cổng học viên, biến thể da-co
    expect(t!.bodyText).not.toMatch(/Mật khẩu khởi tạo|MK-/);
    expect(t!.bodyHtml).not.toMatch(/<script|<svg/i);
    expect(t!.bodyHtml).toMatch(/Xem các bộ quà khác/); // ca thường ⇒ có khối quà
    // nhật ký: tiêu đề + thân TĨNH, không một chữ kết quả
    nhatKyLaMauTinh(t!, "E02");
    expect(t!.logSubject).toBe("Thư kết quả Sức khỏe (E02)");
    expect(`${t!.logBodyText}${t!.logBodyHtml}`).not.toMatch(/ngủ|Giấc|giờ|Kết quả công cụ|https?:\/\//i);
    expect(t!.contextType).toBe("GGD_KQ_SUC_KHOE");
    expect(t!.contextId).toMatch(/^[0-9a-f]{40}$/);
  });

  it("ca CỜ ĐỎ: thư chỉ an toàn + đi khám — KHÔNG khối quà, KHÔNG tài khoản/CTA, KHÔNG lời mời; tiêu đề thật không lọt vào nhật ký", async () => {
    phienPh();
    emailDaXacMinh();
    expect((await POST(req({ loai: "suc-khoe", email: EMAIL, ketQua: CO_DO, khongCoCanhBao: true }))).status).toBe(200); // trình duyệt khai «không cảnh báo» cũng không cởi được thư
    const [t] = thuDaGui();
    expect(t!.subject).toMatch(/An toàn quan trọng|an toàn quan trọng/i);
    expect(t!.bodyText).toMatch(/cơ sở y tế gần nhất/);
    expect(t!.bodyText).not.toMatch(/115/); // Owner 23/12/2026
    expect(`${t!.bodyHtml}${t!.bodyText}`).not.toMatch(/Xem các bộ quà|món quà|quà tặng|tài khoản|Cổng học viên|đăng ký|tuyển sinh|học thử|trải nghiệm/i);
    nhatKyLaMauTinh(t!, "E02");
    expect(t!.logSubject).toBe("Thư kết quả Sức khỏe (E02)");
    expect(`${t!.logSubject}${t!.logBodyText}${t!.logBodyHtml}`).not.toMatch(/an toàn|cờ đỏ|115|khám/i);
  });

  it("ca «nên gặp chuyên gia» (BMI): cũng KHÔNG khối quà/tài khoản dù trình duyệt khai không cảnh báo", async () => {
    phienPh();
    emailDaXacMinh();
    await POST(req({ loai: "suc-khoe", email: EMAIL, ketQua: BMI_GAP, khongCoCanhBao: true }));
    const [t] = thuDaGui();
    expect(`${t!.bodyHtml}${t!.bodyText}`).not.toMatch(/Xem các bộ quà|Cổng học viên|Gia đình mình đã có tài khoản/);
  });
});

describe("[KQ-RT-02] E03 — Tủ sách theo lớp", () => {
  it("lớp 3 ⇒ thư nhóm 8–9 tuổi, đáp án cuối thư, khối cổng da-co, không mật khẩu", async () => {
    phienPh();
    emailDaXacMinh();
    const res = await POST(req({ loai: "tu-sach", email: EMAIL, ketQua: { bacHoc: "3" } }));
    expect(res.status).toBe(200);
    const [t] = thuDaGui();
    expect(t!.to).toBe(EMAIL_CHUAN);
    expect(t!.bodyText).toMatch(/lớp 3/);
    expect(t!.bodyText).toMatch(/8–9 tuổi/);
    expect(t!.bodyText).toMatch(/ĐÁP ÁN VÀ LỜI GIẢI/);
    expect(t!.bodyText).not.toMatch(/Mật khẩu khởi tạo/);
    nhatKyLaMauTinh(t!, "E03");
    expect(t!.logSubject).toBe("Thư bộ tài liệu Tủ sách theo lớp (E03)");
    expect(`${t!.logBodyText}${t!.logBodyHtml}`).not.toMatch(/lớp 3|8–9|Thử thách/);
  });
  it("lớp ngoài phạm vi (MN) ⇒ thư giới hạn trung thực, không bịa bộ thay thế", async () => {
    phienPh();
    emailDaXacMinh();
    await POST(req({ loai: "tu-sach", email: EMAIL, ketQua: { bacHoc: "MN" } }));
    expect(thuDaGui()[0]!.bodyText).toMatch(/chưa có bộ phù hợp/);
  });
});

describe("[KQ-RT-03] KHÔNG gửi dữ liệu của trẻ khi chưa đủ điều kiện — rơi về thư LIÊN KẾT, phản hồi y hệt (không oracle)", () => {
  const ketQuaThat = (t: { bodyText: string }) => /Kết quả công cụ|ĐÁP ÁN VÀ LỜI GIẢI|Giấc ngủ/.test(t.bodyText);

  it.each([
    ["không có phiên", () => undefined],
    ["phiên không phải PH", () => m.auth.mockResolvedValue({ user: { id: "u2", role: "SALES_CSM" } })],
    ["PH còn bị buộc đổi mật khẩu khởi tạo", () => { phienPh(); emailDaXacMinh(); m.phaiDoiMk.mockResolvedValue(true); }],
    ["PH nhưng email đích CHƯA xác minh (emailVerified null)", () => { phienPh(); emailDaXacMinh(null); }],
    ["PH nhưng email đích KHÁC email đã xác minh của tài khoản", () => { phienPh(); m.userTim.mockResolvedValue({ email: "nguoi.khac@example.com", emailVerified: new Date() }); }],
    ["PH, tra DB xác minh lỗi", () => { phienPh(); m.userTim.mockRejectedValue(new Error("db")); }],
  ])("%s ⇒ thư liên kết (không kết quả, không khối tài khoản), cùng phản hồi 200", async (_ten, dung) => {
    dung();
    const res = await POST(req({ loai: "suc-khoe", email: EMAIL, ketQua: GIAC_NGU }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, trangThai: "da-gui", loaiThu: "lien-ket" }); // nói THẬT «chỉ liên kết»; khách cũng nhận đúng câu này ⇒ không oracle
    const [t, ...them] = thuDaGui();
    expect(them).toHaveLength(0);
    expect(ketQuaThat(t!)).toBe(false);
    expect(t!.bodyText).toMatch(/\/goc-gia-dinh|link|sr_/i); // thư liên kết mở lại đã ký
    expect(t!.bodyText).not.toMatch(/Gia đình mình đã có tài khoản|Mật khẩu khởi tạo/);
    expect(m.keys.size).toBe(0); // không đụng khoá lượt thư kết quả
  });

  it("đầu vào lượt HỎNG (khoá lạ / công cụ lạ / quá nhiều khoá) dù đủ điều kiện ⇒ thư liên kết, không 400 (không lộ khác biệt)", async () => {
    phienPh();
    emailDaXacMinh();
    const nhieu = Object.fromEntries(Array.from({ length: 41 }, (_, i) => [`k${i}`, 1]));
    for (const ketQua of [{ ...GIAC_NGU, them: "x" }, { ...GIAC_NGU, ma: "khong-co" }, { ...GIAC_NGU, tl: nhieu }, { ...GIAC_NGU, thang: -1 }, "chuoi", 5]) {
      m.gui.mockClear();
      const res = await POST(req({ loai: "suc-khoe", email: EMAIL, ketQua }));
      expect(res.status).toBe(200);
      expect(ketQuaThat(thuDaGui()[0]!)).toBe(false);
    }
  });

  it("thiếu câu trả lời (mẫu {ok:false}) ⇒ thư liên kết, không bịa kết quả", async () => {
    phienPh();
    emailDaXacMinh();
    await POST(req({ loai: "suc-khoe", email: EMAIL, ketQua: { ...GIAC_NGU, tl: {} } }));
    expect(ketQuaThat(thuDaGui()[0]!)).toBe(false);
  });

  it.each([["thiếu cờ đồng ý", { dongYGuiKetQua: undefined }], ["cờ đồng ý = false", { dongYGuiKetQua: false }]])(
    "L5-B T1(c): có `ketQua` nhưng %s ⇒ máy chủ BỎ QUA đầu vào — không đọc phiên, không đụng khoá lượt, chỉ thư liên kết; phản hồi không có `loaiThu`, dù PH đủ điều kiện",
    async (_ten, them) => {
      phienPh();
      emailDaXacMinh();
      const res = await POST(req({ loai: "suc-khoe", email: EMAIL, ketQua: GIAC_NGU, ...them }));
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true, trangThai: "da-gui" });
      expect(m.auth).not.toHaveBeenCalled();
      expect(m.keys.size).toBe(0);
      expect(thuDaGui()).toHaveLength(1);
      expect(ketQuaThat(thuDaGui()[0]!)).toBe(false);
    },
  );

  it("không có `ketQua` trong body ⇒ hành vi cũ nguyên vẹn: không gọi phiên, không chạm khoá lượt", async () => {
    phienPh();
    emailDaXacMinh();
    await POST(req({ loai: "suc-khoe", email: EMAIL }));
    expect(m.auth).not.toHaveBeenCalled();
    expect(thuDaGui()).toHaveLength(1);
    expect(m.keys.size).toBe(0);
  });
});

describe("[KQ-RT-04] idempotent — reload / bấm đúp / hai tab / thử lại", () => {
  it("gửi cùng lượt hai lần liên tiếp ⇒ 1 thư; lần hai vẫn 200 «da-gui»", async () => {
    phienPh();
    emailDaXacMinh();
    const a = await POST(req({ loai: "suc-khoe", email: EMAIL, ketQua: GIAC_NGU }));
    const b = await POST(req({ loai: "suc-khoe", email: EMAIL, ketQua: GIAC_NGU }));
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(thuDaGui()).toHaveLength(1);
  });
  it("L5-B L3: cùng đầu vào NGÀY HÔM SAU ⇒ gửi THẬT lần nữa (khoá có ngày), không «da-gui» treo vĩnh viễn mà không có thư", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-12-03T03:00:00Z"));
      phienPh();
      emailDaXacMinh();
      await POST(req({ loai: "suc-khoe", email: EMAIL, ketQua: GIAC_NGU }));
      await POST(req({ loai: "suc-khoe", email: EMAIL, ketQua: GIAC_NGU })); // cùng ngày ⇒ vẫn chặn trùng
      expect(thuDaGui()).toHaveLength(1);
      vi.setSystemTime(new Date("2026-12-04T03:00:00Z"));
      await POST(req({ loai: "suc-khoe", email: EMAIL, ketQua: GIAC_NGU }));
      expect(thuDaGui()).toHaveLength(2);
    } finally {
      vi.useRealTimers();
    }
  });
  it("3 yêu cầu ĐỒNG THỜI (cổng tần suất cho qua hết) ⇒ đúng 1 thư; còn lại 200 trùng hoặc 409 DANG_GUI, KHÔNG 5xx", async () => {
    phienPh();
    emailDaXacMinh();
    const kq = await Promise.all([1, 2, 3].map(() => POST(req({ loai: "suc-khoe", email: EMAIL, ketQua: GIAC_NGU }))));
    expect(thuDaGui()).toHaveLength(1);
    expect(kq.every((r) => r.status === 200 || r.status === 409)).toBe(true);
    expect(kq.filter((r) => r.status === 200).length).toBeGreaterThanOrEqual(1);
  });
  it("đáp án KHÁC ⇒ lượt khác ⇒ thư thứ hai được gửi", async () => {
    phienPh();
    emailDaXacMinh();
    await POST(req({ loai: "suc-khoe", email: EMAIL, ketQua: GIAC_NGU }));
    await POST(req({ loai: "suc-khoe", email: EMAIL, ketQua: { ...GIAC_NGU, tl: { ...GIAC_NGU.tl, ngu_gio: 5 } } }));
    expect(thuDaGui()).toHaveLength(2);
  });
  it("khoá lượt KHÔNG chứa email/đáp án: khoá trong DB và contextId chỉ là băm", async () => {
    phienPh();
    emailDaXacMinh();
    await POST(req({ loai: "suc-khoe", email: EMAIL, ketQua: GIAC_NGU }));
    const [k] = [...m.keys.keys()];
    expect(k).toMatch(/^ggd-kq:[0-9a-f]{40}$/);
    expect(k).not.toMatch(/example|phu\.huynh|giac-ngu/);
  });
});

describe("[KQ-RT-05] lỗi nhà cung cấp — thử lại có giới hạn, không gửi đôi, nói thật", () => {
  it("lỗi tạm thời 2 lần rồi OK ⇒ 3 lần gọi cùng khoá nhà cung cấp, kết quả 200, khoá chuyển «đã gửi»", async () => {
    phienPh();
    emailDaXacMinh();
    m.gui
      .mockResolvedValueOnce({ ok: false, logId: "a", error: "rate_limit_exceeded: Too many requests" })
      .mockResolvedValueOnce({ ok: false, logId: "b", error: "fetch failed" })
      .mockResolvedValueOnce({ ok: true, logId: "c", resendId: "r" });
    vi.useFakeTimers();
    const p = POST(req({ loai: "suc-khoe", email: EMAIL, ketQua: GIAC_NGU }));
    await vi.runAllTimersAsync();
    const res = await p;
    vi.useRealTimers();
    expect(res.status).toBe(200);
    const g = thuDaGui();
    expect(g).toHaveLength(3);
    expect(new Set(g.map((x) => x.idempotencyKey)).size).toBe(1);
    expect([...m.keys.values()][0]!.scope).toBe("ggd-kq:da-gui");
  });
  it("lỗi vĩnh viễn ⇒ 503 `CHUA_GUI_DUOC` thuLaiDuoc, đúng 1 lần gọi, khoá được NHẢ ⇒ bấm lại gửi được; log lỗi chỉ có MÃ", async () => {
    phienPh();
    emailDaXacMinh();
    const loiLog = vi.spyOn(console, "error").mockImplementation(() => undefined);
    m.gui.mockResolvedValueOnce({ ok: false, logId: "a", error: "validation_error: invalid to phu.huynh+x@example.com" });
    const res = await POST(req({ loai: "suc-khoe", email: EMAIL, ketQua: GIAC_NGU }));
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ ok: false, ma: "CHUA_GUI_DUOC", thuLaiDuoc: true });
    expect(thuDaGui()).toHaveLength(1);
    expect(m.keys.size).toBe(0);
    expect(JSON.stringify(loiLog.mock.calls)).not.toMatch(/example|phu\.huynh|validation_error|Khôi/);
    // PH bấm lại (nhà cung cấp đã khoẻ): gửi được, đúng 1 thư nữa
    const lai = await POST(req({ loai: "suc-khoe", email: EMAIL, ketQua: GIAC_NGU }));
    expect(lai.status).toBe(200);
    expect(thuDaGui()).toHaveLength(2);
  });
  it("TEST: ngoài allowlist ⇒ KHÔNG gọi nhà cung cấp, KHÔNG giành khoá, nói thật «chưa gửi được»", async () => {
    phienPh();
    process.env.GGD_EMAIL_ALLOWLIST = "@nguoi-khac.invalid";
    emailDaXacMinh();
    const res = await POST(req({ loai: "suc-khoe", email: EMAIL, ketQua: GIAC_NGU }));
    expect(res.status).toBe(503);
    expect(m.gui).not.toHaveBeenCalled();
    expect(m.keys.size).toBe(0);
  });
});

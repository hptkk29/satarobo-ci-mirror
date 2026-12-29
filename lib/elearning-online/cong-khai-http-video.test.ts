// @vitest-environment node
/**
 * [ONL-VHT-HTTP-*] Route video HỌC THỬ công khai (Owner 24/12/2026 «Web công khai, Mobile giữ OD06»): cờ kép, tham số, trần tần suất theo IP,
 * 302 không cache, mọi lỗi quyền CÙNG một 404 (không lộ bài trả phí tồn tại), thiếu kho ⇒ 503.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const M = vi.hoisted(() => ({ ky: vi.fn(), rateLimit: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: { __gia: true } }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: M.rateLimit }));
vi.mock("./phat-video-hoc-thu", () => ({ kyLinkVideoHocThu: M.ky }));
vi.mock("./danh-muc-cong-khai", () => ({ docBaiHocThu: vi.fn(), docChiTietCongKhai: vi.fn(), docKhoaCongKhai: vi.fn(), locCongKhaiSchema: { safeParse: vi.fn() } }));

import { TRAN_VIDEO_HOC_THU, xuLyVideoHocThu } from "./cong-khai-http";

const NOW = new Date("2026-12-24T03:00:00Z");
const H = (ip = "203.0.113.7") => new Headers({ "x-forwarded-for": ip });
const COT = ["ELEARNING_ONLINE_ENABLED", "ONL_VIDEO_HOC_THU_CONG_KHAI_ENABLED"] as const;

beforeEach(() => {
  vi.clearAllMocks();
  for (const k of COT) process.env[k] = "true";
  M.rateLimit.mockResolvedValue({ success: true, remaining: 29, resetAt: NOW.getTime() + 60_000 });
  M.ky.mockResolvedValue({ ok: true, url: "https://r2.example/ky?sig=1" });
});
afterEach(() => {
  for (const k of COT) delete process.env[k];
});

describe("[ONL-VHT-HTTP] /api/public/elearning-online/khoa/[slug]/hoc-thu/[bai]/video", () => {
  it("[ONL-VHT-HTTP-01] hợp lệ ⇒ 302 sang URL ký, Cache-Control no-store; lõi nhận đúng slug/bài, không nhận định danh người xem", async () => {
    const r = await xuLyVideoHocThu("khoa-mot", "l_bai1", H(), NOW);
    expect(r.status).toBe(302);
    expect(r.headers.get("location")).toBe("https://r2.example/ky?sig=1");
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(M.ky).toHaveBeenCalledWith({ __gia: true }, { slug: "khoa-mot", lessonStableId: "l_bai1", now: NOW });
  });

  it("[ONL-VHT-HTTP-02] 🔴 cờ Online TẮT hoặc cờ video học thử TẮT/vắng ⇒ 404 trống; không đếm tần suất, không chạm lõi", async () => {
    for (const [k, v] of [["ELEARNING_ONLINE_ENABLED", undefined], ["ONL_VIDEO_HOC_THU_CONG_KHAI_ENABLED", undefined], ["ONL_VIDEO_HOC_THU_CONG_KHAI_ENABLED", "1"]] as const) {
      for (const c of COT) process.env[c] = "true";
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
      const r = await xuLyVideoHocThu("khoa-mot", "l_bai1", H(), NOW);
      expect(r.status, `${k}=${v}`).toBe(404);
      expect(await r.text()).toBe("");
    }
    expect(M.rateLimit).not.toHaveBeenCalled();
    expect(M.ky).not.toHaveBeenCalled();
  });

  it("[ONL-VHT-HTTP-03] slug / mã bài sai dạng ⇒ 404, không chạm lõi", async () => {
    for (const [s, b] of [["Khoa-Hoa", "l1"], ["khoa/../x", "l1"], ["khoa", "l 1"], ["khoa", "a".repeat(65)], ["", "l1"]]) {
      expect((await xuLyVideoHocThu(s, b, H(), NOW)).status, `${s}|${b}`).toBe(404);
    }
    expect(M.ky).not.toHaveBeenCalled();
  });

  it("[ONL-VHT-HTTP-04] 🔴 quá trần tần suất theo IP ⇒ 429 + Retry-After, KHÔNG ký URL; khoá trần gắn IP cuối của x-forwarded-for", async () => {
    M.rateLimit.mockResolvedValueOnce({ success: false, remaining: 0, resetAt: NOW.getTime() + 90_000 });
    const r = await xuLyVideoHocThu("khoa-mot", "l_bai1", H("1.1.1.1, 203.0.113.9"), NOW);
    expect(r.status).toBe(429);
    expect(r.headers.get("retry-after")).toBe("90");
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(M.ky).not.toHaveBeenCalled();
    expect(M.rateLimit).toHaveBeenCalledWith({ key: "onl-video-hoc-thu:203.0.113.9", ...TRAN_VIDEO_HOC_THU });
  });

  it("[ONL-VHT-HTTP-05] 🔴 mọi lỗi quyền ⇒ CÙNG một 404 (thân giống hệt) — không phân biệt bài trả phí / chưa có video / ngoài vùng / vé lệch bản", async () => {
    const than = new Set<string>();
    for (const ma of ["KHONG_TIM_THAY", "CHUA_CO_VIDEO", "MEDIA_NGOAI_VUNG", "VE_KHONG_KHOP_BAN", "VE_HET_HAN"]) {
      M.ky.mockResolvedValueOnce({ ok: false, ma });
      const r = await xuLyVideoHocThu("khoa-mot", "l_bai1", H(), NOW);
      expect(r.status, ma).toBe(404);
      expect(r.headers.get("location")).toBeNull();
      than.add(await r.text());
    }
    expect(than.size).toBe(1);
  });

  it("[ONL-VHT-HTTP-06] kho chưa cấu hình ⇒ 503, không chuyển hướng", async () => {
    M.ky.mockResolvedValueOnce({ ok: false, ma: "KHO_CHUA_CAU_HINH" });
    const r = await xuLyVideoHocThu("khoa-mot", "l_bai1", H(), NOW);
    expect(r.status).toBe(503);
    expect(r.headers.get("location")).toBeNull();
  });
});

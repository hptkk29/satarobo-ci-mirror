// @vitest-environment jsdom
/**
 * CÂU HỎI GIỮA BÀI CỦA TRÌNH PHÁT VIDEO — thẻ theo Figma 283:106584; hành vi (chặn, chấm, gửi) không đổi.
 *
 * Chạy component THẬT với trình phát YouTube GIẢ (cùng khuôn `video-player-youtube.test.tsx`) và soi thứ thật sự
 * gửi lên server. Logic nhịp dùng chung cho MP4 và YouTube nên một đường là đủ.
 *
 * Phía server của cùng hành vi (đi qua `ghiNhipXem` trên Postgres thật): `[VNX-N3*]` ở
 * `tests/elearning/video-nhip-xem-db.test.ts`.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, act, cleanup } from "@testing-library/react";
import type { YtPlayer } from "@/lib/elearning/youtube-iframe";

const h = vi.hoisted(() => ({
  tao: null as unknown as (host: HTMLElement, o: unknown) => Promise<unknown>,
  /** Phản hồi của server cho nhịp thứ `i` (0-based). */
  phanHoi: null as unknown as (i: number, body: Record<string, unknown>) => Record<string, unknown>,
}));

vi.mock("@/lib/elearning/youtube-iframe", async (goc) => {
  const that = await goc<typeof import("@/lib/elearning/youtube-iframe")>();
  return { ...that, taoTrinhPhatYoutube: vi.fn((host: HTMLElement, o: unknown) => h.tao(host, o)) };
});

import { VideoPlayer } from "./video-player";

const NAC = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
let s: { t: number; rate: number; state: number };
let player: YtPlayer;
let bodies: Array<Record<string, unknown>>;

function dungPlayer() {
  s = { t: 0, rate: 1, state: -1 };
  player = {
    getCurrentTime: vi.fn(() => s.t),
    getDuration: vi.fn(() => 600),
    getPlaybackRate: vi.fn(() => s.rate),
    setPlaybackRate: vi.fn((r: number) => {
      s.rate = r;
    }),
    getAvailablePlaybackRates: vi.fn(() => NAC),
    getPlayerState: vi.fn(() => s.state),
    playVideo: vi.fn(() => {
      s.state = 1;
    }),
    pauseVideo: vi.fn(() => {
      s.state = 2;
    }),
    seekTo: vi.fn((giay: number) => {
      s.t = giay;
    }),
    destroy: vi.fn(),
  };
}

const PROPS = {
  enrollmentId: "e1",
  lessonId: "l1",
  videoKey: null,
  youtubeId: "aBcDeFg_H-1",
  ve: "ve-da-ky",
  nhanMo: "Nguyễn Văn A · a@satarobo.vn",
  durationSec: 600,
  coveredSecBanDau: 0,
  maxPositionSecBanDau: 0,
  chanTua: true,
  tocDoToiDa: 1.5,
};

async function khoiDong(over: Partial<typeof PROPS & { seqBanDau: number }> = {}) {
  const r = render(<VideoPlayer {...PROPS} {...over} />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
  return r;
}

async function chay(giay: number) {
  s.state = 1;
  for (let i = 0; i < giay * 2; i++) {
    s.t += 0.5;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
  }
}

const ghiNhan = (seq: number) => ({
  ok: true,
  data: { coveredSec: 0, coveragePercent: 0, status: "GHI_NHAN", meta: { seq } },
});

beforeEach(() => {
  vi.useFakeTimers();
  dungPlayer();
  bodies = [];
  h.tao = async () => player;
  h.phanHoi = (_i, body) => ghiNhan(Number(body.seq));
  Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: unknown, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      const i = bodies.length;
      bodies.push(body);
      return { ok: true, status: 200, json: async () => h.phanHoi(i, body) } as unknown as Response;
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("[VCH-01] câu hỏi giữa bài — thẻ theo Figma 283:106584 (CHỈ đổi giao diện, hành vi giữ nguyên)", () => {
  const CUE = {
    loai: "CUE" as const,
    id: "c1",
    cauHoi: "Trong 5 phút đầu, việc nào nên làm trước?",
    hanGiay: null,
    luaChon: [
      { ma: "0", nhan: "Giới thiệu lý thuyết cảm biến" },
      { ma: "1", nhan: "Cho con chạm vào robot" },
      { ma: "2", nhan: "Hỏi phụ huynh về học phí" },
    ],
    chan: true,
    chonNhieu: false,
    atSec: 250,
  };
  const choCau = (tt: Record<string, unknown>) => {
    h.phanHoi = (_i, body) => ({
      ok: true,
      data: { coveredSec: 0, coveragePercent: 0, status: "GHI_NHAN", meta: { seq: Number(body.seq) }, thachThuc: tt },
    });
  };

  it("🔴 nhãn «Câu hỏi giữa bài · 4:10» lấy từ mốc giây của câu (atSec = 250)", async () => {
    choCau(CUE);
    const { getByText } = await khoiDong();
    await chay(15);
    expect(getByText("Câu hỏi giữa bài · 4:10")).toBeTruthy();
  });

  it("🔴 mỗi lựa chọn là một hàng có chữ cái A/B/C; chưa chọn thì «Gửi câu trả lời» bị khoá và có gợi ý «Chọn một đáp án»", async () => {
    choCau(CUE);
    const { getByRole, getAllByTestId, getByText } = await khoiDong();
    await chay(15);
    expect(getAllByTestId("chu-cai-lua-chon").map((e) => e.textContent)).toEqual(["A", "B", "C"]);
    expect((getByRole("button", { name: "Gửi câu trả lời" }) as HTMLButtonElement).disabled).toBe(true);
    expect(getByText("Chọn một đáp án")).toBeTruthy();
  });

  it("🔴 bấm một hàng ⇒ hàng đó aria-pressed, nút gửi mở khoá, gợi ý biến mất (đối chứng: hàng khác KHÔNG pressed)", async () => {
    choCau(CUE);
    const { getByRole, queryByText } = await khoiDong();
    await chay(15);
    const hang = getByRole("button", { name: /Cho con chạm vào robot/ });
    await act(async () => {
      hang.click();
    });
    expect(hang.getAttribute("aria-pressed")).toBe("true");
    expect(getByRole("button", { name: /Giới thiệu lý thuyết cảm biến/ }).getAttribute("aria-pressed")).toBe("false");
    expect((getByRole("button", { name: "Gửi câu trả lời" }) as HTMLButtonElement).disabled).toBe(false);
    expect(queryByText("Chọn một đáp án")).toBeNull();
  });

  it("câu NHIỀU đáp án ⇒ gợi ý nói được chọn nhiều ý (cờ chonNhieu đọc từ hợp đồng, không suy từ số lựa chọn)", async () => {
    choCau({ ...CUE, chonNhieu: true });
    const { getByText } = await khoiDong();
    await chay(15);
    expect(getByText("Chọn một hoặc nhiều đáp án")).toBeTruthy();
  });

  it("điểm kiểm tra tập trung (ATTENTION, không lựa chọn) ⇒ KHÔNG có nhãn «Câu hỏi giữa bài» và nút vẫn là «Tôi vẫn đang xem»", async () => {
    choCau({ loai: "ATTENTION", id: "a1", cauHoi: "Bạn còn đang xem chứ?", hanGiay: 45, luaChon: [], chan: false });
    const { getByText, queryByText, getByRole } = await khoiDong();
    await chay(15);
    expect(getByText("Bạn còn đang xem chứ?")).toBeTruthy();
    expect(queryByText(/Câu hỏi giữa bài/)).toBeNull();
    expect(getByRole("button", { name: "Tôi vẫn đang xem" })).toBeTruthy();
  });
});

describe("[VCH-02] dòng nguồn video (Figma 283:106584: «YouTube · không công khai · 12:40»)", () => {
  it("🔴 bài YouTube ⇒ «YouTube · không công khai · 10:00» (durationSec = 600)", async () => {
    const { getByText } = await khoiDong();
    expect(getByText("YouTube · không công khai · 10:00")).toBeTruthy();
  });

  it("🔴 bài tệp (videoKey, không youtubeId) ⇒ «Tệp video · 10:00» — KHÔNG nói YouTube (đối chứng của ca trên)", async () => {
    const { getByText, queryByText } = await khoiDong({ youtubeId: null, videoKey: "k/v.mp4" } as never);
    expect(getByText("Tệp video · 10:00")).toBeTruthy();
    expect(queryByText(/YouTube/)).toBeNull();
  });
});

// @vitest-environment node
/**
 * [HOCON-BAI-*] W8-2 xem một bài: nội dung chỉ khi cổng lõi cho qua; chặn có lý do (chưa mở / hết hạn / khoá xem lại); sai phụ huynh ⇒ 404;
 * VIDEO: trình phát trỏ ROUTE hệ thống (không URL kho, không khoá media) kèm phiên xem ký; không phiên ⇒ không trình phát; bài kiểm tra không lộ đề. `vaoHocOnline` là bản giả (lớp nối đã có test riêng).
 */
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const M = vi.hoisted(() => ({
  noiDungBai: vi.fn(),
  mucLuc: vi.fn(),
  moPhienXem: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

vi.mock("next/navigation", () => ({ notFound: M.notFound, useRouter: () => ({ refresh: () => undefined }) }));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("@/components/blog/markdown-renderer", () => ({ MarkdownRenderer: ({ content }: { content: string }) => <div data-md="">{content}</div> }));
vi.mock("@/lib/portal/hoc-online", () => ({
  vaoHocOnline: async () => ({ tenCon: "Bé An", noiDungBai: M.noiDungBai, mucLuc: M.mucLuc, moPhienXem: M.moPhienXem }),
  chanKhiOnlineTat: () => undefined,
}));
// Trang kéo theo nút «Đã đọc xong» ⇒ `actions.ts` ⇒ phiên thật (next-auth) — không cần ở test render.
vi.mock("@/lib/portal/session", () => ({ requireActiveStudent: async () => ({ studentId: "s1" }) }));

import BaiHocOnlinePage from "./page";

const bai = (o: Record<string, unknown>) => ({ stableId: "l1", title: "Bài 1", kind: "READ", chapterTitle: "Chương 1", required: true, durationSec: 300, trangThai: "NOT_STARTED", percent: 0, mo: { mo: true }, ...o });
const mucLuc = (ds: ReturnType<typeof bai>[]) => ({ ok: true, hetHan: false, tienDo: { phanTram: 0 }, bai: ds });
const doc = (o: Record<string, unknown> = {}) => ({ ok: true, soBan: 1, bai: { kind: "READ", stableId: "l1", title: "Bài 1", description: null, durationSec: 300, body: "# Xin chào\nNội dung bài đọc", ...o } });
const ve = async (courseId = "c1", baiId = "l1") => renderToStaticMarkup(await BaiHocOnlinePage({ params: Promise.resolve({ courseId, baiId }) }));

beforeEach(() => {
  vi.clearAllMocks();
  M.noiDungBai.mockResolvedValue(doc());
  M.mucLuc.mockResolvedValue(mucLuc([bai({})]));
  M.moPhienXem.mockResolvedValue("phien-xem-ky-gia.abcdefghijklmnopqrstuvwxyz");
});

describe("[HOCON-BAI-01] bài đọc", () => {
  it("qua cổng ⇒ hiện thân bài + nút «Đã đọc xong» (chưa xong)", async () => {
    const html = await ve();
    expect(html).toContain("Nội dung bài đọc");
    expect(html).toContain("Đã đọc xong");
    expect(M.noiDungBai).toHaveBeenCalledWith("c1", "l1");
  });
  it("đã xong ⇒ không còn nút, có dòng «đã hoàn thành»", async () => {
    M.mucLuc.mockResolvedValue(mucLuc([bai({ trangThai: "COMPLETED" })]));
    const html = await ve();
    expect(html).not.toContain("Đã đọc xong");
    expect(html).toContain('data-testid="bai-da-xong"');
  });
  it("lỗi đọc mục lục KHÔNG làm mất nội dung bài đã qua cổng", async () => {
    M.mucLuc.mockResolvedValue({ ok: false, ma: "DA_THU_HOI" });
    expect(await ve()).toContain("Nội dung bài đọc");
  });
  it("«Bài tiếp theo» chỉ khi bài sau MỞ ĐƯỢC", async () => {
    M.mucLuc.mockResolvedValue(mucLuc([bai({}), bai({ stableId: "l2", title: "Bài 2", mo: { mo: true } })]));
    const mo = await ve();
    expect(mo).toContain("Bài tiếp theo: Bài 2");
    expect(mo).toContain("/portal/hoc-online/c1/bai/l2");
    M.mucLuc.mockResolvedValue(mucLuc([bai({}), bai({ stableId: "l2", title: "Bài 2", mo: { mo: false, lyDo: "BAI_TRUOC_CHUA_XONG" } })]));
    const khoa = await ve();
    expect(khoa).not.toContain('data-testid="bai-ke-tiep"'); // không có LIÊN KẾT sang bài đang khoá…
    expect(khoa).not.toContain("/portal/hoc-online/c1/bai/l2\" data-testid=\"bai-ke-tiep");
    // …nhưng cũng KHÔNG im lặng: hiện khối không bấm được kèm lý do thật (ba mẹ đã báo «không thấy nút next»).
    expect(khoa).toContain('data-testid="bai-ke-tiep-khoa"');
    expect(khoa).toContain("Hoàn thành bài này để mở bài tiếp theo");
  });
});

describe("[HOCON-NAV-02] điều hướng ngay trong màn bài", () => {
  const ba = [
    bai({ stableId: "l0", title: "Bài 0" }),
    bai({ stableId: "l1", title: "Bài 1", trangThai: "COMPLETED" }),
    bai({ stableId: "l2", title: "Bài 2", chapterTitle: "Chương 2", mo: { mo: false, lyDo: "CHUONG_TRUOC_CHUA_XONG" } }),
  ];
  beforeEach(() => M.mucLuc.mockResolvedValue(mucLuc(ba)));

  it("có «Bài trước» (mở được) trỏ đúng bài, và danh sách bài cạnh bên đủ bài, đánh dấu bài hiện tại", async () => {
    const html = await ve();
    const truoc = html.match(/<a[^>]*data-testid="bai-truoc"[^>]*>/)?.[0] ?? "";
    expect(truoc).toContain('href="/portal/hoc-online/c1/bai/l0"');
    expect(html).toContain("Bài trước: Bài 0");
    expect(html).toContain('data-testid="ds-bai-desktop"');
    expect(html).toContain('data-testid="ds-bai-mobile"');
    expect(html).toContain('aria-current="page"');
    // desktop + mobile đều liệt kê đủ 3 bài (mỗi bài hiện 2 lần: một lần mỗi bản)
    for (const t of ["Bài 0", "Bài 1", "Bài 2"]) expect(html.split(t).length - 1).toBeGreaterThanOrEqual(2);
  });
  it("bài khoá trong danh sách KHÔNG là liên kết và nói lý do; chương sau khoá nói theo góc nhìn bài đang xem", async () => {
    const html = await ve();
    expect(html).toContain('data-testid="ds-bai-khoa"');
    expect(html).not.toMatch(/href="\/portal\/hoc-online\/c1\/bai\/l2"/);
    expect(html).toContain("Hoàn thành chương trước để mở chương này"); // nhãn chung của mục lục, dòng trong danh sách
    // bài này (l1) ĐÃ xong mà chương sau vẫn khoá ⇒ khối «Bài tiếp theo» dùng nhãn chung, không bảo «hoàn thành bài này» (đã làm rồi)
    const khoi = html.match(/data-testid="bai-ke-tiep-khoa"[\s\S]*?<\/nav>/)?.[0] ?? "";
    expect(khoi).toContain("Hoàn thành chương trước để mở chương này");
    expect(khoi).not.toContain("Hoàn thành bài này");
  });
  it("bài này CHƯA xong và chương sau khoá ⇒ câu hướng dẫn theo góc nhìn bài đang xem", async () => {
    M.mucLuc.mockResolvedValue(mucLuc([bai({ stableId: "l1", title: "Bài 1" }), bai({ stableId: "l2", title: "Bài 2", mo: { mo: false, lyDo: "CHUONG_TRUOC_CHUA_XONG" } })]));
    expect(await ve()).toContain("Hoàn thành các bài bắt buộc của chương này để mở chương tiếp theo");
  });
  it("bài cuối khoá ⇒ không có «Bài tiếp theo», có lối về mục lục", async () => {
    M.noiDungBai.mockResolvedValue(doc({ bai: { kind: "READ", stableId: "l0", title: "Bài 0", description: null, durationSec: 300, body: "x" } }));
    M.mucLuc.mockResolvedValue(mucLuc([bai({ stableId: "l0", title: "Bài 0" })]));
    const html = await ve("c1", "l0");
    expect(html).not.toContain("Bài tiếp theo");
    expect(html).not.toContain("Bài trước");
    expect(html).toContain('data-testid="bai-ve-muc-luc"');
  });
  it("khung nội dung không còn bó 760px (phần thừa trống) và có cột danh sách rộng", async () => {
    const html = await ve();
    expect(html).not.toContain("max-w-[760px]");
    expect(html).toContain("lg:grid-cols-");
  });
});

describe("[HOCON-BAI-02] cổng chặn", () => {
  const chan: [string, string][] = [
    ["BAI_CHUA_MO", "chưa mở"],
    ["HET_HAN", "hết hạn"],
    ["DA_HOAN_THANH_KHONG_XEM_LAI", "khoá xem lại"],
    ["DA_THU_HOI", "thu hồi"],
    ["KHONG_CO_QUYEN", "chưa được cấp quyền"],
  ];
  for (const [ma, tu] of chan) {
    it(`${ma} ⇒ màn chặn có lý do («${tu}»), KHÔNG có nội dung`, async () => {
      M.noiDungBai.mockResolvedValue({ ok: false, ma });
      const html = await ve();
      expect(html).toContain('data-testid="bai-bi-chan"');
      expect(html).toContain(tu);
      expect(html).not.toContain("Nội dung bài đọc");
      expect(M.mucLuc).not.toHaveBeenCalled(); // không đọc thêm gì khi cổng đã từ chối
    });
  }
  for (const ma of ["SAI_PHU_HUYNH", "BAI_DA_AN", "BAI_KHONG_TON_TAI", "KHOA_CHUA_PHAT_HANH"]) {
    it(`${ma} ⇒ 404 (không phân biệt «không có» với «không phải của bạn»)`, async () => {
      M.noiDungBai.mockResolvedValue({ ok: false, ma });
      await expect(ve()).rejects.toThrow("NEXT_NOT_FOUND");
    });
  }
  it("cài đặt khoá hỏng (503) ⇒ ĐÓNG kèm thông báo sự cố, không nội dung", async () => {
    M.noiDungBai.mockResolvedValue({ ok: false, ma: "CAI_DAT_KHONG_HOP_LE" });
    const html = await ve();
    expect(html).toContain("sự cố");
    expect(html).not.toContain("Nội dung bài đọc");
  });
  it("mã khoá/bài rỗng hoặc quá dài ⇒ 404 trước khi gọi lõi", async () => {
    await expect(ve("", "l1")).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(ve("c1", "x".repeat(101))).rejects.toThrow("NEXT_NOT_FOUND");
    expect(M.noiDungBai).not.toHaveBeenCalled();
  });
});

describe("[HOCON-BAI-03] video và bài kiểm tra", () => {
  const video = (o: Record<string, unknown> = {}) => ({ ok: true, soBan: 1, bai: { kind: "VIDEO", stableId: "l1", title: "Video 1", description: null, durationSec: 600, coVideo: true, ...o } });
  it("VIDEO có tệp ⇒ thẻ <video> trỏ ROUTE hệ thống của đúng khoá/bài; mở phiên xem cho đúng bài; KHÔNG URL kho / khoá media", async () => {
    M.noiDungBai.mockResolvedValue(video());
    const html = await ve();
    expect(M.moPhienXem).toHaveBeenCalledWith("c1", "l1");
    expect(html).toContain('data-testid="bai-video"');
    expect(html).toMatch(/<video[^>]+src="\/api\/portal\/hoc-online\/video\?c=c1&amp;b=l1"/);
    expect(html).not.toMatch(/r2\.cloudflarestorage|X-Amz-|online\/video\/|<iframe/);
    expect(html).not.toContain('data-testid="bai-video-chua-phat"');
  });
  it("VIDEO nhưng không mở được phiên xem ⇒ KHÔNG trình phát, báo chưa xem được", async () => {
    M.noiDungBai.mockResolvedValue(video());
    M.moPhienXem.mockResolvedValue(null);
    const html = await ve();
    expect(html).toContain('data-testid="bai-video-chua-phat"');
    expect(html).not.toMatch(/<video|<source/);
  });
  it("VIDEO chưa có tệp ⇒ «chưa có video», KHÔNG mở phiên xem", async () => {
    M.noiDungBai.mockResolvedValue(video({ durationSec: null, coVideo: false }));
    const html = await ve();
    expect(html).toContain("Bài này chưa có video");
    expect(html).not.toMatch(/<video/);
    expect(M.moPhienXem).not.toHaveBeenCalled();
  });
  it("bài kiểm tra ⇒ không đề/đáp án, chỉ dẫn tới Kết quả, kèm điểm đạt", async () => {
    M.noiDungBai.mockResolvedValue({ ok: true, soBan: 1, bai: { kind: "QUIZ", stableId: "l1", title: "Quiz 1", description: null, durationSec: null, passPercent: 70, coDe: true } });
    const html = await ve();
    expect(html).toContain('data-testid="bai-danh-gia"');
    expect(html).toContain("Điểm đạt: 70%");
    expect(html).toContain("/portal/hoc-online/c1/ket-qua");
    expect(html).not.toMatch(/<button|<input|assessmentId/);
  });
});

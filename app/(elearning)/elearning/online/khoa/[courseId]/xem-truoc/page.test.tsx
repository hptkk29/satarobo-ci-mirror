// @vitest-environment node
/**
 * [ONL-XTP-*] Trang «Xem trước như học viên» (Owner 22/12/2026): hỏi quyền `onl:course:manage`; mặc định bản NHÁP, `?ban=chay` ⇒ bản đang chạy;
 * bài ẩn không xuất hiện; HTML không bao giờ chứa khoá media; video phát qua route hệ thống theo id bài.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const h = vi.hoisted(() => ({
  vaoTrangOnline: vi.fn(),
  docChiTietKhoa: vi.fn(),
  docCay: vi.fn(),
  docDeThiKhoa: vi.fn(),
}));

vi.mock("../../../_lib/vao", () => ({ vaoTrangOnline: h.vaoTrangOnline }));
vi.mock("@/lib/elearning-online/doc", () => ({ docChiTietKhoa: h.docChiTietKhoa, docCay: h.docCay, docDeThiKhoa: h.docDeThiKhoa }));
vi.mock("@/components/blog/markdown-renderer", () => ({ MarkdownRenderer: ({ content }: { content: string }) => <div data-md>{content}</div> }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

import Page from "./page";

const KHOA_MEDIA = "online/video/khoa1/s-v1/m-bi-mat.mp4";
const bai = (id: string, kind: string, contentJson: unknown, hidden = false) => ({
  id, stableId: `s-${id}`, kind, title: `Tiêu đề ${id}`, description: null, required: true, hidden, freePreview: false, durationSec: 120, passPercent: null, orderIndex: 0, contentJson,
});
const cay = (versionId: string) => ({
  id: versionId, number: versionId === "ban-nhap" ? 3 : 2, status: versionId === "ban-nhap" ? "DRAFT" : "PUBLISHED", courseId: "khoa1",
  chapters: [
    { id: "c1", stableId: "sc1", title: "Chương 1", orderIndex: 0, hidden: false, lessons: [bai("v1", "VIDEO", { mediaRef: KHOA_MEDIA }), bai("r1", "READ", { body: "Nội dung đọc" }), bai("an1", "READ", { body: "bài ẩn" }, true)] },
  ],
});

const ve = async (sp: Record<string, string> = {}) => renderToStaticMarkup(await Page({ params: Promise.resolve({ courseId: "khoa1" }), searchParams: Promise.resolve(sp) }));

beforeEach(() => {
  vi.clearAllMocks();
  h.vaoTrangOnline.mockResolvedValue({ actor: { id: "u" }, userId: "u" });
  h.docChiTietKhoa.mockResolvedValue({ name: "Khoá thử", versions: [{ id: "ban-nhap", number: 3, status: "DRAFT" }, { id: "ban-chay", number: 2, status: "PUBLISHED" }] });
  h.docCay.mockImplementation(async (id: string) => cay(id));
  h.docDeThiKhoa.mockResolvedValue([]);
});

describe("[ONL-XTP] trang xem trước", () => {
  it("[ONL-XTP-01] hỏi đúng quyền onl:course:manage; thiếu quyền ⇒ trả phần chặn, không đọc khoá", async () => {
    h.vaoTrangOnline.mockResolvedValue({ chan: <p>khong-quyen</p> });
    expect(await ve()).toContain("khong-quyen");
    expect(h.vaoTrangOnline).toHaveBeenCalledWith("onl:course:manage", expect.any(String));
    expect(h.docChiTietKhoa).not.toHaveBeenCalled();
  });

  it("[ONL-XTP-02] mặc định đọc bản NHÁP; ?ban=chay ⇒ bản đang chạy", async () => {
    await ve();
    expect(h.docCay).toHaveBeenLastCalledWith("ban-nhap");
    await ve({ ban: "chay" });
    expect(h.docCay).toHaveBeenLastCalledWith("ban-chay");
  });

  it("[ONL-XTP-03] bài ẩn không xuất hiện; HTML KHÔNG chứa khoá media; video phát qua route theo id bài", async () => {
    const html = await ve();
    expect(html).toContain("Tiêu đề v1");
    expect(html).toContain("Tiêu đề r1");
    expect(html).not.toContain("Tiêu đề an1");
    expect(html).not.toContain(KHOA_MEDIA);
    expect(html).not.toContain("m-bi-mat");
    expect(html).toContain("/api/elearning/online/video/xem-truoc?c=khoa1&amp;l=v1");
  });

  it("[ONL-XTP-04] ?bai= chọn bài; bài đọc hiện thân bài; cây của khoá khác ⇒ 404", async () => {
    const html = await ve({ bai: "r1" });
    expect(html).toContain("Nội dung đọc");
    expect(html).not.toContain("/api/elearning/online/video/xem-truoc");
    h.docCay.mockImplementation(async (id: string) => ({ ...cay(id), courseId: "khoa-khac" }));
    await expect(ve()).rejects.toThrow("NOT_FOUND");
  });
});

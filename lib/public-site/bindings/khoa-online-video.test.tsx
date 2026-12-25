// @vitest-environment node
/**
 * [PUB3-VHT-*] Trang học thử V3 — video học thử công khai (Owner 24/12/2026 «Web công khai, Mobile giữ OD06»).
 * Binding: `src` CHỈ khi cờ Online + cờ video học thử BẬT và bài phát được; là route ổn định (không vé, không URL ký, không khoá media).
 * Component: có `src` ⇒ `<video controls>`; không ⇒ giữ «chưa phát được».
 */
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const M = vi.hoisted(() => ({ docBaiHocThu: vi.fn(), phatDuoc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/elearning-online/danh-muc-cong-khai", () => ({
  docBaiHocThu: M.docBaiHocThu,
  docChiTietCongKhai: vi.fn(),
  docDanhMucCoKhoaCongKhai: vi.fn(),
  docKhoaCongKhai: vi.fn(),
}));
vi.mock("@/lib/elearning-online/phat-video-hoc-thu", () => ({ baiHocThuPhatDuoc: M.phatDuoc }));

import { docBaiHocThuKhoaOnline, duongVideoHocThu } from "./khoa-online";
import { HocThuBai } from "@/components/public/v3/sections/catalogue/hoc-thu-bai";

const COT = ["ELEARNING_ONLINE_ENABLED", "ONL_VIDEO_HOC_THU_CONG_KHAI_ENABLED"] as const;
const VIDEO = { title: "Giới thiệu tổng quan", kind: "VIDEO", durationSec: 300, noiDung: { loai: "VIDEO", dangPhat: false, lyDo: "KHO_VIDEO_CHUA_MO" } };
const DUONG = "/api/public/elearning-online/khoa/khoa-mot/hoc-thu/l_bai1/video";

beforeEach(() => {
  vi.clearAllMocks();
  for (const k of COT) process.env[k] = "true";
  M.docBaiHocThu.mockResolvedValue(VIDEO);
  M.phatDuoc.mockResolvedValue(true);
});
afterEach(() => {
  for (const k of COT) delete process.env[k];
});

describe("[PUB3-VHT] binding bài học thử VIDEO", () => {
  it("[PUB3-VHT-01] cờ BẬT + phát được ⇒ src = route công khai ổn định (không vé / URL ký / khoá media)", async () => {
    const kq = await docBaiHocThuKhoaOnline("khoa-mot", "l_bai1");
    expect(kq).toEqual({ trangThai: "ok", du: { loai: "video", ten: "Giới thiệu tổng quan", thoiLuong: "5 phút", src: DUONG } });
    expect(duongVideoHocThu("khoa-mot", "l_bai1")).toBe(DUONG);
    expect(JSON.stringify(kq)).not.toMatch(/online\/video|sig=|X-Amz|lyDo/);
  });

  it("[PUB3-VHT-02] 🔴 cờ video học thử TẮT/vắng hoặc cờ Online TẮT ⇒ src null, KHÔNG hỏi lớp phát", async () => {
    for (const k of COT) {
      for (const c of COT) process.env[c] = "true";
      delete process.env[k];
      const kq = await docBaiHocThuKhoaOnline("khoa-mot", "l_bai1");
      expect(kq.trangThai === "ok" && kq.du.loai === "video" ? kq.du.src : "x", k).toBeNull();
    }
    expect(M.phatDuoc).not.toHaveBeenCalled();
  });

  it("[PUB3-VHT-03] bài không phát được (chưa có video, ngoài vùng…) hoặc kiểm lỗi ⇒ src null, trang vẫn dựng", async () => {
    M.phatDuoc.mockResolvedValueOnce(false);
    let kq = await docBaiHocThuKhoaOnline("khoa-mot", "l_bai1");
    expect(kq).toMatchObject({ trangThai: "ok", du: { loai: "video", src: null } });
    M.phatDuoc.mockRejectedValueOnce(new Error("db"));
    kq = await docBaiHocThuKhoaOnline("khoa-mot", "l_bai1");
    expect(kq).toMatchObject({ trangThai: "ok", du: { loai: "video", src: null } });
  });

  it("[PUB3-VHT-04] bài ĐỌC không hỏi lớp phát video", async () => {
    M.docBaiHocThu.mockResolvedValueOnce({ title: "Bài đọc", kind: "READ", durationSec: 0, noiDung: { loai: "READ", body: "Đoạn 1\n\nĐoạn 2" } });
    await expect(docBaiHocThuKhoaOnline("khoa-mot", "l_doc")).resolves.toMatchObject({ trangThai: "ok", du: { loai: "doc", doan: ["Đoạn 1", "Đoạn 2"] } });
    expect(M.phatDuoc).not.toHaveBeenCalled();
  });
});

describe("[PUB3-VHT-UI] khối học thử bài 1", () => {
  const props = { nhanVeKhoa: "Về trang khoá học", nhanTuVan: "Nhờ tư vấn đặt khoá", thongBaoVideo: "Video bài này chưa phát được.", thongBaoLoi: "Lỗi", nhanSauKhiMua: "Sau khi mua" };
  const khoa = { trangThai: "ok", du: { slug: "khoa-mot", ten: "Khoá Một", chuong: [{ ten: "C1", bai: [{ stableId: "l_bai1", ten: "Giới thiệu", loai: "VIDEO", thoiLuong: null, hocThu: true }] }], baiHocThuDau: { stableId: "l_bai1" } } };
  const ve = (src: string | null) =>
    renderToStaticMarkup(<HocThuBai props={props} data={{ "catalogue.chi-tiet": khoa, "catalogue.hoc-thu": { trangThai: "ok", du: { loai: "video", ten: "Giới thiệu", thoiLuong: null, src } } }} />);

  it("[PUB3-VHT-UI-01] có src ⇒ <video controls> trỏ route công khai, không còn câu «chưa phát được»", () => {
    const html = ve(DUONG);
    expect(html).toMatch(new RegExp(`<video[^>]*src="${DUONG.replace(/\//g, "\\/")}"`));
    expect(html).toMatch(/<video[^>]*controls/);
    expect(html).not.toContain("chưa phát được");
  });

  it("[PUB3-VHT-UI-02] src null ⇒ giữ trạng thái «chưa phát được», không có thẻ video", () => {
    const html = ve(null);
    expect(html).toContain("Video bài này chưa phát được.");
    expect(html).not.toContain("<video");
  });
});

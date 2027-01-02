// @vitest-environment node
/**
 * [ONL-PHAT-*] Lớp phát video Online (Owner 13/12/2026): URL ký chỉ sau vé + kiểm vé; thiếu kho ⇒ mã riêng, không rơi bucket khác;
 * phiên xem ký HMAC (giả / hết hạn / sai bài ⇒ từ chối); % video bị kẹp theo thời gian thật đã trôi từ lúc mở trang.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const M = vi.hoisted(() => ({
  capVeMedia: vi.fn(),
  kiemVeMedia: vi.fn(),
  ghiTienDoBai: vi.fn(),
  kiemTraTruyCapChoPhuHuynh: vi.fn(),
  getElearningBucket: vi.fn(),
  getSignedUrl: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("./ve-media", () => ({ capVeMedia: M.capVeMedia, kiemVeMedia: M.kiemVeMedia }));
vi.mock("./hoc-tap", () => ({ ghiTienDoBai: M.ghiTienDoBai, kiemTraTruyCapChoPhuHuynh: M.kiemTraTruyCapChoPhuHuynh }));
vi.mock("@/lib/storage/r2-client", () => ({ getR2Client: () => ({}) }));
vi.mock("@/lib/storage/elearning-storage", () => {
  class ElearningStorageConfigError extends Error {}
  return { ElearningStorageConfigError, getElearningBucket: M.getElearningBucket };
});
vi.mock("@aws-sdk/s3-request-presigner", () => ({ getSignedUrl: M.getSignedUrl }));

import { ElearningStorageConfigError } from "@/lib/storage/elearning-storage";
import { DU_GIAY, TTL_LINK_XEM_GIAY, TTL_PHIEN_XEM_GIAY, docPhienXem, ghiTienDoVideo, kyLinkXemVideo, kyPhienXem, moPhienXem, tranPhanTram } from "./phat-video";

const NOW = new Date("2026-12-13T08:00:00Z");
const T0 = Math.floor(NOW.getTime() / 1000);
const CHU = { parentUserId: "p1", studentId: "s1", courseId: "c1", lessonStableId: "l1", now: NOW };

type Db = Parameters<typeof kyLinkXemVideo>[0];
const taoDb = (o: { durationSec?: number | null; percent?: number | null; quyen?: boolean } = {}) =>
  ({
    onlCourse: { findUnique: vi.fn().mockResolvedValue({ publishedVersionId: "v1" }) },
    onlLesson: { findUnique: vi.fn().mockResolvedValue({ durationSec: o.durationSec === undefined ? 600 : o.durationSec }) },
    onlEntitlement: { findUnique: vi.fn().mockResolvedValue(o.quyen === false ? null : { id: "e1" }) },
    onlLessonProgress: { findUnique: vi.fn().mockResolvedValue(o.percent == null ? null : { percent: o.percent }) },
  }) as unknown as Db;

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NEXTAUTH_SECRET", "k".repeat(40));
  M.capVeMedia.mockResolvedValue({ ok: true, ve: "onl-media-v1.gia" });
  M.kiemVeMedia.mockResolvedValue({ ok: true, mediaRef: "online/video/c1/abc.mp4" });
  M.getElearningBucket.mockReturnValue("satarobo-elearning-test");
  M.getSignedUrl.mockResolvedValue("https://r2.example/ky");
  M.kiemTraTruyCapChoPhuHuynh.mockResolvedValue({ ok: true });
  M.ghiTienDoBai.mockImplementation(async (_db: unknown, i: { percent: number }) => ({ ok: true, trangThai: "IN_PROGRESS", percent: i.percent, vuaHoanThanhBai: false, tienDo: { phanTram: 0 }, vuaHoanThanhKhoa: false }));
});

describe("[ONL-PHAT-01] kyLinkXemVideo — vé rồi mới ký", () => {
  it("qua vé + kiểm vé ⇒ ký GET đúng bucket riêng + đúng khoá, hạn TTL_LINK_XEM_GIAY", async () => {
    const r = await kyLinkXemVideo(taoDb(), CHU);
    expect(r).toEqual({ ok: true, url: "https://r2.example/ky" });
    expect(M.capVeMedia).toHaveBeenCalledWith(expect.anything(), CHU);
    expect(M.kiemVeMedia).toHaveBeenCalledWith(expect.anything(), "onl-media-v1.gia", NOW);
    const [, lenh, tuyChon] = M.getSignedUrl.mock.calls[0] as [unknown, { input: { Bucket: string; Key: string } }, { expiresIn: number }];
    expect(lenh.input).toMatchObject({ Bucket: "satarobo-elearning-test", Key: "online/video/c1/abc.mp4" });
    expect(tuyChon.expiresIn).toBe(TTL_LINK_XEM_GIAY);
  });
  it("vé bị từ chối (sai phụ huynh / hết hạn / thu hồi) ⇒ trả đúng mã, KHÔNG kiểm vé, KHÔNG ký", async () => {
    for (const ma of ["SAI_PHU_HUYNH", "HET_HAN", "THU_HOI", "BAI_CHUA_MO"]) {
      M.capVeMedia.mockResolvedValueOnce({ ok: false, ma });
      expect(await kyLinkXemVideo(taoDb(), CHU)).toEqual({ ok: false, ma });
    }
    expect(M.kiemVeMedia).not.toHaveBeenCalled();
    expect(M.getSignedUrl).not.toHaveBeenCalled();
  });
  it("kiểm vé hỏng (quyền đổi giữa chừng / media ngoài vùng) ⇒ KHÔNG ký", async () => {
    M.kiemVeMedia.mockResolvedValueOnce({ ok: false, ma: "MEDIA_NGOAI_VUNG" });
    expect(await kyLinkXemVideo(taoDb(), CHU)).toEqual({ ok: false, ma: "MEDIA_NGOAI_VUNG" });
    expect(M.getSignedUrl).not.toHaveBeenCalled();
  });
  it("thiếu cấu hình kho riêng ⇒ KHO_CHUA_CAU_HINH (không rơi về bucket khác); lỗi khác vẫn ném", async () => {
    M.getElearningBucket.mockImplementationOnce(() => {
      throw new ElearningStorageConfigError("thiếu");
    });
    expect(await kyLinkXemVideo(taoDb(), CHU)).toEqual({ ok: false, ma: "KHO_CHUA_CAU_HINH" });
    expect(M.getSignedUrl).not.toHaveBeenCalled();
    M.getElearningBucket.mockImplementationOnce(() => {
      throw new Error("khác");
    });
    await expect(kyLinkXemVideo(taoDb(), CHU)).rejects.toThrow("khác");
  });
});

describe("[ONL-PHAT-02] phiên xem ký", () => {
  const nd = { c: "c1", l: "l1", t: T0, p: 10, x: T0 + 60 };
  it("ký rồi đọc lại đúng nội dung (đúng học viên)", () => {
    expect(docPhienXem(kyPhienXem("s1", nd), NOW, "s1")).toMatchObject(nd);
  });
  it("🔴 phiên ký cho con khác ⇒ từ chối; phần đọc được KHÔNG chứa studentId", () => {
    const tok = kyPhienXem("s1", nd);
    expect(docPhienXem(tok, NOW, "s2")).toBeNull();
    expect(Buffer.from(tok.split(".")[0] ?? "", "base64url").toString("utf8")).not.toContain("s1");
  });
  it("sửa nội dung (đổi % mốc) mà giữ chữ ký ⇒ từ chối", () => {
    const [, sig] = kyPhienXem("s1", nd).split(".");
    const gia = Buffer.from(JSON.stringify({ v: 1, ...nd, p: 95 })).toString("base64url");
    expect(docPhienXem(`${gia}.${sig}`, NOW, "s1")).toBeNull();
  });
  it("ký bằng khoá khác ⇒ từ chối", () => {
    const tok = kyPhienXem("s1", nd);
    vi.stubEnv("NEXTAUTH_SECRET", "x".repeat(40));
    expect(docPhienXem(tok, NOW, "s1")).toBeNull();
  });
  it("hết hạn ⇒ từ chối; rác ⇒ từ chối", () => {
    expect(docPhienXem(kyPhienXem("s1", nd), new Date((T0 + 60) * 1000), "s1")).toBeNull();
    for (const rac of ["", "abc", "a.b", `${"A".repeat(30)}.${"B".repeat(43)}`]) expect(docPhienXem(rac, NOW, "s1")).toBeNull();
  });
});

describe("[ONL-PHAT-03] tranPhanTram — trần theo thời gian thật", () => {
  it("vừa mở trang ⇒ chỉ được thêm phần DU_GIAY", () => {
    expect(tranPhanTram({ pMoTrang: 0, tGiayMoTrang: T0, now: NOW, thoiLuongGiay: 600 })).toBe(Math.floor((DU_GIAY / 600) * 100));
  });
  it("đã trôi 300 giây của video 600 giây ⇒ ≈ 55%; trôi đủ ⇒ 100", () => {
    expect(tranPhanTram({ pMoTrang: 0, tGiayMoTrang: T0 - 300, now: NOW, thoiLuongGiay: 600 })).toBe(55);
    expect(tranPhanTram({ pMoTrang: 0, tGiayMoTrang: T0 - 700, now: NOW, thoiLuongGiay: 600 })).toBe(100);
  });
  it("cộng từ mốc % đã ghi lúc mở trang", () => {
    expect(tranPhanTram({ pMoTrang: 40, tGiayMoTrang: T0 - 60, now: NOW, thoiLuongGiay: 600 })).toBe(55);
  });
  it("thiếu thời lượng ⇒ coi là 30 phút (chậm hơn, không nhanh hơn)", () => {
    expect(tranPhanTram({ pMoTrang: 0, tGiayMoTrang: T0 - 300, now: NOW, thoiLuongGiay: null })).toBe(Math.floor(((300 + DU_GIAY) / 1800) * 100));
  });
  it("đồng hồ lùi (mốc ở tương lai) ⇒ không âm", () => {
    expect(tranPhanTram({ pMoTrang: 0, tGiayMoTrang: T0 + 1000, now: NOW, thoiLuongGiay: 600 })).toBe(Math.floor((DU_GIAY / 600) * 100));
  });
});

describe("[ONL-PHAT-04] moPhienXem", () => {
  it("qua cổng ⇒ phiên mang mốc giờ máy chủ + % đã ghi, hạn TTL_PHIEN_XEM_GIAY", async () => {
    const tok = await moPhienXem(taoDb({ percent: 30 }), CHU);
    expect(docPhienXem(tok ?? "", NOW, "s1")).toMatchObject({ c: "c1", l: "l1", t: T0, p: 30, x: T0 + TTL_PHIEN_XEM_GIAY });
  });
  it("cổng chặn ⇒ null (không phiên)", async () => {
    M.kiemTraTruyCapChoPhuHuynh.mockResolvedValueOnce({ ok: false, ma: "SAI_PHU_HUYNH" });
    expect(await moPhienXem(taoDb(), CHU)).toBeNull();
  });
});

describe("[ONL-PHAT-05] ghiTienDoVideo — kẹp theo phiên xem", () => {
  const phien = (o: Partial<{ t: number; p: number; l: string }> = {}, s = "s1") => kyPhienXem(s, { c: "c1", l: "l1", t: T0, p: 0, x: T0 + 3600, ...o });
  it("mở trang 60 giây trước mà báo 100% video 600 giây ⇒ chỉ ghi phần trần (15%)", async () => {
    await ghiTienDoVideo(taoDb(), { ...CHU, percent: 100, phienXem: phien({ t: T0 - 60 }) });
    expect(M.ghiTienDoBai).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ percent: 15, studentId: "s1", parentUserId: "p1" }));
  });
  it("báo thấp hơn trần ⇒ ghi đúng số báo", async () => {
    await ghiTienDoVideo(taoDb(), { ...CHU, percent: 20, phienXem: phien({ t: T0 - 600 }) });
    expect(M.ghiTienDoBai).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ percent: 20 }));
  });
  it("phiên của bài khác / con khác / giả / hết hạn ⇒ PHIEN_XEM_KHONG_HOP_LE, KHÔNG ghi", async () => {
    for (const tok of [phien({ l: "l2" }), phien({}, "s2"), "gia.mao", kyPhienXem("s1", { c: "c1", l: "l1", t: T0 - 7200, p: 0, x: T0 - 1 })]) {
      expect(await ghiTienDoVideo(taoDb(), { ...CHU, percent: 50, phienXem: tok })).toEqual({ ok: false, ma: "PHIEN_XEM_KHONG_HOP_LE" });
    }
    expect(M.ghiTienDoBai).not.toHaveBeenCalled();
  });
});

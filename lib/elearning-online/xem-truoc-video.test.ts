// @vitest-environment node
/**
 * [ONL-XTV-*] Link video XEM TRƯỚC cho nhân viên (Owner 22/12/2026): khoá media chỉ đọc từ DB, chỉ trong vùng Online, bài phải thuộc ĐÚNG khoá,
 * kho riêng (thiếu cấu hình ⇒ mã riêng, không rơi bucket khác), URL ký ngắn hạn. Không đụng bảng quyền học / tiến độ.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const M = vi.hoisted(() => ({ getElearningBucket: vi.fn(), getSignedUrl: vi.fn(), findUnique: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/storage/r2-client", () => ({ getR2Client: () => ({}) }));
vi.mock("@/lib/storage/elearning-storage", () => {
  class ElearningStorageConfigError extends Error {}
  return { ElearningStorageConfigError, getElearningBucket: M.getElearningBucket };
});
vi.mock("@aws-sdk/s3-request-presigner", () => ({ getSignedUrl: M.getSignedUrl }));
// `phat-video` chỉ được lấy hằng TTL — chặn phần còn lại (khoá ký, DB) để test không phụ thuộc chúng.
vi.mock("./phat-video", () => ({ TTL_LINK_XEM_GIAY: 600 }));

import type { PrismaClient } from "@prisma/client";
import { ElearningStorageConfigError } from "@/lib/storage/elearning-storage";
import { kyLinkVideoXemTruoc } from "./xem-truoc-video";

const KHOA = "online/video/khoa1/bai_v/m1.mp4";
// Chỉ có `onlLesson.findUnique` — đụng bảng nào khác (quyền học, tiến độ…) là ném ⇒ test đỏ.
const db = new Proxy({ onlLesson: { findUnique: M.findUnique } } as Record<string, unknown>, {
  get(t, k) {
    if (k in t) return t[k as string];
    throw new Error(`xem trước không được đụng db.${String(k)}`);
  },
}) as unknown as PrismaClient;
const baiVideo = (contentJson: unknown, courseId = "khoa1", kind = "VIDEO") => ({ kind, contentJson, version: { courseId } });

beforeEach(() => {
  vi.clearAllMocks();
  M.getElearningBucket.mockReturnValue("kho-rieng");
  M.getSignedUrl.mockResolvedValue("https://r2.example/ky?sig=1");
});

describe("[ONL-XTV] link video xem trước", () => {
  it("[ONL-XTV-01] bài VIDEO đúng khoá, khoá trong vùng ⇒ ký GET đúng khoá DB, kho riêng, hạn 600 giây", async () => {
    M.findUnique.mockResolvedValue(baiVideo({ mediaRef: KHOA }));
    await expect(kyLinkVideoXemTruoc(db, { courseId: "khoa1", lessonId: "l1" })).resolves.toEqual({ ok: true, url: "https://r2.example/ky?sig=1" });
    expect(M.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "l1" } }));
    const [, lenh, tuyChon] = M.getSignedUrl.mock.calls[0]!;
    expect((lenh as { input: { Bucket: string; Key: string } }).input).toMatchObject({ Bucket: "kho-rieng", Key: KHOA });
    expect(tuyChon).toEqual({ expiresIn: 600 });
  });

  it("[ONL-XTV-02] bài của KHOÁ KHÁC hoặc không tồn tại ⇒ BAI_KHONG_TON_TAI, không ký", async () => {
    M.findUnique.mockResolvedValue(baiVideo({ mediaRef: KHOA }, "khoa-khac"));
    await expect(kyLinkVideoXemTruoc(db, { courseId: "khoa1", lessonId: "l1" })).resolves.toEqual({ ok: false, ma: "BAI_KHONG_TON_TAI" });
    M.findUnique.mockResolvedValue(null);
    await expect(kyLinkVideoXemTruoc(db, { courseId: "khoa1", lessonId: "l1" })).resolves.toEqual({ ok: false, ma: "BAI_KHONG_TON_TAI" });
    expect(M.getSignedUrl).not.toHaveBeenCalled();
  });

  it("[ONL-XTV-03] không phải VIDEO / chưa có video / khoá ngoài vùng Online ⇒ từ chối, không ký", async () => {
    M.findUnique.mockResolvedValue(baiVideo({ body: "x" }, "khoa1", "READ"));
    await expect(kyLinkVideoXemTruoc(db, { courseId: "khoa1", lessonId: "l1" })).resolves.toEqual({ ok: false, ma: "BAI_KHONG_PHAI_VIDEO" });
    M.findUnique.mockResolvedValue(baiVideo({}));
    await expect(kyLinkVideoXemTruoc(db, { courseId: "khoa1", lessonId: "l1" })).resolves.toEqual({ ok: false, ma: "CHUA_CO_VIDEO" });
    for (const ref of ["elearning/master/x/abc.mp4", "online/sp/hv1/bai.mp4", "online/video/../cn/x.mp4"]) {
      M.findUnique.mockResolvedValue(baiVideo({ mediaRef: ref }));
      await expect(kyLinkVideoXemTruoc(db, { courseId: "khoa1", lessonId: "l1" }), ref).resolves.toEqual({ ok: false, ma: "MEDIA_NGOAI_VUNG" });
    }
    expect(M.getSignedUrl).not.toHaveBeenCalled();
  });

  it("[ONL-XTV-04] thiếu cấu hình kho riêng ⇒ KHO_CHUA_CAU_HINH (không rơi về bucket khác); lỗi lạ vẫn ném", async () => {
    M.findUnique.mockResolvedValue(baiVideo({ mediaRef: KHOA }));
    M.getElearningBucket.mockImplementation(() => {
      throw new ElearningStorageConfigError("thiếu");
    });
    await expect(kyLinkVideoXemTruoc(db, { courseId: "khoa1", lessonId: "l1" })).resolves.toEqual({ ok: false, ma: "KHO_CHUA_CAU_HINH" });
    M.getElearningBucket.mockImplementation(() => {
      throw new Error("lạ");
    });
    await expect(kyLinkVideoXemTruoc(db, { courseId: "khoa1", lessonId: "l1" })).rejects.toThrow("lạ");
    expect(M.getSignedUrl).not.toHaveBeenCalled();
  });
});

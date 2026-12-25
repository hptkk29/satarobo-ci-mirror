// @vitest-environment node
/**
 * [ONL-VHT-*] Video HỌC THỬ công khai (Owner 24/12/2026 «Web công khai, Mobile giữ OD06»). Lớp quyền THẬT (`ve-hoc-thu.ts`: cấp vé + kiểm vé hỏi lại DB)
 * chạy trên DB giả: chỉ bài VIDEO học thử của khoá đang bán mới được ký URL; bài trả phí / ẩn / khoá ngừng bán / khoá ngoài vùng ⇒ KHÔNG ký.
 * Kho riêng, hạn URL = hạn của đường trả phí; thiếu kho ⇒ mã riêng, không rơi bucket khác. Không đụng bảng quyền học / tiến độ / người dùng.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const M = vi.hoisted(() => ({ getElearningBucket: vi.fn(), getSignedUrl: vi.fn(), khoa: vi.fn(), bai: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/storage/r2-client", () => ({ getR2Client: () => ({}) }));
vi.mock("@/lib/storage/elearning-storage", () => {
  class ElearningStorageConfigError extends Error {}
  return { ElearningStorageConfigError, getElearningBucket: M.getElearningBucket };
});
vi.mock("@aws-sdk/s3-request-presigner", () => ({ getSignedUrl: M.getSignedUrl }));
vi.mock("./phat-video", () => ({ TTL_LINK_XEM_GIAY: 600 }));

import type { PrismaClient } from "@prisma/client";
import { ElearningStorageConfigError } from "@/lib/storage/elearning-storage";
import { baiHocThuPhatDuoc, kyLinkVideoHocThu } from "./phat-video-hoc-thu";

const KHOA_MEDIA = "online/video/khoa1/l_bai1/m1.mp4";
const NOW = new Date("2026-12-24T03:00:00Z");
// Chỉ hai bảng của danh mục công khai — đụng bảng nào khác (quyền học, tiến độ, user…) là ném ⇒ test đỏ.
const db = new Proxy({ onlCourse: { findFirst: M.khoa }, onlLesson: { findFirst: M.bai } } as Record<string, unknown>, {
  get(t, k) {
    if (k in t) return t[k as string];
    throw new Error(`video học thử không được đụng db.${String(k)}`);
  },
}) as unknown as PrismaClient;

const khoaDangBan = { id: "khoa1", saleStatus: "ON_SALE", saleOpensAt: null, publishedVersionId: "ver1" };
/** DB giả lọc ĐÚNG như Postgres: chỉ trả bài khi điều kiện where của lớp quyền khớp dòng ⇒ lớp quyền bỏ điều kiện nào là ca tương ứng đỏ. */
function datBai(dong: { kind?: string; freePreview?: boolean; hidden?: boolean; chuongAn?: boolean; mediaRef?: unknown } | null) {
  M.bai.mockImplementation(async ({ where }: { where: Record<string, unknown> }) => {
    if (!dong) return null;
    const d = { kind: "VIDEO", freePreview: true, hidden: false, chuongAn: false, ...dong };
    // Như Postgres: điều kiện VẮNG trong where = không lọc (dòng lọt qua) — lớp quyền bỏ điều kiện nào thì dòng vi phạm điều kiện đó lọt ra.
    if (where.kind !== undefined && where.kind !== d.kind) return null;
    if (where.freePreview !== undefined && where.freePreview !== d.freePreview) return null;
    if (where.hidden !== undefined && where.hidden !== d.hidden) return null;
    const chuong = where.chapter as { hidden?: boolean } | undefined;
    if (chuong?.hidden !== undefined && chuong.hidden !== d.chuongAn) return null;
    return { contentJson: d.mediaRef === undefined ? {} : { mediaRef: d.mediaRef } };
  });
}

const ENV = process.env.NEXTAUTH_SECRET;
beforeAll(() => {
  process.env.NEXTAUTH_SECRET = "k".repeat(40);
});
afterAll(() => {
  if (ENV === undefined) delete process.env.NEXTAUTH_SECRET;
  else process.env.NEXTAUTH_SECRET = ENV;
});

beforeEach(() => {
  vi.clearAllMocks();
  M.getElearningBucket.mockReturnValue("kho-rieng");
  M.getSignedUrl.mockResolvedValue("https://r2.example/ky?sig=1");
  M.khoa.mockResolvedValue(khoaDangBan);
  datBai({ mediaRef: KHOA_MEDIA });
});

const vao = { slug: "khoa-mot", lessonStableId: "l_bai1", now: NOW };

describe("[ONL-VHT] ký link video học thử công khai", () => {
  it("[ONL-VHT-01] bài VIDEO học thử của khoá đang bán ⇒ ký GET đúng khoá DB, kho riêng, hạn 600 giây, không cache", async () => {
    await expect(kyLinkVideoHocThu(db, vao)).resolves.toEqual({ ok: true, url: "https://r2.example/ky?sig=1" });
    const [, lenh, tuyChon] = M.getSignedUrl.mock.calls[0]!;
    expect((lenh as { input: Record<string, string> }).input).toMatchObject({ Bucket: "kho-rieng", Key: KHOA_MEDIA, ResponseCacheControl: "private, max-age=0, no-store" });
    expect(tuyChon).toEqual({ expiresIn: 600 });
    expect(M.khoa).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ slug: "khoa-mot", deletedAt: null }) }));
    await expect(baiHocThuPhatDuoc(db, vao)).resolves.toBe(true);
  });

  it("[ONL-VHT-02] 🔴 bài TRẢ PHÍ (không cờ học thử) / bài ẩn / chương ẩn / không phải VIDEO ⇒ KHONG_TIM_THAY, không ký", async () => {
    for (const dong of [{ freePreview: false }, { hidden: true }, { chuongAn: true }, { kind: "READ" }, null]) {
      datBai(dong === null ? null : { ...dong, mediaRef: KHOA_MEDIA });
      await expect(kyLinkVideoHocThu(db, vao), JSON.stringify(dong)).resolves.toEqual({ ok: false, ma: "KHONG_TIM_THAY" });
      await expect(baiHocThuPhatDuoc(db, vao)).resolves.toBe(false);
    }
    expect(M.getSignedUrl).not.toHaveBeenCalled();
  });

  it("[ONL-VHT-03] 🔴 khoá NGỪNG bán / hẹn giờ chưa tới / không tồn tại ⇒ KHONG_TIM_THAY, không ký", async () => {
    M.khoa.mockResolvedValueOnce({ ...khoaDangBan, saleStatus: "SCHEDULED", saleOpensAt: new Date("2027-01-01T00:00:00Z") });
    await expect(kyLinkVideoHocThu(db, vao)).resolves.toEqual({ ok: false, ma: "KHONG_TIM_THAY" });
    M.khoa.mockResolvedValueOnce(null);
    await expect(kyLinkVideoHocThu(db, vao)).resolves.toEqual({ ok: false, ma: "KHONG_TIM_THAY" });
    expect(M.getSignedUrl).not.toHaveBeenCalled();
  });

  it("[ONL-VHT-04] 🔴 chưa có video / khoá media NGOÀI vùng Online (ảnh admin, bài nộp, video giáo trình) ⇒ từ chối, không ký", async () => {
    datBai({});
    await expect(kyLinkVideoHocThu(db, vao)).resolves.toEqual({ ok: false, ma: "CHUA_CO_VIDEO" });
    for (const ngoai of ["elearning/lesson/x/v.mp4", "online/video/../bai-nop/a.mp4", "onl/anh-bia/k/a.webp", 42]) {
      datBai({ mediaRef: ngoai });
      await expect(kyLinkVideoHocThu(db, vao), String(ngoai)).resolves.toEqual({ ok: false, ma: "MEDIA_NGOAI_VUNG" });
    }
    expect(M.getSignedUrl).not.toHaveBeenCalled();
  });

  it("[ONL-VHT-05] 🔴 bỏ cờ học thử NGAY SAU khi cấp vé (kiểm vé hỏi lại DB) ⇒ không ký", async () => {
    let lan = 0;
    M.bai.mockImplementation(async () => (++lan === 1 ? { contentJson: { mediaRef: KHOA_MEDIA } } : null));
    await expect(kyLinkVideoHocThu(db, vao)).resolves.toEqual({ ok: false, ma: "KHONG_TIM_THAY" });
    expect(lan).toBe(2);
    expect(M.getSignedUrl).not.toHaveBeenCalled();
  });

  it("[ONL-VHT-06] kho riêng chưa cấu hình ⇒ KHO_CHUA_CAU_HINH (không rơi về bucket công khai); lỗi khác ném ra", async () => {
    M.getElearningBucket.mockImplementationOnce(() => {
      throw new ElearningStorageConfigError("thiếu");
    });
    await expect(kyLinkVideoHocThu(db, vao)).resolves.toEqual({ ok: false, ma: "KHO_CHUA_CAU_HINH" });
    M.getElearningBucket.mockImplementationOnce(() => {
      throw new Error("khác");
    });
    await expect(kyLinkVideoHocThu(db, vao)).rejects.toThrow("khác");
    expect(M.getSignedUrl).not.toHaveBeenCalled();
  });
});

// @vitest-environment node
/**
 * [ONL-TVL-R] Route TẢI VIDEO bài học Online `app/api/elearning/online/video` (Owner 13/12/2026).
 *
 * Canh hành vi, không canh chữ:
 *  - gác: cờ chung → cờ Online → phiên → `onl:course:manage` (thiếu ⇒ không chạm DB/R2);
 *  - chỉ bài VIDEO thuộc bản NHÁP;
 *  - 🔴 mọi bước nhận khoá từ client chỉ chạy với khoá của ĐÚNG bài (khoá khác ⇒ 404, không ký/ghép/huỷ/đọc gì);
 *  - kho = bucket RIÊNG e-learning (không phải bucket công khai);
 *  - cỡ THẬT ép ngay ở bước hoàn tất; xác minh bằng số đọc TỪ TỆP; tệp không đạt ⇒ XOÁ khỏi kho — TRỪ khi khoá đang được bài nào dùng.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

const h = vi.hoisted(() => ({
  phien: vi.fn(async () => ({ user: { id: "u1" } }) as unknown),
  actor: vi.fn(async () => ({ userId: "u1" }) as unknown),
  can: vi.fn((..._a: unknown[]) => true),
  rl: vi.fn(async (..._a: unknown[]) => ({ success: true })),
  lesson: vi.fn(async (..._a: unknown[]) => ({ versionId: "v1", kind: "VIDEO", stableId: "b1" }) as unknown),
  version: vi.fn(async (..._a: unknown[]) => ({ status: "DRAFT", courseId: "c1" }) as unknown),
  dem: vi.fn(async (..._a: unknown[]) => 0),
  send: vi.fn(async (..._a: unknown[]) => ({}) as unknown),
  bucket: vi.fn(() => "kho-rieng-elearning"),
  ky: vi.fn(async (..._a: unknown[]) => "https://r2.test/ky"),
  docMp4: vi.fn((..._a: unknown[]) => ({}) as unknown),
}));

vi.mock("@/lib/auth/live-session", () => ({ requireLiveSession: h.phien }));
vi.mock("@/lib/auth/actor", () => ({ resolveActor: h.actor }));
vi.mock("@/lib/auth/can", () => ({ can: h.can }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: h.rl }));
vi.mock("@/lib/db", () => ({ db: { onlLesson: { findUnique: h.lesson, count: h.dem }, onlCourseVersion: { findUnique: h.version } } }));
vi.mock("@/lib/storage/elearning-storage", () => ({ getElearningBucket: h.bucket }));
vi.mock("@/lib/storage/r2-client", () => ({ getR2Client: () => ({ send: h.send }) }));
vi.mock("@aws-sdk/s3-request-presigner", () => ({ getSignedUrl: h.ky }));
vi.mock("@/lib/elearning/mp4-probe", async (goc) => ({ ...(await goc<typeof import("@/lib/elearning/mp4-probe")>()), docMp4: h.docMp4 }));

import { POST } from "@/app/api/elearning/online/video/route";

const MB = 1024 * 1024;
const KHOA_DUNG = "online/video/c1/b1/0f8fad5b-d9cb-469f-a165-70867728950e.mp4";
const KHOA_KHAC = "online/video/c2/b1/0f8fad5b-d9cb-469f-a165-70867728950e.mp4";
const ENV_CU = { chung: process.env.ELEARNING_ENABLED, online: process.env.ELEARNING_ONLINE_ENABLED };

const goi = (than: unknown) =>
  POST(new Request("http://localhost/api/elearning/online/video", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(than) }) as unknown as NextRequest);
const doc = async (r: Response) => (await r.json()) as { ok: boolean; data?: Record<string, unknown>; error?: { code: string } };
const lenh = () => h.send.mock.calls.map((c) => c[0] as { constructor: { name: string }; input: Record<string, unknown> });
const tenLenh = () => lenh().map((c) => c.constructor.name);

/** R2 giả cho bước xác minh: GetObject trả `bytes` với tổng cỡ `coTep`. */
function r2Doc(bytes: Uint8Array, coTep: number) {
  h.send.mockImplementation(async (...a: unknown[]) => {
    const c = a[0] as { constructor: { name: string } };
    if (c.constructor.name === "GetObjectCommand") return { Body: { transformToByteArray: async () => bytes }, ContentRange: `bytes 0-${bytes.length - 1}/${coTep}` };
    return {};
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  h.send.mockImplementation(async (...a: unknown[]) => ((a[0] as { constructor: { name: string } }).constructor.name === "HeadObjectCommand" ? { ContentLength: 10 * MB } : { UploadId: "up-1" }));
  process.env.ELEARNING_ENABLED = "true";
  process.env.ELEARNING_ONLINE_ENABLED = "true";
});
afterEach(() => {
  for (const [k, v] of [["ELEARNING_ENABLED", ENV_CU.chung], ["ELEARNING_ONLINE_ENABLED", ENV_CU.online]] as const) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

describe("[ONL-TVL-R1] gác: cờ → phiên → quyền, trước mọi đọc", () => {
  it("cờ chung OFF ⇒ 404, không đọc phiên", async () => {
    delete process.env.ELEARNING_ENABLED;
    expect((await goi({ buoc: "tao" })).status).toBe(404);
    expect(h.phien).not.toHaveBeenCalled();
  });
  it("cờ Online OFF (cờ chung ON) ⇒ 404, không đọc phiên", async () => {
    delete process.env.ELEARNING_ONLINE_ENABLED;
    expect((await goi({ buoc: "tao" })).status).toBe(404);
    expect(h.phien).not.toHaveBeenCalled();
  });
  it("chưa đăng nhập ⇒ 401", async () => {
    h.phien.mockResolvedValueOnce(null);
    expect((await goi({ buoc: "tao" })).status).toBe(401);
  });
  it("thiếu `onl:course:manage` ⇒ 403, không chạm DB lẫn R2", async () => {
    h.can.mockReturnValueOnce(false);
    expect((await goi({ buoc: "tao", lessonId: "l1", filename: "a.mp4", mime: "video/mp4", sizeBytes: 10 })).status).toBe(403);
    expect(h.can).toHaveBeenCalledWith({ userId: "u1" }, "onl:course:manage");
    expect(h.lesson).not.toHaveBeenCalled();
    expect(h.send).not.toHaveBeenCalled();
  });
  it("giới hạn tần suất theo NGƯỜI DÙNG ⇒ 429", async () => {
    h.rl.mockResolvedValueOnce({ success: false });
    expect((await goi({ buoc: "tao" })).status).toBe(429);
    expect((h.rl.mock.calls[0]![0] as { key: string }).key).toBe("onl-video-upload:u1");
  });
});

describe("[ONL-TVL-R2] chỉ bài VIDEO thuộc bản NHÁP", () => {
  const tao = { buoc: "tao", lessonId: "l1", filename: "a.mp4", mime: "video/mp4", sizeBytes: 10 * MB };
  it("bài không tồn tại ⇒ 404", async () => {
    h.lesson.mockResolvedValueOnce(null);
    expect((await goi(tao)).status).toBe(404);
    expect(h.send).not.toHaveBeenCalled();
  });
  it("bài không phải VIDEO ⇒ 409", async () => {
    h.lesson.mockResolvedValueOnce({ versionId: "v1", kind: "READ", stableId: "b1" });
    const r = await goi(tao);
    expect(r.status).toBe(409);
    expect((await doc(r)).error?.code).toBe("BAI_KHONG_PHAI_VIDEO");
    expect(h.send).not.toHaveBeenCalled();
  });
  it("bản đã phát hành ⇒ 409 BAN_KHONG_PHAI_NHAP", async () => {
    h.version.mockResolvedValueOnce({ status: "PUBLISHED", courseId: "c1" });
    const r = await goi(tao);
    expect(r.status).toBe(409);
    expect((await doc(r)).error?.code).toBe("BAN_KHONG_PHAI_NHAP");
    expect(h.send).not.toHaveBeenCalled();
  });
});

describe("[ONL-TVL-R3] mở lượt tải", () => {
  it("MOV hợp lệ ⇒ khoá sinh ở máy chủ trong vùng của ĐÚNG bài, ở bucket RIÊNG, đúng MIME, đủ số phần", async () => {
    const r = await goi({ buoc: "tao", lessonId: "l1", filename: "Quay.MOV", mime: "", sizeBytes: 100 * MB, durationSec: 600, rong: 1920, cao: 1080 });
    expect(r.status).toBe(200);
    const d = (await doc(r)).data!;
    expect(d.khoa).toMatch(/^online\/video\/c1\/b1\/[0-9a-f-]{36}\.mov$/);
    expect(d.soPhan).toBe(13);
    const [c] = lenh();
    expect(c!.constructor.name).toBe("CreateMultipartUploadCommand");
    expect(c!.input).toMatchObject({ Bucket: "kho-rieng-elearning", Key: d.khoa, ContentType: "video/quicktime" });
  });
  it("đuôi không nhận / quá 1 GB / quá 30 phút / quá 1080p ⇒ 400, không mở lượt tải", async () => {
    const goc = { buoc: "tao", lessonId: "l1", filename: "a.mp4", mime: "video/mp4", sizeBytes: 10 * MB };
    for (const sai of [{ filename: "a.mkv" }, { sizeBytes: 1024 * MB + 1 }, { durationSec: 1801 }, { rong: 3840, cao: 2160 }]) {
      expect((await goi({ ...goc, ...sai })).status, JSON.stringify(sai)).toBe(400);
    }
    expect(h.send).not.toHaveBeenCalled();
  });
  it("kho riêng chưa cấu hình ⇒ 503 (không lùi về bucket công khai)", async () => {
    h.bucket.mockImplementationOnce(() => {
      throw new Error("R2_ELEARNING_BUCKET_NAME chưa đặt");
    });
    expect((await goi({ buoc: "tao", lessonId: "l1", filename: "a.mp4", mime: "video/mp4", sizeBytes: 10 })).status).toBe(503);
    expect(h.send).not.toHaveBeenCalled();
  });
});

describe("[ONL-TVL-R4] 🔴 khoá từ client phải thuộc ĐÚNG bài", () => {
  const cacBuoc = [
    { buoc: "ky-phan", lessonId: "l1", khoa: KHOA_KHAC, uploadId: "u", soPhan: 2 },
    { buoc: "hoan-tat", lessonId: "l1", khoa: KHOA_KHAC, uploadId: "u", parts: [{ partNumber: 1, etag: "e1" }] },
    { buoc: "huy", lessonId: "l1", khoa: KHOA_KHAC, uploadId: "u" },
    { buoc: "xac-minh", lessonId: "l1", khoa: KHOA_KHAC },
    { buoc: "xac-minh", lessonId: "l1", khoa: "elearning/master/x/y.mp4" },
    { buoc: "xac-minh", lessonId: "l1", khoa: "online/video/c1/b1/../../c2/b1/a.mp4" },
  ];
  for (const than of cacBuoc) {
    it(`${than.buoc} với khoá ${than.khoa} ⇒ 404, không ký/ghép/huỷ/đọc`, async () => {
      expect((await goi(than)).status).toBe(404);
      expect(h.send).not.toHaveBeenCalled();
      expect(h.ky).not.toHaveBeenCalled();
    });
  }
  it("ĐỐI CHỨNG: khoá đúng bài ⇒ ký đủ số phần", async () => {
    const r = await goi({ buoc: "ky-phan", lessonId: "l1", khoa: KHOA_DUNG, uploadId: "u", soPhan: 3 });
    expect(r.status).toBe(200);
    expect(h.ky).toHaveBeenCalledTimes(3);
  });
  it("số phần vượt trần 1 GB (129) ⇒ 400", async () => {
    expect((await goi({ buoc: "ky-phan", lessonId: "l1", khoa: KHOA_DUNG, uploadId: "u", soPhan: 129 })).status).toBe(400);
    expect(h.ky).not.toHaveBeenCalled();
  });
  it("hoàn tất thiếu phần giữa ⇒ 400, không gọi Complete; đủ phần ⇒ Complete", async () => {
    expect((await goi({ buoc: "hoan-tat", lessonId: "l1", khoa: KHOA_DUNG, uploadId: "u", parts: [{ partNumber: 1, etag: "a" }, { partNumber: 3, etag: "c" }] })).status).toBe(400);
    expect(tenLenh()).not.toContain("CompleteMultipartUploadCommand");
    expect((await goi({ buoc: "hoan-tat", lessonId: "l1", khoa: KHOA_DUNG, uploadId: "u", parts: [{ partNumber: 2, etag: "b" }, { partNumber: 1, etag: "a" }] })).status).toBe(200);
    expect(tenLenh()).toContain("CompleteMultipartUploadCommand");
  });
  it("🔴 hoàn tất mà cỡ THẬT vượt 1 GB (phần ký không giới hạn cỡ) ⇒ 400 + xoá, không chờ bước xác minh", async () => {
    h.send.mockImplementation(async (...a: unknown[]) => ((a[0] as { constructor: { name: string } }).constructor.name === "HeadObjectCommand" ? { ContentLength: 1024 * MB + 1 } : {}));
    const r = await goi({ buoc: "hoan-tat", lessonId: "l1", khoa: KHOA_DUNG, uploadId: "u", parts: [{ partNumber: 1, etag: "a" }] });
    expect(r.status).toBe(400);
    expect((await doc(r)).error?.code).toBe("QUA_LON");
    expect(lenh().filter((c) => c.constructor.name === "DeleteObjectCommand").map((c) => c.input.Key)).toEqual([KHOA_DUNG]);
  });
  it("huỷ đúng khoá ⇒ Abort", async () => {
    expect((await goi({ buoc: "huy", lessonId: "l1", khoa: KHOA_DUNG, uploadId: "u" })).status).toBe(200);
    expect(lenh()[0]!.constructor.name).toBe("AbortMultipartUploadCommand");
    expect(lenh()[0]!.input).toMatchObject({ Bucket: "kho-rieng-elearning", Key: KHOA_DUNG, UploadId: "u" });
  });
});

describe("[ONL-TVL-R5] xác minh bằng số đọc TỪ TỆP; không đạt ⇒ xoá", () => {
  const KHOA_WEBM = "online/video/c1/b1/0f8fad5b-d9cb-469f-a165-70867728950e.webm";
  const DAU_WEBM = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0]);
  const xoaKhoa = () => lenh().filter((c) => c.constructor.name === "DeleteObjectCommand").map((c) => c.input.Key);

  it("WebM đúng chữ ký, ≤ 1 GB ⇒ 200, thời lượng KHÔNG xác minh (null)", async () => {
    r2Doc(DAU_WEBM, 50 * MB);
    const r = await goi({ buoc: "xac-minh", lessonId: "l1", khoa: KHOA_WEBM });
    expect(r.status).toBe(200);
    expect((await doc(r)).data).toMatchObject({ durationSec: null, daXacMinhThoiLuong: false, sizeBytes: 50 * MB });
    expect(xoaKhoa()).toEqual([]);
  });
  it("WebM sai chữ ký (đổi đuôi) ⇒ 400 + xoá", async () => {
    r2Doc(new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70]), 50 * MB);
    expect((await goi({ buoc: "xac-minh", lessonId: "l1", khoa: KHOA_WEBM })).status).toBe(400);
    expect(xoaKhoa()).toEqual([KHOA_WEBM]);
  });
  it("🔴 cỡ THẬT vượt 1 GB (link ký phần không giới hạn cỡ) ⇒ 400 + xoá", async () => {
    r2Doc(DAU_WEBM, 1024 * MB + 1);
    expect((await goi({ buoc: "xac-minh", lessonId: "l1", khoa: KHOA_WEBM })).status).toBe(400);
    expect(xoaKhoa()).toEqual([KHOA_WEBM]);
  });

  const mp4 = (o: Record<string, unknown>) => ({ xong: true, brand: "isom", durationSec: 600, videoCodec: "avc1", audioCodec: "mp4a", rong: 1920, cao: 1080, ...o });
  it("MP4 H.264 1080p 10 phút ⇒ 200, trả thời lượng THẬT", async () => {
    r2Doc(new Uint8Array(16), 200 * MB);
    h.docMp4.mockReturnValueOnce(mp4({}));
    const r = await goi({ buoc: "xac-minh", lessonId: "l1", khoa: KHOA_DUNG });
    expect(r.status).toBe(200);
    expect((await doc(r)).data).toMatchObject({ durationSec: 600, rong: 1920, cao: 1080, daXacMinhThoiLuong: true });
    expect(xoaKhoa()).toEqual([]);
  });
  for (const [ten, o, ma] of [
    ["HEVC", { videoCodec: "hev1" }, "CODEC_VIDEO_SAI"],
    ["4K", { rong: 3840, cao: 2160 }, "KHUNG_QUA_LON"],
    ["31 phút", { durationSec: 1860 }, "QUA_DAI"],
  ] as const) {
    it(`MP4 ${ten} ⇒ 400 ${ma} + xoá`, async () => {
      r2Doc(new Uint8Array(16), 200 * MB);
      h.docMp4.mockReturnValueOnce(mp4(o));
      const r = await goi({ buoc: "xac-minh", lessonId: "l1", khoa: KHOA_DUNG });
      expect(r.status).toBe(400);
      expect((await doc(r)).error?.code).toBe(ma);
      expect(xoaKhoa()).toEqual([KHOA_DUNG]);
    });
  }
  it("🔴 khoá ĐANG được bài nào dùng (vd `mediaRef` của bản đang phát hành, cùng stableId) ⇒ vẫn 400 nhưng KHÔNG xoá", async () => {
    r2Doc(new Uint8Array(16), 200 * MB);
    h.docMp4.mockReturnValueOnce(mp4({ videoCodec: "hev1" }));
    h.dem.mockResolvedValueOnce(1);
    expect((await goi({ buoc: "xac-minh", lessonId: "l1", khoa: KHOA_DUNG })).status).toBe(400);
    expect(h.dem).toHaveBeenCalledWith({ where: { contentJson: { path: ["mediaRef"], equals: KHOA_DUNG } } });
    expect(xoaKhoa()).toEqual([]);
  });
  it("không đọc được DB để biết khoá có đang dùng ⇒ KHÔNG xoá (thiên về giữ)", async () => {
    r2Doc(new Uint8Array(16), 200 * MB);
    h.docMp4.mockReturnValueOnce(mp4({ videoCodec: "hev1" }));
    h.dem.mockRejectedValueOnce(new Error("DB sập"));
    expect((await goi({ buoc: "xac-minh", lessonId: "l1", khoa: KHOA_DUNG })).status).toBe(400);
    expect(xoaKhoa()).toEqual([]);
  });
  it("không phải MP4 thật ⇒ 400 + xoá", async () => {
    r2Doc(new Uint8Array(16), 200 * MB);
    h.docMp4.mockReturnValueOnce({ xong: false, loi: "KHONG_PHAI_MP4" });
    expect((await goi({ buoc: "xac-minh", lessonId: "l1", khoa: KHOA_DUNG })).status).toBe(400);
    expect(xoaKhoa()).toEqual([KHOA_DUNG]);
  });
});

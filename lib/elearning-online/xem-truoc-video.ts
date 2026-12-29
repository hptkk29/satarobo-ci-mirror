import "server-only";
import type { PrismaClient } from "@prisma/client";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { db as dbMacDinh } from "@/lib/db";
import { getR2Client } from "@/lib/storage/r2-client";
import { ElearningStorageConfigError, getElearningBucket } from "@/lib/storage/elearning-storage";
import { kiemNoiDungBai } from "./noi-dung";
import { TTL_LINK_XEM_GIAY } from "./phat-video";
import { laKhoaVideoOnlineHopLe } from "./video-khoa";

/**
 * E-LEARNING ONLINE — LINK XEM VIDEO cho NHÂN VIÊN XEM TRƯỚC bài (Owner 22/12/2026). Route `app/api/elearning/online/video/xem-truoc` đã kiểm cờ + phiên +
 * `onl:course:manage` trước khi gọi hàm này.
 *
 * KHÁC lớp phát của học viên (`kyLinkXemVideo`): không phụ huynh, không học viên, không quyền học, không vé, không phiên xem, KHÔNG ghi tiến độ — vì người xem là
 * người soạn khoá, không phải người học. Giữ ĐÚNG ba chốt chặn của lớp học viên:
 *  1. Client chỉ đưa `courseId` + `lessonId`; khoá media đọc từ DB (`contentJson` qua `kiemNoiDungBai`), không bao giờ nhận từ query.
 *  2. Khoá phải nằm trong vùng `online/video/` (`laKhoaVideoOnlineHopLe` — cùng kiểm với `ve-media.ts`), không phục vụ hộ tệp khác trong kho.
 *  3. Kho RIÊNG e-learning (`getElearningBucket`); thiếu cấu hình ⇒ `KHO_CHUA_CAU_HINH`, không rơi về bucket công khai. URL ký sống `TTL_LINK_XEM_GIAY`.
 * Bài thuộc khoá khác `courseId` ⇒ `BAI_KHONG_TON_TAI` (cùng mã: không lộ bài của khoá khác có tồn tại).
 */

type Db = PrismaClient;

export type MaXemTruocVideo = "BAI_KHONG_TON_TAI" | "BAI_KHONG_PHAI_VIDEO" | "CHUA_CO_VIDEO" | "MEDIA_NGOAI_VUNG" | "KHO_CHUA_CAU_HINH";

export async function kyLinkVideoXemTruoc(db: Db, input: { courseId: string; lessonId: string }): Promise<{ ok: true; url: string } | { ok: false; ma: MaXemTruocVideo }> {
  const bai = await db.onlLesson.findUnique({ where: { id: input.lessonId }, select: { kind: true, contentJson: true, version: { select: { courseId: true } } } });
  if (!bai || bai.version.courseId !== input.courseId) return { ok: false, ma: "BAI_KHONG_TON_TAI" };
  if (bai.kind !== "VIDEO") return { ok: false, ma: "BAI_KHONG_PHAI_VIDEO" };
  const nd = kiemNoiDungBai("VIDEO", bai.contentJson);
  const ref = nd.ok && typeof nd.value.mediaRef === "string" && nd.value.mediaRef.length > 0 ? nd.value.mediaRef : null;
  if (!ref) {
    // `contentJson` hỏng nhưng vẫn có chuỗi `mediaRef` ⇒ phân biệt «ngoài vùng» với «chưa có» để màn nói đúng.
    const tho = (bai.contentJson as { mediaRef?: unknown } | null)?.mediaRef;
    return { ok: false, ma: typeof tho === "string" && tho.length > 0 ? "MEDIA_NGOAI_VUNG" : "CHUA_CO_VIDEO" };
  }
  if (!laKhoaVideoOnlineHopLe(ref)) return { ok: false, ma: "MEDIA_NGOAI_VUNG" };
  let bucket: string;
  try {
    bucket = getElearningBucket();
  } catch (e) {
    if (e instanceof ElearningStorageConfigError) return { ok: false, ma: "KHO_CHUA_CAU_HINH" };
    throw e;
  }
  const url = await getSignedUrl(getR2Client(), new GetObjectCommand({ Bucket: bucket, Key: ref, ResponseCacheControl: "private, max-age=0, no-store" }), { expiresIn: TTL_LINK_XEM_GIAY });
  return { ok: true, url };
}

/** Bản dùng `db` mặc định cho route (route trong `app/**` không import `@/lib/db` trực tiếp). */
export const xinLinkVideoXemTruoc = (input: { courseId: string; lessonId: string }) => kyLinkVideoXemTruoc(dbMacDinh, input);

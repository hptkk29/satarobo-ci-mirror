import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getSigningSecret } from "@/lib/security/signing-key";
import { getR2Client } from "@/lib/storage/r2-client";
import { ElearningStorageConfigError, getElearningBucket } from "@/lib/storage/elearning-storage";
import { ghiTienDoBai, kiemTraTruyCapChoPhuHuynh, type KetQuaGhiTienDo } from "./hoc-tap";
import { capVeMedia, kiemVeMedia } from "./ve-media";
import { VIDEO_ONLINE_TOI_DA_GIAY } from "./video-tai-len";
import type { MaTruyCapDb } from "./quyen-hoc-db";

/**
 * E-LEARNING ONLINE — LỚP PHÁT VIDEO cho học viên đã có quyền (Owner 13/12/2026: «link ký ngắn hạn từ R2», PA A của VIDEO-STORAGE-ASSESSMENT).
 *
 * Luồng: trang bài vẽ `<video src="/api/portal/hoc-online/video?…">` → route lấy danh tính từ PHIÊN → `kyLinkXemVideo` → 302 sang URL ký GET của bucket RIÊNG
 * (`R2_ELEARNING_BUCKET_NAME`, không gắn domain công khai). Mỗi lượt trình duyệt xin lại route là một lượt hỏi LẠI cổng truy cập.
 *
 * Bất biến:
 *  1. Chỉ đi qua `capVeMedia` → `kiemVeMedia` (một cổng: sở hữu phụ huynh + quyền + hạn + thu hồi + bài ẩn + thứ tự mở + không xem lại + vùng khoá Online).
 *     Không tự đọc `contentJson` ở đây.
 *  2. URL ký sống `TTL_LINK_XEM_GIAY`. ⚠️ URL ký CÓ chứa khoá đối tượng trong đường dẫn — khoá trần (không chữ ký) không mở được gì vì bucket riêng tư;
 *     nhưng URL còn hạn thì ai cầm cũng tải được trong hạn đó. PA A KHÔNG chống tải/quay màn hình — đã ghi rõ trong bản đánh giá, Owner chọn có biết.
 *  3. Thiếu cấu hình kho ⇒ `KHO_CHUA_CAU_HINH` (route trả 503), KHÔNG rơi về bucket công khai.
 *
 * TIẾN ĐỘ VIDEO (Owner 13/12/2026: «trình duyệt báo + máy chủ chặn trần thời gian»):
 *  · Trang bài cấp một PHIÊN XEM ký HMAC mang `t` (giây bắt đầu, đồng hồ MÁY CHỦ) và `p` (% đã ghi lúc mở trang). `studentId` KHÔNG nằm trong phần đọc được
 *    (phiên xem xuống trình duyệt, base64 đọc được) — chỉ được BUỘC vào chữ ký; máy chủ lấy `studentId` từ phiên đăng nhập để kiểm.
 *  · Trình duyệt báo % vị trí xa nhất đã PHÁT tới; máy chủ nhận tối đa `p + (giây thật đã trôi + DU_GIAY) / thời lượng × 100`.
 *    ⇒ video 20 phút không thể «xong» trong 1 phút; mở hai tab không cộng dồn (mỗi tab cùng mốc `p`, tiến độ lấy MAX, không cộng).
 *  · Bài thiếu thời lượng ⇒ coi thời lượng = trần 30 phút (chậm hơn, không nhanh hơn: thiếu dữ liệu không được là lối tắt).
 */

type Db = PrismaClient;

/** Hạn URL ký. Dài hơn vé 120 giây vì trình duyệt dùng lại URL đã chuyển hướng cho các lượt Range khi tua; quá hạn thì trình phát tự xin lại route. */
export const TTL_LINK_XEM_GIAY = 600;
/** Phiên xem sống tối đa (một buổi ngồi học). Quá hạn ⇒ trình phát tải lại trang để lấy phiên mới. */
export const TTL_PHIEN_XEM_GIAY = 6 * 3600;
/** Dư cho trễ mạng / làm tròn giữa lần báo và đồng hồ máy chủ. */
export const DU_GIAY = 30;

export type MaPhatVideo = MaTruyCapDb | "SAI_PHU_HUYNH" | "BAI_KHONG_PHAI_VIDEO" | "CHUA_CO_VIDEO" | "MEDIA_NGOAI_VUNG" | "VE_KHONG_KHOP_QUYEN" | "VE_SAI_DINH_DANG" | "VE_SAI_CHU_KY" | "VE_HET_HAN" | "KHO_CHUA_CAU_HINH";

type ChuThe = { parentUserId: string; studentId: string; courseId: string; lessonStableId: string; now: Date };

export async function kyLinkXemVideo(db: Db, input: ChuThe): Promise<{ ok: true; url: string } | { ok: false; ma: MaPhatVideo }> {
  const ve = await capVeMedia(db, input);
  if (!ve.ok) return { ok: false, ma: ve.ma };
  const m = await kiemVeMedia(db, ve.ve, input.now);
  if (!m.ok) return { ok: false, ma: m.ma };
  let bucket: string;
  try {
    bucket = getElearningBucket();
  } catch (e) {
    if (e instanceof ElearningStorageConfigError) return { ok: false, ma: "KHO_CHUA_CAU_HINH" };
    throw e;
  }
  const url = await getSignedUrl(getR2Client(), new GetObjectCommand({ Bucket: bucket, Key: m.mediaRef, ResponseCacheControl: "private, max-age=0, no-store" }), {
    expiresIn: TTL_LINK_XEM_GIAY,
  });
  return { ok: true, url };
}

// ───────── Phiên xem (trần tiến độ theo thời gian thật) ─────────

type NoiDungPhien = { v: 1; c: string; l: string; t: number; p: number; x: number };

const b64 = (b: Buffer) => b.toString("base64url");
const kyPhien = (studentId: string, payload: string) => createHmac("sha256", getSigningSecret()).update(`onl-xem-v1.${studentId}.${payload}`).digest();

export function kyPhienXem(studentId: string, nd: Omit<NoiDungPhien, "v">): string {
  const payload = b64(Buffer.from(JSON.stringify({ v: 1, ...nd } satisfies NoiDungPhien)));
  return `${payload}.${b64(kyPhien(studentId, payload))}`;
}

/** Đọc phiên xem của ĐÚNG học viên này (`studentId` từ phiên đăng nhập). Phiên ký cho con khác ⇒ sai chữ ký ⇒ `null`. */
export function docPhienXem(token: string, now: Date, studentId: string): NoiDungPhien | null {
  const m = /^([A-Za-z0-9_-]{20,1000})\.([A-Za-z0-9_-]{43})$/.exec(token ?? "");
  if (!m) return null;
  const [, payload, sig] = m as unknown as [string, string, string];
  const dung = kyPhien(studentId, payload);
  const co = Buffer.from(sig, "base64url");
  if (co.length !== dung.length || !timingSafeEqual(co, dung)) return null;
  let nd: NoiDungPhien;
  try {
    nd = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as NoiDungPhien;
  } catch {
    return null;
  }
  if (nd?.v !== 1 || typeof nd.c !== "string" || typeof nd.l !== "string") return null;
  if (typeof nd.t !== "number" || typeof nd.p !== "number" || typeof nd.x !== "number") return null;
  if (now.getTime() >= nd.x * 1000) return null;
  return nd;
}

/** Trần % nhận được: mốc lúc mở trang + phần thời gian thật đã trôi. Thuần — có ca test riêng. */
export function tranPhanTram(input: { pMoTrang: number; tGiayMoTrang: number; now: Date; thoiLuongGiay: number | null }): number {
  const thoiLuong = input.thoiLuongGiay && input.thoiLuongGiay > 0 ? input.thoiLuongGiay : VIDEO_ONLINE_TOI_DA_GIAY;
  const troi = Math.max(0, input.now.getTime() / 1000 - input.tGiayMoTrang);
  return Math.min(100, Math.floor(input.pMoTrang + ((troi + DU_GIAY) / thoiLuong) * 100));
}

/** Mở phiên xem cho trang bài VIDEO. Đi qua cổng truy cập; `null` khi không được xem (trang đã tự chặn trước đó). */
export async function moPhienXem(db: Db, input: ChuThe): Promise<string | null> {
  const cong = await kiemTraTruyCapChoPhuHuynh(db, input);
  if (!cong.ok) return null;
  const quyen = await db.onlEntitlement.findUnique({ where: { studentId_courseId: { studentId: input.studentId, courseId: input.courseId } }, select: { id: true } });
  if (!quyen) return null;
  const tienDo = await db.onlLessonProgress.findUnique({
    where: { entitlementId_lessonStableId: { entitlementId: quyen.id, lessonStableId: input.lessonStableId } },
    select: { percent: true },
  });
  const t = Math.floor(input.now.getTime() / 1000);
  return kyPhienXem(input.studentId, { c: input.courseId, l: input.lessonStableId, t, p: tienDo?.percent ?? 0, x: t + TTL_PHIEN_XEM_GIAY });
}

export type KetQuaGhiTienDoVideo = KetQuaGhiTienDo | { ok: false; ma: "PHIEN_XEM_KHONG_HOP_LE" };

/** Ghi % xem video: kiểm phiên xem (chữ ký, hạn, đúng con/khoá/bài) → kẹp theo trần thời gian → `ghiTienDoBai` (cổng + chỉ tăng + ngưỡng hoàn thành). */
export async function ghiTienDoVideo(db: Db, input: ChuThe & { percent: number; phienXem: string }): Promise<KetQuaGhiTienDoVideo> {
  const ph = docPhienXem(input.phienXem, input.now, input.studentId);
  if (!ph || ph.c !== input.courseId || ph.l !== input.lessonStableId) return { ok: false, ma: "PHIEN_XEM_KHONG_HOP_LE" };
  const khoa = await db.onlCourse.findUnique({ where: { id: input.courseId }, select: { publishedVersionId: true } });
  const bai = khoa?.publishedVersionId
    ? await db.onlLesson.findUnique({ where: { versionId_stableId: { versionId: khoa.publishedVersionId, stableId: input.lessonStableId } }, select: { durationSec: true } })
    : null;
  const tran = tranPhanTram({ pMoTrang: ph.p, tGiayMoTrang: ph.t, now: input.now, thoiLuongGiay: bai?.durationSec ?? null });
  const percent = Math.max(0, Math.min(Math.floor(input.percent), tran));
  return ghiTienDoBai(db, { parentUserId: input.parentUserId, studentId: input.studentId, courseId: input.courseId, lessonStableId: input.lessonStableId, percent, now: input.now });
}

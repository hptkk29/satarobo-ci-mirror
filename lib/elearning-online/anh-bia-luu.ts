import "server-only";
import { randomUUID } from "crypto";
import type { PrismaClient } from "@prisma/client";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { db as dbMacDinh } from "@/lib/db";
import { getPublicUrl, getR2Bucket, getR2Client } from "@/lib/storage/r2-client";
import { ANH_BIA_TOI_DA_BYTE, laKhoaAnhBia, nhanDangAnh, taoKhoaAnhBia, type DatAnhBiaInput } from "./anh-bia";

/**
 * E-LEARNING ONLINE — ẢNH BÌA KHOÁ, phần MÁY CHỦ (tải lên kho công khai, ghi cột, đổi khoá ⇒ URL công khai). Xem phần thuần ở `./anh-bia.ts`.
 * Route `app/api/elearning/online/anh-bia` đã kiểm cờ + phiên + `onl:course:manage` trước khi gọi `xinTaiAnhBia`.
 * Route KHÔNG ghi cột: client nhận khoá rồi lưu qua `datAnhBiaAction` (audit + kiểm khoá thuộc đúng khoá học) — cùng khuôn route tải video.
 */

type Db = PrismaClient;

export type MaTaiAnhBia = "KHOA_KHONG_TON_TAI" | "TEP_QUA_LON" | "TEP_KHONG_PHAI_ANH" | "KHO_LOI";
export type KetQuaTaiAnhBia = { ok: true; key: string; url: string } | { ok: false; ma: MaTaiAnhBia };

/** Ghi tệp lên kho (tách ra để test thay được — không gọi R2 thật trong test). */
export type GuiTep = (o: { key: string; body: Uint8Array; mime: string }) => Promise<void>;
const guiR2: GuiTep = async ({ key, body, mime }) => {
  await getR2Client().send(
    new PutObjectCommand({
      Bucket: getR2Bucket(),
      Key: key,
      Body: body,
      ContentType: mime,
      // Khoá có uuid ⇒ nội dung một khoá không bao giờ đổi (thay ảnh = khoá mới) ⇒ cache dài an toàn.
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );
};

export async function taiAnhBia(
  db: Db,
  input: { courseId: string; bytes: Uint8Array },
  phu: { gui?: GuiTep; uuid?: () => string; url?: (key: string) => string } = {},
): Promise<KetQuaTaiAnhBia> {
  if (input.bytes.byteLength > ANH_BIA_TOI_DA_BYTE) return { ok: false, ma: "TEP_QUA_LON" };
  const mime = nhanDangAnh(input.bytes);
  if (!mime) return { ok: false, ma: "TEP_KHONG_PHAI_ANH" };
  const khoa = await db.onlCourse.findFirst({ where: { id: input.courseId, deletedAt: null }, select: { id: true } });
  if (!khoa) return { ok: false, ma: "KHOA_KHONG_TON_TAI" };
  const key = taoKhoaAnhBia(khoa.id, mime, (phu.uuid ?? randomUUID)());
  try {
    await (phu.gui ?? guiR2)({ key, body: input.bytes, mime });
    return { ok: true, key, url: (phu.url ?? getPublicUrl)(key) };
  } catch (e) {
    console.error("[onl-anh-bia] ghi kho lỗi:", e instanceof Error ? e.message : "không rõ");
    return { ok: false, ma: "KHO_LOI" };
  }
}

export const xinTaiAnhBia = (input: { courseId: string; bytes: Uint8Array }) => taiAnhBia(dbMacDinh, input);

/** Ghi / gỡ cột `coverImageKey`. Schema đã kiểm khoá đúng dạng + thuộc đúng khoá; ở đây kiểm khoá học còn tồn tại. Trả trước/sau cho audit. */
export async function datAnhBia(
  db: Db,
  input: DatAnhBiaInput,
): Promise<{ ok: true; truoc: string | null; sau: string | null } | { ok: false; ma: "KHOA_KHONG_TON_TAI" | "ANH_KHONG_HOP_LE"; thongBao: string }> {
  if (input.coverImageKey !== null && !laKhoaAnhBia(input.coverImageKey, input.courseId)) {
    return { ok: false, ma: "ANH_KHONG_HOP_LE", thongBao: "Ảnh bìa không hợp lệ — hãy tải ảnh lên lại" };
  }
  const cu = await db.onlCourse.findFirst({ where: { id: input.courseId, deletedAt: null }, select: { coverImageKey: true } });
  if (!cu) return { ok: false, ma: "KHOA_KHONG_TON_TAI", thongBao: "Khoá không tồn tại" };
  await db.onlCourse.update({ where: { id: input.courseId }, data: { coverImageKey: input.coverImageKey } });
  return { ok: true, truoc: cu.coverImageKey, sau: input.coverImageKey };
}

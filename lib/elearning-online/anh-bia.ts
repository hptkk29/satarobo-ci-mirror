import { z } from "zod";

/**
 * E-LEARNING ONLINE — ẢNH BÌA (thumbnail) KHOÁ, phần THUẦN (Owner 22/12/2026: «không có chỗ up ảnh thumbnail khoá học»).
 *
 * Ảnh bìa là ẢNH CÔNG KHAI của catalogue (thẻ `/khoa-online`, trang chi tiết) ⇒ nằm ở kho ảnh CÔNG KHAI (`R2_BUCKET_NAME`, CDN), TÁCH khỏi kho riêng
 * chứa video/bài trả phí. Khoá kho do MÁY CHỦ sinh, đúng một dạng: `onl/anh-bia/<courseId>/<uuid>.<jpg|png|webp>` — cột `OnlCourse.coverImageKey`
 * chỉ nhận đúng dạng này và đúng khoá của chính khoá học (không trỏ được sang ảnh của khoá khác, không trỏ ra ngoài vùng).
 * Định dạng nhận theo BYTE ĐẦU TỆP (không tin đuôi tệp / MIME trình duyệt khai); SVG KHÔNG nhận (SEC-H03: SVG phát inline trên CDN chạy được script).
 */
export const TIEN_TO_ANH_BIA = "onl/anh-bia/";
export const ANH_BIA_TOI_DA_BYTE = 5 * 1024 * 1024;
export const DUOI_ANH_BIA = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;
export type MimeAnhBia = keyof typeof DUOI_ANH_BIA;

const RE_KHOA = /^onl\/anh-bia\/([A-Za-z0-9_-]{1,64})\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/;

/** Khoá ảnh bìa hợp lệ (đúng vùng, đúng dạng); có `courseId` thì phải đúng của khoá đó. */
export function laKhoaAnhBia(key: unknown, courseId?: string): key is string {
  if (typeof key !== "string") return false;
  const m = RE_KHOA.exec(key);
  return !!m && (courseId === undefined || m[1] === courseId);
}

export function taoKhoaAnhBia(courseId: string, mime: MimeAnhBia, uuid: string): string {
  const key = `${TIEN_TO_ANH_BIA}${courseId}/${uuid}.${DUOI_ANH_BIA[mime]}`;
  if (!laKhoaAnhBia(key, courseId)) throw new Error("Khoá ảnh bìa sinh ra không hợp lệ");
  return key;
}

/** Nhận dạng ảnh theo chữ ký đầu tệp: JPEG `FF D8 FF`, PNG `89 50 4E 47 0D 0A 1A 0A`, WebP `RIFF????WEBP`. Khác ⇒ `null`. */
export function nhanDangAnh(b: Uint8Array): MimeAnhBia | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (b.length >= 8 && png.every((x, i) => b[i] === x)) return "image/png";
  const ascii = (tu: number, den: number) => String.fromCharCode(...b.subarray(tu, den));
  if (b.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

/** Đặt / gỡ ảnh bìa (`null` = gỡ). Khoá phải đúng dạng VÀ thuộc chính khoá học. */
export const datAnhBiaSchema = z
  .object({ courseId: z.string().min(1).max(64), coverImageKey: z.string().max(200).nullable() })
  .strict()
  .superRefine((v, ctx) => {
    if (v.coverImageKey !== null && !laKhoaAnhBia(v.coverImageKey, v.courseId)) {
      ctx.addIssue({ code: "custom", path: ["coverImageKey"], message: "Ảnh bìa không hợp lệ — hãy tải ảnh lên lại" });
    }
  });
export type DatAnhBiaInput = z.infer<typeof datAnhBiaSchema>;

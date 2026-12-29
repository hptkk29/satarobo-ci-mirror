import "server-only";
import { GetObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getR2Client, r2DaCauHinh } from "@/lib/storage/r2-client";
import { bucketTrangKhoaHopLe, bucketTuSachHopLe, getBucketTrangKhoa, getTuSachBucket } from "./bucket-pdf";
import type { KhoTep } from "./tai";

/**
 * Kho R2 thật cho `xinLinkTai` — bucket RIÊNG `R2_TU_SACH_BUCKET_NAME` (không công khai; xem `bucket-pdf.ts`).
 * Chưa đặt / trùng bucket khác ⇒ `daCauHinh()` = false ⇒ «đang cập nhật» (KHÔNG lùi về bucket công khai).
 * Link ký ép tải về (`attachment`) với tên tệp ASCII an toàn.
 */
export const khoTepR2: KhoTep = {
  daCauHinh: () => bucketTuSachHopLe() && r2DaCauHinh(),
  async tonTai(khoa) {
    try {
      await getR2Client().send(new HeadObjectCommand({ Bucket: getTuSachBucket(), Key: khoa }));
      return true;
    } catch (err) {
      const ma = (err as { $metadata?: { httpStatusCode?: number }; name?: string }).$metadata?.httpStatusCode;
      if (ma === 404 || (err as { name?: string }).name === "NotFound") return false;
      throw err;
    }
  },
  kyLinkTai(khoa, tenTep, ttlGiay) {
    const lenh = new GetObjectCommand({
      Bucket: getTuSachBucket(),
      Key: khoa,
      ResponseContentType: "application/pdf",
      ResponseContentDisposition: `attachment; filename="${tenTep}"`,
    });
    return getSignedUrl(getR2Client(), lenh, { expiresIn: ttlGiay });
  },
};

export type KetQuaAnhTrang =
  | { ok: true; body: ReadableStream<Uint8Array>; doDai: number | null }
  | { ok: false; loai: "CHUA_CAU_HINH" | "KHONG_CO" };

/**
 * ĐỌC ảnh TRANG KHOÁ (khoá `khoaSach.trangKhoa`) từ bucket RIÊNG sẵn có `getBucketTrangKhoa()` bằng credential máy chủ (HF5 §5) — để route stream về cùng origin, không lộ URL nào.
 * Truyền dòng (`transformToWebStream`), không nạp vào RAM. Bucket thiếu/trùng bucket cấm ⇒ `CHUA_CAU_HINH` (KHÔNG lùi về bucket công khai).
 * Khoá chưa có ⇒ `KHONG_CO` (trình đọc giữ trang giả). Lỗi khác ⇒ NÉM (route trả 503).
 */
export async function docAnhTrangKhoa(khoa: string): Promise<KetQuaAnhTrang> {
  if (!bucketTrangKhoaHopLe() || !r2DaCauHinh()) return { ok: false, loai: "CHUA_CAU_HINH" };
  try {
    const r = await getR2Client().send(new GetObjectCommand({ Bucket: getBucketTrangKhoa(), Key: khoa }));
    if (!r.Body) return { ok: false, loai: "KHONG_CO" };
    return { ok: true, body: r.Body.transformToWebStream() as ReadableStream<Uint8Array>, doDai: r.ContentLength ?? null };
  } catch (err) {
    const ma = (err as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
    const ten = (err as { name?: string }).name;
    if (ma === 404 || ten === "NoSuchKey" || ten === "NotFound") return { ok: false, loai: "KHONG_CO" };
    throw err;
  }
}

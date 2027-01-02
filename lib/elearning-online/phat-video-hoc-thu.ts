import "server-only";
import type { PrismaClient } from "@prisma/client";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getR2Client } from "@/lib/storage/r2-client";
import { ElearningStorageConfigError, getElearningBucket } from "@/lib/storage/elearning-storage";
import { capVeHocThu, kiemVeHocThu, type KetQuaCapVeHocThu, type KetQuaKiemVeHocThu } from "./ve-hoc-thu";
import { TTL_LINK_XEM_GIAY } from "./phat-video";

/**
 * E-LEARNING ONLINE — LỚP PHÁT VIDEO HỌC THỬ CÔNG KHAI (web, KHÔNG đăng nhập — Owner 24/12/2026 «Web công khai, Mobile giữ OD06»).
 *
 * Cùng khuôn `kyLinkXemVideo` (vé trả phí) nhưng đi qua lớp quyền CÔNG KHAI `ve-hoc-thu.ts`:
 *  1. `capVeHocThu` — chỉ bài VIDEO · `freePreview` · không ẩn · chương không ẩn · bản đang phát hành · khoá đang bán (bài trả phí ⇒ `KHONG_TIM_THAY`, không lộ tồn tại).
 *  2. `kiemVeHocThu` — đổi vé lấy khoá media, HỎI LẠI điều kiện công khai + bản phát hành; khoá phải nằm trong vùng `online/video/`.
 *  3. Ký URL GET của bucket RIÊNG (`R2_ELEARNING_BUCKET_NAME`), hạn `TTL_LINK_XEM_GIAY` như đường trả phí. Thiếu kho ⇒ `KHO_CHUA_CAU_HINH`, KHÔNG rơi về bucket công khai.
 *
 * Không ghi gì, không đọc phiên, không nhận định danh người xem. Giới hạn tần suất theo IP là việc của lớp HTTP (`cong-khai-http.ts`).
 * ⚠️ Như PA A: URL ký còn hạn thì ai cầm cũng tải được video HỌC THỬ trong hạn đó — Owner chọn có biết (bài học thử vốn công khai).
 */

type Db = PrismaClient;

export type MaPhatVideoHocThu = Extract<KetQuaCapVeHocThu, { ok: false }>["ma"] | Extract<KetQuaKiemVeHocThu, { ok: false }>["ma"] | "KHO_CHUA_CAU_HINH";

export async function kyLinkVideoHocThu(db: Db, input: { slug: string; lessonStableId: string; now: Date }): Promise<{ ok: true; url: string } | { ok: false; ma: MaPhatVideoHocThu }> {
  const ve = await capVeHocThu(db, input);
  if (!ve.ok) return { ok: false, ma: ve.ma };
  const m = await kiemVeHocThu(db, ve.ve, input.now);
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

/** Trang học thử hỏi: bài này PHÁT được không (không ký URL, không cấp vé ra ngoài). Dùng để quyết vẽ trình phát hay giữ trạng thái «chưa phát được». */
export async function baiHocThuPhatDuoc(db: Db, input: { slug: string; lessonStableId: string; now: Date }): Promise<boolean> {
  return (await capVeHocThu(db, input)).ok;
}

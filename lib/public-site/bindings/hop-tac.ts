import "server-only";

/**
 * PS-v3 B1 — binding NỘI DUNG hai trang hợp tác `/nhuong-quyen`, `/nha-dau-tu`. Đọc `SitePageContent` (cơ chế nội dung trang SẴN CÓ; xem `lib/public-site/noi-dung-trang.ts`).
 * Bảng đối chiếu `ROUTES.tsv` ↔ binding: `db.sitePageContent` ✔ (trang public được đọc, WEB-02) · không `lib/page-images` (ảnh hero là ảnh robot/thiết bị trong props).
 * Mục THIẾU hoặc SAI schema/JSON hỏng ⇒ `null` (khối ẩn / trạng thái rỗng trung tính); KHÔNG có chữ dự phòng. Lỗi DB ⇒ NÉM (ISR giữ trang cũ; không cache «rỗng» vì lỗi tạm).
 */
import { db } from "@/lib/db";
import { khoaMucCuaTrang, kiemNoiDungJson, type KhoaTrangNoiDung } from "../noi-dung-trang";

async function docCacMuc(pageKey: KhoaTrangNoiDung): Promise<Record<string, unknown>> {
  const rows = await db.sitePageContent.findMany({ where: { pageKey }, select: { contentKey: true, contentValue: true } });
  const ra: Record<string, unknown> = {};
  for (const khoa of khoaMucCuaTrang(pageKey)) {
    const dong = rows.find((r) => r.contentKey === khoa);
    if (!dong || !dong.contentValue.trim()) {
      ra[khoa] = null;
      continue;
    }
    const kq = kiemNoiDungJson(pageKey, khoa, dong.contentValue);
    ra[khoa] = kq.ok ? kq.value : null;
  }
  return ra;
}

export const docNhuongQuyen = () => docCacMuc("nhuong-quyen");
export const docNhaDauTu = () => docCacMuc("nha-dau-tu");

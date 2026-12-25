// Nhận biết tệp album lớp là ẢNH hay VIDEO — một chỗ duy nhất.
//
// Vì sao theo ĐUÔI TỆP mà không thêm cột: `ClassSessionMedia` là bảng đang có dữ liệu
// prod và chưa có cột loại; mọi dòng cũ đều là ảnh. Đuôi tệp do kho tải lên (presign
// theo `UPLOAD_CONFIG.video`) cấp nên không do người dùng tự khai. Hàng chờ duyệt kiểu
// mới (`MediaAsset.type`) đã có VIDEO sẵn — chỗ tạo dòng song sinh dùng đúng hàm này.
//
// URL có thể mang query (`?X-Amz-...` khi ký hạn) nên cắt query/hash trước khi xét đuôi.

export const DUOI_VIDEO = [".mp4", ".webm", ".mov"] as const;

/** Trần mỗi video đăng qua album lớp (byte). Thấp hơn trần 500MB của kho chung. */
export const VIDEO_BUOI_MAX_BYTES = 100 * 1024 * 1024;
/** Tối đa số video trong MỘT lượt đăng. */
export const VIDEO_MOI_LO_MAX = 3;

export function laVideoUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const sach = url.split("#")[0]!.split("?")[0]!.toLowerCase();
  return DUOI_VIDEO.some((d) => sach.endsWith(d));
}

export function laVideoFile(f: { name: string; type: string }): boolean {
  if (f.type.startsWith("video/")) return true;
  return laVideoUrl(f.name);
}

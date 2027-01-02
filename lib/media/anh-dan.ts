// lib/media/anh-dan.ts — lấy ẢNH từ bộ nhớ tạm (giáo viên copy ảnh rồi dán vào hộp "Đăng ảnh lớp", 02/01/2027).
//
// Ảnh dán từ Zalo/ảnh chụp màn hình luôn tên "image.png" — đặt lại tên để thông báo "không tải được tệp nào" chỉ đúng tấm.

const duoi = (type: string): string => (type.split("/")[1] ?? "png").replace("jpeg", "jpg").replace(/\+.*$/, "");

function datTen(anh: Blob, i: number, now: number): File {
  return new File([anh], `anh-dan-${now}-${i + 1}.${duoi(anh.type)}`, { type: anh.type });
}

/** Ctrl+V. Ưu tiên `files` (copy nhiều tệp từ thư mục vào đủ cả); tệp có tên thật thì giữ tên. */
export function anhTuSuKienDan(data: Pick<DataTransfer, "files"> | null, now: number = Date.now()): File[] {
  return [...(data?.files ?? [])]
    .filter((f) => f.type.startsWith("image/") || f.type.startsWith("video/"))
    .map((f, i) => (/^image\.\w+$/i.test(f.name) || !f.name ? datTen(f, i, now) : f));
}

/** Nút "Dán ảnh". Ném khi trình duyệt không hỗ trợ hoặc người dùng không cho phép. */
export async function anhTuClipboard(now: number = Date.now()): Promise<File[]> {
  const muc = await navigator.clipboard.read();
  const blobs = await Promise.all(
    muc.flatMap((m) => {
      const loai = m.types.find((t) => t.startsWith("image/"));
      return loai ? [m.getType(loai)] : [];
    }),
  );
  return blobs.map((b, i) => datTen(b, i, now));
}

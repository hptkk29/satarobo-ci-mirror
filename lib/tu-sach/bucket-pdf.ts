/**
 * BUCKET RIÊNG cho PDF của Tủ sách (08/11/2026, chủ dự án chọn «tách PDF sang bucket riêng tư»).
 *
 * Vì sao: bucket `R2_BUCKET_NAME` mở công khai CẢ BUCKET (custom domain / r2.dev) nên mọi object tải được vô danh —
 * đo trên test: `…/tu-sach/ebook/2/sach.pdf` trả 200 không cần đăng nhập. «Thư mục riêng tư» trong bucket công khai không tồn tại,
 * nên link ký 5 phút chỉ là MỘT cách tải, không phải cách DUY NHẤT. PDF phải nằm ở bucket không công khai, và getter NÉM chứ không lùi
 * về bucket chung: một đường «tạm dùng bucket công khai» chạy đúng lúc thử rồi rò trên prod.
 *
 * Khuôn: `lib/bao-luu/kho-tep.ts`. Phần này THUẦN (không import R2) để test không cần mạng.
 */
export class TuSachKhoConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TuSachKhoConfigError";
  }
}

const BUCKET_KHAC: readonly (readonly [string, string])[] = [
  ["R2_BUCKET_NAME", "bucket CÔNG KHAI — PDF sẽ tải được vô danh"],
  ["R2_CHAT_BUCKET_NAME", "bucket ảnh chat"],
  ["R2_ELEARNING_BUCKET_NAME", "bucket đào tạo nội bộ"],
  ["R2_INVOICE_BUCKET_NAME", "bucket hoá đơn điện tử"],
  ["R2_BAOLUU_BUCKET_NAME", "bucket tệp bảo lưu"],
];

/** Tên bucket PDF Tủ sách. NÉM `TuSachKhoConfigError` khi thiếu hoặc trùng bucket của module khác. */
export function getTuSachBucket(env: Readonly<Record<string, string | undefined>> = process.env): string {
  const bucket = (env.R2_TU_SACH_BUCKET_NAME ?? "").trim();
  if (!bucket) throw new TuSachKhoConfigError("R2_TU_SACH_BUCKET_NAME chưa đặt — kho PDF Tủ sách chưa cấu hình");
  for (const [ten, nhan] of BUCKET_KHAC) {
    const khac = (env[ten] ?? "").trim();
    if (khac && khac === bucket) throw new TuSachKhoConfigError(`R2_TU_SACH_BUCKET_NAME trùng ${ten} — ${nhan}. Phải là bucket riêng, KHÔNG công khai.`);
  }
  return bucket;
}

/** Hỏi trước khi làm gì — KHÔNG ném. */
export function bucketTuSachHopLe(env: Readonly<Record<string, string | undefined>> = process.env): boolean {
  try {
    getTuSachBucket(env);
    return true;
  } catch {
    return false;
  }
}

/**
 * BUCKET cho ảnh TRANG KHOÁ ebook (HF5 §5, sửa HF6 02/12/2026). Owner CẤM tạo bucket mới VÀ CẤM dùng bucket hoá đơn ⇒ chỉ dùng một
 * bucket RIÊNG (không công khai) SẴN CÓ và thuộc loại phù hợp, tách bằng tiền tố `tu-sach-khoa/` (`khoaSach.trangKhoa`).
 * Tên đặt qua `R2_TU_SACH_KHOA_BUCKET_NAME` (operator chọn theo runbook). Từ chối (NÉM):
 *  - thiếu/rỗng;
 *  - trùng `R2_BUCKET_NAME`: bucket CÔNG KHAI cả bucket — chính là lỗ đang vá;
 *  - trùng `R2_CHAT_BUCKET_NAME`: TEST và PROD dùng CHUNG bucket chat ⇒ ảnh của TEST rơi vào bucket PROD;
 *  - trùng `R2_BAOLUU_BUCKET_NAME`: đơn bảo lưu mang tình trạng sức khoẻ trẻ em — không thêm luồng đọc nào vào đó;
 *  - trùng `R2_INVOICE_BUCKET_NAME`: Owner cấm — bucket hoá đơn mang MST/địa chỉ/email khách, luật giữ/xoá của kế toán.
 * Được: bucket PDF Tủ sách (`R2_TU_SACH_BUCKET_NAME`, bucket riêng của chính module này) hoặc bucket đào tạo — chỉ khi bucket CÓ THẬT
 * (mã không kiểm được; operator đo trên dashboard). Khoá ảnh do máy chủ dựng từ số sách/trang đã kiểm, không đọc được khoá ngoài `tu-sach-khoa/`.
 */
const BUCKET_CAM_TRANG_KHOA: readonly (readonly [string, string])[] = [
  ["R2_BUCKET_NAME", "bucket CÔNG KHAI — ảnh trang khoá sẽ tải được vô danh"],
  ["R2_CHAT_BUCKET_NAME", "bucket chat dùng chung TEST/PROD"],
  ["R2_BAOLUU_BUCKET_NAME", "bucket bảo lưu (dữ liệu sức khoẻ trẻ em)"],
  ["R2_INVOICE_BUCKET_NAME", "bucket hoá đơn điện tử (Owner cấm dùng cho ebook)"],
];

export function getBucketTrangKhoa(env: Readonly<Record<string, string | undefined>> = process.env): string {
  const bucket = (env.R2_TU_SACH_KHOA_BUCKET_NAME ?? "").trim();
  if (!bucket) throw new TuSachKhoConfigError("R2_TU_SACH_KHOA_BUCKET_NAME chưa đặt — chưa chọn bucket riêng cho ảnh trang khoá");
  for (const [ten, nhan] of BUCKET_CAM_TRANG_KHOA) {
    const khac = (env[ten] ?? "").trim();
    if (khac && khac === bucket) throw new TuSachKhoConfigError(`R2_TU_SACH_KHOA_BUCKET_NAME trùng ${ten} — ${nhan}.`);
  }
  return bucket;
}

/** Hỏi trước khi làm gì — KHÔNG ném. */
export function bucketTrangKhoaHopLe(env: Readonly<Record<string, string | undefined>> = process.env): boolean {
  try {
    getBucketTrangKhoa(env);
    return true;
  } catch {
    return false;
  }
}

/**
 * CÔNG TẮC (HF5 §5): `TU_SACH_TRANG_KHOA_RIENG=true` ⇒ ảnh TRANG KHOÁ đọc từ bucket riêng (`getBucketTrangKhoa`) qua proxy của app
 * (không 302 tới URL công khai). Mặc định TẮT = hành vi cũ (302 tới bucket công khai). Chỉ bật SAU KHI operator đã chép ảnh trang khoá
 * (`scripts/tu-sach/chuyen-trang-khoa-r2.ts`); bật trước thì trình đọc mất ảnh trang khoá mà không an toàn hơn chút nào
 * (bản công khai vẫn còn). Bật mà bucket thiếu/sai ⇒ route trả 503, KHÔNG lùi về bucket công khai.
 */
export function trangKhoaRiengBat(env: Readonly<Record<string, string | undefined>> = process.env): boolean {
  return (env.TU_SACH_TRANG_KHOA_RIENG ?? "").trim() === "true";
}

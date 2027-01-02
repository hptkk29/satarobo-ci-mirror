/**
 * Bốn ảnh gốc CHƯA RÕ NGUỒN (báo cáo nghiệm thu PUBLIC-MEDIA-AUDIT-0412 mục 11). Owner 05/12:
 *  - «không dùng làm nội dung được phê duyệt» ⇒ Admin KHÔNG cho đưa ảnh gốc này trở lại trang (actions*.ts);
 *  - «không chỉ chặn trong Admin trong khi trang công khai vẫn hiển thị ảnh mặc định» ⇒ `PubAnh` và `Anh` (khoá học) vẽ ô giữ chỗ
 *    TRUNG TÍNH thay cho ảnh gốc ở MỌI chỗ (V3 lẫn khung V2 dự phòng) khi chỗ đó chưa có ảnh đã duyệt do admin xuất bản.
 * Tệp gốc + dữ liệu + lịch sử + AuditLog giữ nguyên cho kiểm toán (không xoá).
 */
export const ANH_NGHI_CHUA_DUYET: ReadonlySet<string> = new Set([
  "f71e84fb731737f008e409125c96e7d5",
  "0e5b07ed475d8ff299cd1364c7d6c4f6",
  "13da897c33250d37f7f5ee9047ef2b1b",
  "c677879211312a5ef81bc9af29c69e92",
]);

/**
 * Ô giữ chỗ: nói đúng là CHƯA CÓ ẢNH — không phải ảnh cơ sở / học sinh / sự kiện. SVG tĩnh (không qua `/_next/image` ⇒ `unoptimized`),
 * tỉ lệ 3:2, nội dung ở giữa nên khung vuông hay ngang (object-fit: cover) đều thấy đủ biểu tượng + chữ.
 */
export const ANH_GIU_CHO = { src: "/images/anh-dang-cap-nhat.svg", alt: "Ảnh đang được cập nhật" } as const;

/**
 * KHO KIỂM TOÁN (Owner 05/12 «Security Closure» mục A): tệp gốc của bốn ảnh nghi đã RỜI `public/` (URL trực tiếp `/pub/<mã>.webp`,
 * `/images/khoa-hoc/<mã>.webp` và `/_next/image` đều 404) và ra khỏi ảnh chụp gửi gương CI công khai. Bản gốc byte-y-hệt nằm trong DB:
 * `SitePageContent` pageKey `KIEM_TOAN_ANH_NGHI_PAGE_KEY`, contentKey = mã, ghi bởi `scripts/pub-anh/luu-anh-nghi-kiem-toan.sh`
 * (chạy TRƯỚC bản phát hành gỡ tệp). Chỉ admin phiên còn sống có `site-content:view` xem được qua `/api/pub-anh/kiem-toan/<mã>`.
 * pageKey cố ý KHÔNG bắt đầu bằng `pub-anh` ⇒ không trình đọc/dọn ảnh public nào quét tới.
 */
export const KIEM_TOAN_ANH_NGHI_PAGE_KEY = "kiem-toan-anh-nghi";
export const TIEN_TO_KIEM_TOAN = "/api/pub-anh/kiem-toan/";

export function urlKiemToan(ma: string): string {
  return `${TIEN_TO_KIEM_TOAN}${ma}`;
}

/** Dấu vân tay bản gốc (đo trên tệp repo trước khi gỡ, blob = `git rev-parse <commit>:<đường dẫn>`). Kho kiểm toán phải khớp sha256 + số byte. */
export const BAN_GOC_ANH_NGHI: Readonly<Record<string, { sha256: string; byte: number; w: number; h: number; blob: string; duongDan: readonly string[] }>> = {
  f71e84fb731737f008e409125c96e7d5: {
    sha256: "55a6d482c345f16d9247887ec939e45af24ecf3b234148b8b98cd3624abe567e",
    byte: 228484, w: 1400, h: 933, blob: "10255fc3e6de82f31d1c56ce0037179662b3fc13",
    duongDan: ["public/pub/f71e84fb731737f008e409125c96e7d5.webp", "public/images/khoa-hoc/f71e84fb731737f008e409125c96e7d5.webp"],
  },
  "0e5b07ed475d8ff299cd1364c7d6c4f6": {
    sha256: "3181e39dd5efe65af5ea5fb1e67002891b8b8017cb36f41a28401c023e00828a",
    byte: 70626, w: 1400, h: 1189, blob: "94f0b5a3e38dde93ef1b46d608ac8e65cd1742f8",
    duongDan: ["public/pub/0e5b07ed475d8ff299cd1364c7d6c4f6.webp"],
  },
  "13da897c33250d37f7f5ee9047ef2b1b": {
    sha256: "2ba8c5674373027d8c3a12e46068de2fc70d5e2789345379e43d0d8a17186e89",
    byte: 80918, w: 1400, h: 933, blob: "03020fedb8006dab44ac9642826235d090ea6abd",
    duongDan: ["public/pub/13da897c33250d37f7f5ee9047ef2b1b.webp", "public/images/khoa-hoc/13da897c33250d37f7f5ee9047ef2b1b.webp"],
  },
  c677879211312a5ef81bc9af29c69e92: {
    sha256: "611a9cca8b904ad6134758e2c9f12a1c84b6f89ca0c868c492ce3b8a9f1c014f",
    byte: 121798, w: 1400, h: 936, blob: "9911def1c21bf1a957327a4cdc7c453ebdacb0af",
    duongDan: ["public/pub/c677879211312a5ef81bc9af29c69e92.webp"],
  },
};

export type BanGocKiemToan = { mime: "image/webp"; b64: string; luc: string };

/** Đọc HÌNH DẠNG một dòng kho kiểm toán (không băm ở đây — tệp này cũng vào bundle trình duyệt). Route kiểm toán so sha256 + số byte. */
export function phanTichBanGoc(raw: string): BanGocKiemToan | null {
  try {
    const o = JSON.parse(raw) as Partial<BanGocKiemToan>;
    if (o.mime !== "image/webp" || typeof o.b64 !== "string" || !o.b64 || typeof o.luc !== "string") return null;
    return { mime: o.mime, b64: o.b64, luc: o.luc };
  } catch {
    return null;
  }
}

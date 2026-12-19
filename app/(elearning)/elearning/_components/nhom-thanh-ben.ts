// Nhóm mục của THANH BÊN QUẢN TRỊ theo thiết kế `03-quan-tri/QtKhoaHoc.html` (`.side`): một thanh bên duy nhất, các mục chia nhóm có nhãn nhỏ
// ("Khoá nội bộ · nhân viên" · "Ngân hàng" · "Chấm bài" · "Báo cáo" · "Cài đặt") — KHÔNG còn bộ chuyển "khu làm việc".
//
// HÀM THUẦN, chỉ SẮP XẾP lại các mục mà `menuElearning` đã lọc theo quyền: không thêm mục nào người này không thấy, không đổi `href`. Quyền vẫn là
// `can()` ở layout/trang (menu chỉ quyết định VẼ lối vào nào). Mục thiết kế có mà ta chưa có route ("Khoá online · học viên", "Xem video và cờ" nếu chưa
// có màn) KHÔNG được vẽ (luật 12).
import type { BieuTuong, KhuMenu } from "./menu";

export type MucThanhBen = { href: string; nhan: string; bieuTuong: BieuTuong };
export type NhomThanhBen = { nhan: string | null; muc: MucThanhBen[] };

/** Tên nhóm theo Figma 05/12 (283:110898 «Sidebar Admin ERP»), theo thứ tự hiển thị. Giao diện in HOA; dữ liệu giữ chữ thường. `null` = mục đứng riêng (không còn dùng). */
export const THU_TU_NHOM: readonly (string | null)[] = ["Đào tạo nội bộ", "Khoá online", "Nội dung & đánh giá", "Chấm bài", "Kết quả", "Hệ thống"];

/** Nhóm rơi về khi có mục mới chưa khai ở đây — hiện ở CUỐI thanh để không lọt mất lối vào (lưới `nhom-thanh-ben.test.ts` đòi khai đủ). */
export const NHOM_KHAC = "Khác";

/**
 * href → [nhóm, nhãn theo thiết kế, thứ tự trong nhóm]. Nhãn `null` = giữ nhãn của menu (vd. "Báo cáo đội" của quản lý cơ sở).
 * Mục ta có route mà Figma không vẽ (Lượt giao · Yêu cầu đào tạo · Theo phòng ban · Kết quả thi · Hiệu quả đào tạo · Mức gắn đánh giá) GIỮ lại ở nhóm gần nhất — không xoá lối vào.
 * Mục Figma có mà ta chưa có route («Thống kê & doanh thu», «Học liệu & video», «Hướng dẫn quản trị» trong thanh bên) KHÔNG vẽ (luật 12: không dựng link chết).
 */
const BANG: Readonly<Record<string, readonly [string | null, string | null, number]>> = {
  "/elearning/dao-tao": ["Đào tạo nội bộ", "Tổng quan", 0],
  "/elearning/chuong-trinh": ["Đào tạo nội bộ", "Chương trình", 1],
  "/elearning/soan-khoa": ["Đào tạo nội bộ", "Khoá nội bộ", 2],
  "/elearning/giao-bai": ["Đào tạo nội bộ", "Giao khoá", 3],
  "/elearning/luot-giao": ["Đào tạo nội bộ", "Lượt giao", 4],
  "/elearning/yeu-cau": ["Đào tạo nội bộ", "Yêu cầu đào tạo", 5],
  // Thiết kế (QtNguoiHoc) đặt đường dẫn "Quản trị / Khoá nội bộ / Người học" ⇒ nằm cùng nhóm đào tạo nội bộ, trước Ma trận (Figma 283:110898).
  "/elearning/nguoi-hoc": ["Đào tạo nội bộ", "Người học", 6],
  "/elearning/ma-tran": ["Đào tạo nội bộ", "Ma trận đào tạo", 7],
  "/elearning/online": ["Khoá online", "Khoá online", 0],
  "/elearning/online/danh-muc": ["Khoá online", "Danh mục", 1],
  "/elearning/kho-cau-hoi": ["Nội dung & đánh giá", "Ngân hàng câu hỏi", 0],
  "/elearning/de-thi": ["Nội dung & đánh giá", "Đề thi", 1],
  "/elearning/khung-cham": ["Nội dung & đánh giá", "Khung chấm", 2],
  "/elearning/cham-bai-tap": ["Chấm bài", "Bài tập và sản phẩm", 0],
  "/elearning/cham-bai": ["Chấm bài", "Bài thi tự luận", 1],
  "/elearning/chung-nhan": ["Kết quả", "Chứng nhận", 0],
  "/elearning/bao-cao": ["Kết quả", null, 1],
  "/elearning/bao-cao-r4": ["Kết quả", "Theo phòng ban", 2],
  "/elearning/bao-cao-r5": ["Kết quả", "Kết quả thi", 3],
  "/elearning/bao-cao-r7": ["Kết quả", "Hiệu quả đào tạo", 4],
  "/elearning/tu-dong-hoa": ["Hệ thống", "Tự động hoá", 0],
  "/elearning/muc-danh-gia": ["Hệ thống", "Mức gắn đánh giá", 1],
};

/** Các href đã có chỗ trong thanh bên — lưới test đối chiếu với MỌI mục của khu quản trị. */
export const HREF_DA_KHAI: readonly string[] = Object.keys(BANG);

/** Gom các khu QUẢN TRỊ (mọi khu trừ "Học tập") thành nhóm theo thiết kế. Nhóm rỗng không xuất hiện; không trùng `href`. */
export function nhomThanhBen(khuQuanTri: readonly KhuMenu[]): NhomThanhBen[] {
  const gap = new Map<string, { thuTu: number; muc: MucThanhBen }[]>();
  const daCo = new Set<string>();
  for (const k of khuQuanTri) {
    for (const m of k.muc) {
      if (daCo.has(m.href)) continue;
      daCo.add(m.href);
      const b = BANG[m.href];
      const nhom = b ? b[0] : NHOM_KHAC;
      const khoa = nhom ?? "";
      const ds = gap.get(khoa) ?? [];
      // `/elearning/bao-cao` có HAI nhãn theo quyền: người xem toàn hệ = "Tuân thủ hạn chót" (thiết kế); quản lý cơ sở giữ "Báo cáo đội".
      const nhan = m.href === "/elearning/bao-cao" && m.nhan === "Tổng quan báo cáo" ? "Tuân thủ hạn chót" : (b?.[1] ?? m.nhan);
      ds.push({ thuTu: b ? b[2] : 99, muc: { href: m.href, nhan, bieuTuong: m.bieuTuong } });
      gap.set(khoa, ds);
    }
  }
  const ra: NhomThanhBen[] = [];
  for (const nhan of [...THU_TU_NHOM, NHOM_KHAC]) {
    const ds = gap.get(nhan ?? "");
    if (!ds || ds.length === 0) continue;
    ra.push({ nhan, muc: ds.sort((a, b) => a.thuTu - b.thuTu).map((x) => x.muc) });
  }
  return ra;
}

/** Nhóm + nhãn của mục đang mở — cho đường dẫn "Quản trị / Khoá nội bộ · nhân viên / Khoá học". `null` nếu mục không thuộc thanh bên. */
export function viTriTrongThanhBen(nhom: readonly NhomThanhBen[], href: string): { nhom: string | null; nhan: string } | null {
  for (const g of nhom) {
    const m = g.muc.find((x) => x.href === href);
    if (m) return { nhom: g.nhan, nhan: m.nhan };
  }
  return null;
}

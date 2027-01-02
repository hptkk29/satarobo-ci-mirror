import type { ReactNode } from "react";
import { LINH_VAT_XAC_THUC } from "@/lib/pub-anh/vi-tri-khoa";
import { KhungXacThucV3, type ChuCotAnh } from "./khung-xac-thuc-v3";

/**
 * Thân V3 của các trang xác thực — `page.tsx` của route gọi khi `daChuyenV3(<khoá>, danhSachRouteV3())`.
 * Chỉ dựng KHUNG + chữ cột ảnh; biểu mẫu (client, giữ nguyên Server Action / signIn) do trang đưa vào qua `children` với `bienThe="v3"`.
 * Chữ cột ảnh lấy từ Figma SRD·07; những chỗ Figma nói điều luồng thật không có (tự đăng ký, ưu đãi) được thay bằng câu V2 tương ứng.
 */
const COT_CONG: ChuCotAnh = {
  nho: "Cổng phụ huynh & học viên",
  tieuDe: "Mọi điều về hành trình Robotics của con ở một nơi",
  moTa: "Một tài khoản cho cả gia đình – xem lịch học, nhận xét của giáo viên và kết quả thi đấu.",
  diemLoi: true,
  linhVat: LINH_VAT_XAC_THUC.dangNhap,
};

/** Tài khoản PH Đợt 1 (Figma 366:102578). */
const COT_KICH_HOAT: ChuCotAnh = {
  nho: "Kích hoạt tài khoản",
  tieuDe: "Mọi cột mốc của con, ở một nơi",
  moTa: "Trung tâm đã tạo sẵn tài khoản khi con nhập học. Kích hoạt một lần là dùng được ngay.",
  diemLoi: true,
  linhVat: LINH_VAT_XAC_THUC.kichHoat,
};

/**
 * `/kich-hoat?dang-ky=1` (Figma 366:102209). Figma viết «đặt lịch học thử … ưu đãi dành cho gia đình»: luồng thật không hứa ưu đãi nào
 * (không tự tạo cam kết kinh doanh) ⇒ thay bằng câu đúng với `CHU_DANG_KY.moTa` (đăng ký được cả khi con chưa học tại trung tâm).
 */
const COT_DANG_KY: ChuCotAnh = {
  nho: "Đăng ký phụ huynh",
  tieuDe: "Đồng hành cùng con từ buổi học đầu tiên",
  moTa: "Một tài khoản cho cả gia đình, kể cả khi con chưa học tại Sata Robo.",
  diemLoi: true,
  linhVat: LINH_VAT_XAC_THUC.dangKy,
};

/** `/quen-mat-khau` (Figma 366:102937). */
const COT_QUEN_MAT_KHAU: ChuCotAnh = {
  nho: "Đặt lại mật khẩu",
  tieuDe: "Lấy lại tài khoản trong một phút",
  moTa: "Mã xác minh gửi qua Zalo hoặc email và chỉ dùng được một lần.",
  diemLoi: true,
  linhVat: LINH_VAT_XAC_THUC.quenMatKhau,
};

/** `/doi-mat-khau` của phụ huynh (Figma 385:102600 «Lần đầu đặt mật khẩu riêng»). */
const COT_DOI_MAT_KHAU: ChuCotAnh = {
  nho: "Đăng nhập lần đầu",
  tieuDe: "Tài khoản trung tâm cấp cho ba mẹ",
  moTa: "Đăng nhập bằng mật khẩu trung tâm gửi, rồi đặt mật khẩu của riêng mình.",
  diemLoi: true,
  linhVat: LINH_VAT_XAC_THUC.doiMatKhau,
};

/** `/portal/hoan-tat-ho-so` — phụ huynh vào bằng Google lần đầu (Figma 366:102045). */
const COT_GOOGLE: ChuCotAnh = {
  nho: "Đăng nhập bằng Google",
  tieuDe: "Một chạm là vào với Google",
  moTa: "Không cần nhớ thêm mật khẩu. Xác minh số điện thoại để thấy lịch học của con.",
  diemLoi: true,
  linhVat: LINH_VAT_XAC_THUC.dangNhap,
};

const COT_DISC: ChuCotAnh = {
  nho: "Khám phá DISC",
  tieuDe: "Kết quả của cả nhà đang chờ bạn",
  moTa: "Nhập số điện thoại và mã nhận bài để xem kết quả của gia đình.",
};

/** `/login` — tiêu đề nằm ở server để lưới [BC-03] / smoke thấy heading ngay cả khi biểu mẫu chưa hydrate (như V2). */
export function DangNhapV3({ children }: { children: ReactNode }) {
  return (
    <KhungXacThucV3 cot={COT_CONG}>
      <h1 id="login-title" className="pub-xt-h1 pub-t-d2">
        Đăng nhập
      </h1>
      <p className="pub-xt-mo-ta pub-t-body">Đăng nhập để xem lịch học, bài tập và tiến độ của con.</p>
      {children}
    </KhungXacThucV3>
  );
}

/** `/kich-hoat` (không `?disc=1`): thanh bước + biểu mẫu do trang đưa vào. `dangKy` = nhánh `?dang-ky=1` (cờ PH tự đăng ký BẬT) ⇒ chữ cột riêng. */
export function KichHoatV3({ children, dangKy = false }: { children: ReactNode; dangKy?: boolean }) {
  return <KhungXacThucV3 cot={dangKy ? COT_DANG_KY : COT_KICH_HOAT}>{children}</KhungXacThucV3>;
}

/** `/kich-hoat?disc=1`. */
export function NhanDiscV3({ children }: { children: ReactNode }) {
  return <KhungXacThucV3 cot={COT_DISC}>{children}</KhungXacThucV3>;
}

/** `/quen-mat-khau`. */
export function QuenMatKhauV3({ children }: { children: ReactNode }) {
  return <KhungXacThucV3 cot={COT_QUEN_MAT_KHAU}>{children}</KhungXacThucV3>;
}

/** `/portal/hoan-tat-ho-so`. */
export function HoanTatHoSoV3({ children }: { children: ReactNode }) {
  return <KhungXacThucV3 cot={COT_GOOGLE}>{children}</KhungXacThucV3>;
}

/** `/doi-mat-khau` — CHỈ nhánh phụ huynh (nhân sự giữ khung V2). Tiêu đề do biểu mẫu dựng (thanh bước nằm trên tiêu đề như Figma). */
export function DoiMatKhauV3({ children }: { children: ReactNode }) {
  return <KhungXacThucV3 cot={COT_DOI_MAT_KHAU}>{children}</KhungXacThucV3>;
}

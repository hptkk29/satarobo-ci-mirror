import type { ReactNode } from "react";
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
};

const COT_KICH_HOAT: ChuCotAnh = {
  nho: "Kích hoạt tài khoản",
  tieuDe: "Đồng hành cùng con từ buổi học đầu tiên",
  moTa: "Kích hoạt tài khoản phụ huynh do trung tâm cấp để xem lịch học và nhận xét sau mỗi buổi.",
  diemLoi: true,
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

/** `/kich-hoat` (không `?disc=1`): thanh bước + biểu mẫu do trang đưa vào. */
export function KichHoatV3({ children }: { children: ReactNode }) {
  return <KhungXacThucV3 cot={COT_KICH_HOAT}>{children}</KhungXacThucV3>;
}

/** `/kich-hoat?disc=1`. */
export function NhanDiscV3({ children }: { children: ReactNode }) {
  return <KhungXacThucV3 cot={COT_DISC}>{children}</KhungXacThucV3>;
}

/** `/quen-mat-khau`. */
export function QuenMatKhauV3({ children }: { children: ReactNode }) {
  return <KhungXacThucV3 cot={COT_CONG}>{children}</KhungXacThucV3>;
}

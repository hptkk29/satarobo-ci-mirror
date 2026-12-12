/**
 * Khối «Popup đăng ký» của trang chủ (không vẽ gì cho tới khi khách bấm lời mời học thử / «Lắp thử»): chỉ gắn đảo `PopupDangKy`.
 * Giờ gọi lại lấy từ binding `trang-chu.co-so` (lib/locations) để lời cảm ơn không gõ cứng giờ mở cửa.
 */
import type { DuLieuLienHeDto } from "@/lib/public-site/bindings/trang-chu";
import { PopupDangKy } from "../../../ui/popup-dang-ky";

export type PopupProps = {
  hocThu: { tieuDe: string; moTa: string };
  lapThu: { tieuDe: string; moTaMau: string };
  thanhCong: { tieuDe: string; /** `{gio}` được thay bằng giờ làm việc thật. */ moTaMau: string; nhanDong: string };
  nhanGui: string;
};

export function Popup({ props, data }: { props: PopupProps; data: Readonly<Record<string, unknown>> }) {
  const lienHe = data["trang-chu.co-so"] as DuLieuLienHeDto | undefined;
  const moTa = props.thanhCong.moTaMau.replace("{gio}", lienHe?.gio ?? "").replace(" ()", "");
  return <PopupDangKy hocThu={props.hocThu} lapThu={props.lapThu} thanhCong={{ tieuDe: props.thanhCong.tieuDe, moTa, nhanDong: props.thanhCong.nhanDong }} nhanGui={props.nhanGui} />;
}

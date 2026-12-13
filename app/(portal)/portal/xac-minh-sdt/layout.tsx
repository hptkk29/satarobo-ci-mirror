import { chanKhiOCheDoHocSinh } from "@/lib/portal/session";

// CỔNG CHẾ ĐỘ HỌC SINH: «Xác minh SĐT để nhận quà» là việc của BA MẸ (đổi liên hệ tài khoản). Con đang ở Cổng học sinh mà vào đây thì bị đá về
// /portal/hoc-sinh. Lưới canh đủ segment: components/portal/hv-che-do-phu-huynh.test.ts. (Trang + action còn tự chặn thêm bằng dangOCheDoHocSinh.)
export default async function ChanCheDoHocSinhLayout({ children }: { children: React.ReactNode }) {
  await chanKhiOCheDoHocSinh();
  return children;
}

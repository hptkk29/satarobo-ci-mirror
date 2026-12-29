import { chanKhiOCheDoHocSinh } from "@/lib/portal/session";

// CỔNG CHẾ ĐỘ HỌC SINH: «Hồ sơ gia đình» (onboarding bước 2) là của BA MẸ. Con đang ở Cổng học sinh mà vào đây thì bị đá về /portal/hoc-sinh.
// Lưới canh đủ segment: components/portal/hv-che-do-phu-huynh.test.ts. Action tự gác lần nữa bằng `dangOCheDoHocSinh()` (Server Action là endpoint riêng).
export default async function ChanCheDoHocSinhLayout({ children }: { children: React.ReactNode }) {
  await chanKhiOCheDoHocSinh();
  return children;
}

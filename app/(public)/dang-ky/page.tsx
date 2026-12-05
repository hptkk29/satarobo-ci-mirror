import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DungTrang } from "@/components/public/v3/dung-trang";
import { trangDangKy } from "@/components/public/v3/trang/tai-khoan";
import { danhSachRouteV3 } from "@/lib/flags";
import { daChuyenV3 } from "@/lib/public-site/cutover";
import "@/app/(public)/pub-design/pub3-token.css";

// /dang-ky — ROUTE MỚI, trang GIẢI THÍCH (không biểu mẫu, không dữ liệu): tài khoản phụ huynh do trung tâm cấp, kích hoạt ở /kich-hoat. Cờ route `dang-ky` TẮT ⇒ 404.
export const revalidate = 300;

export const metadata: Metadata = {
  title: "Đăng ký phụ huynh | Sata Robo",
  description: "Cách có tài khoản phụ huynh Sata Robo: trung tâm tạo tài khoản, ba mẹ kích hoạt rồi đăng nhập.",
  robots: { index: false, follow: true },
};

export default async function Page() {
  if (!daChuyenV3("dang-ky", danhSachRouteV3())) notFound();
  return <DungTrang trang={trangDangKy} nap={{}} />;
}

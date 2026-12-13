import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { isPhTuDangKyEnabled } from "@/lib/flags";
import { DUONG_KHO_QUA } from "@/lib/parents/cap-tai-khoan-thong-bao";
import { FormTaoTaiKhoanGiaDinh } from "@/components/public/goc-gia-dinh/v2/form-tao-tai-khoan";

// Cờ đọc lúc CHẠY (layout khu này đã động). Trang công khai, không chứa dữ liệu của ai, nhưng không có lý do để lập chỉ mục.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tạo tài khoản gia đình | Sata Robo",
  robots: { index: false, follow: false },
};

export default async function TaoTaiKhoanGiaDinhPage() {
  if (!isPhTuDangKyEnabled()) notFound();
  // Đã đăng nhập ⇒ KHÔNG hiện form (đã có tài khoản; cũng không để người đang đăng nhập gõ số của người khác). Lỗi đọc phiên ⇒ coi như chưa đăng nhập.
  const phien = await auth().catch(() => null);
  const dangNhap = Boolean(phien?.user);
  return (
    <main className="mx-auto w-full max-w-xl px-4 py-8">
      {dangNhap ? (
        <div data-testid="tao-tk-da-co" className="space-y-4">
          <h1 className="text-2xl font-semibold">Bạn đã có tài khoản</h1>
          <p>Bạn đang đăng nhập nên không cần tạo thêm tài khoản gia đình.</p>
          {phien?.user?.role === "PARENT" ? (
            <Link className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-primary-foreground" href={DUONG_KHO_QUA}>
              Vào kho quà
            </Link>
          ) : null}
        </div>
      ) : (
        <div className="space-y-4">
          <h1 className="text-2xl font-semibold">Tạo tài khoản gia đình</h1>
          <p className="text-muted-foreground">
            Nhập số điện thoại và email. Chúng tôi gửi một thư xác nhận; chỉ sau khi bạn bấm xác nhận trong thư, tài khoản mới được tạo và thông tin đăng nhập được gửi tới chính email đó.
          </p>
          <FormTaoTaiKhoanGiaDinh />
        </div>
      )}
    </main>
  );
}

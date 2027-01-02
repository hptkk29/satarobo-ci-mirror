import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { HoanTatHoSoV3 } from "@/components/public/v3/trang/xac-thuc-v3";
import { dichSauHoSo } from "@/lib/auth/ho-so-google";
import { duongDoiMatKhau } from "@/lib/auth/phai-doi-mat-khau";
import { docSoCanXacMinhGoogle } from "@/lib/auth/xac-minh-google";
import { isPhDangNhapGoogleEnabled } from "@/lib/flags";
import { docPhienMienPhi } from "@/lib/portal/phien-mien-phi";
import { chanKhiOCheDoHocSinh } from "@/lib/portal/session";
import { XacMinhGoogleForm } from "./xac-minh-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Xác minh số điện thoại", robots: { index: false, follow: false } };

// Bước 2 (bỏ qua được) sau «Cài đặt hồ sơ». Mở lại được từ lời chào ở /portal khi đã chọn «Để sau».
export default async function XacMinhGooglePage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string | string[] }> }) {
  const p = await docPhienMienPhi(isPhDangNhapGoogleEnabled());
  if (!p.ok) {
    if (p.loai === "CO_TAT") notFound();
    redirect(p.loai === "PHAI_DOI_MAT_KHAU" ? duongDoiMatKhau() : "/dang-xuat");
  }
  await chanKhiOCheDoHocSinh();
  const so = await docSoCanXacMinhGoogle(p.userId);
  const dich = dichSauHoSo((await searchParams).callbackUrl);
  if (!so) redirect(dich);
  return (
    <HoanTatHoSoV3>
      <XacMinhGoogleForm soBanDau={so.replace(/^84/, "0")} dich={dich} />
    </HoanTatHoSoV3>
  );
}

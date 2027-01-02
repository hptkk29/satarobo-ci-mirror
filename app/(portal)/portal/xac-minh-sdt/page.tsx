import { notFound, redirect } from "next/navigation";
import { isXacMinhSdtQuaEnabled } from "@/lib/flags";
import { dichCongSauDangNhap } from "@/lib/auth/route-policy";
import { dangOCheDoHocSinh } from "@/lib/portal/session";
import { docPhienMienPhi } from "@/lib/portal/phien-mien-phi";
import { duongDoiMatKhau } from "@/lib/auth/phai-doi-mat-khau";
import { docTrangThaiSdtCuaToi } from "@/lib/parents/xac-minh-sdt-prisma";
import { XacMinhSdtForm } from "./xac-minh-sdt-form";

export const dynamic = "force-dynamic"; // cờ đọc từ env lúc CHẠY (lib/flags.ts)
export const metadata = { title: "Xác minh số điện thoại | Sata Robo", robots: { index: false } };

/** Đích mặc định sau khi xác minh: hộp quà (đường trong app — chạy được ở cả host cổng riêng lẫn TEST một host). */
const DICH_MAC_DINH = "/portal/qua-tang";

/**
 * HF6 W4 — «Xác minh số điện thoại để nhận quà». W5 trỏ tới: `/portal/xac-minh-sdt?callbackUrl=/portal/qua-tang`.
 * `callbackUrl` chỉ nhận đích trong khu `/portal` (luật `dichCongSauDangNhap` — chống open-redirect), còn lại ⇒ hộp quà.
 * Trang không đưa SĐT đầy đủ xuống máy khách (chỉ số đã che).
 */
export default async function XacMinhSdtPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string | string[] }> }) {
  const sp = await searchParams;
  const p = await docPhienMienPhi(isXacMinhSdtQuaEnabled());
  if (!p.ok) {
    if (p.loai === "CO_TAT") notFound();
    if (p.loai === "PHAI_DOI_MAT_KHAU") redirect(duongDoiMatKhau());
    redirect("/login");
  }
  if (await dangOCheDoHocSinh()) notFound();

  const d = dichCongSauDangNhap(typeof sp.callbackUrl === "string" ? sp.callbackUrl : null);
  const dich = d ? `${d.pathname}${d.search}` : DICH_MAC_DINH;

  const tt = await docTrangThaiSdtCuaToi(p.userId);
  if (!tt) redirect("/login");

  return (
    <main className="mx-auto w-full max-w-md px-4 py-6">
      <h1 className="text-xl font-bold text-neutral-900">Xác minh số điện thoại</h1>
      <p className="mt-2 text-sm text-neutral-600">
        Quà tặng quý phụ huynh đã nhận bằng số điện thoại sẽ hiện trong hộp quà sau khi số được xác minh bằng mã gửi qua Zalo.
      </p>
      <div className="mt-5">
        <XacMinhSdtForm trangThai={tt.trangThai} soChe={tt.soChe} dich={dich} />
      </div>
    </main>
  );
}

import { notFound, redirect } from "next/navigation";
import { isGocGiaDinhV2Enabled } from "@/lib/flags";
import { duongDoiMatKhau } from "@/lib/auth/phai-doi-mat-khau";
import { dichCongSauDangNhap } from "@/lib/auth/route-policy";
import { docTuDienGiaDinh } from "@/lib/portal/gia-dinh/tu-dien";
import { docPhienMienPhi } from "@/lib/portal/phien-mien-phi";
import { dangOCheDoHocSinh } from "@/lib/portal/session";
import { GiaDinhForm } from "./gia-dinh-form";

export const dynamic = "force-dynamic"; // cờ đọc từ env lúc CHẠY (lib/flags.ts)
export const metadata = { title: "Hồ sơ gia đình | Sata Robo", robots: { index: false } };

/** Đích mặc định sau bước 2: kho quà (đã tồn tại từ HF6). */
const DICH_MAC_DINH = "/portal/qua-tang";

/**
 * FA W5 / M2 — «Hoàn thiện hồ sơ gia đình» (bước 2 onboarding). Tuỳ chọn có hướng dẫn: có «Lưu và tiếp tục» (LUÔN về kho quà, Owner 03/12) và «Để sau» (đi `tiep`).
 * `tiep` chỉ nhận đích trong khu `/portal` (`dichCongSauDangNhap` — chống open-redirect) và không được là chính trang này (chống vòng lặp).
 * Cờ V2 tắt ⇒ 404 (PROD giữ hành vi cũ). Tự gác lần nữa: `docPhienMienPhi` = `auth()` + PARENT + cổng «còn bị buộc đổi mật khẩu».
 */
export default async function GiaDinhPage({ searchParams }: { searchParams: Promise<{ tiep?: string | string[] }> }) {
  if (!isGocGiaDinhV2Enabled()) notFound();
  const sp = await searchParams;
  const p = await docPhienMienPhi(true);
  if (!p.ok) {
    if (p.loai === "CO_TAT") notFound();
    if (p.loai === "PHAI_DOI_MAT_KHAU") redirect(duongDoiMatKhau("/portal/gia-dinh"));
    redirect("/login");
  }
  if (await dangOCheDoHocSinh()) notFound();

  const d = dichCongSauDangNhap(typeof sp.tiep === "string" ? sp.tiep : null);
  const dich = d && d.pathname !== "/portal/gia-dinh" ? `${d.pathname}${d.search}` : DICH_MAC_DINH;

  const td = await docTuDienGiaDinh(p.userId);
  return (
    <main>
      <GiaDinhForm
        dich={dich}
        khoiTao={{
          hoTen: td.hoTen,
          diaChi: td.diaChi,
          vaiTro: td.vaiTro,
          daXacMinhSdt: td.daXacMinhSdt,
          daXacMinhEmail: td.daXacMinhEmail,
          con: td.con.map((c) => ({ khoa: c.khoa, id: c.id ?? null, hocVienId: c.hocVienId ?? null, ten: c.ten, tuoi: c.tuoi ?? null, lop: c.lop ?? null, nguon: c.nguon })),
        }}
      />
    </main>
  );
}

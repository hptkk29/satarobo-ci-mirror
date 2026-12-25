import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { danhSachRouteV3, isGocGiaDinhV2Enabled } from "@/lib/flags";
import { daChuyenV3 } from "@/lib/public-site/cutover";
import { DoiMatKhauV3 } from "@/components/public/v3/trang/xac-thuc-v3";
import { dichCongSauDangNhap } from "@/lib/auth/route-policy";
import { KhungXacThuc } from "@/components/public/xac-thuc/khung-xac-thuc";
import { TranhDangNhap } from "@/components/public/xac-thuc/tranh-dangnhap";
import { ChangePasswordForm } from "./change-form";

export const metadata: Metadata = {
  title: "Đổi mật khẩu",
  robots: { index: false, follow: false },
};

/** Đích cuối mặc định của PH sau onboarding: kho quà (đã tồn tại từ HF6). */
const DICH_PH_MAC_DINH = "/portal/qua-tang";
/** Bước 2 onboarding (M2): sau khi đổi mật khẩu PH đi qua «Hồ sơ gia đình», rồi mới tới đích cuối (`tiep`). */
const BUOC_HO_SO_GIA_DINH = "/portal/gia-dinh";

// BGĐ 31/07 — trang đổi MK BẮT BUỘC sau khi được admin cấp/reset mật khẩu.
// Layout admin/teacher redirect về đây khi User.mustChangePassword bật; đổi xong
// cờ tắt → vào lại hệ thống bình thường. Artifact không có bản vẽ riêng cho màn này:
// dùng khung + cột trái của "Login" và các lớp `.fld`/`.inp`/`.btn` của artifact.
//
// FA W5 — PH (PARENT, cờ V2 bật) dùng CHÍNH trang này làm bước 1 onboarding (Portal Design System). Đích = `callbackUrl` đã lọc bằng
// `dichCongSauDangNhap` (chỉ trong `/portal`, không open-redirect); không có/không hợp lệ ⇒ kho quà. Cờ tắt ⇒ y hệt trước FA W5.
export default async function ForceChangePasswordPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string | string[] }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const laPhuHuynh = session.user.role === "PARENT" && isGocGiaDinhV2Enabled();

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { mustChangePassword: true },
  });

  // `dichCuoi` = nơi PH muốn tới (callbackUrl đã lọc, mặc định kho quà); `dich` = nơi đi NGAY sau khi đổi (bước «Hồ sơ gia đình» kèm `tiep=dichCuoi`).
  let dichCuoi = DICH_PH_MAC_DINH;
  let dich = DICH_PH_MAC_DINH;
  if (laPhuHuynh) {
    const sp = await searchParams;
    const d = dichCongSauDangNhap(typeof sp.callbackUrl === "string" ? sp.callbackUrl : null);
    if (d) dichCuoi = `${d.pathname}${d.search}`;
    // Đích đã là chính bước hồ sơ ⇒ không bọc lần nữa (tránh `tiep` lồng nhau).
    dich = d?.pathname === BUOC_HO_SO_GIA_DINH ? dichCuoi : `${BUOC_HO_SO_GIA_DINH}?${new URLSearchParams({ tiep: dichCuoi }).toString()}`;
  }

  // Không còn bị bắt đổi (hoặc user biến mất) → về khu làm việc. PH về cổng (KHÔNG `/dashboard`: host portal đá ngược về `/`).
  if (!user?.mustChangePassword) {
    if (!laPhuHuynh) redirect("/dashboard");
    // Claim JWT còn `true` mà DB đã `false` (vd. đổi mật khẩu ở thiết bị khác): proxy sẽ đá lại `/doi-mat-khau` ⇒ vòng lặp. Đưa qua `/dang-xuat` để
    // dọn cookie + đăng nhập lại (claim mới `false`), mang đích đã lọc.
    if (session.user.mustChangePassword === true) {
      redirect(`/dang-xuat?${new URLSearchParams({ reason: "password-changed", callbackUrl: dichCuoi }).toString()}`);
    }
    redirect(dichCuoi);
  }

  // Tài khoản PH Đợt 1 — PH đi khung V3 khi cờ route «dang-nhap» BẬT (cùng nhóm màn tài khoản; không thêm khoá env mới). Nhân sự giữ khung V2.
  if (laPhuHuynh && daChuyenV3("dang-nhap", danhSachRouteV3())) {
    return (
      <DoiMatKhauV3>
        <ChangePasswordForm bienThe="phu-huynh" dich={dich} v3 />
      </DoiMatKhauV3>
    );
  }
  if (laPhuHuynh) {
    return (
      <main className="min-h-screen bg-neutral-50">
        <ChangePasswordForm bienThe="phu-huynh" dich={dich} />
      </main>
    );
  }

  return (
    <KhungXacThuc tranh={<TranhDangNhap />}>
      <h1>
        Đổi <span className="grad">mật khẩu</span>
      </h1>
      <p style={{ margin: "6px 0 18px", color: "var(--muted)" }}>Vì lý do bảo mật, bạn cần đặt mật khẩu mới trước khi tiếp tục.</p>
      <ChangePasswordForm />
    </KhungXacThuc>
  );
}

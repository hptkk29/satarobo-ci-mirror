import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { HoanTatHoSoV3 } from "@/components/public/v3/trang/xac-thuc-v3";
import { canHoanTatHoSoGoogle, dichSauHoSo } from "@/lib/auth/ho-so-google";
import { requireLiveSession } from "@/lib/auth/live-session";
import { isParentOnly } from "@/lib/auth/permissions";
import { isPhDangNhapGoogleEnabled } from "@/lib/flags";
import { HoanTatHoSoForm } from "./ho-so-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Cài đặt hồ sơ", robots: { index: false, follow: false } };

// Thêm số liên hệ cho tài khoản Google (Figma 366:102045). Owner 29/12/2026: TỰ NGUYỆN với tài khoản chưa có học viên; đã có học viên thì `app/(portal)/portal/layout.tsx` vẫn đưa về đây. `callbackUrl` = trang cổng định mở lúc bị đưa về đây.
export default async function HoanTatHoSoPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string | string[] }> }) {
  if (!isPhDangNhapGoogleEnabled()) notFound();
  const session = await requireLiveSession();
  if (!session?.user) redirect("/dang-xuat");
  const dich = dichSauHoSo((await searchParams).callbackUrl);
  if (!isParentOnly(session.user) || !(await canHoanTatHoSoGoogle(session.user.id))) redirect(dich);
  return (
    <HoanTatHoSoV3>
      <HoanTatHoSoForm hoTen={session.user.name ?? ""} email={session.user.email ?? ""} dich={dich} />
    </HoanTatHoSoV3>
  );
}

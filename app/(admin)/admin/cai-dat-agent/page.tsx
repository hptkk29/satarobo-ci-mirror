import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { checkPermission } from "@/lib/auth/check-permission";
import { isZalocrmEnabled } from "@/lib/flags";
import { getSetting } from "@/lib/settings/service";
import { cheBiMat } from "@/lib/agent-caidat/cau-hinh";
import { docCauHinh } from "@/lib/agent-caidat/kho";
import { coKhoa } from "@/lib/agent-caidat/khoa";
import { HopThuForm } from "./_components/hop-thu";
import { SoanThu } from "./_components/soan-thu";
import { ZaloForm } from "./_components/zalo";

export const metadata = { title: "Cài đặt Agent | Admin" };
export const dynamic = "force-dynamic";

export default async function CaiDatAgentPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!(await checkPermission("settings:view"))) redirect("/dashboard");
  const duocSua = await checkPermission("settings:edit");

  // Chỉ đưa xuống client bản đã che — không bao giờ gửi chuỗi mật khẩu mã hoá.
  const c = cheBiMat(await docCauHinh());
  const trangThai: [string, boolean][] = [
    ["Khoá mã hoá mật khẩu (AGENT_KHOA_BI_MAT)", coKhoa()],
    ["Máy chủ Zalo đã bật (ZALOCRM_ENABLED)", isZalocrmEnabled()],
    ["Zalo cá nhân: gửi tin thật (Cấu hình vận hành)", (await getSetting("inbox.zaloCaNhanLive")) === true],
    ["Email hệ thống qua Resend (RESEND_API_KEY)", Boolean(process.env.RESEND_API_KEY)],
  ];

  return (
    <div className="max-w-3xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Cài đặt Agent</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Hộp thư @satarobo.vn và bộ gửi Zalo hotline mà hệ thống dùng để chủ động gửi tin.
        </p>
      </div>

      <section className="rounded-xl border border-border bg-card p-6">
        <h2 className="mb-3 text-base font-bold text-foreground">Trạng thái máy chủ</h2>
        <ul className="space-y-1.5 text-sm">
          {trangThai.map(([ten, ok]) => (
            <li key={ten} className="flex flex-wrap justify-between gap-2">
              <span>{ten}</span>
              <span className={ok ? "text-state-success-ink" : "text-state-warning-ink"}>{ok ? "Đã sẵn sàng" : "Chưa có"}</span>
            </li>
          ))}
        </ul>
      </section>

      <HopThuForm loai="nhaDauTu" hop={c.hop.nhaDauTu} duocSua={duocSua} />
      <HopThuForm loai="chung" hop={c.hop.chung} duocSua={duocSua} />
      {duocSua && <SoanThu />}
      <ZaloForm zalo={c.zalo} duocSua={duocSua} />
    </div>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { resolveActor } from "@/lib/auth/actor";
import { checkAnyPermission, checkPermission } from "@/lib/auth/check-permission";
import { PAGE_GATES } from "@/lib/auth/page-gates";
import { scopedDb } from "@/lib/db-scope";
import { LOAI_TAI_LIEU, NHAN_LOAI_TAI_LIEU } from "@/lib/dau-tu/tai-lieu";
import { dungBanNayAction } from "../_actions";

export const metadata = { title: "Tài liệu gửi nhà đầu tư | Admin" };
export const dynamic = "force-dynamic";

const gio = (d: Date) => d.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });

export default async function TaiLieuDauTu({ searchParams }: { searchParams: Promise<{ loi?: string; ok?: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!(await checkAnyPermission(PAGE_GATES["/leads-dau-tu"]))) redirect("/dashboard");
  const duocSua = await checkPermission("investor-leads:edit");
  const { loi, ok } = await searchParams;
  const sdb = scopedDb(await resolveActor(session.user.id));
  const ds = await sdb.investorDocument.findMany({
    orderBy: { createdAt: "desc" },
    select: { id: true, loai: true, phienBan: true, tenTep: true, kichThuoc: true, dangDung: true, createdAt: true, uploadedByName: true },
  });

  return (
    <div className="max-w-3xl space-y-4">
      <Link href="/leads-dau-tu?tab=funding" className="text-sm text-primary hover:underline">← Leads đầu tư</Link>
      <h1 className="text-2xl font-bold text-foreground">Tài liệu gửi nhà đầu tư</h1>
      {loi ? <p role="alert" className="rounded-md border border-state-warning bg-state-warning-soft p-3 text-sm">{loi}</p> : null}
      {ok ? <p role="status" className="rounded-md border border-border p-3 text-sm">Đã lưu phiên bản mới và đặt làm bản đang dùng.</p> : null}
      {LOAI_TAI_LIEU.map((loai) => (
        <section key={loai} className="space-y-2 rounded-xl border border-border bg-card p-4 text-sm">
          <h2 className="font-semibold">{NHAN_LOAI_TAI_LIEU[loai]}</h2>
          <ul className="space-y-2">
            {ds.filter((d) => d.loai === loai).map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-2 border-t border-border pt-2">
                <a className="text-primary hover:underline" href={`/api/admin/leads-dau-tu/tai-lieu?id=${d.id}`}>{d.phienBan} · {d.tenTep}</a>
                <span className="text-muted-foreground">{Math.round(d.kichThuoc / 1024)} KB · {gio(d.createdAt)} · {d.uploadedByName}</span>
                {d.dangDung ? (
                  <strong>Đang dùng</strong>
                ) : duocSua ? (
                  <form action={dungBanNayAction}>
                    <input type="hidden" name="id" value={d.id} />
                    <button type="submit" className="h-8 rounded-md border border-border px-3">Dùng bản này</button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
          {duocSua ? (
            <form action="/api/admin/leads-dau-tu/tai-lieu" method="post" encType="multipart/form-data" className="flex flex-wrap items-end gap-2 border-t border-border pt-3">
              <input type="hidden" name="loai" value={loai} />
              <label className="flex flex-col gap-1">Phiên bản<input name="phienBan" required maxLength={20} placeholder="V31" className="h-9 rounded-md border border-border bg-background px-3" /></label>
              <label className="flex flex-col gap-1">Tệp PDF (tối đa 5 MB)<input name="tep" type="file" accept="application/pdf" required className="h-9" /></label>
              <button type="submit" className="h-9 rounded-md border border-border px-3">Tải lên</button>
            </form>
          ) : null}
        </section>
      ))}
    </div>
  );
}

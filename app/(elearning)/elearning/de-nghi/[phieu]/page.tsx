import Link from "next/link";
import { auth } from "@/lib/auth";
import { resolveActor } from "@/lib/auth/actor";
import { scopedDb } from "@/lib/db-scope";
import { dongThoiGianPhieu, nhanQuy, nhanTrangThaiPhieu } from "@/lib/elearning/de-nghi-pure";
import { napPhieuChiTiet } from "@/lib/elearning/de-nghi-view";
import { EmptyState } from "@/components/admin/ui/states";
import { TieuDeTrang } from "../../_components/ui/tieu-de-trang";

/**
 * CHI TIẾT MỘT ĐỀ NGHỊ (chỉ xem) — của CHÍNH người gửi. Phiếu của người khác ≡ mã không tồn tại.
 * Không có "Rút đề nghị" / lý do từ chối / tên người đang xem: mô hình chưa có (Q14, BLOCKERS B-06) — không vẽ lời hứa.
 */
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Chi tiết đề nghị | Học tập nội bộ | Sata Robo",
  robots: { index: false, follow: false },
};

const gio = (d: Date) =>
  new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" }).format(d);

export default async function ChiTietDeNghiPage({ params }: { params: Promise<{ phieu: string }> }) {
  const session = await auth();
  if (!session?.user?.id) {
    return <main className="mx-auto max-w-lg px-6 py-16 text-center text-sm">Đăng nhập rồi mở lại trang này.</main>;
  }
  const { phieu } = await params;
  const actor = await resolveActor(session.user.id);
  const p = await napPhieuChiTiet(scopedDb(actor), { code: decodeURIComponent(phieu), userId: session.user.id });

  if (!p) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6">
        <EmptyState
          title="Không mở được đề nghị này"
          description="Mã không đúng, hoặc đề nghị không phải của bạn."
          action={
            <Link
              href="/elearning/de-nghi"
              className="inline-flex min-h-10 items-center rounded-lg border border-border bg-card px-4 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
            >
              Về đề nghị đào tạo
            </Link>
          }
        />
      </div>
    );
  }

  const tt = nhanTrangThaiPhieu(p.status);
  const buoc = dongThoiGianPhieu(p);

  const ngayGui = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric" }).format(p.createdAt);

  return (
    <main className="mx-auto flex w-full max-w-[960px] flex-col gap-5 px-[clamp(16px,4vw,40px)] pb-16 pt-8 max-[720px]:pb-6 max-[720px]:pt-6">
      <nav aria-label="Vị trí" className="text-xs text-muted-foreground">
        <Link href="/elearning/de-nghi" className="rounded outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
          Đề nghị đào tạo
        </Link>
        <span aria-hidden> / </span>
        <span className="text-foreground">Chi tiết</span>
      </nav>

      <TieuDeTrang title={p.title} subtitle={`Đề nghị gửi ${ngayGui} · ${tt.nhan.toLowerCase()} · ${p.code}`} />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <dl className="divide-y divide-border rounded-xl border border-border bg-card px-5 text-sm">
          <div className="flex items-baseline justify-between gap-4 py-4">
            <dt className="text-muted-foreground">Đối tượng</dt>
            <dd className="whitespace-pre-wrap text-right font-semibold text-foreground">{p.targetGroupText}</dd>
          </div>
          <div className="py-4">
            <dt className="text-muted-foreground">Lý do</dt>
            <dd className="mt-1 whitespace-pre-wrap text-foreground">{p.reason}</dd>
          </div>
          <div className="py-4">
            <dt className="text-muted-foreground">Mong đợi</dt>
            <dd className="mt-1 whitespace-pre-wrap text-foreground">{p.expectedOutcome}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 py-4">
            <dt className="text-muted-foreground">Quý dự kiến</dt>
            <dd className="font-semibold text-foreground">{nhanQuy(p.proposedQuarter)}</dd>
          </div>
        </dl>

        <section aria-labelledby="tien-trinh" className="rounded-xl border border-border bg-card p-5">
          <h2 id="tien-trinh" className="text-base font-semibold text-foreground">
            Tiến trình
          </h2>
          <ol className="mt-4">
            {buoc.map((b, k) => (
              <li key={b.id} className="relative flex gap-3 pb-5 last:pb-0">
                {k < buoc.length - 1 ? <span aria-hidden className="absolute left-[7px] top-4 h-full w-0.5 bg-border" /> : null}
                <span
                  aria-hidden
                  className={`relative z-10 mt-0.5 h-4 w-4 shrink-0 rounded-full border-2 ${b.xong ? "border-state-success-ink bg-state-success-ink" : "border-input bg-card"}`}
                />
                <span className="min-w-0">
                  <span className={`block text-[13px] ${b.xong ? "font-semibold text-foreground" : "text-muted-foreground"}`}>{b.nhan}</span>
                  {b.thoiDiem ? <span className="block text-xs text-muted-foreground">{gio(b.thoiDiem)}</span> : null}
                  {b.chiTiet ? <span className="block text-xs text-muted-foreground">{b.chiTiet}</span> : null}
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </main>
  );
}

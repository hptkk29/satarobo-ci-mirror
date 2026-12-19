import Image from "next/image";
import Link from "next/link";
import { Plus } from "lucide-react";
import { auth } from "@/lib/auth";
import { resolveActor } from "@/lib/auth/actor";
import { scopedDb } from "@/lib/db-scope";
import { napDanhSachChungNhanCuaToi, nhanSapHetHan } from "@/lib/elearning/certificate-view";
import type { SacThai } from "@/lib/elearning/dashboard-pure";
import { EmptyState } from "@/components/admin/ui/states";
import { TieuDeTrang as PageHeader } from "@/app/(elearning)/elearning/_components/ui/tieu-de-trang";
import { TrangThaiBadge } from "../_components/ui/trang-thai-badge";

/**
 * CHỨNG NHẬN CỦA TÔI — chứng nhận chính chủ. "Xem" mở trang xem (`/chung-nhan-cua-toi/[số hiệu]`); "+ PDF" qua route sẵn có
 * (`/api/elearning/chung-nhan?id=`; route tự kiểm chính chủ + phiên còn sống). Màn quản lý chứng nhận của phòng Đào tạo/HR là
 * `/elearning/chung-nhan`, khác màn này.
 *
 * Bố cục theo Figma 283:107699: lưới thẻ (ảnh xem trước · tên khoá · cấp/hiệu lực · số hiệu · trạng thái · Xem + PDF).
 * Trạng thái suy từ `validUntil` chứ không đọc cột `status` (cột đệm do cron cập nhật hằng ngày) — xem `certificate-mine.ts`.
 * Dòng ngày CHỈ dùng dữ liệu của chứng nhận (cấp · hiệu lực/thu hồi); không bịa số buổi/điểm.
 */

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Chứng nhận của tôi | Học tập nội bộ | Sata Robo",
  robots: { index: false, follow: false },
};

const NHAN: Record<string, { nhan: string; sac: SacThai }> = {
  VALID: { nhan: "Còn hiệu lực", sac: "success" },
  EXPIRED: { nhan: "Hết hiệu lực", sac: "warning" },
  REVOKED: { nhan: "Đã thu hồi", sac: "danger" },
};

const ngay = (d: Date) =>
  new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric" }).format(d);

const NUT_O_THE =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring";

/** Ảnh xem trước: khung tím + logo + tên người nhận + tên khoá. Chỉ để nhận diện — bản chính thức là PDF. */
function XemTruoc({ ten, tenKhoa }: { ten: string; tenKhoa: string }) {
  return (
    <div aria-hidden className="rounded-md border border-border bg-card p-2">
      <div className="flex aspect-[3/2] flex-col items-center justify-center gap-2 border-2 border-primary-ink px-4 text-center">
        <Image src="/brand/logo-satarobo-tron.png" alt="" width={24} height={24} className="size-6 rounded-full" />
        <p className="text-xs font-semibold tracking-wide text-primary-ink">CHỨNG NHẬN</p>
        <p className="line-clamp-1 text-base font-semibold text-foreground">{ten}</p>
        <p className="line-clamp-2 text-xs text-muted-foreground">{tenKhoa}</p>
      </div>
    </div>
  );
}

export default async function ChungNhanCuaToiPage() {
  const session = await auth();
  if (!session?.user?.id) {
    return <main className="mx-auto max-w-lg px-6 py-16 text-center text-sm">Đăng nhập rồi mở lại trang này.</main>;
  }
  const actor = await resolveActor(session.user.id);
  const now = new Date();
  const ds = await napDanhSachChungNhanCuaToi(scopedDb(actor), session.user.id, now);
  const ten = session.user.name ?? "";

  return (
    <main className="mx-auto w-full max-w-[1200px] space-y-6 px-[clamp(16px,4vw,40px)] py-6 sm:py-8">
      <PageHeader
        title="Chứng nhận của tôi"
        subtitle="Chứng nhận được cấp khi bạn hoàn thành khoá. Bản PDF có mã QR để người khác kiểm tra tính xác thực."
      />

      {ds.length === 0 ? (
        <EmptyState
          title="Bạn chưa có chứng nhận nào"
          description="Chứng nhận được cấp tự động sau khi bạn hoàn thành một khoá có cấp chứng nhận. Xem các khoá đang học để biết còn thiếu gì."
          action={
            <Link
              href="/elearning/khoa-cua-toi"
              className="inline-flex min-h-10 items-center rounded-lg border border-border bg-card px-4 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
            >
              Xem khoá của tôi
            </Link>
          }
        />
      ) : (
        <ul className="m-0 grid list-none grid-cols-1 gap-6 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {ds.map((c) => {
            const t = NHAN[c.trangThai] ?? { nhan: c.trangThai, sac: "muted" as const };
            const sapHet = nhanSapHetHan(c, now);
            const daThuHoi = c.trangThai === "REVOKED";
            return (
              <li key={c.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
                <XemTruoc ten={ten} tenKhoa={c.tenKhoa} />
                <h2 className="m-0 line-clamp-2 text-base font-semibold leading-6 text-foreground">{c.tenKhoa}</h2>
                <p className="m-0 text-sm text-muted-foreground">
                  Cấp {ngay(c.issuedAt)} ·{" "}
                  {c.revokedAt
                    ? `thu hồi ${ngay(c.revokedAt)}`
                    : c.validUntil
                      ? `hiệu lực đến ${ngay(c.validUntil)}`
                      : "không hết hạn"}
                </p>
                <p className="m-0 font-mono text-xs text-muted-foreground">
                  <span className="sr-only">Số hiệu </span>
                  {c.certCode}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <TrangThaiBadge sac={t.sac}>{t.nhan}</TrangThaiBadge>
                  {sapHet ? <TrangThaiBadge sac="warning">{sapHet}</TrangThaiBadge> : null}
                </div>
                {c.luotHocLaiId ? (
                  <Link
                    href={`/elearning/hoc/${c.luotHocLaiId}`}
                    className="rounded text-sm text-state-warning-ink underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    Khoá học lại đã có trong Khoá của tôi
                  </Link>
                ) : null}
                <div className="mt-auto flex items-center gap-3 pt-1">
                  <Link
                    href={`/elearning/chung-nhan-cua-toi/${encodeURIComponent(c.certCode)}`}
                    className={`${NUT_O_THE} flex-1 border border-border bg-card px-4 text-foreground hover:bg-muted`}
                  >
                    Xem
                  </Link>
                  {daThuHoi ? null : (
                    <a
                      href={`/api/elearning/chung-nhan?id=${c.id}`}
                      target="_blank"
                      rel="noopener"
                      aria-label={`Tải PDF: ${c.tenKhoa}`}
                      className={`${NUT_O_THE} px-3 text-primary-ink hover:bg-primary-soft`}
                    >
                      <Plus className="size-4" aria-hidden />
                      PDF
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}

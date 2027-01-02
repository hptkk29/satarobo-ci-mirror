import Link from "next/link";
import { auth } from "@/lib/auth";
import { resolveActor } from "@/lib/auth/actor";
import { scopedDb } from "@/lib/db-scope";
import { napPhieuCuaToi } from "@/lib/elearning/de-nghi-view";
import { cacQuyDeNghi, nhanQuy, nhanTrangThaiPhieu } from "@/lib/elearning/de-nghi-pure";
import { TieuDeTrang as PageHeader } from "@/app/(elearning)/elearning/_components/ui/tieu-de-trang";
import { ChamTrangThai } from "../_components/ui/trang-thai-nhom";
import { DeNghiForm } from "./_components/de-nghi-form";

/**
 * ĐỀ NGHỊ ĐÀO TẠO — người học gửi đề nghị và THEO DÕI các đề nghị CỦA MÌNH. Việc duyệt/lập chương trình ở màn quản trị.
 *
 * ⚠️ Mô hình hiện chỉ có "Chờ duyệt" / "Đã duyệt" (Q14 chưa chốt — BLOCKERS B-06): KHÔNG có nút rút/từ chối, không bước "đang
 * xem". Lối vào là liên kết theo ngữ cảnh (Khoá của tôi), KHÔNG phải mục điều hướng chính (DECISIONS D-05).
 */
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Đề nghị đào tạo | Học tập nội bộ | Sata Robo",
  robots: { index: false, follow: false },
};

const ngayNgan = (d: Date) => new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit" }).format(d);

export default async function DeNghiPage() {
  const session = await auth();
  if (!session?.user?.id) {
    return <main className="mx-auto max-w-lg px-6 py-16 text-center text-sm">Đăng nhập rồi mở lại trang này.</main>;
  }
  const actor = await resolveActor(session.user.id);
  const ds = await napPhieuCuaToi(scopedDb(actor), session.user.id);

  return (
    <main className="mx-auto flex w-full max-w-[960px] flex-col gap-5 px-[clamp(16px,4vw,40px)] pb-16 pt-8 max-[720px]:pb-6 max-[720px]:pt-6">
      <p className="text-xs text-muted-foreground">Đề nghị đào tạo</p>
      <PageHeader title="Đề nghị đào tạo" subtitle="Thấy cần học thêm điều gì? Gửi đề nghị, phòng Đào tạo sẽ duyệt và báo kết quả." />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <DeNghiForm quy={cacQuyDeNghi(new Date())} />
        <section aria-labelledby="da-gui" className="rounded-xl border border-border bg-card p-5">
          <h2 id="da-gui" className="text-base font-semibold text-foreground">
            Đề nghị bạn đã gửi
          </h2>
          {ds.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">Bạn chưa gửi đề nghị nào. Điền form để gửi đề nghị đầu tiên.</p>
          ) : (
            <ul className="mt-2 divide-y divide-border">
              {ds.map((p) => {
                const tt = nhanTrangThaiPhieu(p.status);
                return (
                  <li key={p.id} className="flex items-start justify-between gap-3 py-3">
                    <span className="min-w-0">
                      <Link
                        href={`/elearning/de-nghi/${encodeURIComponent(p.code)}`}
                        className="block text-sm font-semibold text-foreground outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {p.title}
                      </Link>
                      <span className="block text-xs text-muted-foreground">
                        Gửi {ngayNgan(p.createdAt)} · {nhanQuy(p.proposedQuarter)}
                      </span>
                    </span>
                    <ChamTrangThai nhom={tt.nhom} nhan={tt.nhan} className="mt-0.5 shrink-0" />
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}

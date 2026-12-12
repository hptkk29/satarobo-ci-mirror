import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { resolveActor } from "@/lib/auth/actor";
import { checkAnyPermission, checkPermission } from "@/lib/auth/check-permission";
import { PAGE_GATES } from "@/lib/auth/page-gates";
import { scopedDb } from "@/lib/db-scope";
import { PageHelp } from "@/components/admin/ui/page-help";
import { NQ_KHOA_NHAP, NQ_LS, NQ_NHAP, NQ_TRANG, banTuDongChay, mucKhacNhau, phanTichBanNq, phanTichLichSuNq } from "@/lib/doi-tac-nhuong-quyen/noi-dung-thuan";
import { NoiDungNqClient } from "./client";

export const metadata = { title: "Trang nhượng quyền | Admin" };
export const dynamic = "force-dynamic";

/**
 * Nội dung trang /nhuong-quyen bằng FORM (Owner 10/12/2026 mục C). Xem = cổng /site-content; soạn nháp = `site-content:edit`;
 * DUYỆT & XUẤT BẢN = `franchise:approve` (chỉ SUPER_ADMIN). Action tự kiểm lại quyền.
 */
export default async function NoiDungNhuongQuyenPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!(await checkAnyPermission(PAGE_GATES["/site-content"]))) redirect("/dashboard");
  const [coQuyenSua, coQuyenDuyet] = await Promise.all([checkPermission("site-content:edit"), checkPermission("franchise:approve")]);

  const sdb = scopedDb(await resolveActor(session.user.id));
  const dong = await sdb.sitePageContent.findMany({
    where: { OR: [{ pageKey: NQ_TRANG }, { pageKey: { in: [NQ_NHAP, NQ_LS] }, contentKey: NQ_KHOA_NHAP }] },
    select: { pageKey: true, contentKey: true, contentValue: true, updatedAt: true },
  });
  const chay = banTuDongChay(dong.filter((d) => d.pageKey === NQ_TRANG));
  const dongNhap = dong.find((d) => d.pageKey === NQ_NHAP);
  const nhap = phanTichBanNq(dongNhap?.contentValue);
  const lichSu = phanTichLichSuNq(dong.find((d) => d.pageKey === NQ_LS)?.contentValue);

  return (
    <div className="max-w-5xl">
      <div className="mb-4 text-sm">
        <Link href="/site-content" className="text-primary hover:underline">
          ← Hình ảnh & nội dung trang
        </Link>
      </div>
      <h1 className="text-2xl font-bold text-foreground">Trang nhượng quyền</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Soạn nội dung và số liệu bằng form. Bản nháp CHƯA hiện trên website — chỉ lên trang khi Quản trị tối cao bấm «Duyệt & xuất bản».
      </p>
      <PageHelp>
        <p>
          Bỏ tích «Hiện mục này» để ẩn cả mục khỏi trang. Ô có dấu * là bắt buộc. Số liệu thương mại (dải số liệu, phí, số liệu tỉnh) phải có nguồn hoặc ghi
          chú rõ ràng trước khi gửi duyệt.
        </p>
      </PageHelp>
      <NoiDungNqClient
        key={dongNhap?.contentValue ?? "khong-nhap"}
        chay={chay}
        nhap={nhap}
        nhapGoc={dongNhap?.contentValue ?? null}
        nhapLuc={dongNhap?.updatedAt.toISOString() ?? null}
        mucKhac={nhap ? mucKhacNhau(chay, nhap) : []}
        lichSu={lichSu.map((l) => ({ luc: l.luc, boi: l.boi, mucKhac: mucKhacNhau(chay, l.ban) }))}
        coQuyenSua={coQuyenSua}
        coQuyenDuyet={coQuyenDuyet}
      />
    </div>
  );
}

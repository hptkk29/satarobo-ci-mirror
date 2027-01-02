import Link from "next/link";
import { ChevronLeft, ChevronRight, Lock } from "lucide-react";
import type { BaiTrongKhoaHocVien } from "@/lib/elearning-online/hoc-tap";
import { baiTruoc, keTiepDieuHuong, nhanKhoaBaiKeTiep } from "@/lib/portal/hoc-online-thuan";

/**
 * Thanh «Bài trước / Bài tiếp theo» ngay dưới nội dung bài. Bài sau còn khoá ⇒ KHÔNG biến mất (trước đây ba mẹ không thấy nút nào và tưởng hỏng):
 * hiện một khối không bấm được kèm LÝ DO thật. Bài cuối khoá ⇒ chỉ có lối về mục lục. Cổng mở bài vẫn do lõi quyết; ở đây chỉ trình bày.
 */
export function ThanhDieuHuongBai({
  courseId,
  bai,
  hienTai,
  daXong,
}: {
  courseId: string;
  bai: readonly Pick<BaiTrongKhoaHocVien, "stableId" | "title" | "mo">[];
  hienTai: string;
  daXong: boolean;
}) {
  const truoc = baiTruoc(bai, hienTai);
  const ke = keTiepDieuHuong(bai, hienTai);
  const lien = (stableId: string) => `/portal/hoc-online/${courseId}/bai/${encodeURIComponent(stableId)}`;
  const nut = "inline-flex min-h-12 items-center gap-2 rounded-xl border border-border bg-card px-5 text-[15px] font-bold no-underline hover:bg-muted";
  if (!truoc && !ke) {
    return (
      <nav aria-label="Điều hướng bài" className="flex flex-wrap gap-3">
        <Link href={`/portal/hoc-online/${courseId}`} data-testid="bai-ve-muc-luc" className={nut}>
          Về mục lục khoá
        </Link>
      </nav>
    );
  }
  return (
    <nav aria-label="Điều hướng bài" className="flex flex-col gap-3 sm:flex-row sm:items-stretch sm:justify-between">
      {truoc ? (
        <Link href={lien(truoc.stableId)} data-testid="bai-truoc" className={`${nut} sm:max-w-[45%]`}>
          <ChevronLeft className="size-4 flex-none" aria-hidden="true" />
          <span className="min-w-0 break-words">Bài trước: {truoc.title}</span>
        </Link>
      ) : (
        <span />
      )}
      {ke?.mo ? (
        <Link href={lien(ke.bai.stableId)} data-testid="bai-ke-tiep" className={`${nut} sm:ml-auto sm:max-w-[55%] sm:justify-end`}>
          <span className="min-w-0 break-words">Bài tiếp theo: {ke.bai.title}</span>
          <ChevronRight className="size-4 flex-none" aria-hidden="true" />
        </Link>
      ) : ke ? (
        <div
          data-testid="bai-ke-tiep-khoa"
          aria-disabled="true"
          className="flex min-h-12 items-center gap-2 rounded-xl border border-dashed border-border bg-card px-5 py-2 text-[14px] sm:ml-auto sm:max-w-[55%]"
        >
          <Lock className="size-4 flex-none text-muted-foreground" aria-hidden="true" />
          <span className="flex min-w-0 flex-col">
            <span className="break-words font-bold">Bài tiếp theo: {ke.bai.title}</span>
            <span className="text-[13px] text-[var(--sr-ink-muted)]">{nhanKhoaBaiKeTiep(ke.lyDo, daXong)}</span>
          </span>
        </div>
      ) : null}
    </nav>
  );
}

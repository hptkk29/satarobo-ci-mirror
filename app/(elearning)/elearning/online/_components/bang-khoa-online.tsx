import Link from "next/link";
import { TrangThaiBadge } from "../../_components/ui/trang-thai-badge";
import {
  NHAN_BAN,
  chuVietTatKhoa,
  dinhDangTien,
  nhanNoiDungKhoa,
  nhanThoiHan,
} from "@/lib/elearning-online/hien-thi";
import type { DongKhoa } from "@/lib/elearning-online/khoa-hoc";

/**
 * Bảng «Khoá online» (Figma 324:13486): STT · Khoá · Giá · Thời hạn · Bài · HV · Phiên bản · Bán · Thao tác.
 * CHỈ vẽ — dữ liệu, bộ lọc và phân trang do trang truyền vào / xử lý; STT nối tiếp qua `batDauStt` (số dòng của các trang trước).
 */
export function BangKhoaOnline({
  dong,
  batDauStt,
}: {
  dong: DongKhoa[];
  batDauStt: number;
}) {
  const th = "px-2 py-3 text-xs font-semibold text-muted-foreground";
  return (
    <>
      <div className="overflow-x-auto max-xl:hidden">
        <table className="w-full min-w-[860px] text-sm">
          <caption className="sr-only">Danh sách khoá online</caption>
          <thead>
            <tr className="border-b border-border bg-muted/50 text-left">
              <th scope="col" className={`${th} px-4`}>
                STT
              </th>
              <th scope="col" className={th}>
                Khoá
              </th>
              <th scope="col" className={`${th} text-right`}>
                Giá
              </th>
              <th scope="col" className={th}>
                Thời hạn
              </th>
              <th scope="col" className={`${th} text-right`}>
                Bài
              </th>
              <th scope="col" className={`${th} text-right`}>
                HV
              </th>
              <th scope="col" className={th}>
                Phiên bản
              </th>
              <th scope="col" className={th}>
                Bán
              </th>
              <th scope="col" className={`${th} px-4 text-right`}>
                Thao tác
              </th>
            </tr>
          </thead>
          <tbody>
            {dong.map((k, i) => {
              const nd = nhanNoiDungKhoa(k);
              const b = NHAN_BAN[k.saleStatus] ?? {
                nhan: k.saleStatus,
                sac: "muted" as const,
              };
              const den = `/elearning/online/khoa/${k.id}`;
              return (
                <tr key={k.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-4 tabular-nums text-foreground">
                    {batDauStt + i + 1}
                  </td>
                  <td className="px-2 py-4">
                    <div className="flex items-center gap-3">
                      <span
                        aria-hidden
                        className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-xs font-bold text-primary-ink"
                      >
                        {chuVietTatKhoa(k.code)}
                      </span>
                      <div className="min-w-0">
                        <Link
                          href={den}
                          className="font-semibold text-foreground hover:text-primary-ink hover:underline"
                        >
                          {k.name}
                        </Link>
                        <p className="truncate text-xs text-muted-foreground">
                          {k.code}
                          {k.categoryName ? ` · ${k.categoryName}` : ""}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-2 py-4 text-right tabular-nums">
                    {dinhDangTien(k.salePrice)}
                  </td>
                  <td className="px-2 py-4">{nhanThoiHan(k.validityMonths)}</td>
                  <td className="px-2 py-4 text-right tabular-nums">
                    {k.soBaiBanChay}
                  </td>
                  <td className="px-2 py-4 text-right tabular-nums">
                    {k.soHocVienConQuyen}
                  </td>
                  <td className="px-2 py-4">
                    <TrangThaiBadge sac={nd.sac}>{nd.nhan}</TrangThaiBadge>
                  </td>
                  <td className="px-2 py-4">
                    <TrangThaiBadge sac={b.sac}>{b.nhan}</TrangThaiBadge>
                  </td>
                  <td className="px-4 py-4 text-right">
                    <Link
                      href={den}
                      className="font-semibold text-primary-ink hover:underline"
                    >
                      Mở
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Điện thoại: thẻ-dòng (Figma 324:15351) — không STT, không cột «Thao tác» (cả thẻ là một liên kết qua tên khoá). */}
      <ul
        aria-label="Danh sách khoá online (thẻ)"
        className="space-y-3 p-3 xl:hidden"
      >
        {dong.map((k) => {
          const nd = nhanNoiDungKhoa(k);
          const b = NHAN_BAN[k.saleStatus] ?? {
            nhan: k.saleStatus,
            sac: "muted" as const,
          };
          return (
            <li
              key={k.id}
              className="flex items-start gap-3 rounded-xl border border-border bg-card p-4"
            >
              <span
                aria-hidden
                className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-xs font-bold text-primary-ink"
              >
                {chuVietTatKhoa(k.code)}
              </span>
              <div className="min-w-0 flex-1">
                <Link
                  href={`/elearning/online/khoa/${k.id}`}
                  className="font-semibold text-foreground hover:text-primary-ink hover:underline"
                >
                  {k.name}
                </Link>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {dinhDangTien(k.salePrice)} · {nhanThoiHan(k.validityMonths)}{" "}
                  · {k.soBaiBanChay} bài · {k.soHocVienConQuyen} HV
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span data-nhan-the>
                    <TrangThaiBadge sac={b.sac}>{b.nhan}</TrangThaiBadge>
                  </span>
                  <span data-nhan-the>
                    <TrangThaiBadge sac={nd.sac}>{nd.nhan}</TrangThaiBadge>
                  </span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

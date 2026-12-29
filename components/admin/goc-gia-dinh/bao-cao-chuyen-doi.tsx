// Báo cáo chuyển đổi của «Góc gia đình». Server component: bộ lọc là form GET, không tải dữ liệu ở trình duyệt.
// Bảng XOAY NGANG (chỉ số = hàng, bộ quà = cột): 5 cột hẹp đọc được ở 375px, và số hàng cố định.
import Link from "next/link";
import { NGUON_QUA } from "@/lib/goc-gia-dinh/hop-dong";
import { NHAN_NGUON_QUA } from "@/lib/goc-gia-dinh/bao-cao/lead";
import type { BaoCaoGocGiaDinh, SoLieuNhom } from "@/lib/goc-gia-dinh/bao-cao/tinh";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type Hang = { khoa: keyof SoLieuNhom; nhan: string; phu?: string };

const NHOM_HANG: readonly { ten: string | null; hang: readonly Hang[] }[] = [
  { ten: null, hang: [{ khoa: "duocCapQua", nhan: "Lead được cấp quà" }] },
  {
    ten: "Mức đồng ý — mỗi lead đúng một mức",
    hang: [
      { khoa: "chiTaiLieu", nhan: "Chỉ nhận tài liệu" },
      { khoa: "nhanNoiDung", nhan: "Nhận nội dung", phu: "chưa đồng ý tư vấn" },
      { khoa: "dongYTuVan", nhan: "Đồng ý tư vấn" },
      { khoa: "khongGhiBac", nhan: "Không ghi mức", phu: "lead đã có từ trước khi nhận quà" },
    ],
  },
  {
    ten: "Đi tiếp — trạng thái hiện tại",
    hang: [
      { khoa: "coHocThu", nhan: "Có học thử" },
      { khoa: "daGhiDanh", nhan: "Đã ghi danh", phu: "đã chuyển đổi thành học viên" },
      { khoa: "coHocThuHoacGhiDanh", nhan: "Có học thử hoặc ghi danh" },
    ],
  },
];

export function BaoCaoChuyenDoi({
  baoCao,
  tu,
  den,
  trangLamBaiDiscTatGa4,
}: {
  /** `null` = đọc dữ liệu lỗi. */
  baoCao: BaoCaoGocGiaDinh | null;
  tu?: string;
  den?: string;
  trangLamBaiDiscTatGa4: boolean;
}) {
  const duongDanLead = (boQua: string) => {
    const q = new URLSearchParams({ view: "table", boQua });
    if (tu) q.set("dateFrom", tu);
    if (den) q.set("dateTo", den);
    return `/leads?${q.toString()}`;
  };

  return (
    <section aria-labelledby="ggd-bao-cao">
      <h2 id="ggd-bao-cao" className="text-base font-semibold text-foreground">
        Báo cáo chuyển đổi
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">Đếm từ phiếu lead trong hệ thống, trong phạm vi cơ sở bạn được xem.</p>

      <form method="GET" className="mt-3 flex flex-wrap items-end gap-2">
        <label className="flex flex-col text-xs text-muted-foreground">
          Ngày nhận lead từ
          <Input type="date" name="tu" defaultValue={tu ?? ""} key={`tu-${tu ?? ""}`} className="mt-1 w-40" />
        </label>
        <label className="flex flex-col text-xs text-muted-foreground">
          đến
          <Input type="date" name="den" defaultValue={den ?? ""} key={`den-${den ?? ""}`} className="mt-1 w-40" />
        </label>
        <Button type="submit" variant="outline">
          Xem
        </Button>
        {(tu || den) && (
          <Link href="/marketing/goc-gia-dinh" scroll={false} className="px-2 py-1.5 text-sm text-muted-foreground underline underline-offset-4">
            Bỏ lọc ngày
          </Link>
        )}
      </form>

      {baoCao === null ? (
        <p role="alert" className="mt-4 rounded-lg border border-state-warning bg-state-warning-soft px-3 py-2 text-sm text-state-warning-ink">
          Không đọc được dữ liệu lead nên chưa có số để hiện. Tải lại trang; nếu vẫn lỗi, báo bên kỹ thuật.
        </p>
      ) : baoCao.tong.duocCapQua === 0 ? (
        <p className="mt-4 rounded-lg border border-dashed border-border px-3 py-6 text-center text-sm text-muted-foreground">
          {tu || den
            ? "Không có lead nào được cấp quà trong khoảng ngày này."
            : "Chưa có lead nào được cấp quà. Số sẽ xuất hiện khi phụ huynh gửi phiếu nhận quà."}
        </p>
      ) : (
        <div className="mt-4 rounded-lg border border-border bg-card">
          {/* Ở 375px năm cột phải vừa khung: bớt đệm ngang, cho tiêu đề xuống dòng — cột «Tổng» không được nằm ngoài màn hình. */}
          <Table className="max-sm:[&_td]:px-1 max-sm:[&_th]:px-1 [&_thead_th]:whitespace-normal">
            <caption className="sr-only">Số lead theo bộ quà, mức đồng ý, học thử và ghi danh</caption>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-24 sm:min-w-36">Chỉ số</TableHead>
                {NGUON_QUA.map((n) => (
                  <TableHead key={n} className="text-right">
                    <Link href={duongDanLead(n)} className="underline underline-offset-4" title={`Mở danh sách lead đã nhận quà ${NHAN_NGUON_QUA[n]}`}>
                      {NHAN_NGUON_QUA[n]}
                    </Link>
                  </TableHead>
                ))}
                <TableHead className="text-right">Tổng</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {NHOM_HANG.map((nhom) => [
                nhom.ten && (
                  <TableRow key={nhom.ten} className="hover:bg-transparent">
                    <th scope="colgroup" colSpan={NGUON_QUA.length + 2} className="bg-muted px-2 py-1.5 text-left text-xs font-semibold text-muted-foreground">
                      {nhom.ten}
                    </th>
                  </TableRow>
                ),
                ...nhom.hang.map((h) => (
                  <TableRow key={h.khoa} data-chi-so={h.khoa}>
                    <th scope="row" className="px-2 py-2 text-left text-sm font-normal whitespace-normal text-foreground">
                      {h.nhan}
                      {h.phu && <span className="block text-xs text-muted-foreground">{h.phu}</span>}
                    </th>
                    {NGUON_QUA.map((n) => (
                      <TableCell key={n} className="text-right tabular-nums">
                        {baoCao.theoBo[n][h.khoa]}
                      </TableCell>
                    ))}
                    <TableCell className="text-right font-semibold tabular-nums">{baoCao.tong[h.khoa]}</TableCell>
                  </TableRow>
                )),
              ])}
            </TableBody>
          </Table>
        </div>
      )}

      <ul className="mt-3 max-w-[75ch] list-disc space-y-1 pl-5 text-xs text-muted-foreground">
        <li>
          Bảng này không có lượt xem, bắt đầu và hoàn thành trải nghiệm: các số đó đếm ẩn danh theo lượt máy ở mục «Phụ huynh dừng ở chặng nào» (cần quyền
          xem đối tác giới thiệu). Google Analytics (GA4) chỉ đếm người đã đồng ý cookie phân tích.
        </li>
        {trangLamBaiDiscTatGa4 && <li>Trang làm bài DISC tắt GA4 vì riêng tư, nên những mốc xảy ra trên trang đó không có cả ở GA4.</li>}
        <li>Khoảng ngày lọc theo «Ngày nhận lead» giống danh sách Lead. Hệ thống chưa lưu riêng thời điểm cấp quà.</li>
        <li>Học thử và ghi danh có thể đã có từ trước khi nhận quà, nên các số này không chứng minh là nhờ quà.</li>
        <li>Lead nhận hai bộ quà được đếm ở cả hai cột; cột Tổng chỉ đếm một lần.</li>
        <li>Phiếu nhận quà không ghi riêng ô nhận tin của người đã đồng ý tư vấn, nên hàng «Nhận nội dung» không gồm họ.</li>
      </ul>
    </section>
  );
}

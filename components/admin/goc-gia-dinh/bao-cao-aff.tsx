// Báo cáo «link giới thiệu (aff) theo trang Góc gia đình» (Owner 23/12/2026). Server component, dùng chung bộ lọc ngày của báo cáo chuyển đổi (form GET phía trên).
// Phạm vi do `lib/goc-gia-dinh/bao-cao/aff.ts` quyết: bảng SỐ là toàn hệ (chỉ đếm), danh sách TỪNG LEAD chỉ trong tầm nhìn cơ sở — màn phải nói đúng như vậy (luật 12).
import Link from "next/link";
import { NHAN_NGUON_QUA } from "@/lib/goc-gia-dinh/bao-cao/lead";
import type { BaoCaoAffGocGiaDinh } from "@/lib/goc-gia-dinh/bao-cao/aff";
import { DUONG_TRANG_QUA, TOI_DA_DONG_LEAD, type SoDem } from "@/lib/goc-gia-dinh/bao-cao/aff-tinh";
import { Badge } from "@/components/ui/badge";
import { PhanTrangBang } from "@/components/ui/phan-trang-bang";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const so = (n: number) => n.toLocaleString("vi-VN");
const ngayVn = (d: Date) => d.toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric" });

export function BaoCaoAffGocGiaDinhView({ baoCao }: { /** `null` = đọc dữ liệu lỗi. */ baoCao: BaoCaoAffGocGiaDinh | null }) {
  return (
    <section aria-labelledby="ggd-bao-cao-aff" className="space-y-6">
      <div>
        <h2 id="ggd-bao-cao-aff" className="text-base font-semibold text-foreground">
          Link giới thiệu (aff) theo trang
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Lượt bấm link aff vào từng trang Góc gia đình, số lượt điền số điện thoại, nhận quà, và lead đó của đối tác nào. Cùng khoảng «Ngày nhận lead» ở bộ lọc phía trên.
        </p>
      </div>

      {baoCao === null ? (
        <p role="alert" className="rounded-lg border border-state-warning bg-state-warning-soft px-3 py-2 text-sm text-state-warning-ink">
          Chưa đọc được số liệu link giới thiệu. Tải lại trang sau ít phút.
        </p>
      ) : (
        <>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Số liệu toàn hệ thống</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Chỉ là số đếm, không có tên hay số điện thoại của khách. Lượt bấm tính theo trang của link; «Điền SĐT» tính mỗi lead một lần ở trang khách để lại số (nhận
              quà, lưu bài DISC, tải ebook) và ở trang của bộ quà đã nhận. Học thử / ghi danh là trạng thái hiện tại của lead, không có nghĩa là nhờ quà. Số này đếm theo
              lead nên không bằng số «referral» ở màn Affiliate.
            </p>
            <div className="mt-3 overflow-x-auto rounded-lg border border-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Trang / đối tác</TableHead>
                    <TableHead className="text-right">Lượt bấm</TableHead>
                    <TableHead className="text-right">Điền SĐT</TableHead>
                    <TableHead className="text-right">Nhận quà</TableHead>
                    <TableHead className="text-right">Đồng ý tư vấn</TableHead>
                    <TableHead className="text-right">Có học thử</TableHead>
                    <TableHead className="text-right">Đã ghi danh</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {baoCao.trang.map((t) => (
                    <TrangRows key={t.nguon} t={t} />
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-foreground">Lead điền SĐT {baoCao.lead.phamVi === "TAT_CA" ? "(mọi cơ sở)" : "của cơ sở bạn"}</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {baoCao.lead.phamVi === "TAT_CA"
                ? "Mới nhất trước."
                : "Chỉ lead đã được chia về cơ sở bạn quản lý. Lead chỉ xin quà (chưa đồng ý tư vấn, chưa chọn cơ sở gần nhà) chưa được chia cơ sở nên không có ở đây — vẫn được đếm ở bảng trên."}{" "}
              Cột «Link aff» cho biết lead đến qua link của đối tác nào.
            </p>
            {baoCao.lead.dong.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">Chưa có lead nào trong khoảng này.</p>
            ) : (
              <div className="mt-3 rounded-lg border border-border">
                <PhanTrangBang tenDonVi="lead" cuonNgang>
                  <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Ngày nhận</TableHead>
                      <TableHead>Phụ huynh</TableHead>
                      <TableHead>Trang</TableHead>
                      <TableHead>Bộ quà đã nhận</TableHead>
                      <TableHead>Link aff</TableHead>
                      <TableHead>Đi tiếp</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {baoCao.lead.dong.map((l) => (
                      <TableRow key={l.id} data-testid="ggd-aff-lead">
                        <TableCell className="whitespace-nowrap">{ngayVn(l.ngay)}</TableCell>
                        <TableCell>
                          <Link href={`/leads/${l.id}`} className="underline underline-offset-4">
                            {l.ten ?? "Mở lead"}
                          </Link>
                        </TableCell>
                        <TableCell>{l.trang.map((n) => NHAN_NGUON_QUA[n]).join(", ")}</TableCell>
                        <TableCell>{l.boQua.length > 0 ? l.boQua.map((n) => NHAN_NGUON_QUA[n]).join(", ") : <span className="text-muted-foreground">Chưa nhận quà</span>}</TableCell>
                        <TableCell>
                          {l.doiTac ? (
                            <span>
                              {l.doiTac.ten} <span className="text-xs text-muted-foreground">({l.doiTac.ma})</span>
                            </span>
                          ) : (
                            <span className="text-muted-foreground">Không qua link aff</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {l.tuVan && <Badge variant="outline">Đồng ý tư vấn</Badge>}
                            {l.hocThu && <Badge variant="outline">Có học thử</Badge>}
                            {l.ghiDanh && <Badge variant="outline">Đã ghi danh</Badge>}
                            {!l.tuVan && !l.hocThu && !l.ghiDanh && <span className="text-xs text-muted-foreground">Chưa đi tiếp</span>}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                  </Table>
                </PhanTrangBang>
              </div>
            )}
            {baoCao.lead.biCat && <p className="mt-2 text-xs text-muted-foreground">Chỉ hiện {so(TOI_DA_DONG_LEAD)} lead mới nhất. Thu hẹp khoảng ngày để xem lead cũ hơn.</p>}
          </div>
        </>
      )}
    </section>
  );
}

function CacO({ d, dam }: { d: SoDem; dam?: boolean }) {
  const c = dam ? "text-right font-medium" : "text-right";
  return (
    <>
      <TableCell className={c}>{so(d.lead)}</TableCell>
      <TableCell className={c}>{so(d.nhanQua)}</TableCell>
      <TableCell className={c}>{so(d.tuVan)}</TableCell>
      <TableCell className={c}>{so(d.hocThu)}</TableCell>
      <TableCell className={c}>{so(d.ghiDanh)}</TableCell>
    </>
  );
}

function TrangRows({ t }: { t: BaoCaoAffGocGiaDinh["trang"][number] }) {
  return (
    <>
      <TableRow className="bg-muted/40" data-testid={`ggd-aff-trang-${t.nguon}`}>
        <TableCell className="font-medium">
          {NHAN_NGUON_QUA[t.nguon]} <code className="text-xs text-muted-foreground">{DUONG_TRANG_QUA[t.nguon]}</code>
          {t.bamLinkHong > 0 && <div className="text-xs font-normal text-muted-foreground">+ {so(t.bamLinkHong)} lượt bấm vào link đã thu hồi / hết hạn</div>}
        </TableCell>
        <TableCell className="text-right font-medium">{so(t.bam)}</TableCell>
        <CacO d={t.tong} dam />
      </TableRow>
      {t.doiTac.map((d) => (
        <TableRow key={d.partyId} data-testid={`ggd-aff-doi-tac-${t.nguon}`}>
          <TableCell className="pl-6">
            {d.ten} <span className="text-xs text-muted-foreground">({d.ma})</span>
          </TableCell>
          <TableCell className="text-right">{so(d.bam)}</TableCell>
          <CacO d={d} />
        </TableRow>
      ))}
      {t.khongAff.lead > 0 && (
        <TableRow data-testid={`ggd-aff-khong-aff-${t.nguon}`}>
          <TableCell className="pl-6 text-muted-foreground">Không qua link aff</TableCell>
          <TableCell className="text-right text-muted-foreground">—</TableCell>
          <CacO d={t.khongAff} />
        </TableRow>
      )}
    </>
  );
}

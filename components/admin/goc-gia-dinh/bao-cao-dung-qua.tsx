// Báo cáo «Mức dùng bộ quà» (Owner 24/12/2026). Server component, dùng chung bộ lọc ngày của báo cáo chuyển đổi. Số ẩn danh theo LƯỢT MÁY — màn phải nói đúng như vậy (luật 12).
import { NHAN_NGUON_QUA } from "@/lib/goc-gia-dinh/bao-cao/lead";
import type { BaoCaoDungQua } from "@/lib/goc-gia-dinh/bao-cao/dung-qua";
import type { SoBo } from "@/lib/goc-gia-dinh/bao-cao/dung-qua-tinh";
import { GIAY_CO_DUNG } from "@/lib/goc-gia-dinh/muc-dung-qua";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const so = (n: number) => n.toLocaleString("vi-VN");
const COT = ["Lượt mở", "Lượt máy mở", "Có dùng", "Xem hết", "Hết cả bộ"] as const;

export function BaoCaoDungQuaView({ baoCao }: { /** `null` = đọc dữ liệu lỗi. */ baoCao: BaoCaoDungQua | null }) {
  return (
    <section aria-labelledby="ggd-dung-qua">
      <h2 id="ggd-dung-qua" className="text-base font-semibold text-foreground">
        Mức dùng bộ quà
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Khách có mở quà, có dùng và có xem hết không. Số ẩn danh của toàn hệ thống, chỉ đếm máy đã đồng ý cookie phân tích, không gắn với khách hay lead nào.
      </p>
      {baoCao === null ? (
        <p role="alert" className="mt-3 rounded-lg border border-state-warning bg-state-warning-soft px-3 py-2 text-sm text-state-warning-ink">
          Chưa đọc được số liệu mức dùng quà. Tải lại trang sau ít phút.
        </p>
      ) : baoCao.every((b) => b.bo.mo === 0) ? (
        <p className="mt-3 rounded-lg border border-dashed border-border px-3 py-6 text-center text-sm text-muted-foreground">
          Không đo được: không có máy nào đã đồng ý cookie mở quà trong khoảng ngày này. Không có nghĩa là không ai mở.
        </p>
      ) : (
        <>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-muted-foreground">
            <li>Có dùng: món quà hiện trên màn hình từ {GIAY_CO_DUNG} giây. Xem hết: có dùng và đã cuộn tới cuối; riêng trò chơi là qua hết các màn.</li>
            <li>Hết cả bộ: máy đã xem hết mọi món đang mở của bộ. Hệ thống không biết gia đình có in ra hay làm theo ngoài đời không.</li>
            <li>Lượt máy: mỗi máy tính một lần trong tối đa 90 ngày. Khách chưa chọn hoặc từ chối cookie phân tích không được đếm, nên số thấp hơn thực tế.</li>
            <li>Số liệu giữ 12 tháng kể từ ngày mở món lần đầu, cũ hơn thì tự xoá.</li>
            <li>Ngày lọc là ngày mở món lần đầu. Chưa tính quà mở trong Cổng phụ huynh và các lần mở trước khi có tính năng này.</li>
          </ul>
          <div className="mt-3 overflow-x-auto rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bộ quà / món / link aff</TableHead>
                  {COT.map((c) => (
                    <TableHead key={c} className="text-right">
                      {c}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {baoCao.map((b) => (
                  <BoRows key={b.nguon} b={b} />
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </section>
  );
}

function BoRows({ b }: { b: BaoCaoDungQua[number] }) {
  return (
    <>
      <TableRow className="bg-muted/40" data-testid={`ggd-dung-qua-${b.nguon}`}>
        <TableCell className="font-medium">
          {NHAN_NGUON_QUA[b.nguon]}
          <div className="text-xs font-normal text-muted-foreground">máy mở, dùng, xem hết ít nhất một món</div>
        </TableCell>
        <CacO d={b.bo} dam />
      </TableRow>
      {b.mon.map((m) => (
        <TableRow key={m.id}>
          <TableCell className="pl-6">{m.ten}</TableCell>
          <O n={m.luotMo} />
          <O n={m.mo} />
          <O n={m.dung} />
          <O n={m.xong} />
          <O n={null} />
        </TableRow>
      ))}
      {b.doiTac.map((d) => (
        <TableRow key={d.partyId} data-testid={`ggd-dung-qua-aff-${b.nguon}`}>
          <TableCell className="pl-6">
            Link aff: {d.ten} <span className="text-xs text-muted-foreground">({d.ma})</span>
          </TableCell>
          <CacO d={d} />
        </TableRow>
      ))}
      {b.doiTac.length > 0 && b.khongAff.mo > 0 && (
        <TableRow>
          <TableCell className="pl-6 text-muted-foreground">Không qua link aff</TableCell>
          <CacO d={b.khongAff} />
        </TableRow>
      )}
    </>
  );
}

function CacO({ d, dam }: { d: SoBo; dam?: boolean }) {
  return (
    <>
      <O n={d.luotMo} dam={dam} />
      <O n={d.mo} dam={dam} />
      <O n={d.dung} dam={dam} />
      <O n={d.xong} dam={dam} />
      <O n={d.caBo} dam={dam} />
    </>
  );
}

function O({ n, dam }: { n: number | null; dam?: boolean }) {
  return <TableCell className={`text-right tabular-nums${dam ? " font-medium" : ""}`}>{n === null ? <span className="text-muted-foreground">—</span> : so(n)}</TableCell>;
}

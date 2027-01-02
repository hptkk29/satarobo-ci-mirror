// Bảng «Từng món quà» (Owner 30/12/2026): ba quà cạnh nhau, từ lượt vào trang tới lead có số điện thoại. Server component, dùng chung bộ lọc ngày của trang.
// Bảng XOAY NGANG (chỉ số = hàng, quà = cột) như báo cáo chuyển đổi. Chỉ số không có căn cứ thì in «Không đo được», không in 0.
// Hai nguồn đặt cạnh nhau để đối chiếu, KHÔNG nối: số máy ẩn danh (theo lựa chọn cookie) và số giao dịch thật của hệ thống (tài khoản, quà, lead).
import { NHAN_NGUON_QUA } from "@/lib/goc-gia-dinh/bao-cao/lead";
import type { SoKhachTheoNguon, SoTaiKhoanQua } from "@/lib/goc-gia-dinh/bao-cao/qua-tai-khoan-tinh";
import type { BaoCaoTheoQua, ChiSoLead, ChiSoMay, OSo, SoLuotVao, SoTheoQua } from "@/lib/goc-gia-dinh/bao-cao/theo-qua-tinh";
import { NGUON_QUA } from "@/lib/goc-gia-dinh/hop-dong";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const HANG_MAY: readonly { khoa: ChiSoMay; nhan: string; phu?: string }[] = [
  { khoa: "truyCap", nhan: "Vào trang" },
  { khoa: "batDau", nhan: "Bắt đầu", phu: "Tủ sách: mở trang mẫu" },
  { khoa: "hoanThanh", nhan: "Làm xong" },
  { khoa: "xemKetQua", nhan: "Xem kết quả", phu: "Tủ sách: xem hết trang mẫu" },
  { khoa: "xemGiaTri", nhan: "Đã xem phần giá trị", phu: "Kết quả hoặc báo cáo mẫu, review sách đầu tiên" },
  { khoa: "bamCta", nhan: "Bấm nút vào Site phụ huynh", phu: "Cả khách và người đã đăng nhập" },
  { khoa: "bamGoogle", nhan: "Bấm Google hoặc đăng nhập" },
];
const HANG_VAO: readonly { khoa: ChiSoMay; nhan: string; phu?: string }[] = [
  { khoa: "dangNhap", nhan: "Đăng nhập được từ nút của quà", phu: "Mỗi lượt chỉ tính cho một quà" },
  { khoa: "taiKhoanMoi", nhan: "Tạo tài khoản mới từ nút của quà" },
];
const HANG_LEAD: readonly { khoa: ChiSoLead; nhan: string }[] = [
  { khoa: "leadMoi", nhan: "Lead mới từ email" },
  { khoa: "leadCoSo", nhan: "Trong đó đã thêm số điện thoại" },
  { khoa: "leadNhieuQua", nhan: "Trong đó dùng từ hai quà" },
];
type HeThong = { quaTaiKhoan: readonly SoTaiKhoanQua[]; khachTheoNguon: readonly SoKhachTheoNguon[] };
const HANG_TAI_KHOAN: readonly { khoa: string; nhan: string; phu?: string; lay: (q: SoTaiKhoanQua, k: SoKhachTheoNguon) => number }[] = [
  { khoa: "tkNhan", nhan: "Tài khoản đã nhận quà", lay: (q) => q.nhan },
  { khoa: "tkMoi", nhan: "Trong đó tài khoản vừa tạo", lay: (q) => q.moi },
  { khoa: "khachMoi", nhan: "Khách mới", phu: "Nhận quà này đầu tiên", lay: (_, k) => k.nguoi - k.daCo },
  { khoa: "khachCu", nhan: "Khách cũ, chưa liên kết học viên", phu: "Nhận quà này đầu tiên", lay: (_, k) => k.daCo - k.daCoHocVien },
  { khoa: "khachHocVien", nhan: "Phụ huynh đã liên kết học viên", phu: "Nhận quà này đầu tiên", lay: (_, k) => k.daCoHocVien },
];
const so = (n: number) => n.toLocaleString("vi-VN");
/** Hai số phải cùng đo trọn khoảng lọc; một số bắt đầu muộn hơn thì tỷ lệ sai ⇒ không in. */
const tyLeBam = ({ truyCap: v, bamGoogle: b }: SoTheoQua) =>
  v.so && b.so !== null && b.tuNgay === v.tuNgay ? `${((b.so / v.so) * 100).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}%` : "—";
const oChu = (o: OSo) => (o.so === null ? "không đo được" : so(o.so));
const luotVao = (v: SoLuotVao) => (v.tong.so === null ? "không đo được" : `${so(v.tong.so)}, trong đó ${so(v.khongRo)} không quy được về món quà nào`);
const ngayVn = (ymd: string) => ymd.split("-").reverse().join("/");

export function BaoCaoTheoQuaView({ baoCao, heThong }: { /** `null` = đọc dữ liệu lỗi. */ baoCao: BaoCaoTheoQua | null; /** Số tài khoản thật; `null` = đọc dữ liệu lỗi. */ heThong: HeThong | null }) {
  const nhom = (ten: string) => (
    <TableRow className="hover:bg-transparent">
      <th scope="colgroup" colSpan={NGUON_QUA.length + 1} className="bg-muted px-2 py-1.5 text-left text-xs font-semibold text-muted-foreground">
        {ten}
      </th>
    </TableRow>
  );
  const dau = (nhan: string, phu?: string) => (
    <th scope="row" className="px-2 py-2 text-left text-sm font-normal whitespace-normal text-foreground">
      {nhan}
      {phu && <span className="block text-xs text-muted-foreground">{phu}</span>}
    </th>
  );
  const hangMay = (h: { khoa: ChiSoMay; nhan: string; phu?: string }, bc: BaoCaoTheoQua) => (
    <TableRow key={h.khoa} data-chi-so={h.khoa}>
      {dau(h.nhan, h.phu)}
      {NGUON_QUA.map((n) => {
        const o = bc[n][h.khoa];
        return (
          <TableCell key={n} className="text-right tabular-nums whitespace-normal">
            {o.so === null ? <span className="text-muted-foreground">Không đo được</span> : so(o.so)}
            {o.tuNgay && <span className="block text-xs text-muted-foreground">từ {ngayVn(o.tuNgay)}</span>}
          </TableCell>
        );
      })}
    </TableRow>
  );
  return (
    <section aria-labelledby="ggd-theo-qua">
      <h2 id="ggd-theo-qua" className="text-base font-semibold text-foreground">
        Từng món quà
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">Ba món quà cạnh nhau, theo khoảng ngày đang lọc. Đơn vị ghi ở đầu mỗi nhóm; đừng chia số nhóm này cho nhóm kia.</p>
      {baoCao === null ? (
        <p role="alert" className="mt-3 rounded-lg border border-state-warning bg-state-warning-soft px-3 py-2 text-sm text-state-warning-ink">
          Chưa đọc được số liệu từng món quà. Tải lại trang sau ít phút.
        </p>
      ) : (
        <div className="mt-3 rounded-lg border border-border bg-card" data-testid="ggd-theo-qua">
          <Table className="max-sm:[&_td]:px-1 max-sm:[&_th]:px-1 [&_thead_th]:whitespace-normal">
            <caption className="sr-only">Lượt máy và lead theo từng món quà</caption>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-32 sm:min-w-48">Chỉ số</TableHead>
                {NGUON_QUA.map((n) => (
                  <TableHead key={n} className="text-right">
                    {NHAN_NGUON_QUA[n]}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {nhom("Quà đã xem. Lượt máy đã đồng ý cookie, một máy một ngày tính một lần")}
              {HANG_MAY.map((h) => hangMay(h, baoCao))}
              <TableRow data-chi-so="tyLeBam">
                {dau("Tỷ lệ bấm Google trên lượt vào trang", "Hai dòng cùng đơn vị ở nhóm này")}
                {NGUON_QUA.map((n) => (
                  <TableCell key={n} className="text-right tabular-nums">
                    {tyLeBam(baoCao[n])}
                  </TableCell>
                ))}
              </TableRow>
              {nhom("Quà dẫn đến đăng nhập. Cùng đơn vị với nhóm trên")}
              {HANG_VAO.map((h) => hangMay(h, baoCao))}
              {nhom("Quà đã nhận. Tài khoản thật, không phụ thuộc cookie")}
              {HANG_TAI_KHOAN.map((h) => (
                <TableRow key={h.khoa} data-chi-so={h.khoa}>
                  {dau(h.nhan, h.phu)}
                  {NGUON_QUA.map((n) => {
                    const q = heThong?.quaTaiKhoan.find((x) => x.qua === n);
                    const k = heThong?.khachTheoNguon.find((x) => x.qua === n);
                    return (
                      <TableCell key={n} className="text-right tabular-nums whitespace-normal">
                        {q && k ? so(h.lay(q, k)) : <span className="text-muted-foreground">Không đọc được</span>}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
              {nhom("Lead duy nhất, mỗi lead nằm ở đúng một quà: quà nhận đầu tiên")}
              {HANG_LEAD.map((h) => (
                <TableRow key={h.khoa} data-chi-so={h.khoa}>
                  {dau(h.nhan)}
                  {NGUON_QUA.map((n) => (
                    <TableCell key={n} className="text-right tabular-nums">
                      {so(baoCao[n][h.khoa])}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="max-w-[75ch] px-3 pt-3 text-sm text-foreground" data-testid="ggd-theo-qua-tong">
            Cả ba quà: đăng nhập được {luotVao(baoCao.tong.dangNhap)}; tạo tài khoản mới {luotVao(baoCao.tong.taiKhoanMoi)}; quay lại vào ngày khác {oChu(baoCao.tong.quayLai)};{" "}
            {so(baoCao.tong.lead)} lead duy nhất.
          </p>
          <ul className="max-w-[75ch] list-disc space-y-1 px-3 py-2 pl-8 text-xs text-muted-foreground">
            <li>
              Không đo được: khoảng ngày này không có máy nào đã đồng ý cookie vào trang quà, hoặc bước đó chưa ghi được lần nào. Không có nghĩa là không ai làm. Khách
              chưa chọn hoặc từ chối cookie phân tích không được ghi gì, nên hai nhóm lượt máy thấp hơn thực tế. «Từ ngày» dưới một số: chỉ có số từ ngày đó.
            </li>
            <li>
              Quà dẫn đến đăng nhập: trang của quà mà khách được đưa về ngay sau lượt đăng nhập đó. Xem hai quà trong ngày rồi đăng nhập từ một nút thì chỉ quà có nút đó được
              tính. Đăng nhập thẳng ở trang đăng nhập thì không tính cho quà nào.
            </li>
            <li>
              Quà đã nhận và lead đếm từ giao dịch thật nên đủ cả người không đồng ý cookie. Đừng chia số giao dịch cho số lượt máy: hai nhóm không cùng tập người. Khách mới, khách
              cũ và phụ huynh đã liên kết học viên cộng lại là số người nhận quà đó đầu tiên.
            </li>
            <li>
              Site phụ huynh chạy ở tên miền riêng, không nhận ra máy đã vào trang quà. Việc làm trong Site phụ huynh chỉ xem được ở nhóm tài khoản và nhóm lead, không có ở nhóm lượt
              máy.
            </li>
            <li>Bảng này tính theo từng ngày nên số có thể cao hơn mục «Phụ huynh dừng ở chặng nào», nơi một máy chỉ tính một lần cho cả khoảng.</li>
            <li>Chiến dịch utm chỉ dùng để xem số máy ở mục dưới. Hoa hồng đối tác và nguồn của lead tính theo cơ chế riêng, không lấy từ bảng này.</li>
            <li>Tỷ lệ bấm Google in «—» khi chưa có lượt vào trang hoặc hai số không bắt đầu từ cùng một ngày: lọc từ ngày sau đó để thấy tỷ lệ.</li>
            <li>Bấm Google hoặc đăng nhập: từ bản 30/12/2026 không còn tính lượt bấm Điều khoản, Chính sách và lối email. Đừng so số trước và sau ngày đó.</li>
            <li>Lead mới từ email: lead hệ thống tự tạo khi khách nhận quà bằng tài khoản chưa có số điện thoại, đếm theo ngày tạo. Khách đã có số đi theo phiếu thường, xem ở Báo cáo chuyển đổi.</li>
            <li>Đã thêm số điện thoại: số trùng với một lead khác thì chỉ được ghi chú vào lịch sử, chưa tính ở đây.</li>
            <li>Lead chưa gán cơ sở chỉ người xem được toàn hệ thống mới thấy, nên số lead của người xem theo cơ sở có thể thấp hơn thực tế.</li>
          </ul>
        </div>
      )}
    </section>
  );
}

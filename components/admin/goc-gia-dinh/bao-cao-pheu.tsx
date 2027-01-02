// Báo cáo phễu «Góc gia đình» (Owner 27/12/2026): phụ huynh rơi ở chặng nào. Server component, dùng chung bộ lọc ngày của báo cáo chuyển đổi.
// Đơn vị là MÁY đã đồng ý cookie phân tích (xem `pheu-tinh.ts`); mẫu số 0 thì in «—», không in 0% (luật 12).
import { NHAN_NGUON_QUA } from "@/lib/goc-gia-dinh/bao-cao/lead";
import type { BaoCaoPheu } from "@/lib/goc-gia-dinh/bao-cao/pheu";
import { MAU_TOI_THIEU, type MocTaiKhoan, type PheuTinhNang, type TyLe } from "@/lib/goc-gia-dinh/bao-cao/pheu-tinh";
import type { TenSuKien } from "@/lib/goc-gia-dinh/su-kien";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const NHAN_BAC: Partial<Record<TenSuKien, string>> = {
  family_feature_view: "Vào trang",
  experience_start: "Bắt đầu làm",
  experience_complete: "Làm xong",
  result_view: "Xem kết quả",
  gift_preview_view: "Cuộn tới lời mời quà",
  gift_claim_click: "Bấm nhận quà",
  gift_granted: "Nhận được quà",
  value_view: "Đã xem phần giá trị (review đầu tiên, báo cáo mẫu)",
  auth_start: "Bấm Google hoặc đăng nhập",
  module_enter: "Đăng nhập xong, được đưa vào Cổng",
};
const NHAN_TAI_KHOAN: Record<MocTaiKhoan["suKien"], string> = {
  auth_start: "Bấm tạo tài khoản hoặc đăng nhập ở Góc gia đình",
  account_created: "Tạo tài khoản mới",
  auth_success: "Đăng nhập được",
  auth_failure: "Có lần đăng nhập không được",
  profile_completed: "Điền xong hồ sơ sau khi vào bằng Google",
  portal_entry: "Mở trang chủ hoặc trang Quà tặng trong Cổng",
  trial_registration: "Gửi phiếu đăng ký học thử",
};
const so = (n: number) => n.toLocaleString("vi-VN");
const phanTram = (t: TyLe) => (t.mau === 0 ? "—" : `${((t.tu / t.mau) * 100).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}%`);
/** Ô tỷ lệ lớn: không có mẫu nào thì nói là không đo được. */
const giaO = (t: TyLe) => (t.mau === 0 ? "Không đo được" : phanTram(t));
const ngayVn = (ymd: string) => ymd.split("-").reverse().join("/");

export function BaoCaoPheuView({ baoCao }: { /** `null` = đọc dữ liệu lỗi. */ baoCao: BaoCaoPheu | null }) {
  const coSo = baoCao !== null && (baoCao.hub.xem > 0 || baoCao.hub.theoThe.some((t) => t.may > 0) || baoCao.tinhNang.some((t) => t.coDuLieu) || baoCao.taiKhoan.some((m) => m.may) || baoCao.quaTaiKhoan.some((q) => q.nhan > 0));
  return (
    <section aria-labelledby="ggd-pheu">
      <h2 id="ggd-pheu" className="text-base font-semibold text-foreground">
        Phụ huynh dừng ở chặng nào
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Số ẩn danh của toàn hệ thống, chỉ đếm máy đã đồng ý cookie phân tích, không gắn với khách hay lead nào. Khách chưa chọn hoặc từ chối không được ghi, nên số thấp hơn
        thực tế.
        {baoCao?.ngayDau ? ` Bắt đầu đếm từ ${ngayVn(baoCao.ngayDau)}; trước ngày đó không có số.` : ""}
      </p>
      {baoCao === null ? (
        <p role="alert" className="mt-3 rounded-lg border border-state-warning bg-state-warning-soft px-3 py-2 text-sm text-state-warning-ink">
          Chưa đọc được số liệu các chặng. Tải lại trang sau ít phút.
        </p>
      ) : !coSo ? (
        <p className="mt-3 rounded-lg border border-dashed border-border px-3 py-6 text-center text-sm text-muted-foreground">
          {baoCao.ngayDau ? "Không đo được: không có máy nào đã đồng ý cookie trong khoảng ngày này." : "Chưa có dữ liệu. Số chỉ được đếm từ ngày tính năng này lên, không tính ngược các lượt xem trước đó."}
        </p>
      ) : (
        <>
          <dl className="mt-3 grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
            <O ten="Bấm vào một công cụ" gia={giaO(baoCao.hub.bam)} phu={`${so(baoCao.hub.bam.tu)} / ${so(baoCao.hub.xem)} lượt máy xem trang tổng`} />
            <O ten="Quay lại vào ngày khác" gia={giaO(baoCao.quayLai)} phu={`${so(baoCao.quayLai.tu)} / ${so(baoCao.quayLai.mau)} máy đã đồng ý cookie có xem trang`} />
            <O ten="Nhận từ hai bộ quà" gia={phanTram(baoCao.nhanHaiBo)} phu={`${so(baoCao.nhanHaiBo.tu)} / ${so(baoCao.nhanHaiBo.mau)} tài khoản có nhận quà`} />
            <O ten="Nhận đủ ba bộ quà" gia={phanTram(baoCao.nhanDuBaBo)} phu={`${so(baoCao.nhanDuBaBo.tu)} / ${so(baoCao.nhanDuBaBo.mau)} tài khoản có nhận quà`} />
          </dl>
          {baoCao.hub.xem > 0 && (
            <p className="mt-2 text-xs text-muted-foreground">
              Thẻ được bấm trên trang tổng: {baoCao.hub.theoThe.map((t) => `${NHAN_NGUON_QUA[t.nguon]} ${so(t.may)} lượt máy`).join(" · ")}.
            </p>
          )}
          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            {baoCao.tinhNang.map((t) => (
              <BangTinhNang key={t.nguon} t={t} />
            ))}
          </div>
          <KhoiVaoCong baoCao={baoCao} />
          <BangTaiKhoan moc={baoCao.taiKhoan} />
          <BangTach
            baoCao={baoCao}
            cot="doiTac"
            tieuDe="Theo link đối tác (lượt máy)"
            khongCo="Không qua link"
            rong="Chưa có lượt máy nào vào qua link đối tác trong khoảng ngày này."
            nhan={(k) => `${baoCao.tenDoiTac[k]?.ten ?? k} (${baoCao.tenDoiTac[k]?.ma ?? "?"})`}
          />
          <BangTach
            baoCao={baoCao}
            cot="chienDich"
            tieuDe="Theo chiến dịch utm (lượt máy)"
            khongCo="Không có utm"
            rong="Chưa có lượt máy nào mang chiến dịch utm trong khoảng ngày này."
            nhan={(k) => k}
          />
          <ul className="mt-3 max-w-[75ch] list-disc space-y-1 pl-5 text-xs text-muted-foreground">
            <li>Đi tiếp: trong số lượt máy đã qua bậc liền trên, bao nhiêu phần có thêm bậc này. Lượt vào giữa chừng vẫn nằm ở cột Lượt máy, nên bậc dưới có thể nhiều hơn bậc trên.</li>
            <li>Hai bậc «Cuộn tới lời mời quà» và «Bấm nhận quà» thuộc phiếu nhận quà cũ, chỉ hiện khi khoảng ngày đang lọc còn máy đi qua phiếu đó.</li>
            <li>Rơi nhiều nhất: bậc có tỷ lệ đi tiếp thấp nhất, chỉ xét khi bậc liền trên có từ {MAU_TOI_THIEU} lượt máy.</li>
            <li>Sức khỏe ẩn lời mời quà khi có cảnh báo, và người đã để lại số từ trước nhận quà bằng nút riêng, DISC có bước nhập số không qua lời mời; bậc «Cuộn tới lời mời quà» không gồm các nhóm đó.</li>
            <li>Nhận từ hai bộ và nhận đủ ba bộ: đếm tài khoản thật, chỉ tính các bộ nhận trong khoảng ngày đang lọc.</li>
            <li>
              Site phụ huynh ở tên miền riêng không nhận ra máy đã vào Góc gia đình, nên lượt đăng nhập, lượt mở Cổng và bộ quà nhận ở tên miền đó không có trong số máy. Hệ thống
              không tính tỷ lệ từ máy sang việc làm trong Cổng; xem số tài khoản thật ở các bảng «Tài khoản theo quà» và «Khách theo quà đưa họ vào».
            </li>
            <li>
              Một gia đình dùng hai máy là hai máy. Xoá cookie, quá 90 ngày, thì tính thêm một máy. Khách đồng ý cookie giữa
              chừng chỉ được đếm từ lúc đó.
            </li>
            <li>Số liệu giữ 12 tháng, cũ hơn thì tự xoá.</li>
          </ul>
        </>
      )}
    </section>
  );
}

function O({ ten, gia, phu }: { ten: string; gia: string; phu: string }) {
  return (
    <div className="bg-card p-3">
      <dt className="text-xs text-muted-foreground">{ten}</dt>
      <dd className="mt-1 text-lg font-semibold tabular-nums text-foreground">{gia}</dd>
      <dd className="text-xs text-muted-foreground">{phu}</dd>
    </div>
  );
}

function BangTaiKhoan({ moc }: { moc: MocTaiKhoan[] }) {
  return (
    <div className="mt-4 rounded-lg border border-border bg-card" data-testid="ggd-pheu-tai-khoan">
      <h3 className="border-b border-border px-3 py-2 text-sm font-medium text-foreground">Tài khoản và đăng ký học thử</h3>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Việc đã làm</TableHead>
            <TableHead className="text-right">Số máy</TableHead>
            <TableHead className="text-right">Trong số máy đã bấm</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {moc.map((m) => (
            <TableRow key={m.suKien}>
              <TableCell className="whitespace-normal">
                {NHAN_TAI_KHOAN[m.suKien]}
                {m.may !== null && m.ngayDau && <span className="block text-xs text-muted-foreground">Có số từ {ngayVn(m.ngayDau)}</span>}
              </TableCell>
              <TableCell className="text-right tabular-nums">{m.may === null ? <span className="text-muted-foreground">Không đo được</span> : so(m.may)}</TableCell>
              <TableCell className="text-right tabular-nums">{m.trongSoDaBam ? phanTram(m.trongSoDaBam) : <span className="text-muted-foreground">—</span>}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <ul className="max-w-[75ch] list-disc space-y-1 px-3 py-2 pl-8 text-xs text-muted-foreground">
        <li>Chỉ gồm máy đã đồng ý cookie phân tích và từng vào Góc gia đình; mỗi việc một máy tính một lần. Người dùng máy có thể là nhân sự.</li>
        <li>Không đo được: khoảng ngày này không có máy nào đã đồng ý cookie, hoặc bước đó chưa ghi được lần nào. Không có nghĩa là không ai làm.</li>
        <li>Trong số máy đã bấm: trong các máy có bấm ở dòng đầu, bao nhiêu phần có thêm việc này trong cùng khoảng ngày.</li>
        <li>Tạo tài khoản mới không gồm việc kích hoạt tài khoản do trung tâm lập sẵn.</li>
      </ul>
    </div>
  );
}

/** Luồng hiện nay của cả ba quà: phễu theo máy, rồi số tài khoản thật theo quà khởi đầu. */
function KhoiVaoCong({ baoCao }: { baoCao: BaoCaoPheu }) {
  const bo = baoCao.tinhNang.map((t) => ({ nguon: t.nguon, ...t.vaoCong }));
  const tyLe = (t: TyLe | null) => (t === null ? "không đo" : `${phanTram(t)} (${so(t.tu)}/${so(t.mau)})`);
  return (
    <div className="mt-4 rounded-lg border border-border bg-card" data-testid="ggd-vao-cong">
      <h3 className="border-b border-border px-3 py-2 text-sm font-medium text-foreground">Từ trang quà tới lúc đăng nhập xong</h3>
      <div className="grid gap-4 p-3 lg:grid-cols-3">
        {bo.map((b) => (
          <div key={b.nguon} className="overflow-x-auto" data-testid={`ggd-vao-cong-${b.nguon}`}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{NHAN_NGUON_QUA[b.nguon]}</TableHead>
                  <TableHead className="text-right">Số máy</TableHead>
                  <TableHead className="text-right">Đi tiếp</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {b.bac.map((x) => (
                  <TableRow key={x.suKien}>
                    <TableCell className="whitespace-normal">{NHAN_BAC[x.suKien]}</TableCell>
                    <TableCell className="text-right tabular-nums whitespace-normal">{b.bac.some((y) => y.may > 0) ? so(x.may) : <span className="text-muted-foreground">Không đo được</span>}</TableCell>
                    <TableCell className="text-right tabular-nums">{x.diTiep ? phanTram(x.diTiep) : "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {b.chienDich.some((c) => c.khoa !== null) && (
              <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                {b.chienDich.map((c) => (
                  <li key={c.khoa ?? ""}>
                    {c.khoa ?? "Không có utm"}: {c.may.map(so).join(" → ")} máy
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
      <div className="overflow-x-auto border-t border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tài khoản theo quà</TableHead>
              <TableHead className="text-right">Đã nhận</TableHead>
              <TableHead className="text-right">Tài khoản mới</TableHead>
              <TableHead className="text-right">Đã có hồ sơ khách</TableHead>
              <TableHead className="text-right">Có mở sách</TableHead>
              <TableHead className="text-right">Còn mở sau 7 ngày</TableHead>
              <TableHead className="text-right">Còn mở sau 30 ngày</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {baoCao.quaTaiKhoan.map((q) => (
              <TableRow key={q.qua} data-testid={`ggd-qua-tk-${q.qua}`}>
                <TableCell>{NHAN_NGUON_QUA[q.qua]}</TableCell>
                {[so(q.nhan), so(q.moi), so(q.lead), q.coDung === null ? "không đo" : so(q.coDung), tyLe(q.conDung7), tyLe(q.conDung30)].map((v, i) => (
                  <TableCell key={i} className="text-right tabular-nums">
                    {v}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="overflow-x-auto border-t border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Khách theo quà đưa họ vào</TableHead>
              <TableHead className="text-right">Số người</TableHead>
              <TableHead className="text-right">Tài khoản mới, email đã xác minh</TableHead>
              <TableHead className="text-right">Người liên hệ mới có email</TableHead>
              <TableHead className="text-right">Đã thêm số điện thoại</TableHead>
              <TableHead className="text-right">Khách đã có từ trước</TableHead>
              <TableHead className="text-right">Trong đó đã liên kết học viên</TableHead>
              <TableHead className="text-right">Nhận thêm quà khác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {baoCao.khachTheoNguon.map((k) => (
              <TableRow key={k.qua} data-testid={`ggd-khach-${k.qua}`}>
                <TableCell>{NHAN_NGUON_QUA[k.qua]}</TableCell>
                {[k.nguoi, k.taiKhoanMoi, k.lienHeMoi, k.lienHeMoiCoSdt, k.daCo, k.daCoHocVien, k.thamBoKhac].map((v, i) => (
                  <TableCell key={i} className="text-right tabular-nums">
                    {so(v)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ul className="max-w-[75ch] list-disc space-y-1 px-3 py-2 pl-8 text-xs text-muted-foreground">
        <li>Khách theo quà đưa họ vào: mỗi người chỉ nằm ở MỘT dòng, theo bộ quà nhận đầu tiên, nên dùng hai quà vẫn là một người.</li>
        <li>Người liên hệ mới có email: tài khoản mới mà trước đó chưa có hồ sơ khách nào trùng số điện thoại hoặc email. Từ bản 30/12/2026 họ được tự tạo lead khi nhận quà, xem ở mục «Từng món quà».</li>
        <li>Khách đã có từ trước: tài khoản hoặc hồ sơ khách tạo trước khi nhận quà.</li>
        <li>Bảng trên cùng chỉ gồm máy đã đồng ý cookie phân tích nên thấp hơn thực tế; số người thật xem ở hai bảng dưới. Người đã đăng nhập sẵn mà bấm nút thì có ở bậc cuối, không có ở bậc bấm.</li>
        <li>Đã xem phần giá trị: bản hotfix 30/12/2026 đổi mốc từ «đọc hết trang mẫu» sang «đã xem review đầu tiên hoặc phần cá nhân hoá của báo cáo mẫu». Đừng so số trước và sau ngày đó.</li>
        <li>Bấm Google hoặc đăng nhập: cũng từ bản 30/12/2026, không còn tính lượt bấm Điều khoản, Chính sách và lối email, nên số từ ngày đó thấp hơn trước.</li>
        <li>Tài khoản theo quà: đếm tài khoản thật có bấm nút khi trang đang mời nhận bộ quà. Tài khoản mới: tạo trong 24 giờ trước khi nhận, tính cho bộ đầu tiên, nên dùng nhiều quà vẫn là một.</li>
        <li>Đã có hồ sơ khách: tài khoản có số điện thoại trùng một hồ sơ khách đang có, gồm cả khách cũ.</li>
        <li>Còn mở sau 7 hoặc 30 ngày: chia cho các tài khoản đã nhận đủ chừng đó ngày. Sức khỏe và DISC không đo mức dùng vì dữ liệu sức khỏe và kết quả DISC không đưa vào báo cáo.</li>
      </ul>
    </div>
  );
}

function BangTinhNang({ t }: { t: PheuTinhNang }) {
  return (
    <div className="rounded-lg border border-border bg-card" data-testid={`ggd-pheu-${t.nguon}`}>
      <h3 className="border-b border-border px-3 py-2 text-sm font-medium text-foreground">{NHAN_NGUON_QUA[t.nguon]}</h3>
      {t.coDuLieu ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Bậc</TableHead>
              <TableHead className="text-right">Lượt máy</TableHead>
              <TableHead className="text-right">Đi tiếp</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {t.bac.map((b) => (
              <TableRow key={b.suKien} className={b.roiNhieuNhat ? "bg-state-warning-soft" : undefined}>
                <TableCell className="whitespace-normal">
                  {NHAN_BAC[b.suKien] ?? b.suKien}
                  {b.roiNhieuNhat && <span className="block text-xs font-medium text-state-warning-ink">Rơi nhiều nhất ở đây</span>}
                </TableCell>
                <TableCell className="text-right tabular-nums">{so(b.may)}</TableCell>
                <TableCell className="text-right tabular-nums">{b.diTiep ? phanTram(b.diTiep) : <span className="text-muted-foreground">—</span>}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <p className="px-3 py-6 text-center text-sm text-muted-foreground">Không đo được: chưa có máy nào đã đồng ý cookie trong khoảng ngày này.</p>
      )}
    </div>
  );
}

function BangTach({ baoCao, cot, tieuDe, khongCo, rong, nhan }: { baoCao: BaoCaoPheu; cot: "doiTac" | "chienDich"; tieuDe: string; khongCo: string; rong: string; nhan: (khoa: string) => string }) {
  // Chỉ có dòng «không có» thì bảng lặp lại các bảng trên.
  const bo = baoCao.tinhNang.filter((t) => t[cot].some((d) => d.khoa !== null));
  if (bo.length === 0) return <p className="mt-3 text-xs text-muted-foreground">{rong}</p>;
  return (
    <div className="mt-4 overflow-x-auto rounded-lg border border-border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{tieuDe}</TableHead>
            <TableHead className="text-right">Vào trang</TableHead>
            <TableHead className="text-right">Làm xong</TableHead>
            <TableHead className="text-right">Bấm nhận</TableHead>
            <TableHead className="text-right">Nhận quà</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {bo.flatMap((t) =>
            t[cot].map((d) => (
              <TableRow key={`${t.nguon}-${d.khoa ?? ""}`} data-testid={`ggd-pheu-${cot}-${t.nguon}`}>
                <TableCell>
                  {NHAN_NGUON_QUA[t.nguon]} · {d.khoa ? nhan(d.khoa) : khongCo}
                </TableCell>
                {[d.vao, d.lamXong, d.bamNhan, d.nhanQua].map((n, i) => (
                  <TableCell key={i} className="text-right tabular-nums">
                    {n === null ? <span className="text-muted-foreground">—</span> : so(n)}
                  </TableCell>
                ))}
              </TableRow>
            )),
          )}
        </TableBody>
      </Table>
    </div>
  );
}

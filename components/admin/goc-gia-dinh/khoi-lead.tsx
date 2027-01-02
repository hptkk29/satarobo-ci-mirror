// Hai khối của trang CHI TIẾT lead: cảnh báo «hệ thống đang chặn gọi mời học» (đầu trang) và khối thông tin Góc gia đình.
// Cổng chặn nằm ở MÁY CHỦ và đi theo DỮ LIỆU (`familyConsentStage`), không theo cờ V2: người gọi quyết có vẽ cảnh báo theo cùng dữ liệu đó.
import { TriangleAlert } from "lucide-react";
import { CAC_VIEC_BI_CHAN, CANH_BAO_CHUA_DONG_Y_TU_VAN, NHAN_NGUON_QUA, type ThongTinGocGiaDinh } from "@/lib/goc-gia-dinh/bao-cao/lead";
import { CATALOG_QUA } from "@/lib/goc-gia-dinh/qua/catalog";
import { formatDateTimeVNZoned } from "@/lib/format/date";

/** `children` = lối ghi nhận «phụ huynh yêu cầu tư vấn» cho người có quyền. */
export function CanhBaoKhongMoiHoc({ tt, children }: { tt: ThongTinGocGiaDinh; children?: React.ReactNode }) {
  if (!tt.canhBaoKhongMoiHoc) return null;
  return (
    <div role="alert" className="mb-4 flex items-start gap-3 rounded-xl border border-state-warning bg-state-warning-soft p-4 text-state-warning-ink">
      <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
      <div className="min-w-0">
        <p className="text-sm font-bold">{CANH_BAO_CHUA_DONG_Y_TU_VAN}</p>
        {tt.dongY && <p className="mt-1 text-sm">Mức đồng ý hiện tại: {tt.dongY.nhan}.</p>}
        <p className="mt-1 text-sm">{CAC_VIEC_BI_CHAN}</p>
        {children}
      </div>
    </div>
  );
}

export function KhoiGocGiaDinhLead({ tt }: { tt: ThongTinGocGiaDinh }) {
  const dong: [string, string][] = [
    ["Nguồn", tt.nguon.map((n) => NHAN_NGUON_QUA[n]).join(", ") || "—"],
    ...(tt.quaDauTien ? ([["Quà đầu tiên", NHAN_NGUON_QUA[tt.quaDauTien]]] as [string, string][]) : []),
    ...(tt.taoLuc ? ([["Vào danh sách lúc", formatDateTimeVNZoned(tt.taoLuc)]] as [string, string][]) : []),
    ...(tt.tuTaiKhoan ? ([["Cách vào", "Nhận quà bằng tài khoản, lúc đó chưa có số"]] as [string, string][]) : []),
    ...(tt.coSo === null ? [] : ([["Số điện thoại", tt.coSo ? "Đã có số" : "Chưa có số"]] as [string, string][])),
    ["Bộ quà đã cấp", tt.nguon.map((n) => CATALOG_QUA[n].ten).join(", ") || "Chưa cấp bộ nào"],
    // Lead thường rồi mới nhận quà giữ cột NULL ⇒ KHÔNG gắn nhãn đồng ý (không có dòng này).
    ...(tt.dongY ? ([["Trạng thái đồng ý", tt.dongY.nhan]] as [string, string][]) : []),
    ...(tt.tuVanLuc ? ([["Đồng ý tư vấn lúc", formatDateTimeVNZoned(tt.tuVanLuc)]] as [string, string][]) : []),
    ["Phân loại học thử", tt.trialLead ? "Trial Lead" : "Chưa có dữ liệu học thử"],
  ];
  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <h2 className="mb-3 text-sm font-semibold text-foreground">Góc gia đình</h2>
      <dl className="grid grid-cols-1 gap-4 @xl:grid-cols-2">
        {dong.map(([nhan, giaTri]) => (
          <div key={nhan}>
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{nhan}</dt>
            <dd className="mt-1 break-words text-sm text-foreground">{giaTri}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

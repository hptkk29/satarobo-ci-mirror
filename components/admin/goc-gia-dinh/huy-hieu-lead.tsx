// Nhãn «Góc gia đình» trên một dòng / thẻ lead. Không dùng hook nên bảng, kanban (client) và trang chi tiết (server) cùng vẽ được.
// Lead thường (`familyConsentStage` NULL, chưa nhận quà) không có `tt` ⇒ người gọi không vẽ gì.
import { CANH_BAO_CHUA_DONG_Y_TU_VAN, NHAN_NGUON_QUA, type ThongTinGocGiaDinh } from "@/lib/goc-gia-dinh/bao-cao/lead";
import { Badge } from "@/components/ui/badge";

const XUONG_DONG = "h-auto max-w-full whitespace-normal text-left";

export function HuyHieuGocGiaDinh({ tt }: { tt: ThongTinGocGiaDinh }) {
  return (
    <div className="mt-1 flex flex-wrap items-center gap-1" data-goc-gia-dinh="">
      {tt.nguon.map((n) => (
        <Badge key={n} variant="outline" className={XUONG_DONG} title={`Đã được cấp bộ quà ${NHAN_NGUON_QUA[n]}`}>
          Quà: {NHAN_NGUON_QUA[n]}
        </Badge>
      ))}
      {tt.dongY && (
        <Badge
          variant="outline"
          className={`${XUONG_DONG} border-transparent ${
            tt.canhBaoKhongMoiHoc ? "bg-state-warning-soft text-state-warning-ink" : "bg-state-success-soft text-state-success-ink"
          }`}
          title={tt.canhBaoKhongMoiHoc ? CANH_BAO_CHUA_DONG_Y_TU_VAN : undefined}
        >
          {tt.dongY.nhan}
        </Badge>
      )}
      {tt.trialLead && (
        <Badge variant="outline" className={`${XUONG_DONG} border-transparent bg-state-info-soft text-state-info-ink`}>
          Trial Lead
        </Badge>
      )}
    </div>
  );
}

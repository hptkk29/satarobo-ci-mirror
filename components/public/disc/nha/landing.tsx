/** Trang giới thiệu DISC V3 (Owner duyệt 30/12/2026): báo cáo minh họa đứng đầu, bắt đầu từ ai cũng được, không đăng nhập trước. Server component. */
import { LOP_GGD2 } from "@/components/public/goc-gia-dinh/v2/phong";
import { DoXemTrang } from "@/components/public/disc/v2/do-xem-trang";
import { cauGiuBaiLam } from "@/components/public/disc/v2/giu-bai";
import type { MinhHoaVM } from "@/lib/disc/hieu-nhau/kieu";
import { CAU_RAO_DISC } from "./cau-rao";
import { ChonTruoc } from "./chon-truoc";
import { MinhHoaHaiNua } from "./hai-nua";
import "@/components/disc-nha/nha.css";



export function LandingNha({ moBai, mau }: { moBai: boolean; mau: readonly MinhHoaVM[] }) {
  return (
    <div className={`${LOP_GGD2} dn dn-pub`} data-testid="disc-v3">
      <DoXemTrang />
      <section className="dn-k dn-hai-o" style={{ alignItems: "end", paddingBlock: "34px 26px" }}>
        <h1 className="dn-h1">Mỗi đứa trẻ cần một cách thấu hiểu khác nhau.</h1>
        <div style={{ display: "grid", gap: 16, justifyItems: "start" }}>
          <p className="dn-dan">Cùng một câu nói, mỗi con nghe một kiểu. 16 câu hỏi để ba mẹ hiểu con hơn.</p>
          {moBai ? (
            <a className="dn-nut c" href="#bat-dau">
              Làm DISC miễn phí
            </a>
          ) : null}
        </div>
      </section>
      <MinhHoaHaiNua mau={mau} />
      <section id="bat-dau" className="dn-k" style={{ paddingBottom: 56, scrollMarginTop: 96 }}>
        <h2 className="dn-h2">Bắt đầu từ ai cũng được</h2>
        {moBai ? <ChonTruoc /> : <p className="dn-dan">Bài DISC đang được hoàn thiện. Ba mẹ quay lại sau nhé.</p>}
        <p className="dn-phu">Mỗi người 4–6 phút. Không cần đăng nhập, không hỏi số điện thoại. Câu trả lời được chấm rồi bỏ, không lưu khi ba mẹ chưa đồng ý.</p>
        <p className="dn-phu">{cauGiuBaiLam()}</p>
        <p className="dn-phu">{CAU_RAO_DISC}</p>
      </section>
    </div>
  );
}

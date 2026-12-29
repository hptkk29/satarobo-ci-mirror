"use client";
/**
 * Mở đầu trang Sức khỏe: báo cáo mẫu của hai bé giả lập, rồi mới mời làm báo cáo cho con mình (Owner 29/12/2026, HEALTH-01/02/03).
 * Báo cáo KHÔNG viết sẵn: `taoBaoCao` tính từ hồ sơ mẫu, vẽ bằng đúng `BaoCaoView` mà Cổng phụ huynh dùng.
 */
import { useState, type Ref } from "react";
import { Check } from "lucide-react";
import { BaoCaoView } from "@/components/suc-khoe/bao-cao-view";
import { useXemGiaTri } from "@/components/public/goc-gia-dinh/dung-xem-gia-tri";
import { VaoCongGoogle } from "@/components/public/goc-gia-dinh/vao-cong-google";
import { HO_SO_LAN, HO_SO_MINH, NGAY_MAU } from "@/lib/suc-khoe/bao-cao/ho-so-mau";
import { taoBaoCao } from "@/lib/suc-khoe/bao-cao/tao-bao-cao";

const NUT = "Khám phá báo cáo của con với Google";
const NUT_DA_VAO = "Mở báo cáo của con";
const MAU = [
  { hs: HO_SO_LAN, phu: "bé gái", tom: "thích nhảy, ít ăn rau" },
  { hs: HO_SO_MINH, phu: "bé trai", tom: "mê bóng đá, dị ứng tôm cua" },
].map((m) => ({ ...m, bc: taoBaoCao(m.hs, NGAY_MAU)! }));

export function BaoCaoMau({ anLoiMoi, coQua, luuTaiKhoan, tieuDeRef }: { /** Còn mốc cảnh báo sức khỏe (OD-06) ⇒ không mời. */ anLoiMoi: boolean; coQua: boolean; /** Máy chủ đang cho lưu sổ trong tài khoản ⇒ mới được hứa. */ luuTaiKhoan: boolean; tieuDeRef: Ref<HTMLHeadingElement> }) {
  const [chon, setChon] = useState(0);
  const cuoi = useXemGiaTri("suc-khoe");
  const { hs, phu, bc } = MAU[chon]!;
  // Lời mời sớm: đứng ngay sau chỉ số, nhận xét và môn của RIÊNG bé đang xem. Mốc «đã xem giá trị» nằm trước nó để phễu không đếm người chưa đọc tới.
  const giua = (
    <>
      <div ref={cuoi} aria-hidden="true" data-testid="moc-xem-gia-tri" />
      {anLoiMoi ? null : (
        <aside className="skv-moi-som skv-moi-qua" aria-label="Làm báo cáo cho con">
          <p>
            Đây là báo cáo của {hs.ten}. <b>Còn con của ba mẹ thì sao?</b>
          </p>
          <VaoCongGoogle qua="suc-khoe" nut={NUT} nutDaVao={NUT_DA_VAO} coQua={coQua} gon />
        </aside>
      )}
    </>
  );

  return (
    <>
      <header className="skv-mo-dau">
        <div className="skv-khung">
          <p className="skv-nhan g2-eyebrow">Sức khỏe cả nhà · Miễn phí</p>
          <h1 ref={tieuDeRef} tabIndex={-1} className="g2-d1">
            Báo cáo sức khỏe riêng cho từng người trong nhà
          </h1>
          <p className="skv-dan">Hai bé cùng 9 tuổi, hai báo cáo khác nhau.</p>
          <div className="skv-chon-be" role="group" aria-label="Chọn báo cáo mẫu">
            {MAU.map((m, i) => (
              <button key={m.hs.ten} type="button" aria-pressed={i === chon} onClick={() => setChon(i)}>
                <b>Bé {m.hs.ten}</b>
                <span>{m.tom}</span>
              </button>
            ))}
          </div>
        </div>
      </header>
      <div className="skv-khung skv-bao-cao">
        <BaoCaoView key={hs.ten} ten={hs.ten} bc={bc} phu={phu} minhHoa giua={giua} />
      </div>
      {anLoiMoi ? null : (
        <section className="skv-con-toi skv-moi-qua" id="sk-cua-con" aria-labelledby="skv-h-con-toi">
          <div className="skv-khung">
            <div>
              <h2 id="skv-h-con-toi" className="g2-d2">
                Mỗi người trong nhà một báo cáo riêng
              </h2>
              <ul>
                {[
                  "So sánh theo đúng tuổi, tối đa 6 thành viên",
                  "2–3 môn thể thao hợp sở thích và điều kiện nhà mình",
                  "Món Việt dễ nấu, lọc theo dị ứng ba mẹ khai",
                  "Hoạt động vừa với lịch rảnh của cả nhà",
                  ...(luuTaiKhoan ? ["Lịch sử số đo lưu lâu dài khi ba mẹ đồng ý"] : []),
                ].map((v) => (
                  <li key={v}>
                    <Check size={18} aria-hidden="true" />
                    {v}
                  </li>
                ))}
              </ul>
            </div>
            <VaoCongGoogle qua="suc-khoe" nut={NUT} nutDaVao={NUT_DA_VAO} coQua={coQua} />
          </div>
        </section>
      )}
    </>
  );
}

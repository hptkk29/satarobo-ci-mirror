"use client";
/**
 * Mở đầu trang Sức khỏe: báo cáo minh họa của hai hồ sơ mẫu, rồi mới mời làm báo cáo cho con mình (Owner 29/12/2026, HEALTH-01/02/03).
 * Báo cáo KHÔNG viết sẵn: `taoBaoCao` tính từ hồ sơ mẫu, vẽ bằng đúng `BaoCaoView` mà Cổng phụ huynh dùng.
 */
import { useState, type Ref } from "react";
import { ArrowRight, Check } from "lucide-react";
import { BaoCaoView } from "@/components/suc-khoe/bao-cao-view";
import { useXemGiaTri } from "@/components/public/goc-gia-dinh/dung-xem-gia-tri";
import { VaoCongGoogle } from "@/components/public/goc-gia-dinh/vao-cong-google";
import { HO_SO_MAU_1, HO_SO_MAU_2, NGAY_MAU } from "@/lib/suc-khoe/bao-cao/ho-so-mau";
import { taoBaoCao } from "@/lib/suc-khoe/bao-cao/tao-bao-cao";
import { ThuGiacNgu } from "./thu-giac-ngu";

const NUT = "Khám phá báo cáo sức khỏe của con";
const NUT_DA_VAO = "Mở báo cáo của con";
/** Trong báo cáo gọi là «Bé»; «Hồ sơ mẫu 1/2» chỉ là nhãn của nút chọn. */
const TEN = "Bé";
const MAU = [
  { hs: HO_SO_MAU_1, tom: "thích nhảy múa, ít ăn rau" },
  { hs: HO_SO_MAU_2, tom: "thích chơi bóng, dị ứng tôm cua" },
].map((m) => ({ ...m, bc: taoBaoCao({ ...m.hs, ten: TEN }, NGAY_MAU)! }));

export function BaoCaoMau({ anLoiMoi, coQua, luuTaiKhoan, tieuDeRef }: { /** Còn mốc cảnh báo sức khỏe (OD-06) ⇒ không mời. */ anLoiMoi: boolean; coQua: boolean; /** Máy chủ đang cho lưu sổ trong tài khoản ⇒ mới được hứa. */ luuTaiKhoan: boolean; tieuDeRef: Ref<HTMLHeadingElement> }) {
  const [chon, setChon] = useState(0);
  const cuoi = useXemGiaTri("suc-khoe");
  const { hs, bc } = MAU[chon]!;
  // Lời mời sớm: đứng ngay sau chỉ số, nhận xét và môn của RIÊNG bé đang xem. Mốc «đã xem giá trị» nằm trước nó để phễu không đếm người chưa đọc tới.
  const giua = (
    <>
      <div ref={cuoi} aria-hidden="true" data-testid="moc-xem-gia-tri" />
      <ThuGiacNgu />
      {anLoiMoi ? null : (
        <aside className="skv-moi-som skv-moi-qua" aria-label="Làm báo cáo cho con">
          <p>
            Đây là báo cáo minh họa. <b>Còn con của ba mẹ thì sao?</b>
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
          <div>
            <h1 ref={tieuDeRef} tabIndex={-1} className="g2-d1">
              Con ăn, ngủ, vận động thế nào so với tuổi?
            </h1>
            <p className="skv-dan">Một báo cáo ngắn cho từng bé: số nào đáng chú ý, và tuần này nên làm gì.</p>
          </div>
          <div className="skv-mo-dau-nut">
            {anLoiMoi ? null : (
              <a className="g2-nut g2-nut--cta g2-nut--lon skv-moi-qua" href="#thu">
                Thử với con của ba mẹ
                <ArrowRight aria-hidden="true" />
              </a>
            )}
            <p>Dưới đây là báo cáo minh họa của hai hồ sơ mẫu cùng 9 tuổi.</p>
          </div>
        </div>
      </header>
      <div className="skv-khung skv-bao-cao">
        <div className="skv-chon-be" role="group" aria-label="Chọn báo cáo minh họa">
          {MAU.map((m, i) => (
            <button key={m.hs.ten} type="button" aria-pressed={i === chon} onClick={() => setChon(i)}>
              <b>{m.hs.ten}</b>
              <span>9 tuổi, {m.tom}</span>
            </button>
          ))}
        </div>
        <BaoCaoView key={hs.ten} ten={TEN} bc={bc} minhHoa giua={giua} />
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

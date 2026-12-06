/**
 * THẤY TRƯỚC thứ nhận được (WOW01 DISC): một màn kết quả MẪU dựng bằng đúng biểu đồ của màn kết quả thật, Robot chính thức của nhóm nổi bật,
 * và hai ý lấy nguyên văn từ cấu hình engine (máy chủ đưa xuống qua `mau`). Chỉ ĐIỂM là số ví dụ — nói rõ «Minh hoạ» cả trên màn lẫn cho
 * trình đọc màn hình.
 */
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import type { KetQuaMinhHoa } from "@/lib/disc/ket-qua-cong-khai/kieu";
import { BieuDoXuHuong } from "./ket-qua";
import { VT_KET_QUA_MAU } from "@/components/public/goc-gia-dinh/v2/vi-tri-anh";
import { ANH_ROBOT } from "./robot";

export function XemTruocKetQua({ mau }: { mau: KetQuaMinhHoa }) {
  return (
    <section className="dv2-mau" aria-label="Minh hoạ màn kết quả, không phải kết quả của con bạn" data-testid="disc-v2-mau">
      <h2 className="dv2-mau-nhan">Minh hoạ: làm xong, ba mẹ thấy thế này</h2>
      <div className="dv2-mau-dau">
        <PubAnh id={ANH_ROBOT[mau.noiBat.ma]} vt={VT_KET_QUA_MAU} alt="" sizes="(max-width: 860px) 96px, 120px" priority />
        <p>
          <b>{mau.noiBat.nhanVat}</b>
          <span>Xu hướng nổi bật: {mau.noiBat.ten}</span>
        </p>
      </div>
      <BieuDoXuHuong diem={mau.diem} nhom={mau.nhom} aiDo="bé trong ví dụ" />
      <dl className="dv2-ba-y">
        <div>
          <dt>Thử nói</dt>
          <dd>{mau.thuNoi}</dd>
        </div>
        <div>
          <dt>Việc tối nay</dt>
          <dd>{mau.viecToiNay}</dd>
        </div>
      </dl>
      <p className="dv2-mau-rao">Điểm số trên là ví dụ. Kết quả thật tính từ câu trả lời của gia đình bạn.</p>
    </section>
  );
}

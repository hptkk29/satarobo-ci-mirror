/**
 * SR/Survey Progress (Figma 207:133312): tên phần + «Câu x / tổng» + thanh. Rộng theo khung cha (thiết kế 720 / 350).
 * Chỉ nhận số: không nhận đáp án, không lộ nhóm đang hình thành.
 */
import { LOP_GGD2 } from "./phong";
import "@/app/(public)/pub-design/ggd2-khoi.css";

export function TienDoKhaoSat({ tenPhan, cauHienTai, daTraLoi, tong, className = "" }: {
  /** vd «Phần của ba mẹ». */
  tenPhan: string;
  /** Số thứ tự câu đang xem (từ 1). */
  cauHienTai: number;
  /** Số câu đã trả lời — quyết độ dài thanh và `aria-valuenow`. */
  daTraLoi: number;
  tong: number;
  className?: string;
}) {
  const kep = Math.min(Math.max(daTraLoi, 0), tong);
  const phanTram = tong > 0 ? (kep / tong) * 100 : 0;
  return (
    <div className={`${LOP_GGD2} g2-tiendo ${className}`}>
      <p className="g2-tiendo-hang g2-small-sb">
        <span className="g2-tiendo-phan">{tenPhan}</span>
        <span>
          Câu {cauHienTai} / {tong}
        </span>
      </p>
      <div className="g2-tiendo-ranh" role="progressbar" aria-label={tenPhan} aria-valuemin={0} aria-valuemax={tong} aria-valuenow={kep} aria-valuetext={`Đã trả lời ${kep} trong ${tong} câu`}>
        <span style={{ width: `${phanTram}%` }} />
      </div>
    </div>
  );
}

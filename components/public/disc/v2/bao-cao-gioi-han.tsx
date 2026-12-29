/**
 * BÁO CÁO GIỚI HẠN (Owner 02/12): bài đầy đủ mà hầu hết câu chọn mức giữa ⇒ KHÔNG có điểm đủ để chọn nhóm nổi. Thay vì từ chối, màn kết quả vẽ báo cáo
 * TRUNG THỰC: nói thẳng độ tin cậy thấp và vì sao, không Robot, không điểm như hồ sơ, không nhận định về người, KHÔNG bắt làm lại.
 * Chữ do MÁY CHỦ dựng (`NoiDungGioiHan`, lib/disc/tien-trinh/hop-dong.ts): giao diện vẽ nguyên văn, không tự thêm lời. Chưa có nội dung máy chủ
 * (bản máy chủ cũ) ⇒ dùng đúng câu máy chủ đã trả (`thongBao`) và chỉ thêm nhãn «độ tin cậy thấp».
 */
import { Info } from "lucide-react";
import type { GoiYChungCoChu, NoiDungGioiHan } from "@/lib/disc/tien-trinh/hop-dong";

export function BaoCaoGioiHan({
  vai,
  thongBao,
  noiDung,
  onSua,
  tieuDeLon = false,
}: {
  vai: "PH" | "HS";
  /** Câu máy chủ đã trả cho phía này khi chưa có `noiDung` (dự phòng, nói đúng lý do của engine). */
  thongBao: string;
  noiDung?: NoiDungGioiHan | null;
  /** Lối phụ «Sửa câu trả lời» (không bắt buộc, không phải CTA). */
  onSua?: () => void;
  /** `true` ⇒ tiêu đề là h1 nhận tiêu điểm (phần đầu trang kết quả). */
  tieuDeLon?: boolean;
}) {
  const ten = vai === "HS" ? "con" : "ba/mẹ";
  const Tieu = tieuDeLon ? "h1" : "h2";
  return (
    <section className="dv2-gioi-han" data-testid={`disc-v2-gioi-han-${vai === "HS" ? "con" : "ba-me"}`} aria-labelledby={`dv2-gh-${vai}`}>
      <p className="g2-eyebrow dv2-mat-bai">
        <Info aria-hidden="true" size={16} /> Báo cáo giới hạn · độ tin cậy thấp
      </p>
      <Tieu id={tieuDeLon ? "dv2-kq-td" : `dv2-gh-${vai}`} {...(tieuDeLon ? { tabIndex: -1 } : {})} className="g2-h1">
        {noiDung?.tieuDe ?? `Phần của ${ten}: chưa đủ để chọn ra một nhóm nổi`}
      </Tieu>
      {tieuDeLon ? <span id={`dv2-gh-${vai}`} hidden /> : null}
      <p>{noiDung?.lyDo ?? thongBao}</p>
      {noiDung?.luuY ? <p className="dv2-nho">{noiDung.luuY}</p> : null}
      {noiDung && noiDung.goiY.length > 0 ? (
        <div data-testid={`disc-v2-gioi-han-goi-y-${vai === "HS" ? "con" : "ba-me"}`}>
          <h3>Cùng trò chuyện tối nay</h3>
          <ul>
            {noiDung.goiY.map((g) => (
              <li key={g.id}>{g.noiDung}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {onSua ? (
        <button type="button" className="dv2-link" onClick={onSua}>
          Sửa câu trả lời (không bắt buộc)
        </button>
      ) : null}
    </section>
  );
}

/** Gợi ý chung của tầng ĐIỂM THẤP (có điểm hợp lệ nhưng thấp ở mọi nhóm): chữ do máy chủ gắn, giao diện chỉ liệt kê. Rỗng ⇒ không vẽ gì. */
export function GoiYChungKhiDiemThap({ vai, goiY }: { vai: "PH" | "HS"; goiY: readonly GoiYChungCoChu[] | undefined }) {
  if (!goiY || goiY.length === 0) return null;
  return (
    <section className="dv2-gioi-han" data-testid={`disc-v2-goi-y-chung-${vai === "HS" ? "con" : "ba-me"}`}>
      <h3>Cùng trò chuyện tối nay</h3>
      <ul>
        {goiY.map((g) => (
          <li key={g.id}>{g.noiDung}</li>
        ))}
      </ul>
    </section>
  );
}

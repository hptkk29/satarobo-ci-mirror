/**
 * KHỐI QUYỀN LỢI DÙNG CHUNG của ba chức năng (DISC · Sức khỏe · Tủ sách) — HF4 (Owner 02/12/2026 mục 2, 5, 6).
 * THUẦN BỐ CỤC: không gọi API, không đọc cookie. Nơi dùng truyền FORM của mình vào `children` (DISC: form email hồ sơ;
 * Sức khỏe/Tủ sách: `KhoiGuiTaiLieu` / `KhoiNhanQua` / nút nhận theo phiên) — form KHÔNG viết lại ở đây.
 *
 * Hợp đồng:
 *  - `tieuDe` + `mucDich` (BẮT BUỘC): mục đích dùng SĐT/email nói ngắn, đặt NGAY dưới form (Owner: «Form phải rõ mục đích»);
 *  - `quyenLoi`: CHỈ quyền lợi THẬT đang có (không hứa món chưa tồn tại); rỗng ⇒ không vẽ danh sách;
 *  - `khamPha`: dựng `KhoiKhamPhaQua` (W5, «Niềm vui chưa dừng lại ở đây!» + «Khám phá bộ quà tặng») SAU form; `false` ⇒ không dựng
 *    (vd cảnh báo đỏ Sức khỏe: không quảng bá/mời);
 *  - KHÔNG có nút In/PDF/tải, KHÔNG có banner «đã nhận quà ở trang này».
 *
 * `BoCucTomTatQuyenLoi`: đặt TÓM TẮT kết quả và khối này CẠNH NHAU (≥ 960px hai cột, form dính trên khi cuộn) / nối tiếp ngay (màn hẹp),
 * để form nằm trong khung màn hình đầu, không bị đẩy xuống dưới nội dung dài.
 */
import type { ReactNode } from "react";
import { Gift } from "lucide-react";
import type { NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { KhoiKhamPhaQua } from "./khoi-kham-pha-qua";
import type { BoKhac } from "./niem-vui-tiep-theo";
import { LOP_GGD2 } from "./v2/phong";
import "@/app/(public)/pub-design/ggd-quyen-loi-chung.css";

export type KhoiQuyenLoiChungProps = {
  nguon: NguonQua;
  /** Tiêu đề hành động, vd «Nhận hồ sơ đầy đủ của con qua email», «Nhận bộ tài liệu lớp 3». */
  tieuDe: string;
  /** Một câu mở đầu (tuỳ chọn). */
  moTa?: string;
  /** Mục đích dùng SĐT/email — một hai câu, hiện ngay dưới form. */
  mucDich: string;
  /** Quyền lợi THẬT (mỗi dòng một ý ngắn). */
  quyenLoi?: readonly string[];
  /** Form của chức năng (đã có sẵn ở phần của mình). */
  children: ReactNode;
  /** Dựng khối «Khám phá bộ quà tặng» sau form. Mặc định `true`. */
  khamPha?: boolean;
  /** Bộ quà THẬT đang bật ở tính năng khác (truyền thẳng cho `KhoiKhamPhaQua`). */
  dsKhac?: readonly BoKhac[];
  /** id cho `aria-labelledby` khi một trang có nhiều khối. */
  id?: string;
};

export function KhoiQuyenLoiChung({ nguon, tieuDe, moTa, mucDich, quyenLoi = [], children, khamPha = true, dsKhac, id = `ggd-qlc-${nguon}` }: KhoiQuyenLoiChungProps) {
  const tieuDeId = `${id}-t`;
  return (
    <section className={`ggd-qlc ${LOP_GGD2}`} aria-labelledby={tieuDeId} data-testid="khoi-quyen-loi-chung" data-nguon={nguon}>
      <div className="ggd-qlc-dau">
        <span className="ggd-qlc-hinh" aria-hidden="true">
          <Gift size={22} strokeWidth={1.8} />
        </span>
        <h2 id={tieuDeId} className="g2-h2">
          {tieuDe}
        </h2>
      </div>
      {moTa ? <p className="g2-body ggd-qlc-mota">{moTa}</p> : null}
      <div className="ggd-qlc-form">{children}</div>
      <p className="g2-small ggd-qlc-muc-dich" data-testid="khoi-quyen-loi-muc-dich">
        {mucDich}
      </p>
      {quyenLoi.length > 0 ? (
        <ul className="ggd-qlc-ds" aria-label="Quyền lợi của gia đình">
          {quyenLoi.map((q) => (
            <li key={q}>{q}</li>
          ))}
        </ul>
      ) : null}
      {khamPha ? (
        <div className="ggd-qlc-kham-pha">
          <KhoiKhamPhaQua bien="gon" nguon={nguon} dsKhac={dsKhac} />
        </div>
      ) : null}
    </section>
  );
}

/** Tóm tắt kết quả (trái) + khối quyền lợi (phải) trong khung đầu; màn hẹp: nối tiếp, khối quyền lợi ngay sau tóm tắt. */
export function BoCucTomTatQuyenLoi({ tomTat, quyenLoi }: { tomTat: ReactNode; quyenLoi: ReactNode }) {
  return (
    <div className="ggd-qlc-bo-cuc" data-testid="bo-cuc-tom-tat-quyen-loi">
      <div className="ggd-qlc-bo-cuc-tom-tat">{tomTat}</div>
      <div className="ggd-qlc-bo-cuc-quyen-loi">{quyenLoi}</div>
    </div>
  );
}

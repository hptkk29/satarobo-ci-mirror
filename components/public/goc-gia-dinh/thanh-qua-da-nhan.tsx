/**
 * «Mở quà đã nhận» ở đầu trang tính năng (máy chủ): chỉ hiện khi trình duyệt này có thẻ hợp lệ của ĐÚNG bộ đó và còn món để mở.
 * `data-loi-vao-qua`: kết quả không được mời (cờ đỏ y tế…) thì CSS trang Sức khỏe ẩn cả lối này cạnh cảnh báo.
 */
import type { NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { DUONG_DAN_QUA } from "@/lib/goc-gia-dinh/hop-dong";
import { cacBoQuaMoLaiDuoc } from "@/lib/goc-gia-dinh/qua-da-nhan";
import "@/app/(public)/pub-design/goc-gia-dinh-loi-vao.css";

export async function ThanhQuaDaNhan({ nguon }: { nguon: NguonQua }) {
  if (!(await cacBoQuaMoLaiDuoc()).includes(nguon)) return null;
  return (
    <p className="wrap ggd-lv" data-loi-vao-qua="">
      <span>Anh chị đã nhận quà ở trang này.</span>
      <a className="btn btn-line" href={DUONG_DAN_QUA(nguon)}>
        Mở quà đã nhận
      </a>
    </p>
  );
}

/**
 * Figma «SR/Input»: cao 48, nhãn LUÔN hiện phía trên (placeholder không thay nhãn). Lỗi: viền đỏ 2px + icon + câu hướng dẫn cụ thể.
 * Chỉ phần trình bày; form thật (kiểm, gửi, đồng ý chính sách) nối ở làn sau.
 */
import { TriangleAlert } from "lucide-react";
import type { InputHTMLAttributes } from "react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "className" | "style" | "id"> & {
  id: string;
  nhan: string;
  goiY?: string;
  loi?: string;
};

export function ONhap({ id, nhan, goiY, loi, required, ...rest }: Props) {
  const idPhu = loi ? `${id}-loi` : goiY ? `${id}-goi-y` : undefined;
  return (
    <div className="pub-o">
      <label htmlFor={id} className="pub-o-nhan pub-t-label">
        {nhan}
        {required ? (
          <span className="pub-o-sao" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      <input {...rest} id={id} required={required} className="pub-o-dieu-khien pub-t-body" aria-invalid={loi ? true : undefined} aria-describedby={idPhu} />
      {loi ? (
        <p id={idPhu} className="pub-o-loi pub-t-caption">
          <TriangleAlert size={16} aria-hidden="true" />
          <span>{loi}</span>
        </p>
      ) : goiY ? (
        <p id={idPhu} className="pub-o-goi-y pub-t-caption">
          {goiY}
        </p>
      ) : null}
    </div>
  );
}

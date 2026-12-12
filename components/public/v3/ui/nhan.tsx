import { DuongDan } from "./duong-dan";

/** Nhãn viên thuốc trên ảnh thẻ (lớp «Tag» của «SR/Course Card · Offline»). */
export function Nhan({ chu }: { chu: string }) {
  return <span className="pub-nhan pub-t-label">{chu}</span>;
}

/** Figma «SR/Chip»: tab / bộ lọc nhanh, cao 44. Đang chọn = nền mực. Chip là liên kết nên trạng thái chọn nói bằng `aria-current`. */
export function Chip({ href, chu, dangChon = false }: { href: string; chu: string; dangChon?: boolean }) {
  return (
    <DuongDan href={href} className="pub-chip pub-t-body-sb" aria-current={dangChon ? "true" : undefined}>
      {chu}
    </DuongDan>
  );
}

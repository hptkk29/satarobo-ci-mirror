/**
 * Thanh hành động dính đáy cho Mobile Web (Figma «MobileBars» · `pub-tdd`): số quan trọng bên trái (vd học phí), nút chính bên phải; chỉ hiện ≤ 860px.
 * Luật của khung: KHÔNG hai thanh dính đáy cùng lúc ⇒ trang có thanh này thì `.mbar` của V2 (`FloatingCta`) bị ẩn (`app/(public)/pub-design/pub3-khung.css`).
 * Web mobile KHÔNG có thanh tab (đó là của app): điều hướng là menu ngăn kéo trong header. Nút chính nhận href THẬT (liên kết, không phải nút giả);
 * đích `/lien-he?free-trial…` vẫn bị selector OD-06 ẩn khi có cảnh báo sức khoẻ.
 * Thanh chỉ hiển thị dữ liệu người gọi đưa vào (giá đọc từ nguồn giá có sẵn ở server) — không tự tính tiền.
 */
import { Nut } from "./nut";

export type ThanhHanhDongProps = {
  /** Nhãn nhỏ phía trên số (vd «Học phí 48 buổi»); bỏ trống ⇒ không vẽ phần số. */
  nhan?: string;
  /** Số quan trọng ĐÃ ĐỊNH DẠNG (vd «4.800.000đ»). */
  so?: string;
  hanhDong: { nhan: string; href: string };
};

export function ThanhHanhDong({ nhan, so, hanhDong }: ThanhHanhDongProps) {
  return (
    <div className="pub-tdd" data-pub3-tdd="" role="region" aria-label="Hành động nhanh">
      {so ? (
        <div className="pub-tdd-so">
          {nhan ? <p className="pub-tdd-nhan pub-t-caption">{nhan}</p> : null}
          <p className="pub-tdd-gia">{so}</p>
        </div>
      ) : null}
      <Nut href={hanhDong.href} kieu="chinh">
        {hanhDong.nhan}
      </Nut>
    </div>
  );
}

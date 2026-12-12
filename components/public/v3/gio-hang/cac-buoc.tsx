/** Bốn bước của luồng mua (Figma «Stepper»): Giỏ hàng · Thông tin · Thanh toán · Hoàn tất. Bước đã qua có dấu tích; bước hiện tại đánh `aria-current="step"`. */
import { Check } from "lucide-react";

const BUOC = ["Giỏ hàng", "Thông tin", "Thanh toán", "Hoàn tất"] as const;

export function CacBuoc({ hienTai }: { hienTai: 1 | 2 | 3 | 4 }) {
  return (
    <ol className="pub-gh-buoc pub-t-small" aria-label="Các bước đặt hàng">
      {BUOC.map((ten, i) => {
        const so = i + 1;
        const xong = so < hienTai || (hienTai === 4 && so === 4);
        return (
          <li key={ten} className="pub-gh-buoc-muc" data-trang-thai={so === hienTai ? "hien-tai" : xong ? "xong" : "sau"} aria-current={so === hienTai ? "step" : undefined}>
            <span className="pub-gh-buoc-so" aria-hidden="true">
              {xong ? <Check size={14} /> : so}
            </span>
            <span className="pub-gh-buoc-ten">{ten}</span>
          </li>
        );
      })}
    </ol>
  );
}

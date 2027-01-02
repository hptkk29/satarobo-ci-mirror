/**
 * Vỏ Public Site V3 cho các công cụ Góc gia đình (Owner 18/12/2026: «làm tiếp Tủ sách và Sức khoẻ bằng V3», sau bản thử DISC).
 *
 * V2 Góc gia đình và V3 dùng CHUNG một bộ thiết kế (cùng mã màu `--g2-*` = `--pub-*`, cùng Barlow Condensed + Be Vietnam Pro, cùng thang chữ
 * d1/d2/h1…). Khác biệt nhìn thấy là cách trình bày: V2 viết hoa toàn bộ tiêu đề, khối hỏi đáp kiểu danh sách, khoảng dọc rộng. Vỏ này gắn gốc
 * `.pub3` (token + phông V3) và lớp cầu nối `ggd3` (`ggd3-cau-noi.css`) để MỌI màn của công cụ (trang đầu, kho, chi tiết, trình đọc, công cụ đo,
 * sổ gia đình) nhận cùng kiểu chữ / khoảng cách / hỏi đáp của V3 — không viết lại logic tương tác (7k+ dòng, đã có test).
 *
 * Server component, bọc quanh thành phần client. Trang gọi khi danh sách route V3 GỌI TÊN khoá trang (`*` không bật).
 */
import type { ReactNode } from "react";
import "@/components/public/nap-token-v3";
import { LOP_PUB3 } from "@/components/public/v3/nen/goc";
import "./ggd3-cau-noi.css";

export function VoGgdV3({ trang, children }: { trang: "tu-sach" | "suc-khoe"; children: ReactNode }) {
  return (
    <div className={`${LOP_PUB3} ggd3 ggd3--${trang}`} data-pub3={trang}>
      {children}
    </div>
  );
}

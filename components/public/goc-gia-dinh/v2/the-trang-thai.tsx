/** Thẻ trạng thái ngoại lệ của luồng quà (Figma «Khôi phục & ngoại lệ» 229:124493): biểu tượng, tiêu đề, một câu nói thật, lối đi tiếp. */
import type { ReactNode } from "react";
import { Clock, Info, RotateCw, TriangleAlert, type LucideIcon } from "lucide-react";
import "./phong";
import "@/app/(public)/pub-design/ggd2-khoi.css";

const KIEU = { "het-han": Clock, "tam-dong": Info, "tam-go": TriangleAlert, "loi-mang": RotateCw } satisfies Record<string, LucideIcon>;

export function TheTrangThai({ kieu, tieuDe, nhan, children, hanhDong, role }: {
  kieu: keyof typeof KIEU;
  tieuDe: string;
  /** Dòng nhỏ trên tiêu đề (vd tên bộ quà). */
  nhan?: string;
  children?: ReactNode;
  hanhDong?: ReactNode;
  role?: "alert" | "status";
}) {
  const Hinh = KIEU[kieu];
  return (
    <div className={`g2-tt g2-tt--${kieu}`} role={role}>
      <span className="g2-tt-hinh" aria-hidden="true">
        <Hinh size={22} strokeWidth={1.8} />
      </span>
      {nhan ? <p className="g2-eyebrow g2-tt-nhan">{nhan}</p> : null}
      <h1 className="g2-title-l">{tieuDe}</h1>
      {children ? <div className="g2-body g2-tt-chu">{children}</div> : null}
      {hanhDong ? <div className="g2-tt-hanh">{hanhDong}</div> : null}
    </div>
  );
}

/**
 * SR/Health Level (Figma 207:133251): biểu tượng + chữ mức + tiêu đề + diễn giải (không chỉ dùng màu).
 * MỌI CHỮ do nơi gọi đưa vào (`nhan`, `tieuDe`, `children`) từ kết quả của động cơ sức khỏe — chữ mẫu trong Figma không nằm ở đây.
 *
 * ⚠️ OD-06: thành phần này chỉ VẼ. Trang có cảnh báo y tế vẫn phải tự gắn dấu `data-canh-bao-y-te` và không dựng lời mời quà / học thử.
 */
import type { ReactNode } from "react";
import { ArrowUpRight, Check, Info, Minus, Phone, User } from "lucide-react";
import { LOP_GGD2 } from "./phong";
import "@/app/(public)/pub-design/ggd2-khoi.css";

const BIEU_TUONG = {
  "thong-thuong": Check,
  "can-cai-thien": ArrowUpRight,
  "nen-gap-chuyen-gia": User,
  "khan-cap": Phone,
  "chua-du-du-lieu": Info,
  "chua-co-can-cu": Minus,
} as const;

export type KieuMucSucKhoe = keyof typeof BIEU_TUONG;

export function MucSucKhoe({ muc, nhan, tieuDe, children, className = "" }: {
  muc: KieuMucSucKhoe;
  /** Chữ mức (dòng nhỏ viết hoa) — theo mã kết quả hiện hành. */
  nhan: string;
  tieuDe: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const Hinh = BIEU_TUONG[muc];
  return (
    <div className={`${LOP_GGD2} g2-muc g2-muc--${muc} ${className}`} data-muc={muc}>
      <span className="g2-muc-hinh" aria-hidden="true">
        <Hinh size={20} strokeWidth={2.2} />
      </span>
      <div className="g2-muc-chu">
        <p className="g2-eyebrow g2-muc-nhan">{nhan}</p>
        <p className="g2-title g2-muc-ten">{tieuDe}</p>
        {children ? <div className="g2-small g2-muc-dien">{children}</div> : null}
      </div>
    </div>
  );
}

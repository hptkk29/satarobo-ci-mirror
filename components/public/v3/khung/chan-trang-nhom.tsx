"use client";

/**
 * PS-v3 KHUNG — các nhóm liên kết của chân trang. Máy tính / tablet: hiện đủ cột. Mobile Web: thu gọn thành accordion,
 * bấm + để mở, MỖI LẦN MỘT NHÓM (mô tả component «SR/Footer»). Chỉ giữ trạng thái mở; liên kết do server truyền xuống.
 */
import Link from "next/link";
import { useState } from "react";
import { Minus, Plus } from "lucide-react";

export type NhomChan = { tieuDe: string; muc: readonly { nhan: string; href: string }[] };

export function ChanTrangNhom({ nhom }: { nhom: readonly NhomChan[] }) {
  const [mo, setMo] = useState<string | null>(null);
  return (
    <div className="pub-ft-nhom">
      {nhom.map((n) => {
        const dangMo = mo === n.tieuDe;
        return (
          <div key={n.tieuDe} className="pub-ft-cot" data-mo={dangMo ? "1" : "0"}>
            <button type="button" className="pub-ft-cot-tieu-de pub-t-h4" aria-expanded={dangMo} onClick={() => setMo(dangMo ? null : n.tieuDe)}>
              <span>{n.tieuDe}</span>
              {dangMo ? <Minus size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}
            </button>
            <ul className="pub-ft-ds">
              {n.muc.map((m) => (
                <li key={m.href}>
                  <Link href={m.href} className="pub-ft-lk pub-t-small">
                    {m.nhan}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

"use client";
/**
 * Thanh «Mở quà đã nhận» trong thân trang TĨNH (trang chủ, W2-02): trang giữ ISR, thanh chỉ hiện sau khi máy chủ xác nhận còn quà.
 * Máy chưa từng nhận quà ⇒ không lượt gọi nào, không vẽ gì. Cùng lớp `ggd-lv` với thanh máy chủ `ThanhQuaDaNhan`.
 */
import Link from "next/link";
import { DUONG_DAN_QUA } from "@/lib/goc-gia-dinh/hop-dong";
import { NHAN_BO_QUA, useBoQuaDaNhan } from "./loi-vao-qua-trong-menu";
import "@/app/(public)/pub-design/goc-gia-dinh-loi-vao.css";

export function LoiVaoQuaTrangTinh() {
  const ds = useBoQuaDaNhan(false);
  if (ds.length === 0) return null;
  return (
    <p className="wrap ggd-lv" data-loi-vao-qua="">
      <span>Anh chị đã nhận quà ở Góc gia đình.</span>
      {ds.map((n) => (
        <Link key={n} className="btn btn-line" href={DUONG_DAN_QUA(n)} prefetch={false} data-testid={`goc-qua-${n}`}>
          Mở quà đã nhận · {NHAN_BO_QUA[n]}
        </Link>
      ))}
    </p>
  );
}

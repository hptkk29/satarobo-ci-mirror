/** Khung chung của một món quà: lối về, tiêu đề, nút In (với món `in`) và vùng nội dung in được. */
import type { ReactNode } from "react";
import Link from "next/link";
import { DUONG_DAN_QUA, type MonQua, type NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { NutInMonQua } from "./nut-in-mon-qua";
import { GhiDauDaNhan } from "./ghi-dau-da-nhan";
import "@/app/(public)/pub-design/goc-gia-dinh-mo-qua.css";

export function KhungMonQua({ nguon, mon, children }: { nguon: NguonQua; mon: MonQua; children: ReactNode }) {
  return (
    <section className="wrap ggd-mon">
      <GhiDauDaNhan nguon={nguon} />
      <div className="ggd-mon-dau ggd-khong-in">
        <Link className="ggd-mon-ve" href={DUONG_DAN_QUA(nguon)} prefetch={false}>
          ← Tất cả quà
        </Link>
        <h1>{mon.ten}</h1>
        <p>{mon.moTa}</p>
        {mon.loai === "in" ? <NutInMonQua nguon={nguon} monQua={mon.id} /> : null}
      </div>
      <div className="ggd-vung-in">{children}</div>
    </section>
  );
}

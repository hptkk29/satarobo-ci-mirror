/**
 * Khung chung của một món quà — thanh trình xem theo Figma «Gift viewer» (229:123542): lối về bộ quà ở góc trái, biểu tượng theo loại, tên,
 * cách dùng · quy mô; dưới là vùng nội dung xem trên web. Mở trong cùng tab. KHÔNG có nút In/PDF/tải (HF4, Owner 02/12).
 */
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, Eye, FileText, Image as AnhIcon, Play } from "lucide-react";
import { DUONG_DAN_QUA, type LoaiMonQua, type MonQua, type NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { GhiDauDaNhan } from "./ghi-dau-da-nhan";
import { DemDungQua } from "./dem-dung-qua";
import { CACH_DUNG } from "./cach-dung";
import { LOP_GGD2 } from "./v2/phong";
import "@/app/(public)/pub-design/goc-gia-dinh-mo-qua.css";

const BIEU_TUONG: Record<LoaiMonQua, typeof Eye> = { xem: Eye, in: FileText, anh: AnhIcon, choi: Play };

export function KhungMonQua({ nguon, mon, children }: { nguon: NguonQua; mon: MonQua; children: ReactNode }) {
  const Hinh = BIEU_TUONG[mon.loai];
  return (
    <section className="wrap ggd-mon">
      <GhiDauDaNhan nguon={nguon} />
      <div className={`ggd-mon-dau ggd-khong-in ${LOP_GGD2}`}>
        <div className="ggd-mon-thanh">
          <Link className="ggd-mon-ve" href={DUONG_DAN_QUA(nguon)} prefetch={false} aria-label="Quay lại bộ quà">
            <ArrowLeft size={20} strokeWidth={1.8} aria-hidden="true" />
          </Link>
          <span className="ggd-mon-hinh" aria-hidden="true">
            <Hinh size={20} strokeWidth={1.8} />
          </span>
          <div className="ggd-mon-ten">
            <h1 className="g2-title">{mon.ten}</h1>
            <p className="g2-caption">
              {CACH_DUNG[mon.loai]} · {mon.quyMo}
            </p>
          </div>
        </div>
        <p className="g2-body ggd-mon-mota">{mon.moTa}</p>
      </div>
      <div className="ggd-vung-in">{children}</div>
      <DemDungQua nguon={nguon} mon={mon.id} tuBaoXong={mon.loai === "choi"} />
    </section>
  );
}

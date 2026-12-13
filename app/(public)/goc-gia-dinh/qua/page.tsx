/**
 * «Mở quà đã nhận»: các bộ quà MÁY NÀY đang mở được. Cùng phép «người đã nhận» với trang một bộ (tắt lời mời không giấu quà đã cấp).
 * Chỉ đọc thẻ `sr_qua`; không nhận số điện thoại, mã hay tham số nào. Trang động + noindex.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isDiscEnabled, isGocGiaDinhV2Enabled, isSucKhoeEnabled, isTuSachEnabled } from "@/lib/flags";
import { NGUON_QUA, type NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { theQuaDaNhan } from "@/lib/goc-gia-dinh/doc-the-qua";
import { boQuaChoNguoiDaNhan } from "@/lib/goc-gia-dinh/cau-hinh";
import { hanMayConLaiNgay } from "@/lib/goc-gia-dinh/server/link-mo-lai";
import { anhNhoCuaMon, xepMonBatDauTruoc } from "@/components/public/goc-gia-dinh/mon-bat-dau";
import { TrangQuaDaNhan, type BoDaNhan } from "@/components/public/goc-gia-dinh/trang-qua-da-nhan";
import "@/app/(public)/pub-design/goc-gia-dinh-qua.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mở quà đã nhận | Sata Robo", robots: { index: false, follow: false } };

const CO_TINH_NANG: Record<NguonQua, () => boolean> = { disc: isDiscEnabled, "suc-khoe": isSucKhoeEnabled, "tu-sach": isTuSachEnabled };

export default async function Page() {
  if (!isGocGiaDinhV2Enabled()) notFound();
  const bayGio = new Date();
  const trongThe = await theQuaDaNhan(bayGio);
  const dsTinhNang = NGUON_QUA.filter((n) => CO_TINH_NANG[n]());
  const dsBo: BoDaNhan[] = [];
  for (const nguon of dsTinhNang) {
    if (!trongThe.some((x) => x.nguon === nguon)) continue;
    const boQua = await boQuaChoNguoiDaNhan(nguon);
    if (!boQua || boQua.mon.length === 0) continue;
    const anh = xepMonBatDauTruoc(boQua)
      .map((m) => anhNhoCuaMon(nguon, m.id))
      .find((a) => a !== null);
    dsBo.push({ nguon, ten: boQua.ten, soMon: boQua.mon.length, hanMayNgay: hanMayConLaiNgay(nguon, trongThe, bayGio) ?? 0, anh: anh ?? null });
  }
  return <TrangQuaDaNhan dsBo={dsBo} dsTinhNang={dsTinhNang} />;
}

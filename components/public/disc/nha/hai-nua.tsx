"use client";
/** Hai mảng màu chạm nhau: câu thường nói dừng ở đường nối, câu thử nói bắc qua. Dùng ở trang giới thiệu, dưới nhãn «Báo cáo minh họa». */
import { useState } from "react";
import { Cau, TrucHaiNguoi, canhCua, mauCaNha } from "@/components/disc-nha/hinh";
import type { MinhHoaVM } from "@/lib/disc/hieu-nhau/kieu";
import { useXemGiaTri } from "@/components/public/goc-gia-dinh/dung-xem-gia-tri";

const MAU_CSS = (lop: string) => `var(--dn-${lop.slice(2)})`;

export function MinhHoaHaiNua({ mau: ds }: { mau: readonly MinhHoaVM[] }) {
  const [ma, setMa] = useState(ds[0]?.ma);
  const [thu, setThu] = useState(false);
  const moc = useXemGiaTri("disc");
  const i = Math.max(0, ds.findIndex((d) => d.ma === ma));
  const m = ds[i];
  const canh = m && canhCua(m.cap, m.cap.chinh);
  if (!m || !canh) return null;
  const { a, b } = m.cap;
  const mau = { ...mauCaNha([{ id: a.id, laTre: false, vai: "me" }]), [b.id]: i === 0 ? "p-c1" : "p-c2" };
  return (
    <>
      <div className="dn-k dn-minh">
        <b>Báo cáo minh họa</b>
        <div className="dn-doi" role="group" aria-label="Đổi hồ sơ mẫu">
          {ds.map((d) => (
            <button key={d.ma} type="button" aria-pressed={d.ma === m.ma} onClick={() => setMa(d.ma)}>
              {d.nhan}
            </button>
          ))}
        </div>
      </div>
      <section className="dn-nua" style={{ "--ca": MAU_CSS(mau[a.id]!), "--cb": MAU_CSS(mau[b.id]!) } as React.CSSProperties} aria-label={`Báo cáo minh họa: ${a.ten} và ${b.ten}`}>
        <div className={`dn-ben a ${mau[a.id]}`}>
          <b className="dn-ten">{a.ten}</b>
          <span className="dn-nhanhv">{canh.nhanA}</span>
        </div>
        <div className={`dn-ben b ${mau[b.id]}`}>
          <b className="dn-ten">{b.ten}</b>
          <span className="dn-nhanhv">{canh.nhanB}</span>
        </div>
        <div className="dn-nua-giua">
          <h2 className="dn-tua">{canh.viDu}</h2>
          <div className="dn-doi" role="group" aria-label="Đổi câu nói">
            <button type="button" aria-pressed={!thu} onClick={() => setThu(false)}>
              Thường nói
            </button>
            <button type="button" aria-pressed={thu} onClick={() => setThu(true)}>
              Thử nói
            </button>
          </div>
          <div className="dn-thoai" aria-live="polite">
            {thu ? (
              <div className="dn-bb cau">
                <span className="dn-nho">{(canh.aiNoi === b.id ? b : a).ten} thử nói</span>
                <Cau>{canh.thuNoi}</Cau>
              </div>
            ) : (
              <>
                <div className="dn-bb">
                  <span className="dn-nho">Câu thường nói</span>
                  <Cau>{canh.thuongNoi}</Cau>
                </div>
                <div className="dn-bb phai">
                  <span className="dn-nho">{b.ten} có thể nghĩ</span>
                  <Cau>{canh.nghiB}</Cau>
                </div>
              </>
            )}
          </div>
        </div>
      </section>
      <section className="dn-k dn-khoi">
        <h2 className="dn-h2">Mỗi người đứng một phía</h2>
        <TrucHaiNguoi cap={m.cap} mau={mau} />
        <div ref={moc} aria-hidden="true" />
      </section>
    </>
  );
}

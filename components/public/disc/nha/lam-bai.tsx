"use client";
/** Một câu một màn. Chạm đáp án là sang câu sau; câu cuối không tự nộp. Lùi lại sửa được mọi câu. */
import { useEffect, useRef } from "react";
import { cauGiuBaiLam } from "@/components/public/disc/v2/giu-bai";
import { Vong } from "@/components/disc-nha/hinh";
import type { Bai } from "./may";

const TRE_MS = 200;

export function LamBaiNha({ ten, mau, bai, laCon, dangCham, onTraLoi, onCau, onXong, onDeSau }: { ten: string; mau: string; bai: Bai; laCon: boolean; dangCham: boolean; onTraLoi: (id: string, gia: number) => void; onCau: (i: number) => void; onXong: () => void; onDeSau: () => void }) {
  const { de, tl } = bai;
  const i = Math.min(bai.cau, de.cau.length - 1);
  const c = de.cau[i]!;
  const cuoi = i === de.cau.length - 1;
  const thieu = de.cau.findIndex((q) => tl[q.id] === undefined);
  const tieuDe = useRef<HTMLHeadingElement>(null);
  const hen = useRef<ReturnType<typeof setTimeout> | null>(null);
  const huy = () => {
    if (hen.current) clearTimeout(hen.current);
    hen.current = null;
  };
  useEffect(() => {
    tieuDe.current?.focus({ preventScroll: true });
  }, [i, de]);
  // Chỉ huỷ hẹn giờ khi rời màn. Huỷ theo từng câu thì chạm thật nhanh ở câu mới sẽ mất luôn lượt chuyển câu vừa hẹn.
  useEffect(() => huy, []);
  const chon = (gia: number) => {
    onTraLoi(c.id, gia);
    huy();
    if (!cuoi) hen.current = setTimeout(() => onCau(i + 1), TRE_MS);
  };
  const boLung = /(…|\.\.\.)\s*$/.test(de.cauDan);
  return (
    <section className="dn-lb" aria-labelledby="dn-cau" data-testid="disc-v3-lam-bai">
      <div className="dn-lb-dau">
        <p>
          <Vong ten={ten} mau={mau} co="xs" />
          <b>Phần của {laCon ? "con" : ten.toLowerCase()}</b>
        </p>
        <button type="button" className="dn-lk" onClick={onDeSau}>
          Để sau
        </button>
      </div>
      <div className="dn-tien" role="progressbar" aria-valuemin={1} aria-valuemax={16} aria-valuenow={i + 1} aria-label={`Câu ${i + 1} trên ${de.cau.length}`}>
        <i style={{ width: `${((i + 1) / de.cau.length) * 100}%` }} />
      </div>
      <p className="dn-phu">
        Câu {i + 1} / {de.cau.length}
      </p>
      {boLung ? <p>{de.cauDan}</p> : null}
      <h1 id="dn-cau" ref={tieuDe} tabIndex={-1} className="dn-h2 dn-cau">
        {c.noiDung}
      </h1>
      {i === 0 && !boLung ? <p className="dn-phu">{de.cauDan}</p> : null}
      <div className="dn-o" role="group" aria-labelledby="dn-cau">
        {de.thang.map((t) => (
          <button key={t.gia} type="button" aria-pressed={tl[c.id] === t.gia} disabled={dangCham} onClick={() => chon(t.gia)}>
            {t.nhan}
          </button>
        ))}
      </div>
      {cuoi && tl[c.id] !== undefined ? (
        thieu >= 0 ? (
          <button type="button" className="dn-nut c" onClick={() => onCau(thieu)}>
            Còn câu {thieu + 1} chưa trả lời
          </button>
        ) : (
          <button type="button" className="dn-nut c" onClick={onXong} disabled={dangCham} data-testid="disc-v3-xem">
            {dangCham ? "Đang chấm…" : "Xem kết quả"}
          </button>
        )
      ) : null}
      <div className="dn-lb-dau">
        {i > 0 ? (
          <button type="button" className="dn-lk" onClick={() => (huy(), onCau(i - 1))}>
            Câu trước
          </button>
        ) : (
          <span />
        )}
        {!cuoi && tl[c.id] !== undefined ? (
          <button type="button" className="dn-lk" onClick={() => (huy(), onCau(i + 1))}>
            Câu sau
          </button>
        ) : null}
      </div>
      <p className="dn-phu">{cauGiuBaiLam()}</p>
    </section>
  );
}

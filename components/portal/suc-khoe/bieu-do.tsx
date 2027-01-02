"use client";
/**
 * Biểu đồ đường MỘT chuỗi, SVG tự vẽ (không thư viện). Trục ngang theo thời gian thật. `mucNhan` có ⇒ trục đứng là các lựa chọn của câu hỏi.
 * Chỉ vẽ thay đổi, không tô vùng tốt/xấu. Số đo thì bảng đầy đủ nằm ngay dưới; thói quen thì mở lại từng báo cáo.
 */
import { useState } from "react";
import { ngayHienThi } from "@/lib/suc-khoe/so-cong";

export type DiemBieuDo = { id: string; ngay: string; gt: number; nhan: string };

const W = 320;
const H = 184;
const TREN = 14;
const DUOI = 28;
const PHAI = 14;
const MUC = "var(--sr-ink-muted, #6b5a78)";

/** Ngắt nhãn lựa chọn dài thành tối đa hai dòng. */
function ngat(s: string): string[] {
  if (s.length <= 17) return [s];
  const giua = s.lastIndexOf(" ", 17);
  const [a, b] = giua > 0 ? [s.slice(0, giua), s.slice(giua + 1)] : [s, ""];
  return [a, b.length > 18 ? `${b.slice(0, 17)}…` : b];
}

export function BieuDo({ ten, donVi = "", diem, mucNhan }: { ten: string; donVi?: string; /** Cũ nhất đứng đầu. */ diem: readonly DiemBieuDo[]; mucNhan?: readonly string[] }) {
  const [chon, setChon] = useState<number | null>(null);
  const dau = diem[0];
  const cuoi = diem[diem.length - 1];
  if (!dau || !cuoi || diem.length < 2) {
    return (
      <div className="flex flex-col gap-1 rounded-2xl border border-border p-4">
        <h4 className="text-[15px] font-bold">{ten}</h4>
        <p className="text-sm text-[var(--sr-ink-muted)]">{cuoi ? `${ngayHienThi(cuoi.ngay)}: ${cuoi.nhan}. Thêm một lần nữa để thấy thay đổi.` : "Chưa có lần nào trả lời câu này."}</p>
      </div>
    );
  }
  const trai = mucNhan ? 140 : 48;
  const t = diem.map((d) => Date.parse(d.ngay));
  const [t0, t1] = [t[0]!, t[t.length - 1]!];
  const x = (i: number) => (t1 === t0 ? trai + (i * (W - trai - PHAI)) / (diem.length - 1) : trai + ((t[i]! - t0) / (t1 - t0)) * (W - trai - PHAI));
  const nho = Math.min(...diem.map((d) => d.gt));
  const lon = Math.max(...diem.map((d) => d.gt));
  const buoc = [1, 2, 5, 10, 20, 50].find((b) => (lon - nho) / b <= 3) ?? 100;
  const thap = mucNhan ? 0 : Math.floor(nho / buoc) * buoc;
  const cao = mucNhan ? mucNhan.length - 1 : Math.max(Math.ceil(lon / buoc) * buoc, thap + buoc);
  const y = (v: number) => H - DUOI - ((v - thap) / (cao - thap)) * (H - TREN - DUOI);
  const vach = mucNhan ? mucNhan.map((_, i) => i) : Array.from({ length: Math.round((cao - thap) / buoc) + 1 }, (_, i) => thap + i * buoc);
  const xem = diem[chon ?? diem.length - 1]!;
  const tro = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    setChon(diem.reduce((g, _, i) => (Math.abs(x(i) - px) < Math.abs(x(g) - px) ? i : g), 0));
  };
  return (
    <figure className="m-0 flex min-w-0 flex-col gap-1 rounded-2xl border border-border p-4">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="text-[15px] font-bold">{ten}</span>
        <span className="text-[13px] text-[var(--sr-ink-muted)]">
          {ngayHienThi(xem.ngay)}: <b className="text-foreground">{xem.nhan}</b>
        </span>
      </figcaption>
      <svg
        role="img"
        aria-label={`${ten}${donVi ? ` (${donVi})` : ""}, ${diem.length} lần, từ ${dau.nhan} ngày ${ngayHienThi(dau.ngay)} đến ${cuoi.nhan} ngày ${ngayHienThi(cuoi.ngay)}. Số từng lần ở bảng bên dưới.`}
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full max-w-[520px] touch-pan-y"
        onPointerDown={tro}
        onPointerMove={tro}
        onPointerLeave={() => setChon(null)}
      >
        {vach.map((v) => (
          <g key={v}>
            <line x1={trai} x2={W - PHAI} y1={y(v)} y2={y(v)} stroke="var(--border, #e6daee)" />
            {(mucNhan ? ngat(mucNhan[v]!) : [String(v)]).map((d, i, ds) => (
              <text key={i} x={trai - 8} y={y(v) + 4 + (i - (ds.length - 1) / 2) * 15} textAnchor="end" fontSize="14" fill={MUC}>
                {d}
              </text>
            ))}
          </g>
        ))}
        {chon !== null && <line x1={x(chon)} x2={x(chon)} y1={TREN} y2={H - DUOI} stroke="var(--sr-ink-muted, #9c86ad)" />}
        <polyline points={diem.map((d, i) => `${x(i).toFixed(1)},${y(d.gt).toFixed(1)}`).join(" ")} fill="none" stroke="var(--sr-purple, #620c8b)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {diem.map((d, i) => (
          <circle key={d.id} cx={x(i)} cy={y(d.gt)} r={i === chon ? 6 : 4} fill="var(--sr-purple, #620c8b)" stroke="var(--card, #ffffff)" strokeWidth="2" />
        ))}
        <text x={trai} y={H - 6} fontSize="14" fill={MUC}>
          {ngayHienThi(dau.ngay)}
        </text>
        <text x={W - PHAI} y={H - 6} fontSize="14" fill={MUC} textAnchor="end">
          {ngayHienThi(cuoi.ngay)}
        </text>
      </svg>
    </figure>
  );
}

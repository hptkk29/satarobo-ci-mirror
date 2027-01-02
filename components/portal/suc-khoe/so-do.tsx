"use client";
/** Khu «Số đo» của MỘT thành viên: số mới nhất, vùng BMI (người lớn), biểu đồ cao/cân, bảng số, xoá từng lần. Trẻ em: BMI chỉ là số thô. */
import { useState } from "react";
import { bmiCua, COT_THUOC, f1, f1Gon, laTreEm, ngayHienThi, TOI_DA_BAN, type NguoiCong } from "@/lib/suc-khoe/so-cong";
import { BieuDo, type DiemBieuDo } from "./bieu-do";
import { NUT_CAM, NUT_PHU, NUT_XOA } from "./kieu";
import type { SucKhoeCongVm } from "./vm";

type Props = {
  nguoi: NguoiCong;
  ct: SucKhoeCongVm["ct"];
  trongTaiKhoan: boolean;
  dangLuu: boolean;
  xoaDo: (id: string) => void;
  /** `null` = đang tạm dừng lưu mới. */
  themSoDo: (() => void) | null;
};

const doi = (a: number, b: number | undefined) => {
  if (b === undefined) return "";
  const d = a - b;
  return Math.abs(d) < 0.05 ? "không đổi" : `${d > 0 ? "+" : "−"}${f1Gon(Math.abs(d))}`;
};

export function SoDo({ nguoi: n, ct, trongTaiKhoan, dangLuu, xoaDo, themSoDo }: Props) {
  const [hoi, setHoi] = useState<string | null>(null);
  const cu = [...n.ban].reverse();
  const diem = (o: "cao" | "nang", dv: string): DiemBieuDo[] => cu.map((b) => ({ id: b.id, ngay: b.ngay, gt: b[o], nhan: `${f1Gon(b[o])} ${dv}` }));
  const nutXoa = (id: string, nhan: string, lam: (id: string) => void) =>
    hoi === id ? (
      <span className="flex flex-wrap justify-end gap-2">
        <button type="button" className={NUT_PHU} onClick={() => setHoi(null)}>
          Giữ lại
        </button>
        <button type="button" className={NUT_XOA} disabled={dangLuu} onClick={() => (setHoi(null), lam(id))}>
          Xoá hẳn
        </button>
      </span>
    ) : (
      <button type="button" className={NUT_PHU} disabled={dangLuu} aria-label={`Xoá ${nhan}`} onClick={() => setHoi(id)}>
        Xoá
      </button>
    );

  return (
    <section aria-labelledby="so-do-sk" className="flex flex-col gap-4 rounded-[22px] border border-border bg-card text-foreground p-4 sm:p-5">
      <h2 id="so-do-sk" className="text-xl font-bold leading-7">
        Số đo của {n.ten}
      </h2>
      <dl className="m-0 grid grid-cols-[repeat(auto-fit,minmax(min(140px,100%),1fr))] gap-3">
        {ct.so.map((s) => (
          <div key={s.nhan} className="rounded-2xl border border-border p-3">
            <dt className="text-[13px] text-[var(--sr-ink-muted)]">{s.nhan}</dt>
            <dd className="m-0">
              <b className="text-2xl leading-8">{s.so}</b> <span className="text-[13px] text-[var(--sr-ink-muted)]">{s.dv}</span>
              <span className="block text-[13px] leading-5 text-[var(--sr-ink-muted)]">{s.doi}</span>
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap justify-between gap-x-3 text-sm">
          <b>{ct.vungTen}</b>
          <span className="font-bold">{ct.vung}</span>
        </div>
        {ct.kim !== null && (
          <div aria-hidden="true">
            <div className="grid h-3.5 overflow-hidden rounded-full" style={{ gridTemplateColumns: COT_THUOC }}>
              {["#ffe3c4", "#c9ecd6", "#ffe3c4", "#fde7da"].map((m, i) => (
                <span key={i} style={{ background: m }} />
              ))}
            </div>
            <div className="relative h-[18px]">
              <span className="absolute top-0 -translate-x-1/2 text-sm leading-[14px]" style={{ left: `${ct.kim.toFixed(1)}%` }}>
                ▲
              </span>
            </div>
          </div>
        )}
        <p className="text-[13px] leading-5 text-[var(--sr-ink-muted)]">{ct.giaiThich}</p>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-3">
        <BieuDo ten="Chiều cao" donVi="cm" diem={diem("cao", "cm")} />
        <BieuDo ten="Cân nặng" donVi="kg" diem={diem("nang", "kg")} />
      </div>
      <details className="rounded-2xl border border-border px-4">
        <summary className="flex min-h-11 cursor-pointer items-center text-sm font-bold">Bảng số đo ({n.ban.length} lần)</summary>
        <table className="mb-3 w-full text-left text-sm">
          <caption className="sr-only">Số đo của {n.ten}, mới nhất trước</caption>
          <thead className="text-[13px] text-[var(--sr-ink-muted)]">
            <tr>
              <th scope="col" className="py-2 pr-2">Ngày</th>
              <th scope="col" className="py-2 pr-2">Cao (cm)</th>
              <th scope="col" className="py-2 pr-2">Nặng (kg)</th>
              <th scope="col" className="py-2 pr-2">BMI</th>
              <th scope="col" className="py-2"><span className="sr-only">Xoá</span></th>
            </tr>
          </thead>
          <tbody>
            {n.ban.map((b, i) => (
              <tr key={b.id} className="border-t border-border align-top">
                <th scope="row" className="py-3 pr-2 font-semibold">{ngayHienThi(b.ngay)}</th>
                <td className="py-3 pr-2">
                  {f1Gon(b.cao)}<span className="block text-[13px] text-[var(--sr-ink-muted)]">{doi(b.cao, n.ban[i + 1]?.cao)}</span>
                </td>
                <td className="py-3 pr-2">
                  {f1Gon(b.nang)}<span className="block text-[13px] text-[var(--sr-ink-muted)]">{doi(b.nang, n.ban[i + 1]?.nang)}</span>
                </td>
                <td className="py-3 pr-2">{f1(bmiCua(b))}</td>
                <td className="py-1 text-right">{n.ban.length > 1 ? nutXoa(b.id, `lần đo ${ngayHienThi(b.ngay)}`, xoaDo) : null}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="pb-3 text-[13px] leading-5 text-[var(--sr-ink-muted)]">
          Dòng nhỏ là thay đổi so với lần đo liền trước. {laTreEm(n.ns) ? "BMI của trẻ là số thô, chưa so với bảng chuẩn theo tuổi. " : ""}
          {n.ban.length === 1 ? "Lần đo duy nhất không xoá lẻ được; ba mẹ xoá cả người nếu muốn bỏ." : ""}
        </p>
      </details>

      <p className="text-[13px] leading-5 text-[var(--sr-ink-muted)]">
        Nên đo cùng một cây thước, cùng buổi trong ngày. Cân nặng cần đọc cùng chiều cao và nhiều lần đo.
        {trongTaiKhoan ? "" : ` Trên máy, sổ giữ ${TOI_DA_BAN} lần đo gần nhất.`}
      </p>
      {themSoDo && (
        <button type="button" className={`${NUT_CAM} self-start`} onClick={themSoDo}>
          Thêm số đo
        </button>
      )}
    </section>
  );
}

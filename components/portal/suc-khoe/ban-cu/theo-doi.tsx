"use client";
/** Theo dõi MỘT thành viên qua các lần: biểu đồ cao/cân và ba thói quen, bảng số, so sánh hai lần khảo sát, xoá từng lần. */
import { useState, type ReactNode } from "react";
import { bmiCua, f1, f1Gon, laTreEm, ngayHienThi, type NguoiCong } from "@/lib/suc-khoe/so-cong";
import { KHAO_SAT_CONG } from "@/lib/suc-khoe/khao-sat-cong";
import { CAU_THEO_DOI, docTraLoi, type LanKhaoSat } from "@/lib/suc-khoe/so-may-chu";
import { BieuDo, type DiemBieuDo } from "./bieu-do";
import { NUT_PHU, NUT_XOA, O_CHON } from "../kieu";

type Props = {
  nguoi: NguoiCong;
  /** Mới nhất đứng đầu. Sổ trên máy chỉ có tối đa một lần. */
  khaoSat: readonly LanKhaoSat[];
  trongTaiKhoan: boolean;
  dangLuu: boolean;
  xoaDo: (id: string) => void;
  xoaKhaoSat: (id: string) => void;
  /** `null` = đang tạm dừng lưu mới. */
  lamKhaoSat: (() => void) | null;
  /** Nút / form sửa tên, tháng sinh. */
  suaNguoi?: ReactNode;
};

const doi = (a: number, b: number | undefined) => {
  if (b === undefined) return "";
  const d = a - b;
  return Math.abs(d) < 0.05 ? "không đổi" : `${d > 0 ? "+" : "−"}${f1Gon(Math.abs(d))}`;
};

export function TheoDoi({ nguoi: n, khaoSat, trongTaiKhoan, dangLuu, xoaDo, xoaKhaoSat, lamKhaoSat, suaNguoi }: Props) {
  const [hoi, setHoi] = useState<string | null>(null);
  const bo = laTreEm(n.ns) ? "tre" : "lon";
  // Chỉ gộp các lần cùng bộ câu hỏi, đọc được bằng ngân hàng hiện hành.
  const cungBo = khaoSat.filter((k) => k.docDuoc && k.bo === bo);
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
    <section aria-labelledby="theo-doi-sk" className="flex flex-col gap-4 rounded-[22px] border border-border bg-card text-foreground p-4 sm:p-5">
      <h2 id="theo-doi-sk" className="text-xl font-bold leading-7">
        {n.ten} qua các lần
      </h2>
      {suaNguoi}

      <h3 className="text-base font-bold">Chiều cao và cân nặng</h3>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-3">
        <BieuDo ten="Chiều cao" donVi="cm" diem={diem("cao", "cm")} />
        <BieuDo ten="Cân nặng" donVi="kg" diem={diem("nang", "kg")} />
      </div>
      <details className="rounded-2xl border border-border px-4">
        <summary className="flex min-h-11 cursor-pointer items-center text-sm font-bold">Bảng số đo ({n.ban.length} lần)</summary>
        <table className="mb-3 w-full text-left text-sm">
          <caption className="sr-only">Số đo của {n.ten}, mới nhất trước</caption>
          <thead className="text-xs text-[var(--sr-ink-muted)]">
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
                  {f1Gon(b.cao)}<span className="block text-xs text-[var(--sr-ink-muted)]">{doi(b.cao, n.ban[i + 1]?.cao)}</span>
                </td>
                <td className="py-3 pr-2">
                  {f1Gon(b.nang)}<span className="block text-xs text-[var(--sr-ink-muted)]">{doi(b.nang, n.ban[i + 1]?.nang)}</span>
                </td>
                <td className="py-3 pr-2">{f1(bmiCua(b))}</td>
                <td className="py-1 text-right">{n.ban.length > 1 ? nutXoa(b.id, `lần đo ${ngayHienThi(b.ngay)}`, xoaDo) : null}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="pb-3 text-[13px] leading-5 text-[var(--sr-ink-muted)]">
          Dòng nhỏ là thay đổi so với lần đo liền trước. {bo === "tre" ? "BMI của trẻ là số thô, chưa so với bảng chuẩn theo tuổi. " : ""}
          {n.ban.length === 1 ? "Lần đo duy nhất không xoá lẻ được; ba mẹ xoá cả người nếu muốn bỏ." : ""}
        </p>
      </details>

      <h3 className="text-base font-bold">Giấc ngủ, vận động, màn hình</h3>
      <p className="text-[13px] leading-5 text-[var(--sr-ink-muted)]">Theo câu trả lời khảo sát thói quen. Biểu đồ chỉ cho thấy câu trả lời đổi ra sao, không chấm tốt hay chưa tốt.</p>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-3">
        {CAU_THEO_DOI.map((c) => {
          const nhan = KHAO_SAT_CONG[bo][c.so]![4];
          const d = [...cungBo].reverse().flatMap((k) => {
            const v = k.tl[String(c.so)];
            return typeof v === "number" && nhan[v] !== undefined ? [{ id: k.id, ngay: k.ngay, gt: v, nhan: nhan[v] }] : [];
          });
          return <BieuDo key={c.ten} ten={c.ten} diem={d} mucNhan={nhan} />;
        })}
      </div>
      {khaoSat.length > 0 && (
        <details className="rounded-2xl border border-border px-4">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-bold">Các lần khảo sát ({khaoSat.length})</summary>
          <ul className="flex flex-col">
            {khaoSat.map((k) => {
              const tl = k.docDuoc ? docTraLoi(k.bo, k.tl, n.ten) : [];
              return (
                <li key={k.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-border py-2 text-sm">
                  <span className="min-w-0 flex-[1_1_200px]">
                    <b>{ngayHienThi(k.ngay)}</b>
                    <span className="block text-[13px] leading-5 text-[var(--sr-ink-muted)]">
                      {!k.docDuoc
                        ? "Bộ câu hỏi đã thay đổi nên không so được với lần này."
                        : CAU_THEO_DOI.map((c) => `${c.ten}: ${tl.find((x) => x.so === c.so)?.traLoi ?? "bỏ qua"}`).join(" · ")}
                    </span>
                  </span>
                  {trongTaiKhoan ? nutXoa(k.id, `khảo sát ${ngayHienThi(k.ngay)}`, xoaKhaoSat) : null}
                </li>
              );
            })}
          </ul>
        </details>
      )}
      {cungBo.length >= 2 && <SoSanh key={n.id} ds={cungBo} ten={n.ten} />}
      {trongTaiKhoan ? (
        lamKhaoSat && (
          <button type="button" className={`${NUT_PHU} self-start`} onClick={lamKhaoSat}>
            {khaoSat.length > 0 ? "Làm khảo sát lần nữa" : `Làm khảo sát cho ${n.ten}`}
          </button>
        )
      ) : (
        <p className="text-[13px] leading-5 text-[var(--sr-ink-muted)]">Khi chỉ lưu trên máy, sổ giữ 3 lần đo gần nhất và lần khảo sát cuối. Lưu trong tài khoản thì giữ được lịch sử dài hơn.</p>
      )}
    </section>
  );
}

function SoSanh({ ds, ten }: { ds: readonly LanKhaoSat[]; ten: string }) {
  const [a, setA] = useState(ds[1]!.id);
  const [b, setB] = useState(ds[0]!.id);
  // Lần đang chọn vừa bị xoá ⇒ lùi về hai lần gần nhất.
  const truoc = ds.find((k) => k.id === a) ?? ds[1]!;
  const sau = ds.find((k) => k.id === b) ?? ds[0]!;
  const doc = (k: LanKhaoSat) => new Map(docTraLoi(k.bo, k.tl, ten).map((c) => [c.so, c]));
  const [ma, mb] = [doc(truoc), doc(sau)];
  const cau = [...new Set([...ma.keys(), ...mb.keys()])].sort((x, y) => x - y);
  const khac = cau.filter((so) => ma.get(so)?.traLoi !== mb.get(so)?.traLoi);
  const o = (nhan: string, gt: string, dat: (id: string) => void) => (
    <label className="flex min-w-0 flex-[1_1_140px] flex-col gap-1 text-[13px] font-semibold">
      {nhan}
      <select className={O_CHON} value={gt} onChange={(e) => dat(e.target.value)}>
        {ds.map((k, i) => (
          <option key={k.id} value={k.id}>
            {ngayHienThi(k.ngay)}
            {ds.some((x, j) => j !== i && x.ngay === k.ngay) ? ` (lần ${ds.length - i})` : ""}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-[var(--sr-tint-purple,#f3eaf8)] p-4">
      <h3 className="text-base font-bold">So sánh hai lần khảo sát</h3>
      <div className="flex flex-wrap gap-3">
        {o("Lần trước", truoc.id, setA)}
        {o("Lần sau", sau.id, setB)}
      </div>
      {khac.length === 0 ? (
        <p className="text-sm">{truoc.id === sau.id ? "Ba mẹ chọn hai lần khác nhau để so sánh." : "Các câu trả lời giống nhau ở hai lần."}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {khac.map((so) => (
            <li key={so} className="rounded-xl bg-card px-3 py-2 text-sm">
              <span className="block text-[13px] leading-5 text-[var(--sr-ink-muted)]">{(mb.get(so) ?? ma.get(so))!.cau}</span>
              <span>{ma.get(so)?.traLoi ?? "Bỏ qua"}</span> <span aria-hidden="true">→</span>
              <span className="sr-only"> đổi thành </span> <b>{mb.get(so)?.traLoi ?? "Bỏ qua"}</b>
            </li>
          ))}
        </ul>
      )}
      {khac.length > 0 && cau.length > khac.length && <p className="text-[13px] text-[var(--sr-ink-muted)]">{cau.length - khac.length} câu còn lại không đổi.</p>}
    </div>
  );
}

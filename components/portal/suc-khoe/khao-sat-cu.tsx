"use client";
/** Khảo sát thói quen đời cũ (28/30 câu): CHỈ xem lại, so hai lần và xoá. Không còn lối làm mới; câu trùng y hệt đã được báo cáo lấy sang (`tuKhaoSat`). */
import { useState } from "react";
import { KHAO_SAT_CONG } from "@/lib/suc-khoe/khao-sat-cong";
import { ngayHienThi, type NguoiCong } from "@/lib/suc-khoe/so-cong";
import { CAU_THEO_DOI, docTraLoi, type LanKhaoSat } from "@/lib/suc-khoe/so-may-chu";
import { BieuDo } from "./bieu-do";
import { NUT_PHU, NUT_XOA, O_CHON } from "./kieu";

export function KhaoSatCu({ nguoi: n, khaoSat, dangLuu, xoa }: { nguoi: NguoiCong; /** Mới nhất đứng đầu. */ khaoSat: readonly LanKhaoSat[]; dangLuu: boolean; xoa: ((id: string) => void) | null }) {
  const [hoi, setHoi] = useState<string | null>(null);
  const docDuoc = khaoSat.filter((k) => k.docDuoc);
  // Chỉ so các lần cùng bộ câu với lần mới nhất.
  const cungBo = docDuoc.filter((k) => k.bo === docDuoc[0]?.bo);
  return (
    <details className="rounded-[22px] border border-border bg-card px-4 py-2 text-foreground sm:px-5" data-testid="khao-sat-cu">
      <summary className="flex min-h-11 cursor-pointer items-center text-base font-bold">Khảo sát thói quen trước đây ({khaoSat.length})</summary>
      <p className="text-[13px] leading-5 text-[var(--sr-ink-muted)]">Bản cũ, giữ để xem lại. Báo cáo bây giờ dùng bộ câu ngắn hơn.</p>
      <ul className="mt-2 flex flex-col">
        {khaoSat.map((k) => {
          const tl = k.docDuoc ? docTraLoi(k.bo, k.tl, n.ten) : [];
          return (
            <li key={k.id} className="border-t border-border py-2 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <b className="min-w-0 flex-[1_1_160px]">Khảo sát ngày {ngayHienThi(k.ngay)}</b>
                {xoa &&
                  (hoi === k.id ? (
                    <>
                      <button type="button" className={NUT_PHU} onClick={() => setHoi(null)}>
                        Giữ lại
                      </button>
                      <button type="button" className={NUT_XOA} disabled={dangLuu} onClick={() => (setHoi(null), xoa(k.id))}>
                        Xoá hẳn
                      </button>
                    </>
                  ) : (
                    <button type="button" className={NUT_PHU} aria-label={`Xoá khảo sát ${ngayHienThi(k.ngay)}`} disabled={dangLuu} onClick={() => setHoi(k.id)}>
                      Xoá
                    </button>
                  ))}
              </div>
              {k.docDuoc ? (
                <dl className="mt-1 flex flex-col gap-1">
                  {tl.map((c) => (
                    <div key={c.so}>
                      <dt className="text-[13px] leading-5 text-[var(--sr-ink-muted)]">{c.cau}</dt>
                      <dd className="m-0">{c.traLoi}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="text-[13px] leading-5 text-[var(--sr-ink-muted)]">Bộ câu hỏi đã thay đổi nên không đọc lại được lần này.</p>
              )}
            </li>
          );
        })}
      </ul>
      {cungBo.length >= 2 && (
        <div className="mb-3 flex flex-col gap-3">
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-3">
            {CAU_THEO_DOI.map((c) => {
              const nhan = KHAO_SAT_CONG[cungBo[0]!.bo][c.so]![4];
              const d = [...cungBo].reverse().flatMap((k) => {
                const v = k.tl[String(c.so)];
                return typeof v === "number" && nhan[v] !== undefined ? [{ id: k.id, ngay: k.ngay, gt: v, nhan: nhan[v] }] : [];
              });
              return <BieuDo key={c.ten} ten={c.ten} diem={d} mucNhan={nhan} />;
            })}
          </div>
          <SoSanh key={n.id} ds={cungBo} ten={n.ten} />
        </div>
      )}
    </details>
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

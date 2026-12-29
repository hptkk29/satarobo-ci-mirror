"use client";
/** Các báo cáo trước của một người (FIX-05): mở lại, và so lần gần nhất với hôm nay. Chỉ hiện khi đã có ít nhất một lần khác ngày. */
import { ArrowRight } from "lucide-react";
import { soSanhBaoCao } from "@/lib/suc-khoe/bao-cao/so-sanh";
import type { BaoCaoSucKhoe } from "@/lib/suc-khoe/bao-cao/tao-bao-cao";
import type { LanBaoCao } from "./tra-loi-tren-may";

const ngayVn = (s: string) => s.split("-").reverse().join("/");

export function CacLanTruoc({ ten, nay, lan, dungLai, mo }: { ten: string; nay: BaoCaoSucKhoe; lan: readonly LanBaoCao[]; dungLai: (l: LanBaoCao) => BaoCaoSucKhoe | null; mo: (ngay: string) => void }) {
  const gan = lan[0];
  if (!gan) return null;
  const cu = dungLai(gan);
  const ss = cu && soSanhBaoCao(cu, nay);
  return (
    <section aria-labelledby="bc-truoc" className="mt-6 rounded-[22px] border border-border bg-card p-4 sm:p-6" data-testid="bao-cao-truoc">
      <h2 id="bc-truoc" className="text-xl font-bold leading-7">
        {ten} đã thay đổi thế nào
      </h2>
      {ss && ss.dong.length > 0 && (
        <table className="mt-3 w-full text-left text-[15px] leading-[22px]">
          <thead>
            <tr className="text-[13px] text-[var(--sr-ink-muted)]">
              <th className="py-1 pr-2 font-semibold">Chỉ số</th>
              <th className="py-1 pr-2 font-semibold">{ngayVn(gan.ngay)}</th>
              <th className="py-1 font-semibold">Hiện tại</th>
            </tr>
          </thead>
          <tbody>
            {ss.dong.map((d) => (
              <tr key={d.ma} className="border-t border-border align-top">
                <th scope="row" className="py-2 pr-2 font-medium">
                  {d.ten}
                </th>
                <td className="py-2 pr-2">{d.truoc}</td>
                <td className={`py-2 ${d.doi ? "font-bold" : ""}`}>{d.doi ? d.nay : "Không đổi"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {ss && ss.hetChuY.length > 0 && <p className="mt-3 text-[15px] leading-[23px]">Lần này không còn trong mục nên để ý: {ss.hetChuY.join("; ")}.</p>}
      {ss && ss.chuYMoi.length > 0 && <p className="mt-3 text-[15px] leading-[23px]">Mới xuất hiện lần này: {ss.chuYMoi.join("; ")}.</p>}
      <h3 className="mt-5 text-base font-bold leading-6">Mở lại báo cáo trước</h3>
      <ul className="mt-2 flex flex-wrap gap-2">
        {lan.map((l) => (
          <li key={l.ngay}>
            <button type="button" onClick={() => mo(l.ngay)} className="inline-flex min-h-12 items-center gap-2 rounded-2xl border border-border px-4 text-[15px] font-semibold text-[var(--sr-purple-text,#620c8b)]">
              Ngày {ngayVn(l.ngay)}
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

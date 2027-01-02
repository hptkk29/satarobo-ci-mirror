"use client";
/** Khu «Thay đổi»: so báo cáo trước với hiện tại kèm gợi ý đổi theo, thói quen qua các lần, mở lại hoặc xoá từng báo cáo, và khảo sát đời cũ (chỉ xem). */
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { cauTheoMa, chuCuaO, type MaCau } from "@/lib/suc-khoe/bao-cao/cau-hoi";
import { soSanhBaoCao, soSanhHoSo } from "@/lib/suc-khoe/bao-cao/so-sanh";
import { ngayHienThi, type NguoiCong } from "@/lib/suc-khoe/so-cong";
import type { LanKhaoSat } from "@/lib/suc-khoe/so-may-chu";
import { BieuDo } from "./bieu-do";
import type { BaoCaoHook } from "./dung-bao-cao";
import { KhaoSatCu } from "./khao-sat-cu";
import { NUT_PHU, NUT_XOA, THE } from "./kieu";
import type { LanXem } from "./tra-loi-tren-may";

const O = "block py-0.5 sm:table-cell sm:py-3 sm:pr-3";
const NHAN = "mr-1 text-[13px] text-[var(--sr-ink-muted)] sm:hidden";

export function ThayDoi({ nguoi: n, h, khaoSat, xoaLan, xoaKhaoSat, dangLuu }: { nguoi: NguoiCong; h: BaoCaoHook; khaoSat: readonly LanKhaoSat[]; xoaLan: (l: LanXem) => void; /** `null` = khảo sát nằm trên máy, xoá theo người. */ xoaKhaoSat: ((id: string) => void) | null; dangLuu: boolean }) {
  const [hoi, setHoi] = useState<string | null>(null);
  const gan = h.cacLan.find((l) => l.docDuoc && l.ngay < h.ngayMoi);
  const cu = gan && h.dungLai(gan);
  const ss = cu && h.bc ? soSanhBaoCao(cu, h.bc) : null;
  const dong = gan && ss ? [...ss.dong, ...soSanhHoSo(gan.tl, h.tl, h.tre)] : [];
  return (
    <div className="flex flex-col gap-4">
      <section aria-labelledby="bc-truoc" className={THE} data-testid="bao-cao-truoc">
        <h2 id="bc-truoc" className="text-xl font-bold leading-7">
          {gan ? `So với báo cáo ngày ${ngayHienThi(gan.ngay)}` : `${n.ten} thay đổi thế nào`}
        </h2>
        {!gan && <p className="text-[15px] leading-[23px]">Mới có một báo cáo. Lần sau cập nhật, hai lần sẽ được đặt cạnh nhau ở đây.</p>}
        {gan && dong.length === 0 && <p className="text-[15px] leading-[23px]">Hai lần chưa có mục nào cùng được trả lời để so.</p>}
        {gan && dong.length > 0 && (
          <table className="block w-full text-left text-[15px] leading-[22px] sm:table">
            <thead className="hidden sm:table-header-group">
              <tr className="text-[13px] text-[var(--sr-ink-muted)]">
                {["Mục", ngayHienThi(gan.ngay), "Hiện tại", "Gợi ý đổi theo"].map((t) => (
                  <th key={t} scope="col" className="py-1 pr-3 font-semibold">
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="block sm:table-row-group">
              {dong.map((d) => (
                <tr key={d.ma} className="block border-t border-border py-3 align-top sm:table-row sm:py-0">
                  <th scope="row" className={`${O} font-semibold`}>
                    {d.ten}
                  </th>
                  <td className={O}>
                    <span className={NHAN}>{ngayHienThi(gan.ngay)}:</span>
                    {d.truoc}
                  </td>
                  <td className={`${O} ${d.doi ? "font-bold" : ""}`}>
                    <span className={`${NHAN} font-normal`}>Hiện tại:</span>
                    {d.doi ? d.nay : "Không đổi"}
                  </td>
                  <td className={O}>
                    <span className={NHAN}>Gợi ý:</span>
                    {d.goiY}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {ss && ss.hetChuY.length > 0 && <p className="text-[15px] leading-[23px]">Lần này không còn trong mục nên quan tâm: {ss.hetChuY.join("; ")}.</p>}
        {ss && ss.chuYMoi.length > 0 && <p className="text-[15px] leading-[23px]">Mới xuất hiện lần này: {ss.chuYMoi.join("; ")}.</p>}
      </section>

      <ThoiQuen n={n} h={h} />

      {h.cacLan.length > 0 && (
        <section aria-labelledby="bc-da-lam" className={THE}>
          <h2 id="bc-da-lam" className="text-xl font-bold leading-7">
            Các báo cáo đã làm
          </h2>
          <ul className="flex flex-col">
            {h.cacLan.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-2 border-t border-border py-2 text-[15px]">
                <span className="min-w-0 flex-[1_1_180px]">
                  <b className="block">Báo cáo ngày {ngayHienThi(l.ngay)}</b>
                  <span className="text-[13px] text-[var(--sr-ink-muted)]">{l.noi === "tk" ? "Trong tài khoản" : "Trên máy này"}</span>
                </span>
                {hoi === l.id ? (
                  <>
                    <button type="button" className={NUT_PHU} onClick={() => setHoi(null)}>
                      Giữ lại
                    </button>
                    <button type="button" className={NUT_XOA} disabled={dangLuu} onClick={() => (setHoi(null), xoaLan(l))}>
                      Xoá hẳn
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" className={NUT_PHU} aria-label={`Mở lại báo cáo ngày ${ngayHienThi(l.ngay)}`} onClick={() => h.moLai(l.id)}>
                      Mở lại
                      <ArrowRight size={16} className="ml-1" aria-hidden="true" />
                    </button>
                    <button type="button" className={NUT_PHU} aria-label={`Xoá báo cáo ngày ${ngayHienThi(l.ngay)}`} disabled={dangLuu} onClick={() => setHoi(l.id)}>
                      Xoá
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {khaoSat.length > 0 && <KhaoSatCu nguoi={n} khaoSat={khaoSat} dangLuu={dangLuu} xoa={xoaKhaoSat} />}
    </div>
  );
}

const THOI_QUEN: readonly (readonly [MaCau, string])[] = [["ngu", "Giờ ngủ"], ["vd", "Vận động mỗi ngày"], ["vdTuan", "Vận động cả tuần"], ["mh", "Màn hình"]];
/** Ba thói quen qua các báo cáo. Chỉ vẽ câu có ít nhất hai lần trả lời. */
function ThoiQuen({ n, h }: { n: NguoiCong; h: BaoCaoHook }) {
  const lan = [...h.cacLan.filter((l) => l.docDuoc && l.ngay < h.ngayMoi), ...(h.lanNay ? [{ ...h.lanNay, ngay: h.ngayMoi, id: "nay" }] : [])].sort((a, b) => a.ngay.localeCompare(b.ngay));
  const hinh = THOI_QUEN.flatMap(([ma, ten]) => {
    const o = cauTheoMa(ma).o;
    const diem = lan.flatMap((l) => {
      const i = o.findIndex((x) => x[0] === l.tl[ma]?.[0]);
      return i < 0 ? [] : [{ id: l.id, ngay: l.ngay, gt: i, nhan: chuCuaO(o[i]!, h.tre) }];
    });
    return diem.length < 2 ? [] : [{ ma, ten, diem, muc: o.map((x) => chuCuaO(x, h.tre)) }];
  });
  if (hinh.length === 0) return null;
  return (
    <section aria-labelledby="bc-thoi-quen" className={THE}>
      <h2 id="bc-thoi-quen" className="text-xl font-bold leading-7">
        Thói quen của {n.ten} qua các lần
      </h2>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-3">
        {hinh.map((x) => (
          <BieuDo key={x.ma} ten={x.ten} diem={x.diem} mucNhan={x.muc} />
        ))}
      </div>
      <p className="text-[13px] leading-5 text-[var(--sr-ink-muted)]">Theo câu trả lời của ba mẹ. Biểu đồ chỉ cho thấy câu trả lời đổi ra sao, không chấm điểm.</p>
    </section>
  );
}

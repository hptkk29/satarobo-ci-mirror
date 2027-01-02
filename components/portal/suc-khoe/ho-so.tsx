"use client";
/** Khu «Hồ sơ và lưu trữ»: điều đã khai của một thành viên, sửa đúng mục, xoá người, và nơi lưu. */
import type { ReactNode } from "react";
import { chuCua, type MaCau } from "@/lib/suc-khoe/bao-cao/cau-hoi";
import type { NguoiCong } from "@/lib/suc-khoe/so-cong";
import type { BaoCaoHook } from "./dung-bao-cao";
import { NUT_PHU, NUT_XOA, NUT_VIEN, THE } from "./kieu";

const DONG: readonly (readonly [MaCau, string])[] = [
  ["thich", "Thích"],
  ["khongThich", "Không thích"],
  ["kieu", "Vận động cùng"],
  ["cho", "Chỗ chơi"],
  ["dungCu", "Có sẵn"],
  ["hanChe", "Cần tránh"],
  ["diUng", "Dị ứng"],
  ["khongAn", "Không ăn"],
  ["mon", "Món ưa"],
  ["cung", "Hay làm cùng"],
  ["ranh", "Lúc rảnh"],
];

export function HoSo({ nguoi: n, h, suaNguoi, xoa, dangLuu }: { nguoi: NguoiCong; h: BaoCaoHook; suaNguoi: ReactNode; xoa: { mo: boolean; dat: (mo: boolean) => void; lam: () => void }; dangLuu: boolean }) {
  return (
    <section aria-labelledby="ho-so-sk" className={THE}>
      <h2 id="ho-so-sk" className="text-xl font-bold leading-7">
        Hồ sơ của {n.ten}
      </h2>
      <dl className="m-0 text-[15px] leading-[22px]">
        {DONG.map(([ma, ten]) => (
          <div key={ma} className="flex gap-3 border-t border-border py-2">
            <dt className="w-[116px] flex-none text-[var(--sr-ink-muted)]">{ten}</dt>
            <dd className="m-0 min-w-0 font-semibold">{(h.tl[ma] ?? []).map((x) => chuCua(ma, x, h.tre)).join(", ") || "Chưa khai"}</dd>
          </div>
        ))}
      </dl>
      <button type="button" className={`${NUT_VIEN} self-start`} onClick={() => h.moChonMuc(true)}>
        Sửa hồ sơ
      </button>
      <div className="flex flex-wrap items-start gap-2 border-t border-border pt-3">
        {suaNguoi}
        {!xoa.mo && (
          <button type="button" className={NUT_PHU} disabled={dangLuu} onClick={() => xoa.dat(true)}>
            Xoá người này
          </button>
        )}
      </div>
      {xoa.mo && (
        <div role="alertdialog" aria-label="Xác nhận xoá" className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#f3c9cb] bg-[#fdf1f1] p-4 text-sm leading-[22px] text-[#241133]">
          <span className="min-w-0 flex-[1_1_240px]">
            <b>Xoá {n.ten}?</b> Mọi số đo, khảo sát và báo cáo của người này sẽ bị xoá, không lấy lại được.
          </span>
          <button type="button" className={NUT_PHU} onClick={() => xoa.dat(false)}>
            Huỷ
          </button>
          <button type="button" className={NUT_XOA} disabled={dangLuu} onClick={xoa.lam}>
            Xoá
          </button>
        </div>
      )}
    </section>
  );
}

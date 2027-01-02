"use client";
/** Nhắc đo lại: chỉ nhớ nhịp và ngày trên máy này. Dùng cho cả sổ trên máy lẫn sổ trong tài khoản. */
import { useEffect, useState } from "react";
import { layHomNay } from "@/lib/suc-khoe/dong-co-goc";
import type { NguoiCong } from "@/lib/suc-khoe/so-cong";
import { congNgay, denHan, layNhac, luuNhac, type NhacLich } from "./nhac-lich";

export function useNhac(vm: { ds: readonly NguoiCong[]; daNap: boolean; baoTin: (t: string) => void }) {
  const [nhac, setNhac] = useState<NhacLich | null>(null);
  const mocMoi = vm.ds.flatMap((x) => x.ban.map((b) => b.ngay)).sort().at(-1) ?? null;
  useEffect(() => setNhac(layNhac()), []);
  // Đã bật nhắc thì mốc đi theo lần đo gần nhất trong sổ đang xem.
  useEffect(() => {
    if (!vm.daNap || !nhac || nhac.moc === mocMoi) return;
    const moi = { ...nhac, moc: mocMoi, hoanToi: null };
    luuNhac(moi);
    setNhac(moi);
  }, [vm.daNap, nhac, mocMoi]);
  const dat = (moi: NhacLich | null) => {
    if (!luuNhac(moi)) return vm.baoTin("Trình duyệt này không cho lưu nên chưa đặt nhắc được.");
    setNhac(moi);
  };
  return {
    nhac,
    datNhac: (thang: NhacLich["thang"] | null) => dat(thang ? { thang, moc: mocMoi, hoanToi: null } : null),
    denHan: denHan(nhac, layHomNay()),
    hoan: () => nhac && dat({ ...nhac, hoanToi: congNgay(layHomNay(), 7) }),
  };
}
export type NhacHook = ReturnType<typeof useNhac>;

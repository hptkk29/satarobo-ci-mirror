"use client";
/** Dải nhắc cập nhật sổ sức khỏe khi mở cổng. Chỉ hiện khi phụ huynh đã TỰ bật nhắc trên máy này và đã tới hạn; không nêu tên hay số đo. */
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { layHomNay } from "@/lib/suc-khoe/dong-co-goc";
import { congNgay, denHan, layNhac, luuNhac, type NhacLich } from "./nhac-lich";

const NUT = "inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-bold";

export function NhacSucKhoe() {
  const duong = usePathname();
  const [nhac, setNhac] = useState<NhacLich | null>(null);
  useEffect(() => {
    const n = layNhac();
    setNhac(denHan(n, layHomNay()) ? n : null);
  }, [duong]);

  if (!nhac || /\/suc-khoe\/?$/.test(duong)) return null;
  return (
    <section aria-label="Nhắc cập nhật sổ sức khỏe" className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card text-foreground p-4">
      <p className="min-w-0 flex-[1_1_240px] text-sm leading-[22px]">
        <b>Đến lịch cập nhật sổ sức khỏe.</b> Ba mẹ đã đặt nhắc {nhac.thang} tháng một lần trên máy này.
      </p>
      <Link href="/portal/suc-khoe" className={`${NUT} bg-[var(--sr-purple,#620c8b)] text-white no-underline`}>
        Mở sổ
      </Link>
      <button
        type="button"
        className={`${NUT} border border-border`}
        onClick={() => {
          luuNhac({ ...nhac, hoanToi: congNgay(layHomNay(), 7) });
          setNhac(null);
        }}
      >
        Để tuần sau
      </button>
      <button
        type="button"
        className={`${NUT} border border-border`}
        onClick={() => {
          luuNhac(null);
          setNhac(null);
        }}
      >
        Tắt nhắc
      </button>
    </section>
  );
}

"use client";
/** Máy mới chưa biết giới tính, thai kỳ, bệnh nền của một người lớn (không lưu ở máy chủ) ⇒ hỏi lại, câu trả lời chỉ nằm trên máy này. */
import { useState } from "react";
import type { NguoiCong } from "@/lib/suc-khoe/so-cong";
import type { BoSung } from "./so-tren-may";
import { NUT_CHINH, O_CHON } from "./kieu";

export function BoSungTrenMay({ nguoi, luu }: { nguoi: NguoiCong; luu: (b: BoSung) => void }) {
  const [b, setB] = useState<BoSung>({ gt: null, hoatDong: "vua", mt: false, benhNen: false, vt: nguoi.vt });
  const tich = (o: "mt" | "benhNen", ten: string) => (
    <label className="flex min-h-11 items-center gap-3 text-sm">
      <input type="checkbox" className="size-5 flex-none accent-[#620c8b]" checked={b[o]} onChange={(e) => setB({ ...b, [o]: e.target.checked })} />
      {ten}
    </label>
  );
  return (
    <section aria-labelledby="bo-sung-sk" className="flex flex-col gap-3 rounded-[22px] border border-border bg-card text-foreground p-4 sm:p-5">
      <h2 id="bo-sung-sk" className="text-lg font-bold">
        Bổ sung cho {nguoi.ten} trên máy này
      </h2>
      <p className="text-sm leading-[22px]">Máy này chưa có các thông tin dưới đây nên chưa phân loại BMI và chưa ước tính năng lượng. Chúng nằm trên máy này. Khi ba mẹ lưu một báo cáo, tài khoản chỉ nhận giới tính và có hay không việc cần hỏi bác sĩ.</p>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(200px,100%),1fr))] gap-3">
        <label className="flex flex-col gap-1 text-[13px] font-semibold">
          Giới tính
          <select className={O_CHON} value={b.gt ?? ""} onChange={(e) => setB({ ...b, gt: e.target.value === "nam" || e.target.value === "nu" ? e.target.value : null })}>
            <option value="">Chưa chọn</option>
            <option value="nu">Nữ</option>
            <option value="nam">Nam</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[13px] font-semibold">
          Mức vận động
          <select className={O_CHON} value={b.hoatDong} onChange={(e) => setB({ ...b, hoatDong: e.target.value === "it" ? "it" : e.target.value === "nhieu" ? "nhieu" : "vua" })}>
            <option value="it">Ít vận động</option>
            <option value="vua">Vừa phải</option>
            <option value="nhieu">Nhiều</option>
          </select>
        </label>
      </div>
      {b.gt !== "nam" && tich("mt", "Đang mang thai hoặc cho con bú")}
      {tich("benhNen", "Có bệnh nền hoặc đang dùng thuốc theo chỉ định")}
      <button type="button" className={`${NUT_CHINH} self-start`} onClick={() => luu({ ...b, mt: b.mt && b.gt !== "nam" })}>
        Lưu trên máy này
      </button>
    </section>
  );
}

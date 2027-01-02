"use client";
/** Sửa tên gọi và tháng sinh của một thành viên trong tài khoản, giữ nguyên lịch sử. Máy chủ kiểm lịch sử với tháng sinh mới; từ chối thì ô nhập còn nguyên. */
import { useState } from "react";
import { layHomNay } from "@/lib/suc-khoe/dong-co-goc";
import { DAI_TEN, tenHopLe, type ThanhVien } from "@/lib/suc-khoe/so-may-chu";
import type { SoTaiKhoanHook } from "./dung-so-tai-khoan";
import { NUT_CHINH, NUT_PHU, O_CHON } from "../kieu";

export function SuaThanhVien({ nguoi, tk, baoTin }: { nguoi: ThanhVien; tk: SoTaiKhoanHook; baoTin: (t: string) => void }) {
  const [mo, setMo] = useState(false);
  const [ten, setTen] = useState(nguoi.ten);
  const [nam, setNam] = useState(nguoi.thangSinh.slice(0, 4));
  const [thang, setThang] = useState(nguoi.thangSinh.slice(5));
  const [loi, setLoi] = useState("");
  const namNay = Number(layHomNay().slice(0, 4));
  if (!mo)
    return (
      <button type="button" className={`${NUT_PHU} self-start`} onClick={() => setMo(true)}>
        Sửa tên, tháng sinh
      </button>
    );
  const luu = async () => {
    if (!tenHopLe(ten)) return setLoi(`Tên gọi chỉ gồm chữ, tối đa ${DAI_TEN} ký tự và không có số điện thoại.`);
    const kq = await tk.suaNguoi(nguoi.id, ten.trim(), `${nam}-${thang}`);
    if (!kq.ok) return setLoi(kq.loi);
    baoTin("Đã sửa. Các lần đo và khảo sát vẫn giữ nguyên.");
    setMo(false);
  };
  const huy = () => {
    setTen(nguoi.ten);
    setNam(nguoi.thangSinh.slice(0, 4));
    setThang(nguoi.thangSinh.slice(5));
    setLoi("");
    setMo(false);
  };
  return (
    <div role="group" aria-label={`Sửa ${nguoi.ten}`} className="flex flex-col gap-3 rounded-2xl border border-border p-4">
      <label className="flex flex-col gap-1 text-[13px] font-semibold">
        Tên gọi ở nhà
        <input className={O_CHON} value={ten} maxLength={DAI_TEN} onChange={(e) => setTen(e.target.value)} />
      </label>
      <div className="flex flex-wrap gap-3">
        <label className="flex min-w-0 flex-[1_1_120px] flex-col gap-1 text-[13px] font-semibold">
          Tháng sinh
          <select className={O_CHON} value={thang} onChange={(e) => setThang(e.target.value)}>
            {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0")).map((t) => (
              <option key={t} value={t}>
                Tháng {Number(t)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 flex-[1_1_120px] flex-col gap-1 text-[13px] font-semibold">
          Năm sinh
          <select className={O_CHON} value={nam} onChange={(e) => setNam(e.target.value)}>
            {Array.from({ length: 111 }, (_, i) => String(namNay - i)).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </div>
      {loi && (
        <p role="alert" className="text-sm font-semibold text-[var(--sr-danger,#a3262a)]">
          {loi}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={NUT_PHU} disabled={tk.dangLuu} onClick={huy}>
          Không sửa
        </button>
        <button type="button" className={NUT_CHINH} disabled={tk.dangLuu} onClick={() => void luu()}>
          {tk.dangLuu ? "Đang lưu…" : "Lưu thay đổi"}
        </button>
      </div>
    </div>
  );
}

"use client";
/** Sửa thành viên ở khu «Hồ sơ và lưu trữ». Trong tài khoản: sửa tên gọi và tháng sinh của một thành viên trong tài khoản, giữ nguyên lịch sử. Máy chủ kiểm lịch sử với tháng sinh mới; từ chối thì ô nhập còn nguyên. */
import { useState } from "react";
import { layHomNay } from "@/lib/suc-khoe/dong-co-goc";
import { laTreEm, type NguoiCong } from "@/lib/suc-khoe/so-cong";
import { DAI_TEN, tenHopLe, type ThanhVien } from "@/lib/suc-khoe/so-may-chu";
import type { SoTaiKhoanHook } from "./dung-so-tai-khoan";
import { NUT_CHINH, NUT_PHU, O_CHON } from "./kieu";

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
    baoTin("Đã sửa. Các lần đo, khảo sát và báo cáo vẫn giữ nguyên.");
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

/** Sổ trên máy: đổi tên gọi (và giới tính người lớn) tại chỗ, không gọi mạng. Giới tính của bé sửa ở câu đầu của báo cáo. */
export function SuaTrenMay({ nguoi: n, luu }: { nguoi: NguoiCong; luu: (p: Pick<NguoiCong, "ten" | "gt">) => void }) {
  const [mo, setMo] = useState(false);
  const [ten, setTen] = useState(n.ten);
  const [gt, setGt] = useState(n.gt);
  const lon = !laTreEm(n.ns);
  if (!mo)
    return (
      <button type="button" className={NUT_PHU} onClick={() => setMo(true)}>
        {lon ? "Sửa tên, giới tính" : "Sửa tên gọi"}
      </button>
    );
  const sach = ten.trim();
  return (
    <div role="group" aria-label={`Sửa ${n.ten}`} className="flex w-full flex-col gap-3 rounded-2xl border border-border p-4">
      <label className="flex flex-col gap-1 text-[13px] font-semibold">
        Tên gọi ở nhà
        <input className={O_CHON} value={ten} maxLength={40} onChange={(e) => setTen(e.target.value)} />
      </label>
      {lon && (
        <label className="flex flex-col gap-1 text-[13px] font-semibold">
          Giới tính
          <select className={O_CHON} value={gt ?? ""} onChange={(e) => setGt(e.target.value === "nam" || e.target.value === "nu" ? e.target.value : null)}>
            <option value="">Chưa chọn</option>
            <option value="nu">Nữ</option>
            <option value="nam">Nam</option>
          </select>
        </label>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={NUT_PHU} onClick={() => (setTen(n.ten), setGt(n.gt), setMo(false))}>
          Không sửa
        </button>
        <button type="button" className={NUT_CHINH} disabled={!sach} onClick={() => (luu({ ten: sach, gt }), setMo(false))}>
          Lưu thay đổi
        </button>
      </div>
    </div>
  );
}

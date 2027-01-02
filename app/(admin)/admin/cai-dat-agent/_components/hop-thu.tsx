"use client";

import { useState, useTransition } from "react";
import { MAY_CHU_MAIL, NHAN_HOP, type LoaiHop } from "@/lib/agent-caidat/cau-hinh";
import { luuHopThu } from "../_actions";
import { baoKetQua, LOP_NUT, LOP_O } from "./chung";

type Hop = { diaChi: string; tenHienThi: string; bat: boolean; daCoMatKhau: boolean };

export function HopThuForm({ loai, hop, duocSua }: { loai: LoaiHop; hop: Hop; duocSua: boolean }) {
  const [f, setF] = useState({ diaChi: hop.diaChi, tenHienThi: hop.tenHienThi, bat: hop.bat, matKhau: "" });
  const [dangLuu, batDau] = useTransition();

  function luu(e: React.FormEvent) {
    e.preventDefault();
    batDau(async () => {
      const kq = await luuHopThu({
        loai,
        hop: { diaChi: f.diaChi, tenHienThi: f.tenHienThi, bat: f.bat },
        matKhauMoi: f.matKhau,
      });
      baoKetQua(kq);
      if (kq.ok) setF((x) => ({ ...x, matKhau: "" }));
    });
  }

  return (
    <form onSubmit={luu} className="rounded-xl border border-border bg-card p-6">
      <h2 className="text-base font-bold text-foreground">{NHAN_HOP[loai]}</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Gửi qua {MAY_CHU_MAIL}, cổng 465 (SSL). Mật khẩu: {hop.daCoMatKhau ? "đã đặt — để trống nếu không đổi" : "chưa đặt"}.
      </p>
      <fieldset disabled={!duocSua || dangLuu} className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">
          Địa chỉ gửi
          <input className={LOP_O} type="email" value={f.diaChi} placeholder="ten@satarobo.vn" onChange={(e) => setF({ ...f, diaChi: e.target.value })} />
        </label>
        <label className="text-sm font-medium">
          Tên hiển thị
          <input className={LOP_O} value={f.tenHienThi} onChange={(e) => setF({ ...f, tenHienThi: e.target.value })} />
        </label>
        <label className="text-sm font-medium">
          Mật khẩu hộp thư
          <input className={LOP_O} type="password" autoComplete="new-password" value={f.matKhau} onChange={(e) => setF({ ...f, matKhau: e.target.value })} />
        </label>
        <label className="flex min-h-12 items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={f.bat} onChange={(e) => setF({ ...f, bat: e.target.checked })} />
          Cho phép gửi thật từ hộp này
        </label>
        {duocSua && (
          <button type="submit" className={LOP_NUT}>
            {dangLuu ? "Đang lưu…" : "Lưu hộp thư"}
          </button>
        )}
      </fieldset>
    </form>
  );
}

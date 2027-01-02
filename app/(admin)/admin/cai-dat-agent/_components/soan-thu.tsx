"use client";

import { useState, useTransition } from "react";
import { LOAI_HOP, NHAN_HOP, type LoaiHop } from "@/lib/agent-caidat/cau-hinh";
import { guiThu } from "../_actions";
import { baoKetQua, LOP_NUT, LOP_O } from "./chung";

export function SoanThu() {
  const [f, setF] = useState<{ loai: LoaiHop; den: string; tieuDe: string; noiDung: string }>({
    loai: "nhaDauTu",
    den: "",
    tieuDe: "",
    noiDung: "",
  });
  const [dangGui, batDau] = useTransition();

  function gui(e: React.FormEvent) {
    e.preventDefault();
    batDau(async () => {
      const kq = await guiThu(f);
      baoKetQua(kq);
      if (kq.ok) setF((x) => ({ ...x, den: "", tieuDe: "", noiDung: "" }));
    });
  }

  return (
    <form onSubmit={gui} className="space-y-3 rounded-xl border border-border bg-card p-6">
      <h2 className="text-base font-bold text-foreground">Soạn thư (mỗi lần một người nhận)</h2>
      <p className="text-xs text-muted-foreground">Dùng cả để gửi thử: nhập email của chính bạn. Thư được ghi ở Nhật ký email.</p>
      <label className="block text-sm font-medium">
        Gửi từ
        <select className={LOP_O} value={f.loai} onChange={(e) => setF({ ...f, loai: e.target.value as LoaiHop })}>
          {LOAI_HOP.map((l) => (
            <option key={l} value={l}>
              {NHAN_HOP[l]}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm font-medium">
        Người nhận
        <input required type="email" className={LOP_O} value={f.den} onChange={(e) => setF({ ...f, den: e.target.value })} />
      </label>
      <label className="block text-sm font-medium">
        Tiêu đề
        <input required className={LOP_O} value={f.tieuDe} onChange={(e) => setF({ ...f, tieuDe: e.target.value })} />
      </label>
      <label className="block text-sm font-medium">
        Nội dung
        <textarea required rows={8} className={LOP_O} value={f.noiDung} onChange={(e) => setF({ ...f, noiDung: e.target.value })} />
      </label>
      <button type="submit" disabled={dangGui} className={LOP_NUT}>
        {dangGui ? "Đang gửi…" : "Gửi thư"}
      </button>
    </form>
  );
}

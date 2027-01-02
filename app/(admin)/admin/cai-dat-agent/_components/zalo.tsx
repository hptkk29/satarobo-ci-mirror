"use client";

import { useState, useTransition } from "react";
import type { CauHinhZalo } from "@/lib/agent-caidat/cau-hinh";
import { guiZalo, luuZalo, timHoiThoai, xemNick } from "../_actions";
import { baoKetQua, LOP_NUT, LOP_NUT_PHU, LOP_O } from "./chung";

export function ZaloForm({ zalo, duocSua }: { zalo: CauHinhZalo; duocSua: boolean }) {
  const [f, setF] = useState(zalo);
  const [dsNick, setDsNick] = useState("");
  const [tin, setTin] = useState("");
  const [dang, batDau] = useTransition();
  const o = (k: "orgCode" | "nickId" | "soNguoiNhan" | "tenNguoiNhan" | "threadId", nhan: string, goiY = "") => (
    <label className="text-sm font-medium">
      {nhan}
      <input className={LOP_O} value={f[k]} placeholder={goiY} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </label>
  );

  return (
    <section className="space-y-3 rounded-xl border border-border bg-card p-6">
      <h2 className="text-base font-bold text-foreground">Bộ gửi Zalo từ hotline nghiệp vụ</h2>
      <p className="rounded-md bg-state-warning-soft p-3 text-xs text-state-warning-ink">
        Công tắc «Zalo cá nhân: gửi tin THẬT» dùng CHUNG với hộp thư Sale: bật nó thì tin Sale soạn cũng tới khách thật.
      </p>
      <ol className="list-decimal pl-5 text-xs text-muted-foreground">
        <li>Nhập mã tổ chức ZaloCRM, bấm «Xem nick», chép mã nick hotline.</li>
        <li>Người nhận nhắn một tin tới hotline và được đánh dấu đồng ý nhận tin trong ZaloCRM.</li>
        <li>Nhập số người nhận, bấm «Tìm hội thoại», rồi Lưu.</li>
      </ol>
      <fieldset disabled={!duocSua || dang} className="grid gap-3 sm:grid-cols-2">
        {o("orgCode", "Mã tổ chức ZaloCRM", "ví dụ cs1")}
        {o("nickId", "Mã nick hotline")}
        {o("tenNguoiNhan", "Tên người nhận")}
        {o("soNguoiNhan", "Số Zalo người nhận")}
        {o("threadId", "Mã hội thoại người nhận")}
        <label className="flex min-h-12 items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={f.bat} onChange={(e) => setF({ ...f, bat: e.target.checked })} />
          Bật bộ gửi Zalo
        </label>
      </fieldset>
      {duocSua && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={LOP_NUT_PHU} disabled={dang || !f.orgCode} onClick={() => batDau(async () => {
            const kq = await xemNick(f.orgCode);
            if (kq.ok) setDsNick(kq.ghiChu ?? "");
            else baoKetQua(kq);
          })}>
            Xem nick
          </button>
          <button type="button" className={LOP_NUT_PHU} disabled={dang || !f.orgCode || !f.soNguoiNhan} onClick={() => batDau(async () => {
            const kq = await timHoiThoai({ orgCode: f.orgCode, so: f.soNguoiNhan, nickId: f.nickId });
            if (kq.ok) setF((x) => ({ ...x, threadId: kq.threadId ?? "", nickId: kq.nickId || x.nickId }));
            baoKetQua(kq);
          })}>
            Tìm hội thoại
          </button>
          <button type="button" className={LOP_NUT} disabled={dang} onClick={() => batDau(async () => baoKetQua(await luuZalo(f)))}>
            Lưu
          </button>
        </div>
      )}
      {dsNick && <pre className="whitespace-pre-wrap break-all rounded-md bg-muted p-3 text-xs">{dsNick}</pre>}
      {duocSua && (
        <div className="border-t border-border pt-3">
          <label className="block text-sm font-medium">
            Nhắn ngay cho {zalo.tenNguoiNhan || "người nhận"} (dùng cấu hình đã lưu)
            <textarea rows={3} className={LOP_O} value={tin} onChange={(e) => setTin(e.target.value)} />
          </label>
          <button type="button" className={`${LOP_NUT} mt-2`} disabled={dang || !tin.trim()} onClick={() => batDau(async () => {
            const kq = await guiZalo(tin);
            baoKetQua(kq);
            if (kq.ok) setTin("");
          })}>
            Gửi Zalo
          </button>
        </div>
      )}
    </section>
  );
}

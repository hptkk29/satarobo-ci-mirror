"use client";

import { useState } from "react";
import type { BienTheTaiKhoan, NhomXemTruoc } from "@/lib/email/mau-goc-gia-dinh/xem-truoc-kieu";
import type { MucXemTruoc } from "@/lib/email/mau-goc-gia-dinh/dang-ky-xem-truoc";

type Props = { muc: ReadonlyArray<MucXemTruoc> };

const NHAN_NHOM: Record<NhomXemTruoc, string> = { disc: "DISC", "suc-khoe": "Sức khỏe", "tu-sach": "Tủ sách", khac: "Khác" };
const BIEN_THE: ReadonlyArray<{ ma: BienTheTaiKhoan; nhan: string }> = [
  { ma: "moi", nhan: "PH mới được cấp tài khoản" },
  { ma: "da-co", nhan: "PH đã có tài khoản" },
  { ma: "khong", nhan: "Không nhắc tài khoản" },
];

const nutCls = (bat: boolean) =>
  `rounded-lg border px-3 py-2 text-sm font-semibold ${bat ? "border-violet-600 bg-violet-600 text-white" : "border-gray-300 bg-white text-gray-800 hover:bg-gray-50"}`;

/** Bộ chuyển mẫu (theo nguồn) × biến thể tài khoản × Desktop(600)/Mobile(375). Thư hiển thị bằng iframe `srcDoc` có `sandbox=""` (không script, không điều hướng ra ngoài). */
export function BoXemTruocEmail({ muc }: Props) {
  const [ma, setMa] = useState<string>(muc[0]!.ma);
  const [bienThe, setBienThe] = useState<BienTheTaiKhoan>("moi");
  const [rong, setRong] = useState<600 | 375>(600);
  const hien = muc.find((x) => x.ma === ma) ?? muc[0]!;
  const bt: BienTheTaiKhoan = hien.coTaiKhoan ? bienThe : "khong";
  const m = hien.mau[bt];
  const nhomCo = (Object.keys(NHAN_NHOM) as NhomXemTruoc[]).filter((n) => muc.some((x) => x.nhom === n));
  return (
    <main className="mx-auto max-w-5xl px-4 py-6">
      <h1 className="text-xl font-bold text-gray-900">Xem trước email Góc gia đình</h1>
      <p className="mt-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900" data-testid="xt-nhan-gia">
        DỮ LIỆU GIẢ — chỉ để duyệt thiết kế. Tên đăng nhập 09xxxxxxxx và mật khẩu MK-XXXX-DEMO là giá trị demo cố định, không phải tài khoản thật. Không gửi thư, không dùng dữ liệu người dùng.
      </p>
      {nhomCo.map((n) => (
        <div key={n} role="group" aria-label={`Thư ${NHAN_NHOM[n]}`} className="mt-4">
          <p className="mb-1 text-xs font-bold uppercase tracking-wide text-gray-500">{NHAN_NHOM[n]}</p>
          <div className="flex flex-wrap gap-2">
            {muc
              .filter((x) => x.nhom === n)
              .map((x) => (
                <button key={x.ma} type="button" aria-pressed={x.ma === hien.ma} onClick={() => setMa(x.ma)} className={nutCls(x.ma === hien.ma)}>
                  {x.nhan}
                </button>
              ))}
          </div>
        </div>
      ))}
      <div role="group" aria-label="Chọn biến thể tài khoản" className="mt-4 flex flex-wrap gap-2">
        {BIEN_THE.map((b) => (
          <button key={b.ma} type="button" disabled={!hien.coTaiKhoan} aria-pressed={hien.coTaiKhoan && b.ma === bienThe} onClick={() => setBienThe(b.ma)} className={`${nutCls(hien.coTaiKhoan && b.ma === bienThe)} disabled:opacity-40`}>
            {b.nhan}
          </button>
        ))}
        {!hien.coTaiKhoan ? <span className="self-center text-xs text-gray-500">Mẫu này chưa có khối tài khoản / không áp dụng (vd. cảnh báo nghiêm trọng: không quà, không tuyển sinh).</span> : null}
      </div>
      <div role="group" aria-label="Chọn khổ hiển thị" className="mt-3 flex gap-2">
        <button type="button" aria-pressed={rong === 600} onClick={() => setRong(600)} className={nutCls(rong === 600)}>
          Desktop (600px)
        </button>
        <button type="button" aria-pressed={rong === 375} onClick={() => setRong(375)} className={nutCls(rong === 375)}>
          Mobile (375px)
        </button>
      </div>
      <dl className="mt-4 space-y-1 text-sm">
        <div>
          <dt className="inline font-semibold">Tiêu đề: </dt>
          <dd className="inline" data-testid="xt-tieu-de">
            {m.tieuDe}
          </dd>
        </div>
        <div>
          <dt className="inline font-semibold">Preheader: </dt>
          <dd className="inline" data-testid="xt-preheader">
            {m.preheader}
          </dd>
        </div>
      </dl>
      <div className="mt-4 overflow-x-auto rounded-xl bg-gray-100 p-3">
        <iframe
          key={`${hien.ma}-${bt}-${rong}`}
          title={`Xem trước ${hien.ma}`}
          sandbox=""
          srcDoc={m.html}
          style={{ width: rong, maxWidth: "100%", height: 1400, border: 0, background: "#fff", display: "block", margin: "0 auto" }}
        />
      </div>
      <h2 className="mt-6 text-base font-bold">Bản văn bản thuần</h2>
      <pre data-testid="xt-text" className="mt-2 whitespace-pre-wrap rounded-lg border border-gray-200 bg-white p-3 text-sm text-gray-800">
        {m.text}
      </pre>
    </main>
  );
}

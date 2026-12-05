"use client";

import { useState, type ReactNode } from "react";
import { DoiMatKhauLanDau } from "@/components/portal/onboarding/doi-mat-khau-lan-dau";
import { HoSoGiaDinh, type KhoiTaoHoSoGiaDinh } from "@/components/portal/onboarding/ho-so-gia-dinh";
import type { MaManXemTruoc, QuaMau } from "./du-lieu-mau";

type Props = { danhSach: ReadonlyArray<{ ma: MaManXemTruoc; nhan: string }>; hoSo: KhoiTaoHoSoGiaDinh; qua: ReadonlyArray<QuaMau> };
type Kho = "desktop" | "mobile";

const nutCls = (bat: boolean) =>
  `rounded-lg border px-3 py-2 text-sm font-semibold ${bat ? "border-orange-500 bg-orange-500 text-white" : "border-gray-300 bg-white text-gray-800 hover:bg-gray-50"}`;

/** Khung giả lập thiết bị: Desktop 960px / Mobile 375px (rộng cố định, không dựa media query của trình duyệt). */
function Khung({ kho, children }: { kho: Kho; children: ReactNode }) {
  const rong = kho === "desktop" ? 960 : 375;
  return (
    <figure className="min-w-0">
      <figcaption className="mb-2 text-sm font-semibold text-gray-700">{kho === "desktop" ? "Desktop (960px)" : "Mobile (375px)"}</figcaption>
      <div className="overflow-x-auto rounded-xl bg-gray-100 p-2">
        <div data-testid={`khung-${kho}`} style={{ width: rong, maxWidth: "100%" }} className="mx-auto min-h-[480px] overflow-hidden rounded-lg bg-neutral-50 shadow-sm">
          {children}
        </div>
      </div>
    </figure>
  );
}

function KhoQuaMau({ qua, kho }: { qua: ReadonlyArray<QuaMau>; kho: Kho }) {
  return (
    <section className="p-4" data-testid="onboarding-kho-qua-mau">
      <div className="rounded-2xl bg-gradient-to-br from-[#620c8b] via-[#8a2d9e] to-[#c2570c] px-5 py-5 text-white">
        <p className="text-xs font-bold uppercase tracking-wide text-[#ffd9b3]">Quà tặng cho cả nhà · miễn phí</p>
        <h2 className="mt-1 text-xl font-extrabold">Hộp quà của gia đình</h2>
        <p className="mt-1 text-sm text-[#f2e6fa]">Cảm ơn ba mẹ đã hoàn tất. Đây là những món quà đã sẵn sàng.</p>
      </div>
      <ul className={`mt-4 grid gap-3 ${kho === "desktop" ? "grid-cols-2" : "grid-cols-1"}`}>
        {qua.map((q) => (
          <li key={q.ma} className="flex items-start gap-3 rounded-2xl border border-neutral-200 bg-white p-4">
            <span aria-hidden="true" className="flex size-12 flex-none items-center justify-center rounded-xl text-lg font-extrabold" style={{ background: q.nen, color: q.chu }}>
              {q.ten.charAt(0)}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-neutral-900">{q.ten}</p>
              <p className="mt-0.5 text-xs text-neutral-600">{q.moTa}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** 3 màn onboarding, mỗi màn hiển thị Desktop và Mobile cạnh nhau. Mọi hàm gửi là GIẢ: không đổi mật khẩu, không lưu, không chuyển trang. */
export function BoXemTruocOnboarding({ danhSach, hoSo, qua }: Props) {
  const [ma, setMa] = useState<MaManXemTruoc>(danhSach[0]!.ma);
  const [ghi, setGhi] = useState<string | null>(null);
  const gia = async () => ({ ok: true as const });
  const xong = (ten: string) => () => setGhi(`${ten}: đã bấm xong — bản xem trước nên không chuyển trang, không lưu gì.`);

  const man = (kho: Kho) => {
    if (ma === "doi-mat-khau") return <DoiMatKhauLanDau gui={gia} khiXong={xong("Đổi mật khẩu")} xemTruoc idTienTo={`${kho}-`} />;
    if (ma === "ho-so-gia-dinh") return <HoSoGiaDinh khoiTao={hoSo} luu={gia} khiXong={xong("Hồ sơ gia đình")} boQuaHref="#xem-truoc" xemTruoc idTienTo={`${kho}-`} />;
    return <KhoQuaMau qua={qua} kho={kho} />;
  };

  return (
    <main className="mx-auto max-w-[1400px] px-4 py-6">
      <h1 className="text-xl font-bold text-gray-900">Xem trước onboarding phụ huynh</h1>
      <p className="mt-1 text-sm text-gray-600">Dữ liệu cố định, chỉ để duyệt thiết kế. Không cần đăng nhập, không lưu gì, không dùng dữ liệu người dùng.</p>
      <div role="group" aria-label="Chọn màn" className="mt-4 flex flex-wrap gap-2">
        {danhSach.map((d) => (
          <button
            key={d.ma}
            type="button"
            aria-pressed={d.ma === ma}
            onClick={() => {
              setMa(d.ma);
              setGhi(null);
            }}
            className={nutCls(d.ma === ma)}
          >
            {d.nhan}
          </button>
        ))}
      </div>
      {ghi ? (
        <p role="status" data-testid="xt-ghi" className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {ghi}
        </p>
      ) : null}
      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,960px)_minmax(0,375px)] lg:items-start lg:justify-center">
        <Khung kho="desktop">{man("desktop")}</Khung>
        <Khung kho="mobile">{man("mobile")}</Khung>
      </div>
    </main>
  );
}

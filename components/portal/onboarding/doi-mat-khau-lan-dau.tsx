"use client";

import { useState, useTransition } from "react";

/**
 * FA W5 — Onboarding bước 1/2: «Đổi mật khẩu lần đầu» của PH (Portal Design System: nền sáng, nhấn cam, khối bo tròn, nút ≥ 44px, 375px trước).
 * THUẦN trình bày: không import action nào — nơi dùng truyền `gui` (trang thật = `changeOwnPasswordAction`; trang xem trước = hàm giả, KHÔNG đổi gì).
 * Không đặt mật khẩu vào URL/log/storage; `autoComplete="new-password"` để trình quản lý mật khẩu lưu đúng.
 */
const inputCls = "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-base focus:border-orange-400 focus:outline-none";
const nutCls = "w-full min-h-11 rounded-lg bg-orange-500 px-4 py-2 font-semibold text-white disabled:opacity-50";

export type KetQuaDoiMatKhau = { ok: true } | { ok: false; error: string };

export function DoiMatKhauLanDau({
  gui,
  khiXong,
  xemTruoc = false,
  idTienTo = "",
}: {
  gui: (a: { newPassword: string; confirmPassword: string }) => Promise<KetQuaDoiMatKhau>;
  khiXong: () => void;
  xemTruoc?: boolean;
  /** Tiền tố id ô nhập — trang xem trước hiện hai bản cạnh nhau nên id phải khác nhau. */
  idTienTo?: string;
}) {
  const [pending, startTransition] = useTransition();
  const [moi, datMoi] = useState("");
  const [lai, datLai] = useState("");
  const [loi, datLoi] = useState<string | null>(null);

  function nop(e: React.FormEvent) {
    e.preventDefault();
    if (moi !== lai) {
      datLoi("Mật khẩu xác nhận không khớp.");
      return;
    }
    datLoi(null);
    startTransition(async () => {
      const r = await gui({ newPassword: moi, confirmPassword: lai });
      if (r.ok) khiXong();
      else datLoi(r.error);
    });
  }

  return (
    <section className="mx-auto w-full max-w-md px-4 py-6" data-testid="onboarding-doi-mat-khau">
      <p className="text-xs font-semibold uppercase tracking-wide text-orange-600">Bước 1/2 · Bảo mật tài khoản</p>
      <h1 className="mt-1 text-xl font-bold text-neutral-900">Đặt mật khẩu mới cho gia đình</h1>
      <p className="mt-2 text-sm text-neutral-600">
        Mật khẩu khởi tạo trong email chỉ dùng được một lần. Vì an toàn của gia đình, ba mẹ hãy đặt mật khẩu riêng trước khi mở hộp quà.
      </p>
      {xemTruoc ? (
        <p className="mt-3 rounded-lg border border-dashed border-neutral-300 bg-neutral-50 px-3 py-2 text-xs text-neutral-600" data-testid="onboarding-xem-truoc-nhan">
          Bản xem trước — dữ liệu giả, không đổi mật khẩu thật.
        </p>
      ) : null}
      <form onSubmit={nop} className="mt-5 space-y-4" noValidate>
        <div>
          <label htmlFor={`${idTienTo}ob-mk-moi`} className="mb-1 block text-sm font-medium text-neutral-800">
            Mật khẩu mới
          </label>
          <input id={`${idTienTo}ob-mk-moi`} type="password" className={inputCls} value={moi} onChange={(e) => datMoi(e.target.value)} minLength={8} maxLength={72} required autoComplete="new-password" autoFocus={!xemTruoc} placeholder="Tối thiểu 8 ký tự" />
        </div>
        <div>
          <label htmlFor={`${idTienTo}ob-mk-lai`} className="mb-1 block text-sm font-medium text-neutral-800">
            Nhập lại mật khẩu mới
          </label>
          <input id={`${idTienTo}ob-mk-lai`} type="password" className={inputCls} value={lai} onChange={(e) => datLai(e.target.value)} minLength={8} maxLength={72} required autoComplete="new-password" placeholder="Nhập lại để xác nhận" />
        </div>
        {loi ? (
          <p role="alert" className="text-sm text-red-600" data-testid="onboarding-doi-mat-khau-loi">
            {loi}
          </p>
        ) : null}
        <button type="submit" className={nutCls} disabled={pending}>
          {pending ? "Đang lưu…" : "Lưu mật khẩu & tiếp tục"}
        </button>
        <p className="text-center text-xs text-neutral-500">Sau khi lưu, ba mẹ đăng nhập lại một lần bằng mật khẩu mới.</p>
      </form>
    </section>
  );
}

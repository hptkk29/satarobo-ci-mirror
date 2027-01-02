"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { guiMaXacMinhSdtAction, xacNhanSdtAction } from "./actions";

// HF6 W4 — biểu mẫu «Xác minh SĐT để nhận quà». Hai bước: gửi mã (Zalo) → nhập mã. Tài khoản đã có số ⇒ gửi tới CHÍNH số đó (gửi `null`,
// máy chủ tự đọc số; máy khách chỉ thấy số đã che). Chưa có số ⇒ nhập số. Xong ⇒ về `dich` (đã lọc ở trang, chỉ trong /portal).

const inputCls = "w-full rounded-lg border border-neutral-300 px-3 py-2 text-base focus:border-orange-400 focus:outline-none";
const nutCls = "w-full min-h-11 rounded-lg bg-orange-500 px-4 py-2 font-semibold text-white disabled:opacity-50";

export function XacMinhSdtForm({
  trangThai,
  soChe,
  dich,
}: {
  trangThai: "DA_XAC_MINH" | "CHUA_CO_SO" | "CO_SO_CHUA_XAC_MINH";
  soChe: string | null;
  dich: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [buoc, setBuoc] = useState<"gui" | "nhap">("gui");
  const [soMoi, setSoMoi] = useState("");
  const [ma, setMa] = useState("");
  const [cho, setCho] = useState(0);
  const dungSoCo = trangThai === "CO_SO_CHUA_XAC_MINH";

  useEffect(() => {
    if (cho <= 0) return;
    const t = setInterval(() => setCho((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cho]);

  if (trangThai === "DA_XAC_MINH") {
    return (
      <div className="space-y-4" data-testid="xmsdt-da-xac-minh">
        <p className="text-sm text-neutral-700">
          Số điện thoại {soChe ? <b>{soChe}</b> : null} của tài khoản đã được xác minh.
        </p>
        <Link href={dich} className={`${nutCls} inline-flex items-center justify-center`}>
          Vào hộp quà
        </Link>
      </div>
    );
  }

  function gui() {
    startTransition(async () => {
      const r = await guiMaXacMinhSdtAction(dungSoCo ? null : soMoi);
      if (r.ok) {
        toast.success("Đã gửi mã xác minh qua Zalo (nếu số hợp lệ).");
        setBuoc("nhap");
        setCho(r.cooldownSec ?? 60);
      } else toast.error(r.error ?? "Không gửi được mã");
    });
  }

  function xacNhan() {
    startTransition(async () => {
      const r = await xacNhanSdtAction({ soDienThoai: dungSoCo ? null : soMoi, ma });
      if (r.ok) {
        toast.success("Đã xác minh số điện thoại.");
        router.push(dich);
        router.refresh();
      } else toast.error(r.error ?? "Không xác minh được");
    });
  }

  return (
    <div className="space-y-4">
      {dungSoCo ? (
        <p className="text-sm text-neutral-700" data-testid="xmsdt-so-co">
          Mã sẽ gửi qua Zalo tới số của tài khoản: <b>{soChe}</b>.
        </p>
      ) : (
        <div>
          <label htmlFor="xmsdt-so" className="mb-1 block text-sm font-medium text-neutral-800">
            Số điện thoại di động
          </label>
          <input
            id="xmsdt-so"
            className={inputCls}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={soMoi}
            onChange={(e) => setSoMoi(e.target.value)}
            disabled={buoc === "nhap" || pending}
            placeholder="0905123456"
          />
        </div>
      )}

      {buoc === "gui" ? (
        <button type="button" className={nutCls} onClick={gui} disabled={pending || (!dungSoCo && !soMoi)}>
          {pending ? "Đang gửi…" : "Gửi mã xác minh"}
        </button>
      ) : (
        <>
          <div>
            <label htmlFor="xmsdt-ma" className="mb-1 block text-sm font-medium text-neutral-800">
              Mã xác minh (6 số)
            </label>
            <input
              id="xmsdt-ma"
              className={inputCls}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={ma}
              onChange={(e) => setMa(e.target.value.replace(/\D/g, ""))}
            />
          </div>
          <button type="button" className={nutCls} onClick={xacNhan} disabled={pending || ma.length !== 6}>
            {pending ? "Đang xác minh…" : "Xác minh"}
          </button>
          <p className="flex flex-wrap justify-between gap-2 text-sm text-neutral-600">
            <span>Chưa nhận được mã?</span>
            {cho > 0 ? (
              <span>
                Gửi lại sau <b>{cho}s</b>
              </span>
            ) : (
              <button type="button" className="font-semibold text-orange-600" onClick={gui} disabled={pending}>
                Gửi lại mã
              </button>
            )}
          </p>
          {!dungSoCo && (
            <button
              type="button"
              className="text-sm font-semibold text-orange-600"
              onClick={() => {
                setBuoc("gui");
                setMa("");
                setCho(0);
              }}
            >
              Đổi số
            </button>
          )}
        </>
      )}
      <p className="text-xs text-neutral-500">
        Vì lý do bảo mật, hệ thống luôn báo đã gửi mã. Không nhận được mã sau vài phút, xin liên hệ trung tâm.
      </p>
    </div>
  );
}

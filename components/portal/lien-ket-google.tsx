"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { batDauLienKetGoogleAction, goLienKetGoogleAction } from "@/app/(portal)/portal/ho-so/google-actions";
import type { GoogleCuaToi } from "@/lib/auth/lien-ket-google";

const NUT = "h-9 flex-none rounded-[10px] border border-border bg-card px-3 text-[13px] font-semibold disabled:opacity-60";
const NUT_CHINH = "h-10 rounded-[10px] bg-[var(--sr-purple)] px-4 text-[13px] font-bold text-white disabled:opacity-60";

/** Mục «Google» trong thẻ «Đăng nhập & bảo mật». Hỏi lại tại chỗ, không dùng hộp thoại trình duyệt. */
export function LienKetGoogle({ google, ketQua }: { google: GoogleCuaToi; ketQua: "da-noi" | "loi" | null }) {
  const router = useRouter();
  const [mo, setMo] = useState(false);
  const [matKhau, setMatKhau] = useState("");
  const [loi, setLoi] = useState("");
  const [ban, chay] = useTransition();
  const { daLienKet, coMatKhau } = google;

  const noi = () =>
    chay(async () => {
      setLoi("");
      const r = await batDauLienKetGoogleAction(matKhau);
      if (r.ok) window.location.assign(r.url);
      else setLoi(r.error);
    });
  const go = () =>
    chay(async () => {
      setLoi("");
      const r = await goLienKetGoogleAction();
      if (!r.ok) return setLoi(r.error);
      toast.success("Đã gỡ liên kết Google");
      setMo(false);
      router.replace("/portal/ho-so");
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-2.5 border-t border-border pt-3 text-sm">
      <div className="flex items-center justify-between gap-2.5">
        <span className="flex min-w-0 flex-col gap-0.5">
          <span>Google</span>
          <span className="text-xs text-muted-foreground">
            {!daLienKet ? "Chưa liên kết. Liên kết để đăng nhập không cần gõ mật khẩu." : coMatKhau ? "Đã liên kết, đăng nhập được bằng Google." : "Đang là cách đăng nhập duy nhất của tài khoản này."}
          </span>
        </span>
        {coMatKhau && (
          <button type="button" className={NUT} aria-expanded={mo} disabled={ban} onClick={() => { setMo((v) => !v); setLoi(""); }}>
            {daLienKet ? "Gỡ" : "Liên kết Google"}
          </button>
        )}
      </div>
      {ketQua === "da-noi" && daLienKet && <p role="status" className="text-xs font-semibold text-[var(--sr-success)]">Đã liên kết Google với tài khoản này.</p>}
      {ketQua === "loi" && !daLienKet && (
        <p role="alert" className="text-xs font-semibold text-[var(--sr-orange-text)]">Chưa liên kết được với Google này. Ba mẹ thử lại hoặc chọn tài khoản Google khác; vẫn không được thì gọi trung tâm.</p>
      )}
      {mo && coMatKhau && (
        <form
          className="flex flex-col gap-2.5 rounded-xl bg-[var(--sr-tint-purple)] p-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (daLienKet) go();
            else noi();
          }}
        >
          {daLienKet ? (
            <p className="text-xs leading-[18px]">Gỡ xong, ba mẹ đăng nhập bằng số điện thoại và mật khẩu.</p>
          ) : (
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              Mật khẩu hiện tại
              <input type="password" autoComplete="current-password" value={matKhau} onChange={(e) => setMatKhau(e.target.value)} className="h-11 w-full rounded-[10px] border border-border bg-card px-3 text-[15px] font-normal outline-none focus:border-[var(--sr-purple)]" />
            </label>
          )}
          {loi && <p role="alert" className="text-xs font-semibold text-[var(--sr-orange-text)]">{loi}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={NUT_CHINH} disabled={ban || (!daLienKet && !matKhau)}>{ban ? "Đang xử lý…" : daLienKet ? "Gỡ liên kết" : "Tiếp tục với Google"}</button>
            <button type="button" className={NUT} disabled={ban} onClick={() => setMo(false)}>Huỷ</button>
          </div>
        </form>
      )}
    </div>
  );
}

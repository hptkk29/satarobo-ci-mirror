"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { guiMaNhanBaiAction, nhanBaiBangMaAction } from "@/app/(portal)/portal/disc/_actions-nhan";
import { cn } from "@/lib/utils";

import { NUT_CAM, NUT_VIEN } from "./so/chung";

const O = "h-11 w-full rounded-xl border border-border bg-background px-3 text-base text-foreground";

/** Nhận bài đã lưu trước đây bằng mã nhận (10 ký tự). `soChe = null` ⇒ tài khoản chưa có SĐT đăng nhập: nói thật, không bày ô nhập. */
export function NhanBaiBangMa({ soChe }: { soChe: string | null }) {
  const router = useRouter();
  const [ma, setMa] = useState("");
  const [namSinh, setNamSinh] = useState("");
  const [otp, setOtp] = useState("");
  const [daGui, setDaGui] = useState(false);
  const [xong, setXong] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  const [dang, batDau] = useTransition();

  const guiMa = () =>
    batDau(async () => {
      setLoi(null);
      const r = await guiMaNhanBaiAction();
      if (r.ok) setDaGui(true);
      else setLoi(r.error);
    });
  const nhan = () =>
    batDau(async () => {
      setLoi(null);
      const r = await nhanBaiBangMaAction({ otp, maNhan: ma, namSinhCon: namSinh });
      if (!r.ok) return setLoi(r.error);
      setXong(true);
      router.refresh();
    });

  return (
    <section aria-labelledby="h-nhan-bai" className="flex w-full max-w-[640px] flex-col gap-3.5 rounded-2xl border border-border bg-card p-5">
      <h2 id="h-nhan-bai" className="m-0 text-lg font-bold">Có mã nhận bài? Nhận ngay tại đây</h2>
      <p className="m-0 text-sm leading-[21px] text-[var(--sr-ink-muted)]">
        Dùng cho bài lưu trước đây có kèm mã nhận 10 ký tự. Bài chỉ gửi hồ sơ qua email thì không có mã: ba mẹ xem bằng liên kết trong thư, hoặc làm lại ở trang DISC rồi bấm «Lưu vào Sổ gia đình» khi đang đăng nhập.
      </p>
      {xong ? (
        <p role="status" className="m-0 text-sm font-semibold">Đã nhận bài vào tài khoản.</p>
      ) : soChe === null ? (
        <p className="m-0 text-sm">Mã nhận phải khớp số điện thoại đăng nhập, mà tài khoản này chưa có số nên chưa nhận bằng mã được.</p>
      ) : (
        <form
          className="flex flex-col gap-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (daGui) nhan();
            else guiMa();
          }}
        >
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-semibold">Mã nhận bài</span>
            <input value={ma} onChange={(e) => setMa(e.target.value)} required maxLength={20} autoComplete="off" autoCapitalize="characters" spellCheck={false} className={O} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-semibold">Năm sinh của con đã khai khi làm bài</span>
            <input value={namSinh} onChange={(e) => setNamSinh(e.target.value)} required inputMode="numeric" pattern="\d{4}" maxLength={4} className={O} />
          </label>
          {daGui ? (
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-semibold">Mã xác minh 6 số</span>
              <input value={otp} onChange={(e) => setOtp(e.target.value)} required inputMode="numeric" pattern="\d{6}" maxLength={6} autoComplete="one-time-code" className={O} />
              <span className="text-[13px] text-[var(--sr-ink-muted)]">Nếu số của ba mẹ có bài đang chờ, mã được gửi qua Zalo tới {soChe}.</span>
            </label>
          ) : (
            <p className="m-0 text-[13px] text-[var(--sr-ink-muted)]">Mã xác minh gửi qua Zalo tới số đăng nhập của ba mẹ ({soChe}).</p>
          )}
          {loi ? <span role="alert" className="text-sm text-[var(--sr-bad-ink)]">{loi}</span> : null}
          <div className="flex flex-wrap gap-2.5">
            <button type="submit" disabled={dang} className={cn(NUT_CAM, "h-11 px-5 disabled:opacity-50")}>
              {dang ? "Đang xử lý…" : daGui ? "Nhận bài vào tài khoản" : "Gửi mã xác minh"}
            </button>
            {daGui ? (
              <button type="button" disabled={dang} onClick={guiMa} className={cn(NUT_VIEN, "h-11 disabled:opacity-50")}>
                Gửi lại mã
              </button>
            ) : null}
          </div>
        </form>
      )}
    </section>
  );
}

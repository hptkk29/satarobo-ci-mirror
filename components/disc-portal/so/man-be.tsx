"use client";

import { useEffect, useRef, useState } from "react";

import { DUONG_API_BE } from "@/lib/portal/khoa-be-duong";
import type { DeDangLam } from "@/lib/disc/so-gia-dinh/ghi";
import { cn } from "@/lib/utils";

import { KHUNG, NUT_CAM, NUT_VIEN } from "./chung";

/**
 * Màn của BÉ khi máy đang khoá. Máy chủ chỉ đưa xuống tên bé + đề bé đang làm; tải lại trang thì làm tiếp đúng đề, đúng câu đã chọn.
 * Mọi lời gọi đi qua `DUONG_API_BE` (Server Action bị chặn khi đang khoá).
 */
type PhanHoi = { ok: boolean; error?: string; toi?: string };

async function goi(than: object, keepalive = false): Promise<PhanHoi> {
  try {
    const r = await fetch(DUONG_API_BE, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(than), keepalive });
    // 401: hết phiên; 409: khoá đã đổi ở tab khác ⇒ tải lại để máy chủ quyết màn nào.
    if (r.status === 401 || r.status === 409) {
      window.location.reload();
      return { ok: false };
    }
    return (await r.json()) as PhanHoi;
  } catch {
    return { ok: false, error: "Mất kết nối. Kiểm tra mạng rồi thử lại." };
  }
}

/** Câu vừa chọn giữ tạm trong TAB này: tải lại trang nhanh hơn lần lưu thì máy chủ chưa kịp có. Chỉ là bài của chính bé; nộp xong là xoá. */
const O_TAM = "disc-be-tam";
const ghiTam = (ve: string, traLoi: Record<string, number>) => {
  try {
    sessionStorage.setItem(O_TAM, JSON.stringify({ ve, traLoi }));
  } catch {
    /* trình duyệt chặn lưu: vẫn còn bản nháp ở máy chủ */
  }
};
function docTam(ve: string): Record<string, number> {
  try {
    const t = JSON.parse(sessionStorage.getItem(O_TAM) ?? "null") as { ve: string; traLoi: Record<string, number> } | null;
    return t?.ve === ve ? t.traLoi : {};
  } catch {
    return {};
  }
}
const xoaTam = () => {
  try {
    sessionStorage.removeItem(O_TAM);
  } catch {
    /* như trên */
  }
};

export function ManBe({ ten, tenChuSo, daXong, de }: { ten: string | null; tenChuSo: string; daXong: boolean; de: DeDangLam | null }) {
  const [xong, setXong] = useState(daXong);
  const [traLoi, setTraLoi] = useState<Record<string, number>>({ ...de?.traLoi });
  const soTrang = de ? Math.ceil(de.cau.length / de.cauMoiMan) : 0;
  const [trang, setTrang] = useState(() => (de ? Math.min(Math.floor(Object.keys(de.traLoi).length / de.cauMoiMan), soTrang - 1) : 0));
  const [loi, setLoi] = useState<string | null>(null);
  const [dang, setDang] = useState(false);
  const [moPin, setMoPin] = useState(false);
  const cho = useRef<{ hen: ReturnType<typeof setTimeout>; luu: () => void } | null>(null);

  useEffect(() => {
    if (de) setTraLoi((cu) => ({ ...cu, ...docTam(de.ve) }));
    else xoaTam();
  }, [de]);

  // Câu vừa chạm mà chưa kịp gửi: gửi nốt khi trang đóng hoặc tải lại.
  useEffect(() => {
    const f = () => {
      if (!cho.current) return;
      clearTimeout(cho.current.hen);
      cho.current.luu();
      cho.current = null;
    };
    window.addEventListener("pagehide", f);
    return () => window.removeEventListener("pagehide", f);
  }, []);

  const pin = <OPin tenChuSo={tenChuSo} dong={xong || !de ? null : () => setMoPin(false)} />;

  if (xong || !de) {
    return (
      <div className="mx-auto flex w-full max-w-[640px] flex-col gap-4 p-4 sm:p-8">
        <section className="flex flex-col items-center gap-3 rounded-[22px] bg-[var(--sr-purple)] p-8 text-center text-white">
          <h1 className="m-0 font-display text-[26px] font-extrabold">{xong ? `Cảm ơn ${ten ?? "con"}!` : "Bài này chưa mở được"}</h1>
          <p className="m-0 text-base leading-6">{xong ? `Bài đã làm xong rồi. Giờ đưa máy lại cho ${tenChuSo} nhé.` : `Đưa máy cho ${tenChuSo} mở khoá rồi bắt đầu lại giúp con nhé.`}</p>
        </section>
        {pin}
      </div>
    );
  }

  const cauTrang = de.cau.slice(trang * de.cauMoiMan, (trang + 1) * de.cauMoiMan);
  const trangDu = cauTrang.every((c) => traLoi[String(c.viTri)] !== undefined);
  const daLam = Object.keys(traLoi).length;

  const chon = (viTri: number, gia: number) => {
    const moi = { ...traLoi, [String(viTri)]: gia };
    setTraLoi(moi);
    ghiTam(de.ve, moi);
    if (cho.current) clearTimeout(cho.current.hen);
    const luu = () => void goi({ viec: "luu", ve: de.ve, traLoi: moi }, true);
    cho.current = {
      luu,
      hen: setTimeout(() => {
        cho.current = null;
        luu();
      }, 400),
    };
  };
  const nop = async () => {
    if (cho.current) clearTimeout(cho.current.hen);
    cho.current = null;
    setDang(true);
    setLoi(null);
    const r = await goi({ viec: "nop", ve: de.ve, traLoi });
    setDang(false);
    if (r.ok) {
      xoaTam();
      setXong(true);
    }
    else setLoi(r.error ?? null);
  };
  const sang = (t: number) => {
    setTrang(t);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="mx-auto flex w-full max-w-[860px] flex-col gap-4 p-4 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] bg-[var(--sr-purple)] px-4 py-3 text-white">
        <span className="text-sm font-bold">{ten} tự làm bài. Ba mẹ không chọn thay con nhé.</span>
        <button type="button" onClick={() => setMoPin(true)} className="min-h-11 rounded-lg bg-white/20 px-3 text-sm font-semibold">Thoát (cần PIN)</button>
      </div>
      {moPin ? pin : null}
      <article className={cn(KHUNG, "flex flex-col gap-4 rounded-[22px] p-6")}>
        <span className="text-sm text-[var(--sr-ink-muted)]">
          Câu {trang * de.cauMoiMan + 1}–{trang * de.cauMoiMan + cauTrang.length} / {de.cau.length}
        </span>
        <div aria-hidden className="h-2 overflow-hidden rounded-full bg-[var(--sr-bar-off)]"><div className="h-full rounded-full bg-[var(--sr-orange)]" style={{ width: `${Math.round((daLam / de.cau.length) * 100)}%` }} /></div>
        <p className="m-0 text-base font-semibold leading-6">{de.cauDan}</p>
        <div className="flex flex-col gap-5">
          {cauTrang.map((c) => (
            <fieldset key={c.viTri} className="m-0 flex flex-col gap-2.5 border-0 p-0">
              <legend className="mb-2 text-[17px] font-semibold leading-6">{c.noiDung}</legend>
              <div role="radiogroup" aria-label={c.noiDung} className="grid grid-cols-[repeat(auto-fit,minmax(min(120px,100%),1fr))] gap-2">
                {de.thang.map((m) => {
                  const dangChon = traLoi[String(c.viTri)] === m.gia;
                  return (
                    <button key={m.gia} type="button" role="radio" aria-checked={dangChon} onClick={() => chon(c.viTri, m.gia)} className={cn("flex min-h-14 items-center justify-center rounded-xl border-2 px-2 py-2 text-center text-[13px] font-semibold", dangChon ? "border-[var(--sr-purple)] bg-[var(--sr-tint-purple)] text-[var(--sr-purple-text)]" : "border-border bg-card hover:bg-[var(--sr-soft-off)]")}>
                      {m.nhan}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </div>
        {loi ? <span role="alert" className="text-sm text-[var(--sr-bad-ink)]">{loi}</span> : null}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="button" disabled={trang === 0} onClick={() => sang(trang - 1)} className={cn(NUT_VIEN, "h-11 rounded-xl px-4 text-sm disabled:opacity-40")}>Câu trước</button>
          {trang + 1 < soTrang ? (
            <button type="button" disabled={!trangDu} onClick={() => sang(trang + 1)} className={cn(NUT_CAM, "h-11 rounded-xl px-5 text-sm disabled:opacity-50")}>Câu tiếp</button>
          ) : (
            <button type="button" disabled={daLam < de.cau.length || dang} onClick={() => void nop()} className={cn(NUT_CAM, "h-11 rounded-xl px-5 text-sm disabled:opacity-50")}>{dang ? "Đang nộp…" : "Nộp bài"}</button>
          )}
        </div>
      </article>
    </div>
  );
}

function OPin({ tenChuSo, dong }: { tenChuSo: string; dong: (() => void) | null }) {
  const [pin, setPin] = useState("");
  const [loi, setLoi] = useState<string | null>(null);
  const [dang, setDang] = useState(false);
  const mo = async () => {
    setDang(true);
    setLoi(null);
    const r = await goi({ viec: "mo-khoa", pin });
    // Nạp lại cả trang, thay mục lịch sử hiện tại: bộ nhớ trang của bé không còn, bấm Quay lại không về màn của bé.
    if (r.ok && r.toi) return window.location.replace(r.toi);
    setDang(false);
    setPin("");
    setLoi(r.error ?? null);
  };
  return (
    <div role="group" aria-label="Thoát chế độ trẻ em" className="flex flex-col gap-2.5 rounded-2xl border border-border bg-card p-4">
      <b className="text-sm">{tenChuSo} nhập mã PIN để mở khoá</b>
      <div className="flex flex-wrap items-center gap-2">
        <input aria-label="Mã PIN" inputMode="numeric" autoComplete="off" maxLength={4} value={pin} onChange={(e) => { setLoi(null); setPin(e.target.value.replace(/\D/g, "").slice(0, 4)); }} placeholder="••••" className="h-11 w-28 rounded-xl border border-border bg-background px-3 text-center tracking-[0.3em] text-foreground" />
        <button type="button" disabled={pin.length !== 4 || dang} onClick={() => void mo()} className={cn(NUT_CAM, "h-11 rounded-xl px-4 text-sm disabled:opacity-50")}>Mở khoá</button>
        {dong ? <button type="button" onClick={dong} className={cn(NUT_VIEN, "h-11 rounded-xl px-4 text-sm")}>Ở lại làm bài</button> : null}
      </div>
      {loi ? <span role="alert" className="text-sm text-[var(--sr-bad-ink)]">{loi}</span> : null}
      <span className="text-xs leading-[18px] text-[var(--sr-ink-muted)]">Quên mã? Ba mẹ đăng nhập trên điện thoại hoặc trình duyệt khác, vào Khám phá DISC, mục «Thành viên &amp; quyền» để đổi mã.</span>
    </div>
  );
}

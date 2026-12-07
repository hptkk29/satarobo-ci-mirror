"use client";

import { ghiSuKien } from "@/lib/goc-gia-dinh/su-kien";
import { DUONG_DAN_LOGO_TRON, type AnhVe, type ButVe } from "@/lib/goc-gia-dinh/qua/disc-ve";

export function napAnh(src: string): Promise<AnhVe> {
  return new Promise((ok, hong) => {
    const a = new window.Image();
    a.onload = () => ok(a);
    a.onerror = () => hong(new Error("anh"));
    a.src = src;
  });
}

/** Vẽ ra canvas ngoài màn hình rồi trả PNG. Ném khi trình duyệt không vẽ được — nơi gọi phải nói thật với phụ huynh. */
export async function veRaPng(co: { rong: number; cao: number }, anhSrc: string, ve: (but: ButVe, anh: AnhVe, font: string, logo: AnhVe) => void): Promise<Blob> {
  const [anh, logo] = await Promise.all([napAnh(anhSrc), napAnh(DUONG_DAN_LOGO_TRON)]);
  const cv = document.createElement("canvas");
  cv.width = co.rong;
  cv.height = co.cao;
  const but = cv.getContext("2d");
  if (!but) throw new Error("canvas");
  await document.fonts?.ready;
  ve(but as unknown as ButVe, anh, getComputedStyle(document.body).fontFamily || "sans-serif", logo);
  return new Promise((ok, hong) => cv.toBlob((b) => (b ? ok(b) : hong(new Error("png"))), "image/png"));
}

export function taiVe(blob: Blob, tenTep: string, monQua: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = tenTep;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  ghiSuKien("gift_download", { tinhNang: "disc", monQua });
}

/**
 * Tải một tệp từ route có cổng (cùng nguồn, mang cookie phiên). Ném khi máy chủ từ chối, khi bị chuyển hướng (vd về trang đăng nhập) hoặc
 * khi thứ nhận về KHÔNG phải ảnh — tránh lưu trang HTML thành tệp `.webp`. Nơi gọi nói thật với phụ huynh.
 */
export async function taiTepTuRoute(url: string, tenTep: string, monQua: string): Promise<void> {
  const tl = await fetch(url, { credentials: "same-origin", cache: "no-store", redirect: "manual" });
  if (!tl.ok || tl.redirected || !(tl.headers.get("content-type") ?? "").startsWith("image/")) throw new Error("tai");
  taiVe(await tl.blob(), tenTep, monQua);
}

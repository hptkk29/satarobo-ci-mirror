"use client";
/** Phía trình duyệt của `POST /api/disc/hieu-nhau`. Không ném; không gửi tên, SĐT, email. */
import type { ConGui, DeVM, KetQuaNhaVM, LonGui } from "@/lib/disc/hieu-nhau/kieu";

const API = "/api/disc/hieu-nhau";
export type Hong = { ok: false; loi: string };

async function goi<T>(than: unknown): Promise<({ ok: true } & T) | Hong> {
  try {
    const r = await fetch(API, { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify(than) });
    const b = (await r.json().catch(() => null)) as ({ ok: true } & T) | null;
    if (r.ok && b?.ok === true) return b;
    return { ok: false, loi: r.status === 429 ? "Mạng này vừa mở bài nhiều lần. Ba mẹ đợi vài phút rồi thử lại nhé." : r.status === 404 ? "DISC đang tạm nghỉ. Câu đã trả lời vẫn giữ trong tab này." : "Hệ thống đang bận. Câu đã trả lời vẫn giữ trong tab này, ba mẹ thử lại nhé." };
  } catch {
    return { ok: false, loi: "Chưa kết nối được. Câu đã trả lời vẫn giữ trong tab này, có mạng thì thử lại nhé." };
  }
}

export const layDe = (b: { nguoi: "lon" | "con"; bacHoc?: string; duDu8?: boolean; tranh?: readonly string[] }) => goi<{ de: DeVM }>({ viec: "de", ...b });
export const xemKetQua = (b: { lon?: LonGui; con?: ConGui }) => goi<{ ketQua: KetQuaNhaVM }>({ viec: "xem", ...b });

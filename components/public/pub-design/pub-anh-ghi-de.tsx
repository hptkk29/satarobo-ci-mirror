"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { GhiDeAnh } from "@/lib/pub-anh/ghi-de-thuan";
import { chonAnh } from "@/lib/pub-anh/vi-tri-thuan";

/**
 * Ảnh admin đã thay, do `PubRoot` (server) đọc từ DB rồi thả xuống cây. Dùng context để CẢ server component lẫn client component
 * (hero, popup…) cùng gọi `<PubAnh>`. Ngoài `PubRoot` (trang thử) context rỗng ⇒ mọi ảnh dùng bản mặc định.
 *   - `ghiDe`       : theo MÃ ảnh (dùng chung mọi chỗ dùng mã đó — 83 ô cũ).
 *   - `ghiDeViTri`  : theo VỊ TRÍ (D2, Owner 04/12 — chỉ đúng chỗ có `vt`), thắng ghi đè theo mã.
 */
type Kho = { theoMa: Readonly<Record<string, GhiDeAnh>>; theoViTri: Readonly<Record<string, GhiDeAnh>> };
const RONG: Kho = Object.freeze({ theoMa: Object.freeze({}), theoViTri: Object.freeze({}) });
const NguCanh = createContext<Kho>(RONG);

export function PubAnhGhiDeProvider({
  ghiDe,
  ghiDeViTri = RONG.theoViTri,
  children,
}: {
  ghiDe: Readonly<Record<string, GhiDeAnh>>;
  ghiDeViTri?: Readonly<Record<string, GhiDeAnh>>;
  children: ReactNode;
}) {
  return <NguCanh.Provider value={{ theoMa: ghiDe, theoViTri: ghiDeViTri }}>{children}</NguCanh.Provider>;
}

/** Ảnh thay cho chỗ gọi: riêng của vị trí `vt` → theo mã `id` → `undefined` (ảnh gốc). */
export function useGhiDeAnh(id: string, vt?: string): GhiDeAnh | undefined {
  const k = useContext(NguCanh);
  return chonAnh(id, vt, k.theoMa, k.theoViTri);
}

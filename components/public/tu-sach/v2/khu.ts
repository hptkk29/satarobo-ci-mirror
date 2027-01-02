"use client";
/**
 * «Màn» của Tủ sách V2 là VIEW trong một route `/tu-sach`, chọn bằng phần `#…` của địa chỉ: không thêm route (sitemap / SEO / 404 khi cờ tắt giữ nguyên),
 * mở thẳng bằng liên kết được, nút Back của trình duyệt quay đúng màn trước. `#kham-pha` là địa chỉ đã phát ra từ trước — phải còn chạy.
 * Địa chỉ chỉ mang mã sách trong DANH MỤC công khai, không mang gì của người đọc.
 */
import { useCallback, useEffect, useState } from "react";
import { CAU_DO_MAU } from "@/lib/goc-gia-dinh/tro-choi/cau-do-mau";
import { EBOOKS } from "@/lib/tu-sach/ebook";
import { SGK } from "@/lib/tu-sach/sgk";

export type Man =
  | { khu: "trang-chu" }
  | { khu: "thu-vien" }
  | { khu: "kham-pha" }
  | { khu: "tro-choi" }
  | { khu: "cach-choi" }
  | { khu: "chon-man" }
  | { khu: "choi" }
  | { khu: "hoan-thanh" }
  | { khu: "cau-do"; so: number }
  | { khu: "sgk"; id: string }
  | { khu: "ebook"; so: number };

export type Khu = Man["khu"];

export function hashCuaMan(m: Man): string {
  if (m.khu === "trang-chu") return "";
  if (m.khu === "sgk") return `#sach-${m.id}`;
  if (m.khu === "ebook") return `#ebook-${m.so}`;
  if (m.khu === "cau-do") return `#cau-do-${m.so}`;
  return `#${m.khu}`;
}

/** Các màn thuộc «Kho khám phá» (cùng mục thanh phụ; lời mời quà đứng sau phần chơi của khu này). */
export const thuocKhamPha = (m: Man) => m.khu === "kham-pha" || m.khu === "tro-choi" || m.khu === "cach-choi" || m.khu === "chon-man" || m.khu === "choi" || m.khu === "hoan-thanh" || m.khu === "cau-do";

const HASH_DON = ["thu-vien", "kham-pha", "tro-choi", "cach-choi", "chon-man", "choi", "hoan-thanh"] as const;

/** Hash lạ ⇒ màn đầu; mã sách không có trong danh mục ⇒ Thư viện (liên kết cũ vẫn dẫn tới chỗ tìm lại được). */
export function manTheoHash(hash: string): Man {
  const don = HASH_DON.find((k) => hash === `#${k}`);
  if (don) return { khu: don };
  const cau = /^#cau-do-(\d+)$/.exec(hash)?.[1];
  if (cau !== undefined) return Number(cau) >= 1 && Number(cau) <= CAU_DO_MAU.length ? { khu: "cau-do", so: Number(cau) } : { khu: "kham-pha" };
  const sgk = /^#sach-(.+)$/.exec(hash)?.[1];
  if (sgk !== undefined) return SGK.some((b) => b.id === sgk) ? { khu: "sgk", id: sgk } : { khu: "thu-vien" };
  const ebook = /^#ebook-(\d+)$/.exec(hash)?.[1];
  if (ebook !== undefined) return EBOOKS.some((e) => e.so === Number(ebook)) ? { khu: "ebook", so: Number(ebook) } : { khu: "thu-vien" };
  return { khu: "trang-chu" };
}

const DAU_TRONG_TRANG = "tsvTrongTrang";

export function useMan() {
  const [man, setMan] = useState<Man>({ khu: "trang-chu" });

  useEffect(() => {
    const doc = () => setMan((cu) => {
      const moi = manTheoHash(window.location.hash);
      return hashCuaMan(moi) === hashCuaMan(cu) ? cu : moi;
    });
    doc();
    // `popstate`: nút Back / Forward. `hashchange`: gõ hash hoặc liên kết `#…` trong trang.
    window.addEventListener("popstate", doc);
    window.addEventListener("hashchange", doc);
    return () => {
      window.removeEventListener("popstate", doc);
      window.removeEventListener("hashchange", doc);
    };
  }, []);

  const toiMan = useCallback((m: Man) => {
    setMan((cu) => (hashCuaMan(m) === hashCuaMan(cu) ? cu : m));
    if (hashCuaMan(manTheoHash(window.location.hash)) === hashCuaMan(m)) return;
    // `pushState` (không đổi `location.hash`) ⇒ trình duyệt không tự cuộn tới phần tử trùng id.
    window.history.pushState({ [DAU_TRONG_TRANG]: true }, "", hashCuaMan(m) || window.location.pathname + window.location.search);
  }, []);

  /**
   * Nút «quay lại» trong trang. Mục lịch sử đang đứng do CHÍNH trang đẩy vào ⇒ lùi thật. Không chắc (mở thẳng bằng liên kết, hoặc dấu không còn)
   * ⇒ THAY mục hiện tại bằng màn dự phòng. Cả hai đường đều không để nút Back của máy quay NGƯỢC vào màn vừa thoát.
   */
  const quayLai = useCallback((duPhong: Man) => {
    if ((window.history.state as Record<string, unknown> | null)?.[DAU_TRONG_TRANG] === true) {
      window.history.back();
      return;
    }
    setMan(duPhong);
    window.history.replaceState(null, "", hashCuaMan(duPhong) || window.location.pathname + window.location.search);
  }, []);

  return [man, toiMan, quayLai] as const;
}

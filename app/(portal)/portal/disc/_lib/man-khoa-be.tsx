import type { ReactNode } from "react";

import { ManBe } from "@/components/disc-portal/so/man-be";
import { docBaiCuaBe } from "@/lib/disc/so-gia-dinh/che-do-be";
import { docKhoaBe } from "@/lib/portal/khoa-be-may-chu";

import { docPhienDisc } from "./phien-disc";

/** Máy đang khoá cho bé ⇒ màn của bé; không khoá ⇒ null và trang chạy như cũ. Gọi ĐẦU TIÊN trong `lam-bai/page.tsx`, trước khi đọc dữ liệu cả nhà. */
export async function manKhoaBe(): Promise<ReactNode | null> {
  const phien = await docPhienDisc({ choBe: true });
  const khoa = phien.ok ? await docKhoaBe(phien.userId) : null;
  if (!phien.ok || !khoa) return null;
  const { ten, tenChuSo, de } = await docBaiCuaBe(phien.userId, khoa.thanhVienId, new Date());
  return <ManBe ten={ten} tenChuSo={tenChuSo} daXong={khoa.trangThai !== "lam"} de={khoa.trangThai === "lam" ? de : null} />;
}

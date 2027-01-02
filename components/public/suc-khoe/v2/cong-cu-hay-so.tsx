"use client";
/**
 * Chọn màn `/suc-khoe` theo `?mo=so-gia-dinh`: Sổ gia đình hoặc trang công cụ. Đọc tham số ở trình duyệt (`useSearchParams`) thay cho
 * `searchParams` của page.tsx — lưới PS3-CO-02 (ADR-PS-03 §4.5) cấm trang gọi `daChuyenV3` đọc `searchParams` (18/12/2026: bật vỏ V3 cho Sức khoẻ).
 * Hành vi giữ nguyên: cùng điều kiện, cùng hai màn, cùng `boQua`.
 */
import { useSearchParams } from "next/navigation";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import { LA_SO_GIA_DINH, THAM_SO_MO } from "./duong-dan";
import { CauVaoCong } from "@/components/public/goc-gia-dinh/cau-vao-cong";
import { SoGiaDinh } from "./so-gia-dinh";
import { TrangCongCu } from "./trang-cong-cu";

export function CongCuHaySo({ boQua, luuTaiKhoan = false }: { boQua: BoQua | null; luuTaiKhoan?: boolean }) {
  const moSo = useSearchParams()?.get(THAM_SO_MO) === LA_SO_GIA_DINH;
  return moSo ? (
    <SoGiaDinh boQua={boQua} />
  ) : (
    <CauVaoCong qua="suc-khoe">
      <TrangCongCu boQua={boQua} luuTaiKhoan={luuTaiKhoan} />
    </CauVaoCong>
  );
}

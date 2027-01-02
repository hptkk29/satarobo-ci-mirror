"use client";
/**
 * Nút Google chung (`VaoCongGoogle`) của riêng Tủ sách: bấm thì nhớ cuốn đang chọn để Cổng mở đúng cuốn (`lib/tu-sach/sach-dang-chon`).
 * Không ô nhập: ai muốn để lại số điện thoại thì làm trong tài khoản.
 */
import { VaoCongGoogle } from "@/components/public/goc-gia-dinh/vao-cong-google";
import { ghiSachDaChon } from "@/lib/tu-sach/sach-dang-chon";

/** Chữ Owner duyệt nguyên văn (30/12/2026). */
export const NUT_KHAM_PHA = "Khám phá Tủ sách gia đình";

export function MoiVaoTuSach({ sach, coQua, nut = NUT_KHAM_PHA, gon = false }: { /** Mã cuốn đang chọn; `null` = không chọn cuốn nào. */ sach: string | null; coQua: boolean; nut?: string; gon?: boolean }) {
  return (
    <div onClickCapture={() => ghiSachDaChon(sach)}>
      <VaoCongGoogle qua="tu-sach" nut={nut} nutDaVao={NUT_KHAM_PHA} coQua={coQua} gon={gon} />
    </div>
  );
}

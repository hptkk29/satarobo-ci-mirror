import type { CauChoChamDto, CauChoThuan } from "@/lib/lms/cham-tay";
import { layKhoTepRieng } from "@/lib/mobile-api/kho-tep-rieng";
import { kyUrlTepMacDinh } from "@/lib/mobile-api/dich-vu/hoc-tap";

/**
 * Ký đường mở tệp học viên nộp + ảnh đề cho NGƯỜI CHẤM. CHỈ gọi SAU cổng quyền chấm (`congChamLuot`).
 * Tệp học viên: URL ký ngắn hạn của kho RIÊNG, dạng tải xuống; không trả khoá kho, không URL công khai. Ảnh đề: cùng phép ký của đề thi.
 * Không ký được ⇒ `url: null` (màn nói «chưa mở được»), không bao giờ lùi về địa chỉ thô. Không ghi log URL.
 */
export const TTL_TEP_CHAM_GIAY = 300;

export type BoKy = { tep: (khoaKho: string, tenTep: string) => Promise<string | null>; anh: (fileUrl: string) => Promise<string | null> };

const boKyMacDinh: BoKy = {
  tep: async (khoaKho, tenTep) => {
    try {
      const kho = layKhoTepRieng();
      return kho ? await kho.kyGet(khoaKho, TTL_TEP_CHAM_GIAY, tenTep) : null;
    } catch {
      return null;
    }
  },
  anh: (u) => kyUrlTepMacDinh(u),
};

export async function kyLienKetCauCho(ds: readonly CauChoThuan[], ky: BoKy = boKyMacDinh): Promise<CauChoChamDto[]> {
  return Promise.all(
    ds.map(async ({ canKy, ...cau }) => ({
      ...cau,
      lienKet: await Promise.all(canKy.map(async (k) => ({ nhan: k.nhan, url: k.kieu === "tep" ? await ky.tep(k.khoaKho, k.tenTep) : await ky.anh(k.fileUrl) }))),
    })),
  );
}

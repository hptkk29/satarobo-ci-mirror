/**
 * Phần nội dung bộ quà DISC lấy từ ENGINE — CHỈ MÁY CHỦ. Renderer (server component) gọi rồi đưa CHỮ xuống component trình duyệt.
 * Không viết nhận định mới về trẻ ở đây: mọi câu đều là bản chép từ `engine-goc/config/*` đã thay đại từ «con».
 */
import "server-only";

import { BIEU_HIEN, DAC_DIEM_TRUC } from "@/lib/disc/engine-goc/config/disc-bieu-hien";
import { TRUC } from "@/lib/disc/engine-goc/config/disc-tu-dien";
import { MA_TRUC } from "@/lib/disc/engine-goc/modules/core/bo-de/kieu";
import { thayChuThe } from "@/lib/disc/engine-goc/modules/report/dien-giai";

import { loiKhuyenChoNguoiLon, nhomHienThi } from "./cham";
import type { LoiKhuyenNguoiLon, NhomHienThi } from "./kieu";

export type HoSoRobotChung = NhomHienThi & {
  dauHieuOTre: string;
  diemManh: string;
  choCanDeY: string;
  bieuHien: string;
  loiKhuyen: LoiKhuyenNguoiLon;
};

/** Một trang cho MỘT Robot, không gắn với bài làm nào — dùng khi máy không còn kết quả, và làm đầu trang cho cẩm nang. */
export function hoSoRobotChung(): HoSoRobotChung[] {
  const t = (c: string) => thayChuThe(c, "QS", "boMe");
  return MA_TRUC.map((ma) => ({
    ...nhomHienThi(ma),
    dauHieuOTre: TRUC[ma].dauHieuOTre,
    diemManh: t(DAC_DIEM_TRUC[ma].diemManh),
    choCanDeY: t(DAC_DIEM_TRUC[ma].choCanDeY),
    bieuHien: t(BIEU_HIEN[ma].TH),
    loiKhuyen: loiKhuyenChoNguoiLon(ma, "QS"),
  }));
}

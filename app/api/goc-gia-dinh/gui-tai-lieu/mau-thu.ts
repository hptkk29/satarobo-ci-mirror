/**
 * Mẫu thư E02 (cẩm nang Sức khỏe) / E03 (bộ tài liệu Tủ sách): ADAPTER mỏng sang mẫu thật của W3 (`lib/email/mau-goc-gia-dinh`), thay `mau-tam.ts`.
 *
 * Luật (chỉ thị Owner §2): thư chỉ phục vụ yêu cầu của phụ huynh, KHÔNG phải marketing; không dữ liệu của trẻ, không kết quả sức khỏe. Khối «món quà khác» là OPT-IN:
 *  - Sức khỏe: chỉ khi người gọi tự khai không có cảnh báo (`kemGoiY`); mặc định KHÔNG có;
 *  - cảnh báo nghiêm trọng ⇒ biến thể E02 an toàn của W3 — kiểu dữ liệu của W3 KHÔNG cho truyền quà/tuyển sinh vào đó, và ở đây cũng không truyền liên kết nào của bộ quà;
 *  - Tủ sách: không có cảnh báo sức khỏe nên giao diện luôn khai `kemGoiY`.
 * Các URL đều do MÁY CHỦ dựng (gốc từ cấu hình); `urlHttpsTuyetDoi` của W3 ném khi không phải https ⇒ nơi gọi KHÔNG gửi.
 */
import { mauE02CamNangSucKhoe, mauE03BoTaiLieuTuSach, type MauEmail } from "@/lib/email/mau-goc-gia-dinh";
import type { LoaiTaiLieu } from "./hop-dong";

export type DauVaoThu = {
  loai: LoaiTaiLieu;
  /** URL tuyệt đối: link mở lại đã ký tới đúng bộ này. */
  linkMo: string;
  /** URL tuyệt đối vào hộp quà Cổng PH (`urlCongPhuHuynhTuGoc(goc, "/qua-tang")` — HF5 §3). `null` (gốc không có cổng đã đo) ⇒ KHÔNG có khối quà, thư chính vẫn gửi. Chỉ dùng khi `kemGoiY`. */
  linkKhamPha: string | null;
  /** `true` CHỈ khi người gọi chắc chắn không có cảnh báo; mặc định bản an toàn. */
  kemGoiY: boolean;
  /** Sức khỏe: có cảnh báo nghiêm trọng ⇒ biến thể an toàn, thắng `kemGoiY`. */
  canhBaoNghiemTrong: boolean;
  /** Tên bộ quà THẬT đang bật ở tính năng khác (`tenQuaKhacDangBat`). Chỉ dùng khi có khối quà. */
  tenQuaKhac?: readonly string[];
};

export type Thu = { subject: string; text: string; html: string };

export function dungThuTaiLieu(d: DauVaoThu): Thu {
  const quaTang = d.kemGoiY && !d.canhBaoNghiemTrong && d.linkKhamPha ? { urlQuaTang: d.linkKhamPha, ...(d.tenQuaKhac?.length ? { tenQuaKhac: d.tenQuaKhac } : {}) } : {};
  let m: MauEmail;
  if (d.loai === "suc-khoe") {
    m = d.canhBaoNghiemTrong ? mauE02CamNangSucKhoe({ loai: "CANH_BAO_NGHIEM_TRONG" }) : mauE02CamNangSucKhoe({ loai: "THUONG", urlCamNang: d.linkMo, ...quaTang });
  } else {
    m = mauE03BoTaiLieuTuSach({ urlTaiLieu: d.linkMo, ...quaTang });
  }
  return { subject: m.tieuDe, text: m.text, html: m.html };
}

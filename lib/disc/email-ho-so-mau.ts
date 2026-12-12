/**
 * Mẫu thư «nhận hồ sơ Robot tính cách» (E01): ADAPTER mỏng sang mẫu thật của W3 (`lib/email/mau-goc-gia-dinh`). Mẫu nhận ĐÚNG ba thứ: liên kết, hạn, gốc URL —
 * không nhận bất kỳ dữ liệu nào của bài/trẻ, nên thân thư không thể mang tên/điểm (test [DISC-HS-02] canh cả hai lớp).
 * `urlHttpsTuyetDoi` của W3 ném lỗi khi gốc không phải https (vd. máy dev http://localhost): `guiHoSo` bắt lỗi đó và KHÔNG gửi.
 * CTA «Khám phá bộ quà tặng» (HF5 §3): vào hộp quà Cổng PH theo môi trường (`urlCongPhuHuynhTuGoc`). E01 BẮT BUỘC có khối quà (Owner §2) ⇒ khi gốc thư
 * KHÔNG thuộc host đã đo (không phải satarobo.vn/test.satarobo.vn) thì LÙI về `${goc}/goc-gia-dinh` (trang thật, như trước) thay vì làm hỏng thư hồ sơ.
 */
import { dinhDangHanVn, mauE01HoSoRobot, mauE01KetQuaDisc, urlCongPhuHuynhTuGoc, type TaiKhoanEmail } from "@/lib/email/mau-goc-gia-dinh";
import type { KetQuaCongKhai } from "./ket-qua-cong-khai/kieu";
import type { MauThuHoSo } from "./email-ho-so";

/** `tenQuaKhac`: tên bộ quà THẬT đang bật ở tính năng khác (máy chủ đọc cấu hình — `tenQuaKhacDangBat`); rỗng/vắng ⇒ thư không nêu tên quà nào. */
export type ThamSoMauHoSo = {
  link: string;
  hetHan: Date;
  goc: string;
  tenQuaKhac?: readonly string[];
  /**
   * FA (Owner 03/12 §2): kết quả THẬT của lượt để thư HIỂN THỊ TRỰC TIẾP. CHỈ dùng khi `emailDaXacMinh === true` (email đã xác minh quyền sở hữu) —
   * thiếu một trong hai ⇒ thư liên kết cũ (không dữ liệu của trẻ). Máy chủ dựng bằng `dungKetQuaCongKhaiTuBai`; điểm gửi thật CHƯA truyền hai trường này
   * (chờ tín hiệu «email đã xác minh» của W4) nên hành vi hiện tại không đổi.
   */
  ketQua?: KetQuaCongKhai | null;
  emailDaXacMinh?: boolean;
  taiKhoan?: TaiKhoanEmail;
  urlDangNhap?: string;
};

export function mauThuHoSo(p: ThamSoMauHoSo): MauThuHoSo {
  if (p.ketQua && p.emailDaXacMinh === true) {
    const m = mauE01KetQuaDisc({
      ketQua: p.ketQua,
      emailDaXacMinh: true,
      taiKhoan: p.taiKhoan ?? { loai: "khong" },
      urlQuaTang: urlCongPhuHuynhTuGoc(p.goc, "/qua-tang") ?? `${p.goc}/goc-gia-dinh`,
      ...(p.urlDangNhap ? { urlDangNhap: p.urlDangNhap } : {}),
    });
    return { tieuDe: m.tieuDe, preheader: m.preheader, html: m.html, text: m.text };
  }
  const m = mauE01HoSoRobot({ urlHoSo: p.link, hanLienKet: dinhDangHanVn(p.hetHan), urlQuaTang: urlCongPhuHuynhTuGoc(p.goc, "/qua-tang") ?? `${p.goc}/goc-gia-dinh`, ...(p.tenQuaKhac?.length ? { tenQuaKhac: p.tenQuaKhac } : {}) });
  return { tieuDe: m.tieuDe, preheader: m.preheader, html: m.html, text: m.text };
}

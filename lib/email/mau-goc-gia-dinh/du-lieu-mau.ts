// lib/email/mau-goc-gia-dinh/du-lieu-mau.ts — BỘ XEM TRƯỚC CỐ ĐỊNH của sáu thư E01–E05 (E02 có hai biến thể). THUẦN, không nhận dữ liệu người dùng.
// Dùng cho trang xem trước trên TEST (`app/(public)/goc-gia-dinh/xem-truoc-email`) và script xuất ảnh. Dữ liệu trông như thư thật để Owner duyệt thiết kế,
// nhưng KHÔNG trỏ tới hồ sơ/tài liệu thật: mọi nút bấm đều trỏ tới TRANG CÓ THẬT (E02/E03: trang quà tương ứng; E01: `/disc/xem` + phần `#…` không phải token có hiệu lực), SĐT/email thật không xuất hiện ngoài chân thư chung.
import { urlCongPhuHuynhTuGoc } from "./duong-dan-cong";
import { dinhDangHanVn, mauE01HoSoRobot, mauE02CamNangSucKhoe, mauE03BoTaiLieuTuSach, mauE04XacNhanTaiKhoan, mauE05XacNhanTraiNghiem, type MauEmail } from "./index";

export type MaXemTruoc = "e01" | "e02" | "e02b" | "e03" | "e04" | "e05";

const GOC = "https://satarobo.vn";

/** Nhãn ngắn cho nút chuyển + thứ tự hiển thị. */
export const DANH_SACH_XEM_TRUOC: ReadonlyArray<{ ma: MaXemTruoc; nhan: string }> = [
  { ma: "e01", nhan: "E01 · Hồ sơ Robot tính cách" },
  { ma: "e02", nhan: "E02 · Cẩm nang Sức khỏe" },
  { ma: "e02b", nhan: "E02b · Cảnh báo nghiêm trọng" },
  { ma: "e03", nhan: "E03 · Bộ tài liệu Tủ sách" },
  { ma: "e04", nhan: "E04 · Xác nhận tài khoản" },
  { ma: "e05", nhan: "E05 · Xác nhận buổi trải nghiệm" },
];

export function boXemTruocEmail(): Record<MaXemTruoc, MauEmail> {
  // HF5 §3: CTA «Khám phá bộ quà tặng» vào hộp quà Cổng PH (cùng helper với thư thật), không về `/goc-gia-dinh` của Public Site.
  const qua = urlCongPhuHuynhTuGoc(GOC, "/qua-tang") as string;
  // Tên lấy từ danh mục quà THẬT của Cổng PH (`lib/portal/qua-tang.ts`). Thư thật: bên gọi chỉ truyền quà ĐANG BẬT (đã áp cờ), không liệt kê quà tắt.
  const quaKhacE01 = ["Sức khoẻ cả nhà", "Tủ sách cho ba mẹ"] as const;
  const quaKhacE02 = ["Khám phá DISC", "Tủ sách cho ba mẹ"] as const;
  const quaKhacE03 = ["Khám phá DISC", "Sức khoẻ cả nhà"] as const;
  return {
    e01: mauE01HoSoRobot({ urlHoSo: `${GOC}/disc/xem#k7Qx2VnR9mLb4TeW8sYa`, hanLienKet: dinhDangHanVn(new Date("2026-12-09T16:59:00Z")), urlQuaTang: qua, tenQuaKhac: quaKhacE01 }),
    e02: mauE02CamNangSucKhoe({ loai: "THUONG", urlCamNang: `${GOC}/goc-gia-dinh/qua/suc-khoe`, urlQuaTang: qua, tenQuaKhac: quaKhacE02 }),
    e02b: mauE02CamNangSucKhoe({ loai: "CANH_BAO_NGHIEM_TRONG", urlCamNang: `${GOC}/goc-gia-dinh/qua/suc-khoe` }),
    e03: mauE03BoTaiLieuTuSach({ urlTaiLieu: `${GOC}/goc-gia-dinh/qua/tu-sach`, urlQuaTang: qua, tenQuaKhac: quaKhacE03 }),
    e04: mauE04XacNhanTaiKhoan({ tenPhuHuynh: "Nguyễn Thị Lan", tenCon: "Minh Khôi", urlDangNhap: "https://hocvien.satarobo.vn", urlQuaTang: qua, tenQuaKhac: ["Khám phá DISC", "Sức khoẻ cả nhà", "Tủ sách cho ba mẹ"] }),
    e05: mauE05XacNhanTraiNghiem({
      tenPhuHuynh: "Trần Minh Anh",
      thoiGian: "09:30, Thứ Bảy 05/12/2026",
      diaDiem: "Cơ sở 1 - 211 Nguyễn Hữu Thọ, Đà Nẵng",
      urlBanDo: "https://www.google.com/maps/search/?api=1&query=Sata+Robo+211+Nguyen+Huu+Tho+Da+Nang",
    }),
  };
}

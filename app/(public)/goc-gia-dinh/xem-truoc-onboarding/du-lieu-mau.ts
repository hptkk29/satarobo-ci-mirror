/**
 * Dữ liệu GIẢ CỐ ĐỊNH cho trang xem trước onboarding PH. Không phải dữ liệu thật của ai, không SĐT/email/địa chỉ thật.
 * Không import DB, phiên, action. Tên người là tên gọi minh hoạ.
 */
import type { KhoiTaoHoSoGiaDinh } from "@/components/portal/onboarding/ho-so-gia-dinh";

export type MaManXemTruoc = "doi-mat-khau" | "ho-so-gia-dinh" | "kho-qua";

export const DANH_SACH_MAN: ReadonlyArray<{ ma: MaManXemTruoc; nhan: string }> = [
  { ma: "doi-mat-khau", nhan: "1 · Đổi mật khẩu lần đầu" },
  { ma: "ho-so-gia-dinh", nhan: "2 · Hoàn thiện hồ sơ gia đình" },
  { ma: "kho-qua", nhan: "3 · Hộp quà sau onboarding" },
];

export const HO_SO_MAU: KhoiTaoHoSoGiaDinh = {
  hoTen: "Nguyễn Thị Mẫu",
  diaChi: "",
  vaiTro: "me",
  daXacMinhSdt: true,
  daXacMinhEmail: false,
  con: [
    { khoa: "mau:1", id: null, hocVienId: null, ten: "Bé Na", tuoi: 8, lop: "3", nguon: "hoc-vien" },
    { khoa: "mau:2", id: null, hocVienId: null, ten: "Bé Bin", tuoi: 5, lop: "mam-non", nguon: "disc" },
  ],
};

export type QuaMau = { ma: string; ten: string; moTa: string; nen: string; chu: string };

export const QUA_MAU: ReadonlyArray<QuaMau> = [
  { ma: "disc", ten: "Khám phá DISC của gia đình", moTa: "Hiểu cách mỗi người trong nhà suy nghĩ và hành động.", nen: "#f3e8fb", chu: "#620c8b" },
  { ma: "tu-sach", ten: "Tủ sách gia đình", moTa: "Gợi ý sách theo độ tuổi từng bạn nhỏ.", nen: "#fff1e0", chu: "#c2570c" },
  { ma: "suc-khoe", ten: "Sức khỏe cả nhà", moTa: "Theo dõi thói quen lành mạnh của cả gia đình.", nen: "#e6f6ee", chu: "#17794a" },
  { ma: "khuyen-mai", ten: "Khuyến mãi dành cho bạn", moTa: "Ưu đãi hiện có cho gia đình.", nen: "#e8f0fe", chu: "#1d4ed8" },
];

import "server-only";

import { CAU_HOI_DANH_SACH } from "@/lib/khoa-hoc/noi-dung-khoa";
import { SATA_ROBO_LOCATIONS, SATA_ROBO_PHONE } from "@/lib/locations";
import { KHOA_HOC_DANH_SACH, vtKhoaHoc } from "@/lib/pub-anh/vi-tri-khoa";
import { dinhNghiaTrang, dung } from "@/lib/public-site/kieu";
import { khoiHoiDap } from "../sections/chung/hoi-dap/dinh-nghia";
import {
  khoiKhoaHocCamNhan,
  khoiKhoaHocChiSo,
  khoiKhoaHocDanhMuc,
  khoiKhoaHocDauDanhSach,
  khoiKhoaHocPhuongPhap,
  khoiKhoaHocThiDau,
  khoiKhoaHocUuDai,
} from "../sections/khoa-hoc/danh-sach/dinh-nghia";
import {
  khoiKhoaHocCuoi,
  khoiKhoaHocDauKhoa,
  khoiKhoaHocHocPhi,
  khoiKhoaHocHoiDap,
  khoiKhoaHocKetQua,
  khoiKhoaHocKhac,
  khoiKhoaHocKyNang,
  khoiKhoaHocLoTrinh,
  khoiKhoaHocRieng,
  khoiKhoaHocThongSo,
} from "../sections/khoa-hoc/chi-tiet/dinh-nghia";
import { khoiKhoaHocHocThu } from "../sections/khoa-hoc/hoc-thu/dinh-nghia";

/**
 * Trang `/khoa-hoc` và `/khoa-hoc/[slug]` (PS-v3 B2 · Figma SRD·02: danh sách 246:111048, chi tiết Sata3 246:111756 + 8 khoá còn lại cùng bộ khối).
 * Ảnh chỉ dùng mã đã ghi cho nhóm «Khoá học» trong `lib/pub-anh/vi-tri-dung.ts` (lưới `[PUB3-KH-02]`). Chữ ở props là chữ thương hiệu của V2/Figma;
 * học phí, ưu đãi, quà, giải thưởng, lời phụ huynh, nội dung từng khoá đều đọc từ DB / nguồn V2 qua binding.
 */
export const anh = (id: string) => ({ loai: "thiet-ke", id }) as const;
/** D2: ảnh khai trong cấu hình mang khoá vị trí (`vtKhoaHoc`) ⇒ admin thay riêng từng chỗ; sổ ở `lib/pub-anh/vi-tri-khoa-hoc.ts`. */
export const anhVt = (id: string, vt: string) => ({ loai: "thiet-ke", id, vt }) as const;

/** Liên kết CTA: nhấn ⇒ popup đăng ký (ui/dang-ky-hoc-thu) bắt click; không JS ⇒ về /lien-he như các CTA khác của site. */
export const HOC_THU = "/lien-he?free-trial=true";
export const TU_VAN = "/lien-he?subject=tu-van-lo-trinh";

export const DS_CO_SO = SATA_ROBO_LOCATIONS.filter((l) => l.status === "operational").map((l) => ({ nhan: l.name.replace(" - ", " · "), diaChi: l.address }));
const GHI_CHU_GIO = `8:00 đến 21:00, Thứ 3 đến Chủ nhật · ${SATA_ROBO_PHONE.hien}`;

/** `vt` có ⇒ ảnh học thử là một vị trí riêng của trang đó; không có (khối cuối trang chi tiết) ⇒ `KhoaCuoi` gắn theo slug lúc vẽ. */
const propsHocThu = (tieuDe: string, moTa: string, vt?: string) =>
  ({
    tieuDe,
    moTa,
    hanhDong: [
      { nhan: "Đặt buổi học thử miễn phí", href: HOC_THU, kieu: "chinh" as const },
      { nhan: "Nhận tư vấn", href: TU_VAN, kieu: "phu" as const },
    ],
    coSo: DS_CO_SO,
    ghiChu: GHI_CHU_GIO,
    anh: vt ? anhVt("42d4d66e4311582de0d03b3122bb7b04", vt) : anh("42d4d66e4311582de0d03b3122bb7b04"),
    anhAlt: "Giáo viên hướng dẫn học viên lắp robot",
  });

/** Khối học thử cuối trang; `trangCon` = trang con của khu «Khoá học» (`danh-sach`, `laptrinhrobot`…) để ảnh mang khoá vị trí riêng. */
export const khoiHocThu = (tieuDe: string, moTa: string, trangCon: string) => dung(khoiKhoaHocHocThu, propsHocThu(tieuDe, moTa, vtKhoaHoc(trangCon, "hoc-thu", "anh")));

/** Phương pháp ODAMPCA — dùng chung trang danh sách và trang «Lập trình Robot». */
export const PHUONG_PHAP = {
    tieuDe: "MỘT BUỔI HỌC, BẢY BƯỚC CỦA KỸ SƯ",
    moTa: "Phương pháp ODAMPCA: mỗi bài học đi trọn chu trình từ quan sát đến cải tiến.",
    buoc: [
      { chu: "O", ten: "Quan sát" },
      { chu: "D", ten: "Xác định vấn đề" },
      { chu: "A", ten: "Phân tích" },
      { chu: "M", ten: "Thiết kế giải pháp" },
      { chu: "P", ten: "Thực hành" },
      { chu: "C", ten: "Kiểm thử" },
      { chu: "A", ten: "Cải tiến" },
    ],
    nguyenTac: [
      { tieuDe: "Học theo dự án (PBL)", moTa: "Giải bài toán thực tế, làm ra mô hình chạy được sau mỗi chủ đề." },
      { tieuDe: "Học để thành thạo (Mastery)", moTa: "Con thành thạo rồi mới lên bài mới – không ai bị bỏ lại phía sau." },
      { tieuDe: "Lớp nhỏ, kèm sát", moTa: "Tối đa 12 học viên – giáo viên biết tên và điểm mạnh của từng con." },
    ],
    chot: "Con không học để đối phó. Con học để thật sự hiểu và thật sự làm được.",
  };

export const trangKhoaHoc = dinhNghiaTrang({
  key: "khoa-hoc",
  route: "/khoa-hoc",
  zones: {
    main: [
      dung(khoiKhoaHocDauDanhSach, {
        nhan: "Khoá học Robotics & STEM · 2 cơ sở ở Đà Nẵng",
        tieuDe: "KHOÁ HỌC ROBOTICS\nCHO TRẺ LỚP 1 → LỚP 8",
        moTa: "“Học để phát triển tư duy là đương nhiên, nhưng phải gắn liền với thi đấu.” Lộ trình rõ ràng từ nhập môn đến AI & IoT, cùng các khoá luyện thi Robotics.",
        anh: anhVt("444bae85d36170392c4e4c131e845d0e", vtKhoaHoc(KHOA_HOC_DANH_SACH, "dau", "anh-chinh")),
        anhAlt: "Học viên lắp robot",
        nutChinh: { nhan: "Đặt buổi học thử 1-1 miễn phí", href: HOC_THU },
        nutPhu: { nhan: "Nhận tư vấn", href: TU_VAN },
      }),
      dung(khoiKhoaHocChiSo, {
        muc: [
          { so: "Hoàn 100%", chuThich: "học phí nếu buổi đầu không phù hợp" },
          { so: "≤ 12", chuThich: "học viên mỗi lớp" },
          { so: "Trả góp 0%", chuThich: "Sata3–Sata7, chia theo tháng" },
          { so: "Lab Robotics", chuThich: "đầy đủ tại 2 cơ sở" },
        ],
      }),
      dung(khoiKhoaHocDanhMuc, { tieuDe: "TẤT CẢ KHOÁ HỌC" }),
      dung(khoiKhoaHocPhuongPhap, PHUONG_PHAP),
      dung(khoiKhoaHocThiDau, { tieuDe: "HỌC XONG LÀ RA SÂN ĐẤU" }),
      dung(khoiKhoaHocUuDai, { tieuDe: "ƯU ĐÃI KHAI TRƯƠNG" }),
      dung(khoiKhoaHocCamNhan, {}),
      dung(khoiHoiDap, {
        tieuDe: "CÂU HỎI VỀ KHOÁ HỌC",
        moTa: `Câu khác thì gọi ${SATA_ROBO_PHONE.hien}, 8:00 đến 21:00, Thứ 3 đến Chủ nhật.`,
        cauHoi: CAU_HOI_DANH_SACH.map(([hoi, dap]) => ({ hoi, dap })),
      }),
      khoiHocThu("CHƯA BIẾT CON HỢP KHOÁ NÀO?", "Buổi học thử 1-1 miễn phí có 45 phút đánh giá đầu vào – giáo viên sẽ gợi ý lộ trình phù hợp.", KHOA_HOC_DANH_SACH),
    ],
  },
});

export const HAI_NUT = { nutChinh: { nhan: "Đăng ký học thử", href: HOC_THU }, nutPhu: { nhan: "Nhận tư vấn", href: TU_VAN } };

/** Trang chi tiết MỘT khoá — mọi chữ riêng của khoá, giá, lộ trình, hỏi đáp, khoá khác đến từ binding `khoa-hoc.trang`. Dùng chung cho 9 khoá (Sata1–8, Combo). */
export const trangChiTietKhoaHoc = dinhNghiaTrang({
  key: "khoa-hoc.chi-tiet",
  route: "/khoa-hoc/[slug]",
  zones: {
    main: [
      dung(khoiKhoaHocDauKhoa, HAI_NUT),
      dung(khoiKhoaHocThongSo, {}),
      dung(khoiKhoaHocRieng, { vi: "truoc" }),
      dung(khoiKhoaHocKetQua, { tieuDe: "SAU KHOÁ HỌC, CON..." }),
      dung(khoiKhoaHocKyNang, {}),
      dung(khoiKhoaHocRieng, { vi: "sau" }),
      dung(khoiKhoaHocLoTrinh, {}),
      dung(khoiKhoaHocHocPhi, HAI_NUT),
      dung(khoiKhoaHocHoiDap, { tieuDe: "CÂU HỎI THƯỜNG GẶP", moTa: `Câu khác thì gọi ${SATA_ROBO_PHONE.hien}, 8:00 đến 21:00, Thứ 3 đến Chủ nhật.` }),
      dung(khoiKhoaHocKhac, { tieuDe: "HỌC TIẾP SAU KHOÁ NÀY" }),
      // Biến thể theo khoá (Đăng ký trước mùa thi / Con hợp cấp nào?) ở DTO; Sata3 giữ khối học thử này.
      dung(khoiKhoaHocCuoi, propsHocThu("CHO CON THỬ MỘT BUỔI NHÉ!", "Buổi học thử 1-1 miễn phí – Sata Robo gọi lại trong 30 phút.")),
    ],
  },
});

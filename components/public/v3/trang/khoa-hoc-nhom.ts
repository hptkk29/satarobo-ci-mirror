import "server-only";

import { SATA_ROBO_PHONE } from "@/lib/locations";
import { dinhNghiaTrang, dung } from "@/lib/public-site/kieu";
import { khoiKeuGoi } from "../sections/chung/keu-goi/dinh-nghia";
import {
  khoiKhoaHocDauKhoa,
  khoiKhoaHocHocPhi,
  khoiKhoaHocHoiDap,
  khoiKhoaHocKhac,
  khoiKhoaHocThongSo,
} from "../sections/khoa-hoc/chi-tiet/dinh-nghia";
import { khoiKhoaHocPhuongPhap } from "../sections/khoa-hoc/danh-sach/dinh-nghia";
import { khoiKhoaHocBanDo, khoiKhoaHocChang, khoiKhoaHocChonBang } from "../sections/khoa-hoc/nhom/dinh-nghia";
import { vtKhoaHoc } from "@/lib/pub-anh/vi-tri-khoa";
import { anhVt, HAI_NUT, HOC_THU, khoiHocThu, PHUONG_PHAP, TU_VAN } from "./khoa-hoc";

/**
 * Hai trang nhóm của khu «Khoá học» (PS-v3 B2): `/khoa-hoc/laptrinhrobot` (Figma 246:117868) và `/khoa-hoc/luyenthirobosim` = SataWorld (246:118519).
 * Cùng binding `khoa-hoc.trang` với trang chi tiết (mỗi trang đưa loader riêng). Ảnh chỉ dùng mã của nhóm «Khoá học» (lưới `[PUB3-KH-03]`).
 */
const GIO = `Câu khác thì gọi ${SATA_ROBO_PHONE.hien}, 8:00 đến 21:00, Thứ 3 đến Chủ nhật.`;

export const trangLapTrinhRobot = dinhNghiaTrang({
  key: "khoa-hoc.laptrinhrobot",
  route: "/khoa-hoc/laptrinhrobot",
  zones: {
    main: [
      dung(khoiKhoaHocDauKhoa, { nutChinh: HAI_NUT.nutChinh, nutPhu: { nhan: "Nhận tư vấn lộ trình", href: TU_VAN } }),
      dung(khoiKhoaHocThongSo, {}),
      dung(khoiKhoaHocBanDo, {}),
      dung(khoiKhoaHocPhuongPhap, PHUONG_PHAP),
      dung(khoiKhoaHocHocPhi, { nutChinh: { nhan: "Đăng ký học thử 1-1", href: HOC_THU }, nutPhu: HAI_NUT.nutPhu }),
      dung(khoiKhoaHocHoiDap, { tieuDe: "CÂU HỎI THƯỜNG GẶP", moTa: GIO }),
      dung(khoiKhoaHocKhac, { tieuDe: "HỌC TIẾP SAU KHOÁ NÀY" }),
      khoiHocThu("CHO CON THỬ MỘT BUỔI NHÉ!", "Buổi học thử 1-1 miễn phí – Sata Robo gọi lại trong 30 phút.", "laptrinhrobot"),
    ],
  },
});

export const trangLuyenThiOnline = dinhNghiaTrang({
  key: "khoa-hoc.luyenthirobosim",
  route: "/khoa-hoc/luyenthirobosim",
  zones: {
    main: [
      dung(khoiKhoaHocChonBang, { nutChinh: { nhan: "Nhận tư vấn", href: TU_VAN } }),
      dung(khoiKhoaHocChang, {
        tieuDe: "3 CHẶNG, 18 BUỔI",
        moTa: "Mỗi buổi 30 phút: 15 phút video + 15 phút thực hành trên RoboSim.",
        chang: [
          { nhan: "CHẶNG 1 · BUỔI 1–5", tieuDe: "LÀM QUEN & ÔN NỀN", moTa: "Ôn kiến thức nền, dùng RoboSim, phân tích cấu trúc đề và luật chấm." },
          { nhan: "CHẶNG 2 · BUỔI 6–14", tieuDe: "THỰC HÀNH GIẢI ĐỀ THẬT", moTa: "Giải từng câu đề vòng loại – so sánh cách thường và cách tối ưu." },
          { nhan: "CHẶNG 3 · BUỔI 15–18", tieuDe: "TỐI ƯU & PHẢN XẠ 180 PHÚT", moTa: "Tối ưu di chuyển, lập trình và luyện giải đề đúng 180 phút." },
        ],
        dongHo: { nhan: "CHẶNG 3 LUYỆN ĐÚNG", so: "180:00", donVi: "phút cho một bài thi vòng loại trên RoboSim", ghiChu: "Đổi bảng miễn phí trong 7 ngày đầu nếu con thấy chưa hợp." },
        anh: anhVt("659c303937fe76b0d2be11b04c59889e", vtKhoaHoc("luyenthirobosim", "chang", "anh")),
        anhAlt: "Bài giảng video luyện thi RoboSim",
        ketQua: {
          nhan: "KẾT QUẢ HỌC VIÊN",
          muc: [
            { so: "781/800", nhan: "Điểm R1 của học viên" },
            { so: "856/900", nhan: "Điểm R2 của học viên" },
            { so: "100%", nhan: "Học viên Sata Robo vượt vòng loại" },
          ],
        },
      }),
      dung(khoiKhoaHocHoiDap, { tieuDe: "CÂU HỎI THƯỜNG GẶP", moTa: GIO }),
      dung(khoiKhoaHocKhac, { tieuDe: "HỌC TIẾP SAU KHOÁ NÀY" }),
      dung(khoiKeuGoi, {
        bienThe: "gon",
        tieuDe: "Cho con thử một buổi nhé!",
        moTa: "Buổi học thử 1-1 miễn phí – Sata Robo gọi lại trong 30 phút.",
        hanhDong: [{ nhan: "Đặt buổi học thử miễn phí", href: HOC_THU, kieu: "chinh" }],
      }),
    ],
  },
});

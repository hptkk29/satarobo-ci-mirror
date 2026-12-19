/**
 * Trang MẪU cho `/test-ui/pub3`. Chữ ở đây là chữ giữ chỗ tự đặt — KHÔNG chép dữ liệu giả trong Figma (luật 8 của bộ thiết kế):
 * không giá thật, không số điện thoại, không địa chỉ. Độ dài câu cố ý gần với khung Figma để so bố cục.
 */
import { khoiDauTrang } from "@/components/public/v3/sections/chung/dau-trang/dinh-nghia";
import { khoiHoiDap } from "@/components/public/v3/sections/chung/hoi-dap/dinh-nghia";
import { khoiKeuGoi } from "@/components/public/v3/sections/chung/keu-goi/dinh-nghia";
import { khoiLuoiThe } from "@/components/public/v3/sections/chung/luoi-the/dinh-nghia";
import { dinhNghiaTrang, dung } from "@/lib/public-site/kieu";

const DICH = "/test-ui/pub3";
const ANH_ROBOT = { loai: "thiet-ke", id: "2e4a9309e1a6bfcb633b68ee102428e9" } as const;

export const trangMau = dinhNghiaTrang({
  key: "test-pub3",
  route: DICH,
  zones: {
    main: [
      dung(khoiDauTrang, {
        duongDan: [{ nhan: "Trang chủ", href: "/" }, { nhan: "Trang mẫu" }],
        nhanNho: "Nhãn nhỏ mẫu",
        tieuDe: "TIÊU ĐỀ TRANG CON\nDÒNG THỨ HAI CÓ DẤU ĐẦY ĐỦ",
        moTa: "Đoạn mở đầu mẫu dài khoảng hai dòng, dùng để so bề rộng và cao dòng của kiểu chữ dẫn trên máy tính, máy tính bảng và điện thoại.",
      }),
      dung(khoiLuoiThe, {
        tieuDe: "XEM TIẾP CÁC MỤC MẪU",
        lienKet: { nhan: "Xem tất cả", href: DICH },
        the: [
          {
            href: DICH,
            tieuDe: "THẺ MẪU CÓ ẢNH THIẾT KẾ",
            nhan: "Nhãn mẫu · nhóm A",
            moTa: "Mô tả mẫu dài hai dòng để kiểm khoảng cách giữa tiêu đề, mô tả và dòng giá bên dưới thẻ.",
            anh: ANH_ROBOT,
            anhAlt: "Linh vật robot Sata Robo",
            gia: "000.000đ",
            giaPhu: "/ đơn vị mẫu",
          },
          { href: DICH, tieuDe: "THẺ MẪU CHƯA CÓ ẢNH", nhan: "Nhãn mẫu · nhóm B", moTa: "Thẻ này hiện ô giữ chỗ.", gia: "000.000đ" },
          { href: DICH, tieuDe: "THẺ MẪU TIÊU ĐỀ RẤT DÀI ĐỂ KIỂM XUỐNG DÒNG", moTa: "Không có nhãn và không có giá." },
        ],
      }),
      dung(khoiHoiDap, {
        tieuDe: "CÂU HỎI MẪU",
        moTa: "Câu dẫn mẫu đứng dưới tiêu đề của khối hỏi đáp, dài khoảng hai dòng.",
        cauHoi: [
          { hoi: "Câu hỏi mẫu thứ nhất đang mở sẵn?", dap: "Câu trả lời mẫu. Hàng đầu tiên mở sẵn giống khung thiết kế." },
          { hoi: "Câu hỏi mẫu thứ hai?", dap: "Câu trả lời mẫu thứ hai." },
          { hoi: "Câu hỏi mẫu thứ ba dài hơn để kiểm việc xuống dòng trên màn hình hẹp?", dap: "Câu trả lời mẫu thứ ba." },
          { hoi: "Câu hỏi mẫu thứ tư?", dap: "Câu trả lời mẫu thứ tư." },
        ],
      }),
      dung(khoiKeuGoi, {
        bienThe: "gon",
        tieuDe: "LỜI KÊU GỌI GỌN?",
        moTa: "Một câu giải thích ngắn đi kèm hai nút hành động của dải gọn.",
        hanhDong: [
          { nhan: "Hành động chính", href: DICH, kieu: "chinh" },
          { nhan: "Hành động phụ", href: DICH, kieu: "phu" },
        ],
      }),
      dung(khoiKeuGoi, {
        bienThe: "kem-anh",
        tieuDe: "LỜI KÊU GỌI KÈM KHUNG ẢNH MẪU?",
        moTa: "Đoạn giải thích mẫu dài khoảng hai dòng, nằm cạnh khung ảnh trên máy tính và nằm dưới ảnh trên màn hình hẹp.",
        hanhDong: [
          { nhan: "Hành động chính dài hơn", href: DICH, kieu: "chinh" },
          { nhan: "Hành động phụ", href: DICH, kieu: "phu" },
        ],
        anh: ANH_ROBOT,
        anhAlt: "Linh vật robot Sata Robo",
        ghiChu: "Dòng ghi chú mẫu dưới hai nút.",
      }),
    ],
  },
});

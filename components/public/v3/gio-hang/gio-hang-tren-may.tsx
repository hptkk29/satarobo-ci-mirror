"use client";

/**
 * Giỏ hàng THẬT: ghép giỏ trong trình duyệt (chỉ `{loai,id,soLuong}`) với BẢNG GIÁ do server đọc từ danh sách khoá online công khai, rồi đưa DTO cho `GioHangView`.
 * Lần vẽ đầu (máy chủ / trước khi gắn) = «đang tải» — không đoán giỏ. Không đọc cờ, không phiên, không gọi mạng; «Tạm tính» chỉ cộng giá đã đọc.
 */
import { useGio, xoaKhoiGio } from "./kho-gio";
import { dinhDangVnd, ghepGio, tamTinh, type MucBangGia } from "./gio";
import { GioHangView } from "./gio-hang-view";

/** `hanhDongChinh`: nút chính của tóm tắt — «Tiến hành thanh toán» → /thanh-toan CHỈ khi cờ thanh toán bật; không thì «Nhờ tư vấn đặt khoá» → /lien-he (server quyết, khối không đọc cờ). */
export function GioHangTrenMay({ bangGia, loiBangGia, hanhDongChinh }: { bangGia: MucBangGia[]; loiBangGia: boolean; hanhDongChinh: { nhan: string; href: string } }) {
  const luu = useGio();
  if (luu === null) return <GioHangView trangThai="dang-tai" dong={[]} tomTat={null} hrefThanhToan={null} />;
  if (loiBangGia) return <GioHangView trangThai="loi" dong={[]} tomTat={null} hrefThanhToan={null} />;
  const { dong, boQua } = ghepGio(luu, bangGia);
  if (dong.length === 0 && boQua === 0) return <GioHangView trangThai="trong" dong={[]} tomTat={null} hrefThanhToan={null} />;
  if (dong.length === 0) {
    // Mọi dòng đã lưu đều không còn bán: báo rõ rồi cho dọn giỏ thay vì hiện «trống» khó hiểu.
    return <GioHangView trangThai="trong" dong={[]} tomTat={null} hrefThanhToan={null} soDongBoQua={boQua} />;
  }
  const t = tamTinh(dong);
  return (
    <GioHangView
      trangThai="co-hang"
      moTaNgan={`${dong.length} khoá online`}
      dong={dong.map((d) => ({ id: d.id, ten: d.ten, href: d.href, nhan: d.nhan, gia: d.gia ? { hien: d.gia.hien, goc: d.gia.goc } : null, canXuLy: d.sapMo ? `${d.sapMo}: chưa thanh toán được cho tới ngày mở bán.` : null }))}
      tomTat={{
        tamTinh: dinhDangVnd(t.so),
        soDong: `${dong.length} sản phẩm`,
        ghiChu: [
          "Giá cuối do hệ thống tính khi thanh toán.",
          ...(t.chuaCoGia > 0 ? [`${t.chuaCoGia} khoá chưa niêm yết giá, chưa cộng vào tạm tính.`] : []),
        ],
      }}
      hrefThanhToan={hanhDongChinh.href}
      nhanThanhToan={hanhDongChinh.nhan}
      soDongBoQua={boQua}
      onXoa={(id) => xoaKhoiGio(id)}
    />
  );
}

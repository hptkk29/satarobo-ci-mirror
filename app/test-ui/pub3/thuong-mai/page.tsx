import { chanKiem } from "../chan-kiem";
import type { ReactNode } from "react";
import { PubRoot } from "@/components/public/pub-root";
import { PubThemeToggle } from "@/components/public/pub-theme-toggle";
import { LOP_PUB3 } from "@/components/public/v3/nen/goc";
import { ChonHocVien } from "@/components/public/v3/gio-hang/chon-hoc-vien";
import { GioHangView, type DongGioDto, type TomTatDto } from "@/components/public/v3/gio-hang/gio-hang-view";
import { KetQuaThanhToan, ThanhToanChuaMo, ThanhToanChuyenCong, ThanhToanQr, ThanhToanThongTin, type ThanhToanThongTinDto, type TomTatDonDto } from "@/components/public/v3/gio-hang/thanh-toan-view";
import "@/components/public/v3/sections/thuong-mai/pub3-thuong-mai.css";
import "@/app/(public)/pub-design/pub3-token.css";

// /test-ui/pub3/thuong-mai?v=<trạng thái> — trang KIỂM (noindex; production ⇒ 404 như /test-ui/pub3). Dữ liệu GIẢ 100%: tên «Học viên Mẫu», số tiền, QR, tài khoản ngân hàng, mã đơn đều là mẫu.
// Đây là NƠI DUY NHẤT dựng QR / kết quả thanh toán / giảm giá / mã khuyến mãi / phí / học viên: route thật /gio-hang và /thanh-toan không có các thứ này.
// Giỏ: gio-hang | gio-trong | gio-dang-tai | gio-loi | gio-can-xu-ly | gio-km-sai | gio-chua-dang-nhap | gio-chua-co-ma | gio-nhieu-km | gio-dang-tinh-lai | gio-chua-chon-hv | gio-da-so-huu | gio-dang-cap-nhat | gio-dang-nhap-thanh-toan | chon-hoc-vien
// Thanh toán: chua-mo | thong-tin | loi-nhap | hoa-don-cong-ty | vnpay | chuyen-cong | qr | cho | thanh-cong | that-bai | het-han
export const dynamic = "force-dynamic";
export const metadata = { title: "Kiểm thương mại PS-v3 — Sata Robo", robots: { index: false, follow: false } };

const DONG: DongGioDto[] = [
  { id: "mau-1", ten: "Khoá mẫu A · Lập trình Scratch", href: "/khoa-online/mau-1", nhan: "Khoá online · 12 tháng", gia: { hien: "490.000đ", goc: "700.000đ" }, hocVien: { ten: "Học viên Mẫu 1" } },
  { id: "mau-2", ten: "Khoá mẫu B · Robot cho bé", href: "/khoa-online/mau-2", nhan: "Khoá online · 12 tháng", gia: { hien: "490.000đ", goc: null }, hocVien: { ten: "Học viên Mẫu 2" } },
];
const TOM_TAT: TomTatDto = {
  tamTinh: "980.000đ",
  soDong: "2 sản phẩm",
  khuyenMai: [{ ma: "MAU2026 · giảm 15%", moTa: "Mã mẫu, chỉ để kiểm giao diện." }],
  giamGia: { nhan: "Giảm giá MAU2026", phu: "15% trên 2 khoá online", so: "−147.000đ" },
  tong: "833.000đ",
  ghiChu: ["Giá cuối do hệ thống tính khi thanh toán."],
};
const DON: TomTatDonDto = {
  dong: [
    { ten: "Khoá mẫu A · Lập trình Scratch", phu: "Khoá online · Học viên Mẫu 1", so: "416.500đ" },
    { ten: "Khoá mẫu B · Robot cho bé", phu: "Khoá online · Học viên Mẫu 2", so: "416.500đ" },
  ],
  tamTinh: "833.000đ",
  phuTamTinh: "Đã trừ MAU2026 · −147.000đ",
  tong: "833.000đ",
  donVi: "Đơn vị bán: ĐƠN VỊ MẪU · MST 0000000000",
};
const THONG_TIN: ThanhToanThongTinDto = {
  hocVien: [
    { khoa: "Khoá mẫu A", ten: "Học viên Mẫu 1", ma: "HV-0001" },
    { khoa: "Khoá mẫu B", ten: "Học viên Mẫu 2", ma: "HV-0002" },
  ],
  phuongThuc: [
    { id: "qr", ten: "Chuyển khoản QR", phu: "Mã QR ngân hàng (nội dung mẫu)", chon: true },
    { id: "the", ten: "Thẻ ATM, Visa, Mastercard, ví điện tử", phu: "Qua cổng thanh toán", chon: false },
  ],
  hoaDon: { xuatCongTy: false, email: "" },
  tomTat: DON,
  tongNut: "Đặt hàng · 833.000đ",
  ghiChuDongY: "Tôi đồng ý với điều khoản (nội dung mẫu).",
  daDongY: true,
};
const QR = { conLai: "14:32", soTien: "833.000đ", nganHang: "Ngân hàng Mẫu", soTaiKhoan: "0000 0000 0000", chuTaiKhoan: "CÔNG TY MẪU", noiDung: "MAU MAU0000", ghiChu: "Tài khoản và nội dung chuyển khoản là dữ liệu mẫu của trang kiểm.", maDon: "MẪU-0001", tomTat: { ...DON, tong: "833.000đ" } };

export default async function Trang({ searchParams }: { searchParams: Promise<{ v?: string }> }) {
  await chanKiem();
  const v = (await searchParams).v ?? "gio-hang";
  let than: ReactNode;
  switch (v) {
    case "gio-trong": than = <GioHangView trangThai="trong" dong={[]} tomTat={null} hrefThanhToan={null} />; break;
    case "gio-dang-tai": than = <GioHangView trangThai="dang-tai" dong={[]} tomTat={null} hrefThanhToan={null} />; break;
    case "gio-loi": than = <GioHangView trangThai="loi" dong={[]} tomTat={null} hrefThanhToan={null} />; break;
    case "gio-chua-dang-nhap": than = <GioHangView trangThai="chua-dang-nhap" dong={[]} tomTat={null} hrefThanhToan={null} />; break;
    case "gio-can-xu-ly": than = <GioHangView trangThai="co-hang" moTaNgan="2 khoá online" dong={[DONG[0], { ...DONG[1], canXuLy: "Khoá này tạm ngừng bán. Ba mẹ xoá khỏi giỏ để tiếp tục." }]} tomTat={TOM_TAT} hrefThanhToan="/thanh-toan" soDongBoQua={1} onXoa={undefined} />; break;
    case "gio-km-sai": than = <GioHangView trangThai="co-hang" moTaNgan="2 khoá online" dong={DONG} tomTat={{ ...TOM_TAT, khuyenMai: undefined, nhapMa: { giaTri: "SAI2026", loi: "Mã SAI2026 không áp dụng được cho khoá online." }, giamGia: null, tong: "980.000đ" }} hrefThanhToan="/thanh-toan" />; break;
    case "gio-chua-co-ma": than = <GioHangView trangThai="co-hang" moTaNgan="2 khoá online" dong={DONG} tomTat={{ ...TOM_TAT, khuyenMai: undefined, giamGia: null, nhapMa: { giaTri: "" }, tong: "980.000đ" }} hrefThanhToan="/thanh-toan" />; break;
    case "gio-nhieu-km": than = <GioHangView trangThai="co-hang" moTaNgan="2 khoá online" dong={DONG} tomTat={{ ...TOM_TAT, khuyenMai: [{ ma: "MAU2026 · giảm 15%", moTa: "Mã mẫu." }, { ma: "MAU-THEM · giảm thêm", moTa: "Mã mẫu thứ hai." }], giamGia: { nhan: "Giảm giá", phu: "2 chương trình", so: "−197.000đ" }, tong: "783.000đ" }} hrefThanhToan="/thanh-toan" />; break;
    case "gio-dang-tinh-lai": than = <GioHangView trangThai="co-hang" moTaNgan="2 khoá online" dong={DONG} tomTat={{ ...TOM_TAT, dangTinhLai: true }} hrefThanhToan="/thanh-toan" />; break;
    case "gio-chua-chon-hv": than = <GioHangView trangThai="co-hang" moTaNgan="2 khoá online" dong={[{ ...DONG[0], hocVien: null, chonHocVien: { nhan: "Chọn học viên", loi: "Chưa chọn học viên nhận quyền học. Chọn con để tiếp tục thanh toán." } }, DONG[1]]} tomTat={TOM_TAT} hrefThanhToan="/thanh-toan" />; break;
    case "gio-da-so-huu": than = <GioHangView trangThai="co-hang" moTaNgan="2 khoá online" dong={[{ ...DONG[0], canXuLy: "Học viên Mẫu 1 đã có khoá này tới 01/01/2028. Đổi sang con khác hoặc bỏ dòng." }, DONG[1]]} tomTat={TOM_TAT} hrefThanhToan="/thanh-toan" />; break;
    case "gio-dang-cap-nhat": than = <GioHangView trangThai="co-hang" moTaNgan="2 khoá online" dong={[{ ...DONG[0], dangCapNhat: true }, DONG[1]]} tomTat={TOM_TAT} hrefThanhToan="/thanh-toan" />; break;
    case "gio-dang-nhap-thanh-toan": than = <GioHangView trangThai="co-hang" moTaNgan="2 khoá online" dong={DONG} tomTat={TOM_TAT} hrefThanhToan="/login?callbackUrl=%2Fgio-hang" nhanThanhToan="Đăng nhập để thanh toán" />; break;
    case "chon-hoc-vien": than = (<section className="pub-sec pub-tt"><div className="pub-sec-trong"><ChonHocVien tieuDe="Chọn học viên nhận khoá" nhom="hv-mau" nhanDaCo="Đã có" themHoSo={{ nhan: "Thêm hồ sơ con", phu: "Con chưa có trong tài khoản", href: "/portal" }} ds={[{ id: "1", ten: "Học viên Mẫu 1", vietTat: "M1", phu: "Lớp 5 · chưa có khoá này", daChon: true }, { id: "2", ten: "Học viên Mẫu 2", vietTat: "M2", phu: "Lớp 3 · chưa có khoá này" }, { id: "3", ten: "Học viên Mẫu 3", vietTat: "M3", phu: "Lớp 3 · đã có khoá này tới 01/01/2028", daCoKhoa: true }]} /></div></section>); break;
    case "chua-mo": than = <ThanhToanChuaMo hrefTuVan="/lien-he?subject=khoa-online" hrefGio="/gio-hang" />; break;
    case "thong-tin": than = <ThanhToanThongTin d={THONG_TIN} />; break;
    case "loi-nhap": than = <ThanhToanThongTin d={{ ...THONG_TIN, hoaDon: { xuatCongTy: false, email: "email-khong-hop-le" }, daDongY: false, loi: { email: "Email chưa đúng dạng, ví dụ ten@vidu.vn.", dongY: "Ba mẹ cần đồng ý điều khoản để đặt hàng." } }} />; break;
    case "hoa-don-cong-ty": than = <ThanhToanThongTin d={{ ...THONG_TIN, hoaDon: { xuatCongTy: true, email: "ketoan@vidu.vn", tenCongTy: "CÔNG TY MẪU", maSoThue: "0000000000" } }} />; break;
    case "vnpay": than = <ThanhToanThongTin d={{ ...THONG_TIN, phuongThuc: THONG_TIN.phuongThuc.map((p) => ({ ...p, chon: p.id === "the" })) }} />; break;
    case "chuyen-cong": than = <ThanhToanChuyenCong tenCong="cổng thanh toán" soTien="833.000đ" />; break;
    case "qr": than = <ThanhToanQr d={QR} />; break;
    case "cho": than = <KetQuaThanhToan d={{ loai: "cho", tieuDe: "ĐANG CHỜ XÁC NHẬN", moTa: "Hệ thống đang chờ xác nhận giao dịch (nội dung mẫu)." }} />; break;
    case "thanh-cong": than = <KetQuaThanhToan d={{ loai: "thanh-cong", thoiGian: "Đã thanh toán lúc 00:00 · mẫu", tieuDe: "CẢM ƠN BA MẸ! ĐÃ NHẬN 833.000Đ", moTa: "Đã ghi nhận thanh toán (nội dung mẫu).", khoa: [{ ten: "Khoá mẫu A · Lập trình Scratch", hocVien: "Học viên Mẫu 1", han: "01/01/2028" }, { ten: "Khoá mẫu B · Robot cho bé", hocVien: "Học viên Mẫu 2", han: "01/01/2028" }] }} />; break;
    case "that-bai": than = <KetQuaThanhToan d={{ loai: "that-bai", tieuDe: "THANH TOÁN CHƯA THÀNH CÔNG", moTa: "Giao dịch chưa hoàn tất (nội dung mẫu).", lyDo: "Lý do từ cổng thanh toán: giao dịch bị từ chối (mẫu)." }} />; break;
    case "het-han": than = <KetQuaThanhToan d={{ loai: "het-han", tieuDe: "ĐƠN ĐÃ HẾT HẠN", moTa: "Đơn đã hết thời gian thanh toán (nội dung mẫu).", lyDo: null }} />; break;
    default: than = <GioHangView trangThai="co-hang" moTaNgan="2 khoá online" dong={DONG} tomTat={TOM_TAT} hrefThanhToan="/thanh-toan" />;
  }
  return (
    <PubRoot>
      <div style={{ display: "flex", justifyContent: "flex-end", padding: 8 }}>
        <PubThemeToggle />
      </div>
      <div className={LOP_PUB3}>
        <div data-pub3-khoi="pub.thuong-mai.kiem">{than}</div>
      </div>
    </PubRoot>
  );
}

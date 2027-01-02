// lib/finance/hoa-don/phieu-thu-data.ts — dựng DỮ LIỆU một tờ phiếu thu. THUẦN.
//
// MỘT công thức cho CẢ HAI bản: bản chính thức (`payments/[id]/phieu-thu`, có số RCP) và bản CHỜ XÁC
// NHẬN (`payments/hoa-don/phieu-cho`, `maPhieu = null`). Kế toán làm hoá đơn ở MISA theo bản chờ;
// hai công thức thì tờ chính thức in ra sau có thể lệch tờ kế toán đã dựa vào — đúng lớp lỗi của
// sự cố nội dung CK trên QR (24/09: hai công thức cho cùng một chuỗi).

import type { PhieuThuPdfData } from "@/lib/pdf/phieu-thu";
import { thueChoLoaiDon, type CauHinhHoaDon, type PhapNhan } from "./phap-nhan";
import { nguoiMuaChoDon, type DonChoHoaDon } from "./nguoi-mua";
import { soTienBangChu } from "./so-tien-bang-chu";
import { tinhDongHoaDon, tongHoaDon } from "./tinh-hoa-don";
import { donCanGhiDanh } from "@/lib/finance/can-ghi-danh";
import { chiaSoTienTheoDong, tenDongHocPhi, type DongKhoa } from "./ten-dong-hoc-phi";

/**
 * Phiếu đã DẤU ngày dùng để chọn mức thuế (`ngayTinhThue`, yyyy-mm-dd lịch VN). Đường phát hành đối chiếu dấu này với ngày hoá đơn sẽ in
 * (`dungPhieuPhatHanh`) — lệch ⇒ NÉM, không gửi một tờ tính thuế theo ngày khác ngày nó mang.
 */
export type PhieuThuDaTinhThue = PhieuThuPdfData & { ngayTinhThue: string };

/** Dòng ĐƠN mà khoản này thu cho — chỉ các cột tờ phiếu cần. */
export type DongDonPhieuThu = {
  itemName: string;
  /** `OrderItemType` — quyết ĐƠN VỊ TÍNH (schema không có cột đơn vị). */
  type: string;
  quantity: number;
  /** Tạm tính của dòng (trước giảm) — xem `OrderItem.totalPrice`. */
  totalPrice: number;
  discountAmount: number;
  /** `OrderItem.metadata` (courseId · soBuoi) — chỉ `suyKhoaDong` đọc; thiếu = không biết. */
  metadata?: unknown;
  /** Học viên CỦA dòng (`OrderItem.student`) — tên con trên dòng hoá đơn của đơn nhiều con. */
  student?: { name: string } | null;
};

/**
 * Đơn vị tính theo LOẠI DÒNG — `OrderItem` không có cột đơn vị, nên suy từ `type`:
 *   · `PRODUCT` (bộ kit / thiết bị) ⇒ "Bộ";
 *   · `EXAM_REGISTRATION` (lệ phí thi) ⇒ "Lần";
 *   · `ONLINE_COURSE` (khoá học online mua trên satarobo.vn, 13/12/2026) ⇒ "Khoá" — một khoá, như dòng học phí khoá offline;
 *   · loại khác ⇒ "Lần" (một lần thu).
 * Thêm loại dòng mới cần đơn vị riêng thì thêm ở ĐÂY — một chỗ cho cả tờ chờ lẫn tờ chính thức.
 */
export function donViTinhTheoDong(type: string): string {
  if (type === "PRODUCT") return "Bộ";
  if (type === "ONLINE_COURSE") return "Khoá";
  return "Lần";
}

/**
 * Tên + đơn vị + số lượng của dòng phiếu thu cho khoản của đơn KIT / THI (29/09/2026).
 *
 * Luật:
 *   · ĐÚNG MỘT dòng đơn ⇒ tên = `itemName` ("Bộ kit Sata 4", "Lệ phí thi RoboSim"), đơn vị theo loại
 *     dòng; số lượng = `quantity` CHỈ KHI khoản thu ĐÚNG thành tiền của dòng (trọn dòng) — thu một phần
 *     (đặt cọc / trả góp) thì số lượng 1, vì "2 Bộ" trên một tờ thu nửa tiền là nói sai;
 *   · NHIỀU dòng (khoản không gắn dòng nào, đơn nhiều món) ⇒ nối tên các dòng, đơn vị "Lần", số lượng 1;
 *   · KHÔNG dòng nào (dữ liệu cũ) ⇒ nhãn theo LOẠI ĐƠN: "Bộ kit" / "Lệ phí thi".
 */
export function dongPhieuThuKitThi(
  loaiDon: string,
  dongDon: readonly DongDonPhieuThu[],
  soTien: number,
): { ten: string; donViTinh: string; soLuong: number } {
  if (dongDon.length === 1) {
    const d = dongDon[0]!;
    const tronDong = d.quantity > 1 && soTien === d.totalPrice - d.discountAmount;
    return { ten: d.itemName.trim() || "Bộ kit", donViTinh: donViTinhTheoDong(d.type), soLuong: tronDong ? d.quantity : 1 };
  }
  if (dongDon.length > 1) {
    return { ten: dongDon.map((d) => d.itemName.trim()).filter(Boolean).join(", "), donViTinh: "Lần", soLuong: 1 };
  }
  if (loaiDon === "EXAM") return { ten: "Lệ phí thi", donViTinh: "Lần", soLuong: 1 };
  if (loaiDon === "ONLINE_COURSE") return { ten: "Khoá học online", donViTinh: "Khoá", soLuong: 1 };
  return { ten: "Bộ kit", donViTinh: "Bộ", soLuong: 1 };
}

export function dungPhieuThuData(input: {
  /** `null` ⇒ bản CHỜ XÁC NHẬN (dấu nền, ô số trống). */
  maPhieu: string | null;
  /** dd/mm/yyyy — chỉ để IN. KHÔNG dùng để chọn mức thuế (bản chờ: đây là ngày THU, không phải ngày hoá đơn). */
  ngayLap: string;
  /**
   * Ngày LẬP HOÁ ĐƠN mà tờ này tính thuế theo (yyyy-mm-dd, lịch VN). BẮT BUỘC, không mặc định (luật 7): mức thuế đổi theo ngày (8% → 10% từ
   * 01/01/2027) nên mỗi người gọi phải tự nói ngày nào — phát hành/nháp/xem trước/phiếu chờ: ngày hoá đơn sẽ mang; phiếu thu đã phát hành: ngày lập phiếu.
   */
  ngayHoaDon: string;
  phapNhan: PhapNhan;
  cauHinh: CauHinhHoaDon;
  don: DonChoHoaDon & { code: string | null; type: string | null };
  /** Số tiền của khoản — bản chờ truyền số RÒNG (`soTienRong`). */
  soTien: number;
  /** Nhãn hình thức đã tra từ danh mục; rỗng thì PDF tự rơi về bảng nhãn dự phòng. */
  hinhThucThanhToan: string;
  tenKhoa: string | null;
  tenHocVien: string | null;
  tenLop: string | null;
  nguoiThu: string | null;
  /**
   * Dòng ĐƠN khoản này thu cho: dòng khoản đã gắn (`Payment.orderItem`), không có thì MỌI dòng của đơn.
   * Chỉ đơn KIT / THI đọc (tên dòng + đơn vị); đơn COURSE vẫn in "Khoá học … / Học phí". BẮT BUỘC (luật 7).
   */
  dongDon: readonly DongDonPhieuThu[];
  /**
   * Các dòng khoá của khoản (`suyCacDongKhoa`; `null` = không suy được). BẮT BUỘC (luật 7): có giá trị ⇒ MỖI dòng khoá học một dòng hoá đơn
   * «Học phí khoá {y} ({x} buổi) của {học viên của dòng}», đơn vị «Khoá», số tiền chia theo phần tiền từng dòng (chủ dự án 08/11/2026); `null` ⇒ cách ghi cũ.
   */
  cacDongKhoa: readonly DongKhoa[] | null;
}): PhieuThuDaTinhThue {
  const { thueSuat, kieuGia } = thueChoLoaiDon(input.don.type ?? "TAT_CA", input.cauHinh, input.ngayHoaDon);
  // Đơn KIT / THI (không có ghi danh — `can-ghi-danh.ts`) ⇒ tên dòng lấy từ DÒNG ĐƠN; trước bản này
  // tờ của đơn kit in "Học phí".
  const kitThi = input.don.type != null && !donCanGhiDanh(input.don.type);
  // Người mua: MỘT lần, dùng cho cả khối người mua lẫn chữ trên dòng hàng. Người mua là CON (kế toán 17/11/2026) thì dòng hàng KHÔNG ghi tên bé nữa («Học phí khoá Sata4 (48 buổi)»,
  // không «của …») — tên bé đã đứng ở ô người mua. Người mua là ba/mẹ ⇒ như cũ.
  const nguoiMua = nguoiMuaChoDon(input.don);
  const nguoiMuaLaCon = nguoiMua.theoCon !== null;
  const hv = !nguoiMuaLaCon && input.tenHocVien ? `HV ${input.tenHocVien}` : null;
  // Chia số khoản thu cho các dòng khoá theo phần tiền của từng dòng; không chia được (tổng trọng số 0) ⇒ cách ghi cũ.
  const soTienTheoDong = !kitThi && input.cacDongKhoa ? chiaSoTienTheoDong(input.soTien, input.cacDongKhoa.map((k) => k.thanhTienDong)) : null;
  const cacDongKhoa = soTienTheoDong ? input.cacDongKhoa : null;
  const noiDung = kitThi
    ? (() => {
        const k = dongPhieuThuKitThi(input.don.type!, input.dongDon, input.soTien);
        return { ...k, ten: [k.ten, hv].filter(Boolean).join(" — ") };
      })()
    : cacDongKhoa
      ? null
      : {
        // Nội dung thu viết như mẫu VIN: "Khoá học <khoá> — HV <tên bé>".
        ten:
          [input.tenKhoa ? `Khoá học ${input.tenKhoa}` : "Học phí", hv].filter(Boolean).join(" — ") +
          (input.tenLop ? ` (lớp ${input.tenLop})` : ""),
        donViTinh: input.tenKhoa ? "Khoá" : "Lần",
        soLuong: 1,
      };
  const dong = cacDongKhoa
    ? cacDongKhoa.map((k, i) =>
        tinhDongHoaDon({
          // Một dòng khoá duy nhất mà chưa gắn học viên thì dùng tên học viên của khoản (cùng chuỗi ưu tiên với tờ cũ).
          ten: tenDongHocPhi(k, k.tenHocVien ?? (cacDongKhoa.length === 1 ? input.tenHocVien : null), nguoiMuaLaCon),
          donViTinh: "Khoá",
          soLuong: 1,
          soTien: soTienTheoDong![i]!,
          thueSuat,
          kieuGia,
        }),
      )
    : [
        tinhDongHoaDon({
          ...noiDung!,
          soTien: input.soTien,
          thueSuat,
          kieuGia,
        }),
      ];
  const tong = tongHoaDon(dong);
  return {
    maPhieu: input.maPhieu,
    ngayLap: input.ngayLap,
    phapNhan: input.phapNhan,
    nguoiMua,
    hinhThucThanhToan: input.hinhThucThanhToan,
    dong,
    tong,
    soTienBangChu: soTienBangChu(tong.congTienThanhToan),
    maDon: input.don.code,
    nguoiThu: input.nguoiThu,
    ngayTinhThue: input.ngayHoaDon,
  };
}

/**
 * Tên học viên in trên tờ của MỘT khoản — ghi danh → con trên đơn → học viên của đơn.
 *
 * Đơn hai con: `Order.student` chỉ là MỘT bé, nên in theo nó là tờ của bé thứ hai mang tên bé thứ
 * nhất. Bản chính thức và bản chờ cùng gọi hàm này — một chuỗi ưu tiên, không phải hai.
 */
export function tenHocVienChoKhoan(
  khoan: {
    enrollment: { student: { name: string } | null } | null;
    orderItem: { student: { name: string } | null } | null;
  },
  hocVienCuaDon: { name: string } | null | undefined,
): string | null {
  return khoan.enrollment?.student?.name ?? khoan.orderItem?.student?.name ?? hocVienCuaDon?.name ?? null;
}

/**
 * Dòng đơn của MỘT khoản — dòng khoản đã gắn (`Payment.orderItem`), không gắn thì mọi dòng của đơn.
 * Bản chính thức và bản chờ cùng gọi hàm này (luật như `tenHocVienChoKhoan`: một chuỗi ưu tiên, không hai).
 */
export function dongDonCuaKhoan(
  khoan: { orderItem: DongDonPhieuThu | null },
  dongCuaDon: readonly DongDonPhieuThu[] | null | undefined,
): readonly DongDonPhieuThu[] {
  return khoan.orderItem ? [khoan.orderItem] : (dongCuaDon ?? []);
}

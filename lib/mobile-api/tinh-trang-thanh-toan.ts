/**
 * M8 (Owner 28/11/2026, màn PL-TT-Loi) — TÌNH TRẠNG GIAO DỊCH của MỘT đơn Online, HÀM THUẦN: chỉ suy từ sự kiện ĐÃ GHI trong hệ thống.
 *
 *  · `RECONCILIATION_REQUIRED` — có tiền/giao nhận bất thường cần nhân viên xử lý (xem `NGUON_DOI_SOAT`). Ưu tiên cao nhất.
 *  · `EXPIRED_INSTRUCTION`     — đơn có hàng: HẠN GIỮ HÀNG của đơn đã qua và CHƯA nhận đồng nào. Đơn chỉ có khoá học KHÔNG có hạn nào ⇒ không bao giờ ra trạng thái này.
 *  · `PENDING`                 — còn phải thu, chưa có sự kiện nào ở trên. «Chưa trả» KHÔNG phải «thất bại».
 *  · `FAILED`                  — KHÔNG BAO GIỜ được phát ra: đơn Online thu bằng chuyển khoản, hệ thống chỉ ghi tiền ĐÃ VỀ; chưa có cổng thanh toán nào
 *                                báo một lần trả bị từ chối/huỷ (cổng chưa chốt — `STORE_PAYMENT_BLOCKED`). Giữ trong hợp đồng và nói rõ ở `khongSuyDuoc`.
 *  · `null`                    — không có gì để báo (đã thu đủ và không bất thường, hoặc đơn đã huỷ mà không giữ đồng nào).
 *
 * CHỈ để hiển thị. Không đường nào ở đây hoàn tiền, cấp/thu quyền hay đổi đơn.
 */
export const MA_TINH_TRANG_GIAO_DICH = ["PENDING", "FAILED", "EXPIRED_INSTRUCTION", "RECONCILIATION_REQUIRED"] as const;
export type MaTinhTrangGiaoDich = (typeof MA_TINH_TRANG_GIAO_DICH)[number];

export const NGUON_DOI_SOAT = [
  /** Một dòng khoá đã bị từ chối cấp quyền / đang chờ nhân viên (`OrderOnlineGrant` REJECTED · NEEDS_REVIEW). */
  "CAP_QUYEN_CAN_NHAN_VIEN",
  /** Đơn đã huỷ nhưng hệ thống đang giữ tiền: đã ghi sổ vào đơn, HOẶC tiền về mang mã đơn còn nằm ở hàng chờ đối soát (chưa có `Payment`). */
  "DON_HUY_CON_TIEN",
  /** Tiền đang giữ nhiều hơn tổng đơn. */
  "THU_VUOT_TONG_DON",
  /** Giao dịch ngân hàng đã rót một phần vào đơn nhưng còn ở hàng chờ đối soát (`BankTransaction` UNMATCHED). */
  "GIAO_DICH_CHUA_KHOP_HET",
  /** Học cụ của đơn đang chờ nhân viên xử lý (vd tiền tới sau khi hết hạn giữ hàng và hết hàng). */
  "HOC_CU_CAN_NHAN_VIEN",
] as const;
export type NguonDoiSoat = (typeof NGUON_DOI_SOAT)[number];

export type BangChungGiaoDich = {
  daHuy: boolean;
  tongTien: number;
  /** Tổng các khoản DƯƠNG đã ghi nhận (chưa trừ hoàn). */
  daThuGop: number;
  /** Tiền đang giữ (đã trừ hoàn). */
  daThuRong: number;
  /** Đơn ĐÃ HUỶ: số tiền về mang mã đơn còn chờ đối soát (`docTienChoDoiSoatCuaDonOnlineDaHuy` — cùng con số hàng đợi nhân viên dùng). Đơn khác ⇒ 0. */
  tienChoDoiSoatDonHuy: number;
  coDongCapQuyenCanNhanVien: boolean;
  soGiaoDichChuaKhopHet: number;
  coHocCuCanNhanVien: boolean;
  /** Hạn giữ hàng đã ghi của đơn (null = đơn không giữ hàng) và đã qua chưa. */
  giuHang: { hetHan: boolean; hanGiuLuc: Date } | null;
};

export type TinhTrangGiaoDichDto = {
  ma: MaTinhTrangGiaoDich | null;
  /** Sự kiện đã ghi làm căn cứ cho `ma`. */
  nguon: Array<NguonDoiSoat | "CON_PHAI_THU" | "GIU_HANG_HET_HAN">;
  /** Chỉ khi `EXPIRED_INSTRUCTION`. */
  hetHanLuc: string | null;
  /** Trạng thái hợp đồng mà dữ liệu hôm nay KHÔNG thể kết luận — app không tự suy bằng đồng hồ hay chuyển hướng. */
  khongSuyDuoc: Array<{ ma: "FAILED"; lyDo: "CHUA_CO_NGUON_SU_KIEN_THAT_BAI" }>;
};

export function suyTinhTrangGiaoDich(b: BangChungGiaoDich): TinhTrangGiaoDichDto {
  const khongSuyDuoc: TinhTrangGiaoDichDto["khongSuyDuoc"] = [{ ma: "FAILED", lyDo: "CHUA_CO_NGUON_SU_KIEN_THAT_BAI" }];
  const ra = (ma: MaTinhTrangGiaoDich | null, nguon: TinhTrangGiaoDichDto["nguon"] = [], hetHanLuc: Date | null = null): TinhTrangGiaoDichDto => ({ ma, nguon, hetHanLuc: hetHanLuc?.toISOString() ?? null, khongSuyDuoc });

  const doiSoat: NguonDoiSoat[] = [];
  if (b.coDongCapQuyenCanNhanVien) doiSoat.push("CAP_QUYEN_CAN_NHAN_VIEN");
  if (b.daHuy && (b.daThuRong > 0 || b.tienChoDoiSoatDonHuy > 0)) doiSoat.push("DON_HUY_CON_TIEN");
  if (!b.daHuy && b.daThuRong > b.tongTien) doiSoat.push("THU_VUOT_TONG_DON");
  if (b.soGiaoDichChuaKhopHet > 0) doiSoat.push("GIAO_DICH_CHUA_KHOP_HET");
  if (b.coHocCuCanNhanVien) doiSoat.push("HOC_CU_CAN_NHAN_VIEN");
  if (doiSoat.length > 0) return ra("RECONCILIATION_REQUIRED", doiSoat);

  // «Đã thu đủ» tính theo tiền GỘP: đơn đã hoàn không lùi về «còn phải thu».
  if (b.daHuy || b.daThuGop >= b.tongTien) return ra(null);
  if (b.giuHang?.hetHan && b.daThuGop <= 0) return ra("EXPIRED_INSTRUCTION", ["GIU_HANG_HET_HAN"], b.giuHang.hanGiuLuc);
  return ra("PENDING", ["CON_PHAI_THU"]);
}

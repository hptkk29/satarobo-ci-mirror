/**
 * KHÔI PHỤC MẬT KHẨU TẠI QUẦY (16/12/2026) — LÕI THUẦN: tài khoản nào được cấp mã khôi phục, nhân viên đã khai đủ xác minh chưa.
 *
 * Bối cảnh (UAT 16/12 trên TEST): phụ huynh ĐÃ kích hoạt mà Zalo không gửi được thì mất hẳn đường vào — mã đặt lại chỉ đi Zalo hoặc email
 * ĐÃ XÁC MINH trên tài khoản, mà tài khoản mua khoá online để trống email; «Cấp mã tại quầy» cũ chỉ nhận tài khoản CHƯA kích hoạt.
 *
 * Luật Owner chốt 16/12 («không cho phép cấp mật khẩu mới hoặc token chỉ dựa trên SĐT hay email hoá đơn»):
 *  · nhân viên KHÔNG đặt/đọc mật khẩu — chỉ phát MÃ khôi phục dùng một lần, ngắn hạn; phụ huynh tự đặt mật khẩu ở `/quen-mat-khau`;
 *  · bắt buộc khai CÁCH xác minh danh tính + lý do; ghi AuditLog (không ghi mã, không ghi SĐT);
 *  · mã cũ chết khi cấp lại hoặc khi đặt lại xong.
 *
 * Phạm vi cố ý HẸP (fail-closed):
 *  · CHỈ tài khoản thuần phụ huynh (vai chính PARENT, không vai nào khác, không gắn hồ sơ nhân sự) — nhân viên quầy không được
 *    chiếm tài khoản nhân viên khác bằng đường này;
 *  · CHỈ tài khoản ĐANG hoạt động (chưa kích hoạt ⇒ dùng «Cấp mã kích hoạt tại quầy» sẵn có);
 *  · tài khoản do luồng gia đình (FA) cấp mà SĐT CHƯA xác minh ⇒ TỪ CHỐI: ở đó chỉ Zalo tới đúng số mới là bằng chứng chủ số
 *    (W4 F6); mã tại quầy không được trở thành đường tiếp quản thứ hai. Owner quyết riêng nếu muốn mở.
 */

/**
 * Cách nhân viên đã xác minh người đứng trước mặt / đầu dây là chủ tài khoản. Owner DUYỆT 17/12/2026 (DECISION-REGISTRY «Khôi phục
 * mật khẩu tại quầy»): đúng hai phương thức A/B dưới đây, kèm điều kiện ở `DIEU_KIEN_XAC_MINH`. Thêm/bớt phương thức = quyết định Owner.
 */
export const PHUONG_THUC_XAC_MINH = {
  GIAY_TO_TAI_QUAY: "A — Phụ huynh có mặt tại quầy, đối chiếu giấy tờ tuỳ thân với hồ sơ phụ huynh",
  GOI_LAI_SDT_DANG_KY: "B — Nhân viên chủ động GỌI LẠI số điện thoại đã lưu trong hệ thống và đối chiếu thêm thông tin hồ sơ/đơn hàng",
} as const;
export type PhuongThucXacMinh = keyof typeof PHUONG_THUC_XAC_MINH;

/** Điều kiện Owner đặt cho từng phương thức — nhân viên phải xác nhận đã làm đủ (máy chủ đòi `daXacNhanDieuKien === true`). */
export const DIEU_KIEN_XAC_MINH: Record<PhuongThucXacMinh, readonly string[]> = {
  GIAY_TO_TAI_QUAY: [
    "Giấy tờ tuỳ thân khớp họ tên phụ huynh trên hồ sơ.",
    "Không chụp, không lưu ảnh giấy tờ; không ghi số định danh vào lý do.",
  ],
  GOI_LAI_SDT_DANG_KY: [
    "Tôi tự gọi đi số đã lưu trong hệ thống — không dùng số người yêu cầu vừa cung cấp hay số gọi đến.",
    "Đã đối chiếu thêm thông tin hồ sơ/đơn hàng (vd tên và năm sinh của con, khoá đã mua) — không chỉ dựa vào SĐT hay email hoá đơn.",
    "Chỉ đọc mã SAU khi người nghe trả lời khớp. Thông tin mâu thuẫn hoặc nghi bị chiếm SIM ⇒ KHÔNG cấp, mời phụ huynh đến quầy (cách A).",
  ],
};
export function laPhuongThucXacMinh(x: unknown): x is PhuongThucXacMinh {
  return typeof x === "string" && Object.prototype.hasOwnProperty.call(PHUONG_THUC_XAC_MINH, x);
}

export const LY_DO_TOI_THIEU = 10;

export type TaiKhoanXet = {
  accountStatus: string;
  isActive: boolean;
  deletedAt: Date | null;
  /** Vai chính. */
  role: string;
  /** Mọi vai người này giữ. */
  roles: readonly string[];
  /** Có gắn hồ sơ nhân sự (`User.employeeId`). */
  coHoSoNhanSu: boolean;
  /** Có dòng phân vai tổ chức (`UserOrgRole`) KHÁC vai phụ huynh. */
  coVaiToChucKhac: boolean;
  phone: string | null;
  /** Tài khoản do luồng gia đình (FA) cấp mà SĐT CHƯA xác minh (`tkFaChuaXacMinhSdtTheoIdHeThong`; lỗi khi kiểm ⇒ true). */
  faSdtChuaXacMinh: boolean;
};

export type LyDoKhongCap = "KHONG_HOAT_DONG" | "CHUA_KICH_HOAT" | "KHONG_PHAI_PHU_HUYNH" | "KHONG_CO_SDT" | "FA_SDT_CHUA_XAC_MINH";

export const CAU_LY_DO_KHONG_CAP: Record<LyDoKhongCap, string> = {
  KHONG_HOAT_DONG: "Tài khoản đã khoá hoặc đã xoá — không cấp mã khôi phục.",
  CHUA_KICH_HOAT: "Tài khoản chưa kích hoạt — dùng «Cấp mã tại quầy» (mã kích hoạt) thay vì mã khôi phục.",
  KHONG_PHAI_PHU_HUYNH: "Chỉ cấp cho tài khoản phụ huynh thuần. Tài khoản này có vai trò nhân viên — liên hệ Quản trị hệ thống.",
  KHONG_CO_SDT: "Tài khoản không có số điện thoại đăng nhập — không cấp mã khôi phục tại quầy.",
  FA_SDT_CHUA_XAC_MINH:
    "Tài khoản gia đình có số điện thoại CHƯA xác minh — chỉ chủ số lấy lại được qua mã Zalo. Báo Quản trị hệ thống, không cấp mã tại quầy.",
};

/** `null` = được cấp. Thứ tự kiểm cố định để câu trả lời ổn định. */
export function lyDoKhongCapMaKhoiPhuc(tk: TaiKhoanXet): LyDoKhongCap | null {
  if (tk.deletedAt || !tk.isActive) return "KHONG_HOAT_DONG";
  if (tk.accountStatus === "PENDING_ACTIVATION") return "CHUA_KICH_HOAT";
  if (tk.accountStatus !== "ACTIVE") return "KHONG_HOAT_DONG";
  const vaiKhac = tk.role !== "PARENT" || tk.roles.some((r) => r !== "PARENT");
  if (vaiKhac || tk.coHoSoNhanSu || tk.coVaiToChucKhac) return "KHONG_PHAI_PHU_HUYNH";
  if (!tk.phone) return "KHONG_CO_SDT";
  if (tk.faSdtChuaXacMinh) return "FA_SDT_CHUA_XAC_MINH";
  return null;
}

/** Kiểm phần nhân viên khai. `null` = hợp lệ. */
export function loiKhaiXacMinh(input: { phuongThuc: unknown; lyDo: unknown; daXacNhanDieuKien: unknown }): string | null {
  if (!laPhuongThucXacMinh(input.phuongThuc)) return "Chọn cách đã xác minh danh tính phụ huynh.";
  if (input.daXacNhanDieuKien !== true) return "Xác nhận đã làm đủ các điều kiện của cách xác minh đã chọn.";
  const lyDo = typeof input.lyDo === "string" ? input.lyDo.trim() : "";
  if (lyDo.length < LY_DO_TOI_THIEU) return `Nhập lý do (tối thiểu ${LY_DO_TOI_THIEU} ký tự) — bắt buộc để đối soát.`;
  return null;
}

/** Nhãn kênh của một mã OTP — cho câu trong nhật ký đặt lại/kích hoạt. Theo KÊNH THẬT của mã, không theo loại định danh. */
export function nhanKenhMa(channel: string | null | undefined, laSdt: boolean): string {
  if (channel === "OFFLINE") return "mã nhân viên cấp tại quầy";
  if (channel === "ZALO") return "OTP Zalo (SĐT)";
  if (channel === "EMAIL") return laSdt ? "OTP email dự phòng" : "OTP email";
  return laSdt ? "OTP (SĐT)" : "OTP email";
}

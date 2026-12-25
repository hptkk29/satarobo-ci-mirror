/**
 * Linh vật cột trái của các màn tài khoản V3 — MỖI màn một tư thế như Figma Tài khoản V2 (Owner 24/12 «trong figma là ảnh linh vật»).
 * Màn đăng nhập GIỮ khoá cũ `xac-thuc/cot-anh/robot` (đo PROD 24/12: chưa ai thay ảnh ở vị trí này) để không mồ côi khoá; các màn khác khoá riêng.
 * Trước 24/12 mọi màn dùng chung ảnh mô hình «Khủng long» (a666ac3e…) — không phải linh vật.
 */
export const MA_XAC_THUC_ROBOT = "3949a293d4582d0eddb427353df963b6"; // vẫy tay — Figma 366:101877
export const VT_XAC_THUC_ROBOT = "xac-thuc/cot-anh/robot";
export const LINH_VAT_XAC_THUC = {
  dangNhap: { ma: MA_XAC_THUC_ROBOT, vt: VT_XAC_THUC_ROBOT },
  dangKy: { ma: "5643a7bd234de6b9ba382c3b5cc7ecb2", vt: "xac-thuc/cot-anh/dang-ky" }, // ôm hộp quà — 366:102209
  kichHoat: { ma: "421353c3d32b3816b449e4ca1645ce9e", vt: "xac-thuc/cot-anh/kich-hoat" }, // giơ ngón cái — 366:102578
  quenMatKhau: { ma: "991e453f3289e4a49089e7b8152020b7", vt: "xac-thuc/cot-anh/quen-mat-khau" }, // đọc sách — 366:102937
  doiMatKhau: { ma: "48768b005df92d5fbc91c660a0719c46", vt: "xac-thuc/cot-anh/doi-mat-khau" }, // chỉ tay — 385:102600
} as const satisfies Record<string, { ma: string; vt: string }>;

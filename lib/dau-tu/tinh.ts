/** 34 tỉnh thành hiện hành (gói `vietnam-address-data`) + quy đổi tên 63 tỉnh cũ (hồ sơ nhượng quyền lưu tên cũ). Chỉ dùng ở máy chủ. */
import { provinces } from "vietnam-address-data";
import { boDau } from "./thuan";

export const TINH_THANH: readonly { ma: string; ten: string }[] = provinces.map((p) => ({ ma: p.id, ten: p.name.replace(/^(Tp\.?|Thành phố|Tỉnh)\s+/i, "") }));

export function tenTinhTheoMa(ma: string): string | null {
  return TINH_THANH.find((t) => t.ma === ma)?.ten ?? null;
}

/** Tên cũ (trước 01/07/2025) → tên đơn vị mới. */
const CU_SANG_MOI: Record<string, string> = {
  "Hải Dương": "Hải Phòng", "Hà Nam": "Ninh Bình", "Nam Định": "Ninh Bình", "Thái Bình": "Hưng Yên", "Hà Giang": "Tuyên Quang",
  "Yên Bái": "Lào Cai", "Bắc Kạn": "Thái Nguyên", "Vĩnh Phúc": "Phú Thọ", "Hòa Bình": "Phú Thọ", "Bắc Giang": "Bắc Ninh",
  "Quảng Bình": "Quảng Trị", "Quảng Nam": "Đà Nẵng", "Kon Tum": "Quảng Ngãi", "Bình Định": "Gia Lai", "Phú Yên": "Đắk Lắk",
  "Ninh Thuận": "Khánh Hòa", "Đắk Nông": "Lâm Đồng", "Bình Thuận": "Lâm Đồng", "Bình Phước": "Đồng Nai", "Bình Dương": "Hồ Chí Minh",
  "Bà Rịa - Vũng Tàu": "Hồ Chí Minh", "Bà Rịa – Vũng Tàu": "Hồ Chí Minh", "Long An": "Tây Ninh", "Tiền Giang": "Đồng Tháp",
  "Bến Tre": "Vĩnh Long", "Trà Vinh": "Vĩnh Long", "Hậu Giang": "Cần Thơ", "Sóc Trăng": "Cần Thơ", "Kiên Giang": "An Giang",
  "Bạc Liêu": "Cà Mau", "Thừa Thiên Huế": "Huế", "Thừa Thiên - Huế": "Huế",
};

/** Khoá so tên: bỏ dấu, bỏ tiền tố «Thành phố / Tỉnh / TP». */
function khoa(ten: string): string {
  return boDau(ten).replace(/^(thanh pho|tinh|tp\.?)\s+/, "").replace(/[-–.]/g, " ").replace(/\s+/g, " ").trim();
}
const THEO_KHOA = new Map<string, string>([
  ...TINH_THANH.map((t) => [khoa(t.ten), t.ma] as const),
  ...Object.entries(CU_SANG_MOI).flatMap(([cu, moi]) => {
    const ma = TINH_THANH.find((t) => khoa(t.ten) === khoa(moi))?.ma;
    return ma ? [[khoa(cu), ma] as const] : [];
  }),
]);
THEO_KHOA.set("tp hcm", THEO_KHOA.get("ho chi minh") ?? "");
THEO_KHOA.set("hcm", THEO_KHOA.get("ho chi minh") ?? "");

/** Mã tỉnh mới của một tên bất kỳ (mới hoặc cũ); không nhận ra ⇒ null. */
export function maTinhTuTen(ten: string | null | undefined): string | null {
  return ten ? THEO_KHOA.get(khoa(ten)) || null : null;
}

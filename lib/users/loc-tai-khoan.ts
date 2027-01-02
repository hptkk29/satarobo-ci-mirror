// Lọc danh sách tài khoản (màn /users và /students/tai-khoan). Hàm THUẦN, dùng được cả server lẫn client.
import { khopBatKy } from "@/lib/ui/tim-kiem";
import { phoneSearchTerm } from "@/lib/phone";

/** Khớp theo SĐT (gõ `0905…`, `84905…`, `905…` hay có dấu cách đều ra) hoặc theo chữ (không cần dấu). */
export function khopTaiKhoan(
  tk: { phone: string | null; chu: (string | null | undefined)[] },
  tuKhoa: string,
): boolean {
  const q = tuKhoa.trim();
  if (!q) return true;
  const so = phoneSearchTerm(q);
  if (so && tk.phone?.includes(so)) return true;
  return khopBatKy([...tk.chu, tk.phone], q);
}

export const TRANG_THAI_TK = [
  { value: "hoat-dong", label: "Đang hoạt động" },
  { value: "cho-kich-hoat", label: "Chờ kích hoạt" },
  { value: "da-khoa", label: "Đã khoá" },
] as const;
export type TrangThaiTk = (typeof TRANG_THAI_TK)[number]["value"];

export function trangThaiTaiKhoan(u: { isActive: boolean; accountStatus: string }): TrangThaiTk {
  // Chờ kích hoạt xét TRƯỚC: tài khoản phụ huynh mới tạo có thể đang isActive=false.
  if (u.accountStatus === "PENDING_ACTIVATION") return "cho-kich-hoat";
  return u.isActive && u.accountStatus !== "DISABLED" ? "hoat-dong" : "da-khoa";
}

/** Đặt lại mật khẩu xong thì về đâu. Chỉ nhận giá trị trong bảng này, không nhận đường dẫn từ URL. */
export function duongVeSauDatLai(ve: string | undefined, phone: string | null): string {
  if (ve !== "phu-huynh") return "/users";
  const p = new URLSearchParams({ status: "all" });
  if (phone) p.set("q", phone);
  return `/students/tai-khoan?${p}`;
}

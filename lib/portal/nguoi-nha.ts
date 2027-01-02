/**
 * NGƯỜI NHÀ DÙNG CHUNG giữa DISC, Sức khỏe và Tủ sách (Owner 28/12/2026) — phần thuần, dùng được ở trình duyệt.
 *
 * Danh sách chung = thành viên Sổ gia đình DISC + học viên của tài khoản, máy chủ đọc ở `nguoi-nha-may-chu.ts`. Chỉ gồm tên gọi, vai, năm/ngày sinh, lớp.
 * 🔴 KHÔNG có dữ liệu sức khỏe ở đây: giới tính, số đo, thai kỳ, bệnh nền, câu trả lời khảo sát nằm riêng theo lựa chọn lưu của Sức khỏe.
 *  - DISC → Sức khỏe: phụ huynh bấm chọn một người thì form được điền sẵn; chỉ khi bấm lưu mới có gì được ghi.
 *  - Sức khỏe → DISC: phụ huynh bấm «Thêm vào Sổ gia đình»; tên gọi, vai, năm sinh đi qua sessionStorage của tab này rồi điền sẵn form DISC, không gọi mạng.
 * Không tự gộp hai người trùng tên.
 */
import { VAI_GIA_DINH, type VaiGiaDinh } from "@/lib/disc/so-gia-dinh/vai";

export type NguoiNha = {
  ten: string;
  vai: VaiGiaDinh;
  namSinh: number | null;
  /** «YYYY-MM-DD» — chỉ có với học viên đã khai ngày sinh. */
  ngaySinh: string | null;
  /** Lớp 1–12. */
  lop: number | null;
};

const VAI_SANG_CONG: Readonly<Record<VaiGiaDinh, string>> = { con: "Con", me: "Mẹ", bo: "Bố", ba: "Bà", ong: "Ông", "anh-chi-em": "Người thân khác", "nguoi-than": "Người thân khác", khac: "Người thân khác" };
const CONG_SANG_VAI: Readonly<Record<string, VaiGiaDinh>> = { Con: "con", Mẹ: "me", Bố: "bo", Bà: "ba", Ông: "ong" };

/** Chữ vai trò ở form Sức khỏe. */
export const vaiTroCong = (v: VaiGiaDinh): string => VAI_SANG_CONG[v];
/** Tên gọi vừa ô 20 ký tự: họ tên dài thì lấy tên (chữ cuối). */
export const tenGoiNgan = (ten: string): string => {
  const t = ten.trim();
  return Array.from(t).length <= 20 ? t : Array.from(t.split(/\s+/).at(-1) ?? t).slice(0, 20).join("");
};
export const trungTen = (a: string, b: string): boolean => a.trim().toLocaleLowerCase("vi") === b.trim().toLocaleLowerCase("vi");

export type ChuyenSangDisc = { ten: string; vaiTro: VaiGiaDinh; namSinh: string };
export const KHOA_CHUYEN_SANG_DISC = "sata.nguoi-nha-sang-disc.v1";

/** `false` = trình duyệt chặn lưu ⇒ nơi gọi không chuyển trang với form trống mà không nói gì. */
export function guiSangDisc(n: { ten: string; vt: string; ns: string }): boolean {
  try {
    const d: ChuyenSangDisc = { ten: n.ten.slice(0, 30), vaiTro: CONG_SANG_VAI[n.vt] ?? "nguoi-than", namSinh: n.ns.slice(0, 4) };
    window.sessionStorage.setItem(KHOA_CHUYEN_SANG_DISC, JSON.stringify(d));
    return true;
  } catch {
    return false;
  }
}

/** Đọc MỘT lần rồi xoá. */
export function nhanTuSucKhoe(): ChuyenSangDisc | null {
  try {
    const chu = window.sessionStorage.getItem(KHOA_CHUYEN_SANG_DISC);
    if (!chu) return null;
    window.sessionStorage.removeItem(KHOA_CHUYEN_SANG_DISC);
    const d = JSON.parse(chu) as Partial<ChuyenSangDisc> | null;
    if (typeof d?.ten !== "string" || !d.ten.trim() || !VAI_GIA_DINH.includes(d.vaiTro as VaiGiaDinh)) return null;
    return { ten: d.ten.slice(0, 30), vaiTro: d.vaiTro as VaiGiaDinh, namSinh: /^(19|20)\d{2}$/.test(String(d.namSinh)) ? String(d.namSinh) : "" };
  } catch {
    return null;
  }
}

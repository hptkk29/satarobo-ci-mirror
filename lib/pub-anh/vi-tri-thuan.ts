/**
 * D2 — ẢNH THEO VỊ TRÍ (Owner 04/12/2026 «Chốt nghiệm thu Media Studio & D2», mục IV). Luật THUẦN dùng chung cho `<PubAnh>`, PubRoot,
 * server action, trang admin và test (không DB, không React, không đọc biến môi trường).
 *
 * Mỗi chỗ hiển thị ảnh trên trang công khai có một KHOÁ VỊ TRÍ `vt` = `<trang>/<khu>/<ô>[/<phần>]` (khung dùng chung — đầu trang, 404,
 * đăng nhập — dùng trang `chung`). Khoá theo DANH TÍNH (slug khoá học, mã cơ sở, tên mô hình), không theo chỉ số vòng lặp ⇒ thêm/bớt
 * phần tử không làm ảnh nhảy sang chỗ khác.
 *
 * Thứ tự chọn ảnh: ảnh RIÊNG của vị trí → ảnh thay theo MÃ (dùng chung — 83 ô cũ, hành vi giữ nguyên) → ảnh gốc trong repo.
 *
 * Lưu cùng bảng `SitePageContent` (KHÔNG migration, KHÔNG tenant):
 *   - bản đang chạy : pageKey `pub-anh-vt`       contentKey = vt, value `{url,w,h}`
 *   - bản nháp      : pageKey `pub-anh-vt-nhap`  value `{url,w,h}` | `{"macDinh":true}` (= «theo ảnh chung»: gỡ ảnh riêng khi xuất bản)
 *   - lịch sử       : pageKey `pub-anh-vt-ls`    mảng ≤ LS_TOI_DA bản (cùng khuôn với ảnh theo mã, `macDinh` = «theo ảnh chung»)
 * Tái sử dụng có chủ đích = trỏ lại một URL ảnh ĐÃ có trong kho (không chép tệp).
 */
import type { GhiDeAnh } from "./ghi-de-thuan";

export const PUB_ANH_VT_PAGE_KEY = "pub-anh-vt";
export const PUB_ANH_VT_NHAP_PAGE_KEY = "pub-anh-vt-nhap";
export const PUB_ANH_VT_LS_PAGE_KEY = "pub-anh-vt-ls";

export const VT_RE = /^[a-z0-9-]+(\/[a-z0-9-]+){2,3}$/;
export const VT_TOI_DA = 120;

export function laKhoaViTri(vt: unknown): vt is string {
  return typeof vt === "string" && vt.length <= VT_TOI_DA && VT_RE.test(vt);
}

/** Đoạn khoá từ chữ có dấu / mã bất kỳ: «Khủng long» → `khung-long`, «CS1» → `cs1`. */
export function doanKhoa(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Ảnh hiển thị cho một chỗ gọi `<PubAnh id vt>`: riêng của vị trí → theo mã → không (dùng ảnh gốc). */
export function chonAnh(
  id: string,
  vt: string | undefined,
  theoMa: Readonly<Record<string, GhiDeAnh>>,
  theoViTri: Readonly<Record<string, GhiDeAnh>>,
): GhiDeAnh | undefined {
  return (vt ? theoViTri[vt] : undefined) ?? theoMa[id];
}

/** Một vị trí trong sổ (xem `vi-tri.ts`). */
export interface ViTriAnh {
  vt: string;
  /** Mã ảnh mặc định của vị trí (ảnh gốc trong repo + khung tỉ lệ). */
  ma: string;
  /** Trang mở khi xem trước. */
  trang: string;
  nhanTrang: string;
  nhanKhu: string;
  nhanO: string;
  /** Vị trí hiện trên NHIỀU route (khung trang bài, khung đăng nhập, 404, khung pháp lý): mô tả nơi hiển thị thật cho hộp xác nhận. */
  hienO?: string;
}

export type PhamViAnhHuong = { loai: "vi-tri"; viTri: ViTriAnh[] } | { loai: "ma"; viTri: ViTriAnh[]; boQua: ViTriAnh[] };

/**
 * PHẠM VI ẢNH HƯỞNG trước khi xuất bản (Owner mục IV «kiểm tra phạm vi ảnh hưởng»):
 *   - xuất bản theo MÃ: mọi vị trí đang theo mã đó (trừ vị trí đã có ảnh riêng — `boQua`, không đổi);
 *   - xuất bản theo VỊ TRÍ: đúng một vị trí.
 * Vị trí không có trong sổ (chỗ gọi chưa gắn `vt`, làn GGD) vẫn đổi theo mã — admin thấy qua «Dùng ở: …» của ô theo mã.
 */
export function phamViXuatBanTheoMa(ma: string, so: readonly ViTriAnh[], coAnhRieng: ReadonlySet<string>): PhamViAnhHuong {
  const cuaMa = so.filter((v) => v.ma === ma);
  return { loai: "ma", viTri: cuaMa.filter((v) => !coAnhRieng.has(v.vt)), boQua: cuaMa.filter((v) => coAnhRieng.has(v.vt)) };
}

export function phamViXuatBanTheoViTri(vt: string, so: readonly ViTriAnh[]): PhamViAnhHuong {
  return { loai: "vi-tri", viTri: so.filter((v) => v.vt === vt) };
}

/**
 * Nơi mã ảnh đang được dùng, từ HAI nguồn, mỗi nguồn một giới hạn — nêu cả hai, không nguồn nào được coi là đầy đủ:
 *   - `route`: đo thật trên TEST (`trang-dung.ts`), chỉ giữ TỐI ĐA 3 trang hiển thị lớn nhất;
 *   - `nhom`: nhóm trang theo mã nguồn (đủ nhóm, nhưng gồm cả bản V2 dự phòng không còn hiển thị).
 */
export type NoiDungMa = { route: readonly string[]; nhom: readonly string[]; ma?: string };

/**
 * Ảnh KHUNG dùng chung TOÀN SITE (Owner 05/12 «Giai đoạn sau D2» mục 1: giữ dùng chung). Thay mã này = đổi ở MỌI trang có khung ⇒ hộp
 * xác nhận phải nói rõ trước khi xuất bản / khôi phục. `phamVi` = ĐO trên TEST e8ea5dfa5 (30 route, `do-phu-vt-sau-1420.txt`):
 * logo có trên cả 29 route có ảnh (kể cả /login, 404, Góc gia đình); nút nổi có trên 24 route — KHÔNG có ở /login và các trang Góc gia đình.
 */
export const KHUNG_TOAN_SITE: Readonly<Record<string, { ten: string; phamVi: string }>> = {
  "7f3174f1b3c85f9cd78c9295c2624fe4": { ten: "Logo", phamVi: "MỌI trang công khai, kể cả trang đăng nhập, trang 404 và các trang Góc gia đình" },
  d578e8d03331ab7e220e21254d352bfe: {
    ten: "Nút nổi (gọi / Zalo / đăng ký)",
    phamVi: "MỌI trang công khai có nút nổi, kể cả trang 404 (không có ở trang đăng nhập và các trang Góc gia đình)",
  },
};

// Bốn ảnh gốc CHƯA RÕ NGUỒN — định nghĩa ở `anh-nghi.ts` (module nhỏ, component client của trang public cũng nhập được).
export { ANH_NGHI_CHUA_DUYET } from "./anh-nghi";
export const LOI_ANH_NGHI = "Ảnh gốc của chỗ này CHƯA được duyệt nguồn (một trong 4 ảnh nghi) — không đưa lại lên trang. Hãy chọn ảnh đã được duyệt.";

/**
 * Câu xác nhận hiện cho người xuất bản (liệt kê vị trí + trang; dài quá thì rút gọn).
 * `noiDung` (chỉ cho xuất bản theo MÃ): nơi mã đang dùng — để người xuất bản thấy đích danh cả chỗ dùng NGOÀI sổ vị trí
 * (Owner 04/12 VI.6: báo thay đổi ảnh ảnh hưởng nhiều trang).
 */
export function cauXacNhanPhamVi(p: PhamViAnhHuong, toiDa = 12, noiDung?: NoiDungMa): string {
  const dong = (v: ViTriAnh) => `• ${v.nhanTrang} › ${v.nhanKhu} › ${v.nhanO} (${v.hienO ?? v.trang})`;
  const ds = p.viTri.slice(0, toiDa).map(dong);
  if (p.viTri.length > toiDa) ds.push(`• … và ${p.viTri.length - toiDa} vị trí khác`);
  if (p.loai === "vi-tri") return `Xuất bản ảnh RIÊNG cho đúng 1 vị trí:\n${ds.join("\n")}\nCác vị trí khác dùng cùng mã ảnh KHÔNG đổi.`;
  const khung = noiDung?.ma ? KHUNG_TOAN_SITE[noiDung.ma] : undefined;
  // Ảnh khung KHÔNG có vị trí trong sổ (cố ý dùng chung) ⇒ «0 vị trí trong sổ sẽ đổi» là sai nghĩa: nói thẳng phạm vi đo được.
  if (khung && !p.viTri.length && !p.boQua.length)
    return `⚠ ẢNH KHUNG DÙNG CHUNG TOÀN SITE (${khung.ten}): đổi ảnh này là đổi trên ${khung.phamVi}.\nẢnh khung không tách theo vị trí — không có chỗ nào giữ ảnh cũ.`;
  const canhBao = khung ? `⚠ ẢNH KHUNG DÙNG CHUNG TOÀN SITE (${khung.ten}): đổi trên ${khung.phamVi}.\n` : "";
  const dau = `${canhBao}Xuất bản ảnh DÙNG CHUNG: ${p.viTri.length} vị trí trong sổ sẽ đổi${p.viTri.length ? ":" : "."}`;
  const bo = p.boQua.length ? `\n${p.boQua.length} vị trí đã có ảnh riêng sẽ KHÔNG đổi.` : "";
  const route = noiDung?.route ?? [];
  const nhom = noiDung?.nhom ?? [];
  const ngoai =
    !route.length && !nhom.length
      ? "\nChỗ dùng ngoài sổ (Góc gia đình, DISC…) cũng đổi theo mã này."
      : (route.length ? `\nĐo trên TEST, mã này hiển thị rõ nhất ở: ${route.join(", ")}${route.length >= 3 ? " (chỉ ghi 3 trang lớn nhất)" : ""}.` : "") +
        (nhom.length ? `\nTheo mã nguồn, mã có trong các nhóm trang: ${nhom.join(", ")}.` : "") +
        "\nMọi chỗ chưa có ảnh riêng (kể cả chỗ ngoài sổ vị trí) đổi theo mã này.";
  return `${dau}\n${ds.join("\n")}${bo}${ngoai}`;
}

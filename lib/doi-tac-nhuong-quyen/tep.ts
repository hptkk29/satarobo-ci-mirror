/**
 * Giấy tờ đối tác nhượng quyền — phần THUẦN (loại tệp, khoá, vân tay). Không R2, không env ⇒ test không cần kho.
 * Khuôn `lib/bao-luu/tep.ts`: khoá do MÁY CHỦ sinh (không nhận khoá từ trình duyệt), loại tệp kiểm bằng byte đầu chứ không tin đuôi / MIME khai.
 */
export const LOAI_TEP_DOI_TAC = ["pdf", "jpg", "png", "docx"] as const;
export type LoaiTepDoiTac = (typeof LOAI_TEP_DOI_TAC)[number];

export const MIME_TEP_DOI_TAC: Record<LoaiTepDoiTac, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  png: "image/png",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

/** 15 MB — hợp đồng / hồ sơ năng lực quét. */
export const TRAN_CO_TEP_DOI_TAC = 15 * 1024 * 1024;

export const TIEN_TO_TEP_DOI_TAC = "doi-tac-nhuong-quyen/";
/** `doi-tac-nhuong-quyen/<prospectId>/<32 hex>.<đuôi>` — prospectId là cuid. */
export const KHOA_TEP_DOI_TAC_RE = /^doi-tac-nhuong-quyen\/[a-z0-9]{20,40}\/[a-f0-9]{32}\.(pdf|jpg|png|docx)$/;

export const laKhoaTepDoiTac = (k: string): boolean => KHOA_TEP_DOI_TAC_RE.test(k);

export function taoKhoaTepDoiTac(prospectId: string, loai: LoaiTepDoiTac, ngauNhien32Hex: string): string {
  const k = `${TIEN_TO_TEP_DOI_TAC}${prospectId}/${ngauNhien32Hex}.${loai}`;
  if (!laKhoaTepDoiTac(k)) throw new Error("Khoá tệp đối tác không hợp lệ");
  return k;
}

/** Loại tệp theo MIME trình duyệt khai — chỉ để chọn nhánh; byte đầu mới quyết (`vanTayDoiTac`). */
export function loaiTuMime(mime: string): LoaiTepDoiTac | null {
  for (const l of LOAI_TEP_DOI_TAC) if (MIME_TEP_DOI_TAC[l] === mime) return l;
  return null;
}

const batDau = (b: Uint8Array, mau: readonly number[]) => mau.every((x, i) => b[i] === x);

/** Byte đầu khớp loại đã khai. docx = vỏ ZIP (PK\x03\x04). */
export function vanTayDoiTac(loai: LoaiTepDoiTac, dau: Uint8Array): boolean {
  switch (loai) {
    case "pdf":
      return batDau(dau, [0x25, 0x50, 0x44, 0x46]);
    case "jpg":
      return batDau(dau, [0xff, 0xd8, 0xff]);
    case "png":
      return batDau(dau, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "docx":
      return batDau(dau, [0x50, 0x4b, 0x03, 0x04]);
  }
}

/** Tên tệp hiển thị: bỏ đường dẫn / ký tự điều khiển, cắt 120 ký tự. */
export function tenTepAnToan(ten: string): string {
  const goc = ten.split(/[\\/]/).pop() ?? "";
  const sach = [...goc]
    .filter((k) => {
      const c = k.charCodeAt(0);
      return c >= 0x20 && c !== 0x7f;
    })
    .join("")
    .trim();
  return (sach || "giay-to").slice(0, 120);
}

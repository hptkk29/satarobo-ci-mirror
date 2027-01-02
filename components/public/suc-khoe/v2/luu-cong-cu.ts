/** Giữ tạm bài đang làm của từng công cụ (trong tab; trên máy chỉ khi phụ huynh chọn — `../kho-bai-do`). Không đụng sổ cũ `sata.suc-khoe.v1`. */
import { MA_CONG_CU, type MaCongCu, type TraLoi } from "@/lib/suc-khoe/cong-cu/adapter";
import { docBai, ghiBai, KHOA_CONG_CU, thuGhi } from "../kho-bai-do";

export { KHOA_CONG_CU };

/** Thông tin về người đang xem. Chuỗi rỗng = chưa nhập. Không có tên, trường, liên hệ. */
export type BaiLam = {
  /** Công cụ tăng trưởng: «tre» (nhập tháng/năm sinh) hay «lon». */
  doiTuong: "tre" | "lon" | "";
  tuoi: string;
  /** Lớp 1–12 (chuỗi) khi ba mẹ chọn lớp thay cho tuổi; rỗng = không dùng. Tuổi nhập tay luôn THẮNG lớp. */
  lop: string;
  donVi: "tuoi" | "thang";
  thangSinh: string;
  namSinh: string;
  gt: "nu" | "nam" | "";
  mt: boolean;
  tl: TraLoi;
  /** Đã xem kết quả với đúng các câu trả lời này ⇒ không còn là «đang làm dở». Sửa câu trả lời thì mất dấu. */
  xong?: true;
};

export const BAI_TRONG: BaiLam = { doiTuong: "", tuoi: "", lop: "", donVi: "tuoi", thangSinh: "", namSinh: "", gt: "", mt: false, tl: {} };

/** Đã trả lời ít nhất một câu mà chưa xem kết quả. */
export const dangLamDo = (b: BaiLam | undefined): boolean => b !== undefined && b.xong !== true && Object.keys(b.tl).length > 0;

export type SoCongCu = Partial<Record<MaCongCu, BaiLam>>;

const laDoiTuong = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const chu = (x: unknown) => (typeof x === "string" ? x.slice(0, 4) : "");

export function docSo(chuoi: string | null): SoCongCu {
  if (!chuoi) return {};
  let tho: unknown;
  try {
    tho = JSON.parse(chuoi);
  } catch {
    return {};
  }
  if (!laDoiTuong(tho) || tho.v !== 1 || !laDoiTuong(tho.cc)) return {};
  const ra: SoCongCu = {};
  for (const ma of MA_CONG_CU) {
    const b = tho.cc[ma];
    if (!laDoiTuong(b)) continue;
    const tl: TraLoi = {};
    if (laDoiTuong(b.tl)) for (const [k, v] of Object.entries(b.tl)) if (typeof v === "string" || typeof v === "number") tl[k] = v;
    ra[ma] = {
      doiTuong: b.doiTuong === "tre" || b.doiTuong === "lon" ? b.doiTuong : "",
      tuoi: chu(b.tuoi),
      lop: typeof b.lop === "string" && /^(?:[1-9]|1[0-2])$/.test(b.lop) ? b.lop : "",
      donVi: b.donVi === "thang" ? "thang" : "tuoi",
      thangSinh: chu(b.thangSinh),
      namSinh: chu(b.namSinh),
      gt: b.gt === "nu" || b.gt === "nam" ? b.gt : "",
      mt: b.mt === true,
      tl,
      ...(b.xong === true ? { xong: true as const } : {}),
    };
  }
  return ra;
}

export function docTuMay(): SoCongCu {
  return docSo(docBai(KHOA_CONG_CU));
}

/** Bài đang làm của công cụ nhỏ giữ được trong tab không. */
export const mayChoLuu = (): boolean => thuGhi("tab");

/** `false` = không giữ được (chế độ riêng tư, hết chỗ) ⇒ giao diện KHÔNG được hứa «quay lại làm tiếp». */
export function ghiVaoMay(so: SoCongCu): boolean {
  return ghiBai(KHOA_CONG_CU, Object.keys(so).length === 0 ? null : JSON.stringify({ v: 1, cc: so }));
}

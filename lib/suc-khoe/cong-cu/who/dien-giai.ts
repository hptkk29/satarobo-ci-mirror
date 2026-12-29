/**
 * So BMI-theo-tuổi và chiều cao-theo-tuổi của trẻ với bảng WHO. THUẦN. Phép tính theo tài liệu WHO «Computation of centiles and z-scores»
 * (https://cdn.who.int/media/docs/default-source/child-growth/growth-reference-5-19-years/computation.pdf?sfvrsn=c2ff6a95_4, đọc 29/11/2026):
 *   z = ((y/M)^L − 1) / (L·S); với BMI, ngoài ±3 SD thì khoảng cách mỗi SD cố định bằng |SD3 − SD2|; chiều cao có L = 1.
 *   Phân vị chỉ suy ra trong khoảng ±3 SD.
 * Tháng tuổi TRÒN: 0–23 đo nằm, 24–60 đo đứng (Child Growth Standards), 61–228 (Growth Reference 2007).
 *
 * 🔴 NHÃN phân loại CHỈ có ở ô đã đọc được nguyên văn nguồn WHO. Ô chưa đọc được (BMI từ 60 tháng trở xuống; chiều cao 5–19) KHÔNG gắn nhãn.
 */
import { BANG_LMS } from "./bang-lms";

export type ChiSo = "bmi" | "cao";
export type Gioi = "nam" | "nu";

export const NGUON_BANG = {
  cgs: {
    ten: "WHO Child Growth Standards (0–5 tuổi)",
    url: {
      bmi: "https://www.who.int/toolkits/child-growth-standards/standards/body-mass-index-for-age-bmi-for-age",
      cao: "https://www.who.int/tools/child-growth-standards/standards/length-height-for-age",
    },
  },
  ref2007: {
    ten: "WHO Growth Reference 2007 (5–19 tuổi)",
    url: {
      bmi: "https://www.who.int/tools/growth-reference-data-for-5to19-years/indicators/bmi-for-age",
      cao: "https://www.who.int/tools/growth-reference-data-for-5to19-years/indicators/height-for-age",
    },
  },
} as const;

export const doanTuoi = (thang: number) => (thang < 24 ? "cgs-0-2" : thang <= 60 ? "cgs-2-5" : "ref2007");

export function lmsTheoTuoi(chiSo: ChiSo, gioi: Gioi, thang: number): readonly [number, number, number] | null {
  if (!Number.isInteger(thang) || thang < 0) return null;
  const bang = BANG_LMS[`${chiSo}.${gioi}.${doanTuoi(thang)}`];
  return bang?.[1][thang - bang[0]] ?? null;
}

/** Giá trị đo ứng với `z` theo công thức LMS (chưa áp giới hạn ±3). */
export function giaTriTaiZ([l, m, s]: readonly [number, number, number], z: number): number {
  return l === 0 ? m * Math.exp(s * z) : m * Math.pow(1 + l * s * z, 1 / l);
}

export function tinhZ(chiSo: ChiSo, lms: readonly [number, number, number], y: number): number {
  const [l, m, s] = lms;
  const z = l === 0 ? Math.log(y / m) / s : (Math.pow(y / m, l) - 1) / (l * s);
  if (chiSo !== "bmi" || Math.abs(z) <= 3) return z;
  const dau = z > 0 ? 1 : -1;
  const sd3 = giaTriTaiZ(lms, 3 * dau);
  return 3 * dau + (y - sd3) / Math.abs(sd3 - giaTriTaiZ(lms, 2 * dau));
}

/** Hàm phân phối chuẩn tích luỹ (xấp xỉ Abramowitz–Stegun 26.2.17, sai số < 7,5e-8). */
export function phanPhoiChuan(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const p = (Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI)) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z >= 0 ? 1 - p : p;
}

export type NhanWho = { nguyenVan: string; tiengViet: string; nguonTen: string; nguonUrl: string };

const TRANG_NLIS = "https://www.who.int/data/nutrition/nlis/info/malnutrition-in-children";

export function nhanWho(chiSo: ChiSo, thang: number, z: number): NhanWho | null {
  if (chiSo === "bmi") {
    if (thang <= 60) return null;
    const nhan = (nguyenVan: string, tiengViet: string): NhanWho => ({ nguyenVan, tiengViet, nguonTen: "WHO — BMI-for-age (5–19 years)", nguonUrl: NGUON_BANG.ref2007.url.bmi });
    if (z > 2) return nhan("Obesity: >+2SD", "béo phì");
    if (z > 1) return nhan("Overweight: >+1SD", "thừa cân");
    if (z < -3) return nhan("Severe thinness: <-3SD", "gầy mức độ nặng");
    if (z < -2) return nhan("Thinness: <-2SD", "gầy");
    return null;
  }
  if (thang <= 60 && z < -2) {
    return { nguyenVan: "stunting - height-for-age <-2 SD of the WHO Child growth standards median", tiengViet: "thấp còi", nguonTen: "WHO NLiS — Malnutrition in children", nguonUrl: TRANG_NLIS };
  }
  return null;
}

export type DienGiaiWho = {
  chiSo: ChiSo;
  thang: number;
  giaTri: number;
  z: number;
  /** Phân vị làm tròn; `"duoi-1"`/`"tren-99"` khi sát mép; `null` khi ngoài ±3 SD. */
  phanVi: number | "duoi-1" | "tren-99" | null;
  trungVi: number;
  /** Mốc −2 và +2 SD tại đúng tuổi, tính từ L, M, S. */
  tru2: number;
  cong2: number;
  nhan: NhanWho | null;
  /** Ô tuổi này đã có nhãn phân loại đọc được từ nguồn chưa (để nói thật khi chưa có). */
  coBangNhan: boolean;
  bang: { ten: string; url: string };
};

export function dienGiaiWho(chiSo: ChiSo, gioi: Gioi, thang: number, giaTri: number): DienGiaiWho | null {
  const lms = lmsTheoTuoi(chiSo, gioi, thang);
  if (!lms || !(giaTri > 0)) return null;
  const z = tinhZ(chiSo, lms, giaTri);
  const pt = phanPhoiChuan(z) * 100;
  const nguon = thang <= 60 ? NGUON_BANG.cgs : NGUON_BANG.ref2007;
  return {
    chiSo,
    thang,
    giaTri,
    z,
    phanVi: Math.abs(z) > 3 ? null : pt < 1 ? "duoi-1" : pt > 99 ? "tren-99" : Math.round(pt),
    trungVi: lms[1],
    tru2: giaTriTaiZ(lms, -2),
    cong2: giaTriTaiZ(lms, 2),
    nhan: nhanWho(chiSo, thang, z),
    coBangNhan: chiSo === "bmi" ? thang > 60 : thang <= 60,
    bang: { ten: nguon.ten, url: nguon.url[chiSo] },
  };
}

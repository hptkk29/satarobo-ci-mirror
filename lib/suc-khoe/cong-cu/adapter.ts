/**
 * LÁT CẮT một lĩnh vực của động cơ «Sức khỏe cả nhà» — THUẦN. Không có câu hỏi, công thức hay ngưỡng nào của riêng tệp này:
 * câu hỏi = `cauCuaLv` + `daoSau` (kèm các câu «dấu hiệu cần lưu ý ngay» để KHÔNG mất cờ đỏ), thẻ = đúng thẻ lĩnh vực đó của `ketQua()`.
 * Test `[SK-CC-*]` chứng minh: cùng đáp án ⇒ thẻ của công cụ == thẻ lĩnh vực đó khi làm cả bài.
 */
import * as Dong from "@/lib/suc-khoe/dong-co-goc";
import { boDongTheoKhoang } from "@/lib/suc-khoe/dong-co-theo-khoang";

export type NhomTuoi = "u5" | "c6" | "c12" | "nl" | "gia";
export type GioiTinh = "nu" | "nam";
export type GiaTri = string | number;
export type TraLoi = Record<string, GiaTri>;
/** Người đang được xem — KHÔNG có tên, trường, liên hệ. `ns` là ngày sinh quy ước (xem `nsTuThang`). */
export type NguoiCongCu = {
  ns: string;
  gt: GioiTinh | "";
  mt: boolean;
  /** Chỉ có LỚP (không có tuổi): `ns` là ngày sinh ƯỚC TÍNH và `nsTu..nsDen` là khoảng ngày sinh có thể — động cơ được bọc theo khoảng (`dong-co-theo-khoang.ts`). */
  nsUocTinh?: boolean;
  nsTu?: string;
  nsDen?: string;
};

export type CauHoi = {
  id: string;
  q: string;
  t: "so" | "chon";
  o?: readonly (readonly [string, GiaTri])[];
  dv?: string;
  min?: number;
  max?: number;
  tuy?: boolean;
  goiY?: string;
};
export type DongKhuyen = readonly [noiDung: string, nguon: string];
export type TheKetQua = { lv: string; muc: "on" | "cy" | "gap" | "chua"; soLieu: string; dong: DongKhuyen[] };
export type NguCanh = {
  thang: number;
  g: NhomTuoi;
  can: number;
  cao: number;
  bmi: number;
  nl: boolean;
  mt: boolean;
  phutTuan: number;
  gio: number;
  kh: [number, number];
  /** `true` = người chỉ-lớp mà khoảng tuổi vắt qua biên nhóm/ngưỡng: `kh`/`g`/`thang` là của nhóm TRẺ nhất, KHÔNG được vẽ/ghi ra thành khuyến nghị theo tuổi (G-1). */
  moHo?: boolean;
};

const GOC = Dong as unknown as {
  cauCuaLv: (lv: string, ng: NguoiCongCu, a: TraLoi) => CauHoi[];
  daoSau: (lv: string, ng: NguoiCongCu, a: TraLoi) => { id: string; lyDo: string; cau: Omit<CauHoi, "t">[] }[];
  ketQua: (ng: NguoiCongCu, a: TraLoi) => { the: TheKetQua[]; coDo: boolean; c: NguCanh };
  layHomNay: () => string;
};

// Cùng một lớp bọc theo khoảng tuổi với Sổ gia đình: người có tuổi chính xác đi thẳng vào động cơ gốc, người chỉ-lớp được xét theo khoảng.
const BO = boDongTheoKhoang(Dong);
const E = {
  ...GOC,
  cauCuaLv: BO.cauCuaLv as unknown as typeof GOC.cauCuaLv,
  daoSau: BO.daoSau as unknown as typeof GOC.daoSau,
  ketQua: BO.ketQua as unknown as typeof GOC.ketQua,
};

export const MA_CONG_CU = ["giac-ngu", "man-hinh", "van-dong", "dinh-duong", "bmi", "chieu-cao"] as const;
export type MaCongCu = (typeof MA_CONG_CU)[number];

/** Lĩnh vực động cơ của từng công cụ. `chieu-cao` KHÔNG có thẻ trong động cơ — chỉ dựa bảng WHO (`who/dien-giai.ts`). */
export const LV_CONG_CU: Readonly<Record<MaCongCu, string | null>> = {
  "giac-ngu": "ngu",
  "man-hinh": "mh",
  "van-dong": "vd",
  "dinh-duong": "an",
  bmi: "so",
  "chieu-cao": null,
};

/** Từ 216 tháng (18 tuổi) động cơ coi là người lớn. */
export const THANG_NGUOI_LON = 216;

/** Tháng tuổi → ngày sinh quy ước (ngày 01) sao cho `thangTuoi()` của động cơ trả lại ĐÚNG số tháng đó. */
export function nsTuThang(thang: number, homNay: string = E.layHomNay()): string {
  const tong = Number(homNay.slice(0, 4)) * 12 + (Number(homNay.slice(5, 7)) - 1) - thang;
  return `${Math.floor(tong / 12)}-${String((tong % 12) + 1).padStart(2, "0")}-01`;
}

/** Công cụ có dùng được cho tuổi này không (màn hình: động cơ chỉ có kết quả cho trẻ; chiều cao: phạm vi bảng chuẩn). */
export function dungDuocChoTuoi(ma: MaCongCu, thang: number): boolean {
  return ma === "man-hinh" || ma === "chieu-cao" ? thang < THANG_NGUOI_LON : true;
}

export type NhomCau = { lyDo: string | null; cau: CauHoi[] };

/** Mọi câu ĐANG hiện của công cụ, theo thứ tự: câu lõi → câu đào sâu (khi lõi báo) → dấu hiệu cần lưu ý ngay. */
export function cauHoiCongCu(ma: MaCongCu, ng: NguoiCongCu, a: TraLoi): NhomCau[] {
  const lv = LV_CONG_CU[ma];
  const nhom: NhomCau[] = [];
  if (lv) {
    nhom.push({ lyDo: null, cau: E.cauCuaLv(lv, ng, a) });
    for (const d of E.daoSau(lv, ng, a)) nhom.push({ lyDo: d.lyDo, cau: d.cau.map((c) => ({ ...c, t: "chon" as const })) });
  } else {
    nhom.push({ lyDo: null, cau: E.cauCuaLv("so", ng, a).filter((c) => c.id === "cao") });
  }
  nhom.push({ lyDo: "Dấu hiệu cần lưu ý ngay", cau: E.cauCuaLv("do", ng, a) });
  return nhom.filter((n) => n.cau.length > 0);
}

export const docSoNhap = (v: GiaTri | undefined) => Number(String(v ?? "").trim().replace(",", "."));

/** Số gõ tay hợp lệ theo đúng `min`/`max` của câu trong động cơ. */
export function soHopLe(cau: CauHoi, v: GiaTri | undefined): boolean {
  const n = docSoNhap(v);
  return String(v ?? "").trim() !== "" && Number.isFinite(n) && n >= (cau.min ?? -Infinity) && n <= (cau.max ?? Infinity);
}

const daTraLoi = (c: CauHoi, a: TraLoi) => (c.t === "so" ? soHopLe(c, a[c.id]) : a[c.id] !== undefined && a[c.id] !== "");

export function cauConThieu(ma: MaCongCu, ng: NguoiCongCu, a: TraLoi): CauHoi[] {
  return cauHoiCongCu(ma, ng, a)
    .flatMap((n) => n.cau)
    .filter((c) => !c.tuy && !daTraLoi(c, a));
}

/** Chỉ giữ đáp án của những câu đang hiện (đáp án câu đã ẩn đi sau khi đổi lựa chọn/tuổi không được lọt vào kết quả). */
export function locTraLoi(ma: MaCongCu, ng: NguoiCongCu, a: TraLoi): TraLoi {
  const ids = new Set(cauHoiCongCu(ma, ng, a).flatMap((n) => n.cau.map((c) => c.id)));
  return Object.fromEntries(Object.entries(a).filter(([k]) => ids.has(k)));
}

/** Cờ đỏ của động cơ — báo NGAY khi vừa trả lời, không chờ xong bài. */
export function coDoNgay(ng: NguoiCongCu, a: TraLoi): boolean {
  return E.ketQua(ng, a).coDo;
}

export type KetQuaCongCu = { the: TheKetQua | null; coDo: boolean; c: NguCanh; tl: TraLoi };

/** `null` khi còn câu chưa trả lời (động cơ vẫn dựng thẻ «đang ổn» từ bài rỗng — không được cho người dùng thấy). */
export function ketQuaCongCu(ma: MaCongCu, ng: NguoiCongCu, a: TraLoi): KetQuaCongCu | null {
  if (cauConThieu(ma, ng, a).length > 0) return null;
  const tl = locTraLoi(ma, ng, a);
  const r = E.ketQua(ng, tl);
  const lv = LV_CONG_CU[ma];
  const the = lv ? (r.the.find((t) => t.lv === lv) ?? null) : null;
  if (lv && !the) return null;
  return { the, coDo: r.coDo, c: r.c, tl };
}

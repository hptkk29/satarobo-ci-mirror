/**
 * KHOẢNG TUỔI THẬT của một người chỉ biết LỚP (Sức khỏe, «Con» chọn lớp thay ngày sinh) — L5-F (F-1/F-1b/F-2), Owner 03/12.
 *
 * Vì sao: ngày sinh ƯỚC TÍNH `YYYY-09-01` nằm GIỮA khoảng tuổi thật (bé sinh tháng 1 trẻ hơn ước tính tới 8 tháng, tháng 12 già hơn 4 tháng; mùa hè lớp
 * «sắp vào» còn lệch thêm một năm). Động cơ chọn nhóm tuổi / ngưỡng ngủ theo THÁNG tuổi ⇒ gần biên, ước tính có thể đưa ra nhóm/ngưỡng SAI.
 * Luật CHẶT của file này:
 *  · Tính khoảng [tuổi nhỏ nhất, lớn nhất] theo tháng từ khoảng ngày sinh có thể (`nsTu`..`nsDen`, mọi tháng sinh + mốc năm học).
 *  · Cả hai đầu cùng nằm giữa MỘT cặp biên (không có biên nhóm/ngưỡng nào ở giữa) ⇒ «chắc»: động cơ chạy như thường trên ngày ước tính.
 *  · Có biên ở giữa ⇒ «mơ hồ»: KHÔNG đưa khuyến nghị/ngưỡng theo tuổi (giấc ngủ, vận động, màn hình) — thẻ thành «chưa đủ chắc chắn»; bộ câu hỏi dùng nhóm TRẺ
 *    hơn (thận trọng) và GỘP thêm câu cảnh báo (nguy hiểm / tinh thần / thuốc lá) của các nhóm trẻ em còn lại ⇒ không câu cảnh báo nào bị bỏ lặng lẽ.
 * Không mạng, không lưu gì: chỉ tính trên `ng` + `homNay`.
 */

type NhomTuoi = "u5" | "c6" | "c12" | "nl" | "gia";

/** Mọi biên THÁNG TUỔI mà động cơ đổi hành vi (`dong-co-goc.ts`: nhóm 72/144/216/720, ngủ 12/36/72/156/216/780, các `thang <` 6/12/24/60). */
export const BIEN_THANG: readonly number[] = [6, 12, 24, 36, 60, 72, 144, 156, 216, 720, 780];

/** Lĩnh vực mà MỌI nhóm trẻ em còn khả dĩ đều phải được hỏi (câu cảnh báo): dấu hiệu nguy hiểm · tinh thần · thuốc lá/khói. */
export const LV_GOP_CAU: readonly string[] = ["do", "tt", "th"];

/** Lĩnh vực có KẾT LUẬN theo ngưỡng tuổi — khi khoảng tuổi vắt qua biên thì không kết luận. */
export const LV_NGUONG_TUOI: readonly string[] = ["ngu", "vd", "mh"];

export const CAU_CHUA_CHAC = "Chưa đủ chắc chắn theo lớp — nhập ngày sinh để xem khuyến nghị đúng độ tuổi";

const nhomTheoThang = (m: number): NhomTuoi => (m < 72 ? "u5" : m < 144 ? "c6" : m < 216 ? "c12" : m < 720 ? "nl" : "gia");

type NguoiUoc = { ns: string; nsUocTinh?: boolean; nsTu?: string; nsDen?: string };

export type PhanTichUocTinh = {
  /** Không có biên nhóm/ngưỡng nào nằm giữa hai đầu khoảng. */
  chac: boolean;
  thangMin: number;
  thangMax: number;
  /** Tháng tuổi theo ngày ước tính (đúng thứ động cơ đang tính). */
  thangUoc: number;
  /** Số tháng lệch lớn nhất giữa tuổi ước tính và tuổi thật có thể (đúng khoảng, không «8 tháng» cố định). */
  lech: number;
  /** Nhóm tuổi khả dĩ, trẻ → lớn (không trùng). */
  nhoms: NhomTuoi[];
  /** Nhóm AN TOÀN (trẻ nhất) dùng cho bộ câu hỏi khi mơ hồ. */
  nhomAnToan: NhomTuoi;
  /** Ngày sinh «trẻ nhất» (đầu khoảng) — đưa cho động cơ khi mơ hồ. */
  nsTre: string;
};

const homNayHopLe = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

/** Tháng tuổi đúng cách động cơ tính (`thangTuoi`): hiệu tháng, trừ 1 nếu chưa tới ngày. */
export function thangTu(ns: string, homNay: string): number | null {
  const a = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ns), b = /^(\d{4})-(\d{2})-(\d{2})$/.exec(homNay);
  if (!a || !b) return null;
  let m = (Number(b[1]) - Number(a[1])) * 12 + (Number(b[2]) - Number(a[2]));
  if (Number(b[3]) < Number(a[3])) m -= 1;
  return m;
}

/** Ngày «YYYY-MM-01» sao cho đúng `m` tháng tuổi tại `homNay` (để suy nhóm của một mốc tháng). */
function nsDungThang(m: number, homNay: string): string {
  const y = Number(homNay.slice(0, 4)), mo = Number(homNay.slice(5, 7));
  const tong = y * 12 + (mo - 1) - m;
  return `${String(Math.floor(tong / 12)).padStart(4, "0")}-${String((tong % 12) + 1).padStart(2, "0")}-01`;
}

/** Khoảng ngày sinh có thể của người `nsUocTinh` — dùng `nsTu`/`nsDen` đã lưu; sổ cũ chưa có ⇒ cả năm sinh của ngày ước tính. */
export function khoangNgaySinh(ng: NguoiUoc): { tu: string; den: string } {
  const nam = ng.ns.slice(0, 4);
  return { tu: ng.nsTu && homNayHopLe(ng.nsTu) ? ng.nsTu : `${nam}-01-01`, den: ng.nsDen && homNayHopLe(ng.nsDen) ? ng.nsDen : `${nam}-12-31` };
}

/** Phân tích cho người chỉ-lớp. Người có ngày sinh thật (không `nsUocTinh`) hoặc ngày không dùng được ⇒ `null`. */
export function phanTichUocTinh(ng: NguoiUoc, homNay: string): PhanTichUocTinh | null {
  if (!ng.nsUocTinh) return null;
  const { tu, den } = khoangNgaySinh(ng);
  const lon = thangTu(tu, homNay), tre = thangTu(den, homNay), uoc = thangTu(ng.ns, homNay);
  if (lon === null || tre === null || uoc === null) return null;
  const thangMax = Math.max(lon, uoc), thangMin = Math.max(0, Math.min(tre, uoc));
  const bienGiua = BIEN_THANG.filter((b) => thangMin < b && b <= thangMax);
  const nhoms: NhomTuoi[] = [];
  for (const m of [thangMin, ...bienGiua, thangMax]) {
    const g = nhomTheoThang(m);
    if (!nhoms.includes(g)) nhoms.push(g);
  }
  const nsTre = tre < 0 || den > homNay ? nsDungThang(thangMin, homNay) : den;
  return {
    chac: bienGiua.length === 0,
    thangMin,
    thangMax,
    thangUoc: uoc,
    lech: Math.max(thangMax - uoc, uoc - thangMin),
    nhoms,
    nhomAnToan: nhoms[0] as NhomTuoi,
    nsTre,
  };
}

/** Ngày sinh «đại diện» cho một nhóm nằm trong khoảng (để hỏi câu cảnh báo của nhóm đó): tháng nhỏ nhất của nhóm ∩ khoảng. */
export function nsChoNhom(pt: PhanTichUocTinh, g: NhomTuoi, homNay: string): string {
  const lo = g === "u5" ? 0 : g === "c6" ? 72 : g === "c12" ? 144 : g === "nl" ? 216 : 720;
  return nsDungThang(Math.max(lo, pt.thangMin), homNay);
}

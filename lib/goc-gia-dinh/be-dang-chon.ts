/**
 * «BÉ ĐANG CHỌN» dùng chung giữa DISC · Sức khỏe · Tủ sách (FA2 W-BE).
 *
 * Mục đích: khách chọn con ở một công cụ thì công cụ kia mở ra thấy sẵn, khỏi chọn lại. Chỉ HAI trạng thái — MỘT «bé đang chọn».
 *
 * Giữ ở đâu (theo cơ chế sẵn có của Sức khỏe, OD-07):
 *  · `sessionStorage` (chỉ tab này) — luôn dùng được, không cần hỏi.
 *  · Chỉ khi khách ĐÃ tích «Giữ câu trả lời trên máy này 30 ngày» (`hanGiuLau()`) mới có thêm MỘT bản ở `localStorage`, cùng hạn với lựa chọn đó.
 *    Bỏ tích / xoá bản giữ lâu ⇒ `boBanGiuLau()` xoá bản này; đọc lúc không còn đồng ý cũng tự xoá.
 *  · Mọi truy cập storage bọc try/catch: lỗi hoặc bị chặn ⇒ im lặng, công cụ chạy như cũ.
 *
 * KHÔNG PII: không tên, SĐT, email. Chỉ lớp (1–12) và/hoặc ngày sinh của bé. KHÔNG gửi máy chủ (không fetch/beacon), KHÔNG log.
 * Suy ra lớp từ ngày sinh (hoặc tuổi từ lớp) luôn là «ước tính»; KHÔNG BAO GIỜ ghi giả `ns` từ lớp vào «bé đang chọn». Khoá chung là LỚP (Owner 03/12): công cụ
 * hiện nay không ghi `ns` thật vào hồ sơ này (trường `ns` còn đó để đọc dữ liệu cũ/khả năng sau, nhưng chưa nơi nào ghi).
 *
 * Quy ước lớp từ ngày sinh — LỆCH so với chữ trong brief («tuổi tại 01/09 − 5»), do worker chọn và phải được Owner/Coordinator xác nhận: năm học bắt đầu 01/09;
 * lớp = năm học − năm sinh − 5 (trẻ sinh năm N vào lớp 1 năm học N+6, theo NĂM sinh chứ không theo ngày; DISC cũng chia theo năm sinh). Ví dụ sinh 15/10/2018,
 * hôm nay 03/12/2026 ⇒ năm học 2026 ⇒ lớp 3 (công thức «tuổi tại 01/09 − 5» sẽ ra lớp 2, lệch một lớp với mọi bé sinh tháng 9–12).
 */
import { hanGiuLau } from "@/components/public/suc-khoe/kho-bai-do";

/** `ho-so` = lớp lấy từ hồ sơ gia đình của PH đã đăng nhập (FA2 W-HS): coi như ba mẹ tự chọn — KHÔNG «ước tính». */
export type NguonBe = "disc" | "tu-sach" | "suc-khoe" | "ho-so";

export type BeDangChon = {
  v: 1;
  /** 1..12 — KHOÁ CHUNG của ba công cụ. */
  lop?: number;
  /** `true` ⇒ `lop` này được SUY từ ngày sinh (không phải ba mẹ tự chọn) ⇒ công cụ nào hiện lớp phải ghi «ước tính». */
  uocTinh?: true;
  /** «YYYY-MM-DD» — hiện KHÔNG công cụ nào ghi (khoá chung là lớp); vẫn được đọc nếu có. */
  ns?: string;
  /** Công cụ ghi lần cuối. */
  nguon: NguonBe;
  /** Mốc ghi (ms). */
  luc: number;
};

/** `null` = xoá trường đó; `undefined` = KHÔNG đụng. Giá trị không hợp lệ bị bỏ qua (không ghi). */
export type PhanBe = { lop?: number | null; /** Lớp vừa ghi là lớp suy từ ngày sinh. Bỏ qua ⇒ ba mẹ tự chọn (xoá cờ ước tính cũ). */ lopUocTinh?: boolean; ns?: string | null; nguon: NguonBe };

export const KHOA_BE_TAB = "sata.be-dang-chon.v1";
export const KHOA_BE_MAY = "sata.be-dang-chon.giu.v1";

const NGUON: readonly NguonBe[] = ["disc", "tu-sach", "suc-khoe", "ho-so"];
const NGAY = /^(\d{4})-(\d{2})-(\d{2})$/;
/** Lệch lớp (giữa lớp ghi và lớp suy từ ngày sinh) cho phép trước khi coi hai thứ là của hai bé khác nhau. */
const LECH_LOP = 1;

// ───────────────────────── hàm thuần ─────────────────────────

export const laLopHopLe = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x) && x >= 1 && x <= 12;

/** «YYYY-MM-DD» có phải ngày CÓ THẬT trong lịch không (không nhận 2016-02-31). */
export function laNgayHopLe(ns: unknown): ns is string {
  if (typeof ns !== "string") return false;
  const m = NGAY.exec(ns);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (y < 1900 || mo < 1 || mo > 12 || d < 1) return false;
  const soNgay = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  return d <= soNgay;
}

/** Ngày hôm nay «YYYY-MM-DD» theo giờ Việt Nam. */
export function homNayVN(now: number = Date.now()): string {
  return new Date(now + 7 * 3_600_000).toISOString().slice(0, 10);
}

/**
 * Lớp ƯỚC TÍNH từ ngày sinh. Năm học đổi vào 01/09: từ 01/09 năm Y là năm học Y, trước đó là năm học Y−1.
 * Lớp = năm học − năm sinh − 5. Ngoài 1..12 (mầm non, đã hết lớp 12), ngày sinh ở tương lai, ngày không có thật ⇒ `undefined`.
 */
export function lopTuNgaySinh(ns: string, homNay: string): number | undefined {
  if (!laNgayHopLe(ns) || !laNgayHopLe(homNay)) return undefined;
  if (ns > homNay) return undefined; // «YYYY-MM-DD» so sánh chuỗi = so sánh ngày.
  const namNay = Number(homNay.slice(0, 4));
  const namHoc = Number(homNay.slice(5, 7)) >= 9 ? namNay : namNay - 1;
  const lop = namHoc - Number(ns.slice(0, 4)) - 5;
  return laLopHopLe(lop) ? lop : undefined;
}

/** Tuổi ƯỚC TÍNH của bé học lớp này (đầu năm học): lớp 1 ≈ 6 tuổi. Lớp không hợp lệ ⇒ `undefined`. */
export function tuoiUocTinhTuLop(lop: number): number | undefined {
  return laLopHopLe(lop) ? lop + 5 : undefined;
}

/**
 * Lớp để HIỂN THỊ cho một công cụ: `uocTinh` = lớp này KHÔNG do ba mẹ chọn trực tiếp mà suy từ ngày sinh (cần ghi chú «ước tính»).
 *  · Có `lop` và người ghi lần cuối KHÔNG phải Sức khỏe ⇒ ba mẹ tự chọn lớp ⇒ không ước tính.
 *  · Người ghi lần cuối là Sức khỏe (lớp suy từ ngày sinh) hoặc chỉ có `ns` ⇒ ước tính.
 */
export function lopHienThi(be: BeDangChon | null, homNay: string): { lop: number; uocTinh: boolean } | undefined {
  if (!be) return undefined;
  if (be.lop !== undefined) return { lop: be.lop, uocTinh: be.uocTinh === true };
  const tuNs = be.ns ? lopTuNgaySinh(be.ns, homNay) : undefined;
  return tuNs !== undefined ? { lop: tuNs, uocTinh: true } : undefined;
}

/**
 * Ngày sinh ƯỚC TÍNH NỘI BỘ cho bé chỉ biết lớp (để động cơ Sức khỏe có `ns` mà tính): tuổi tại 01/09 đầu năm học = lớp + 5, nên sinh ngày 01/09 của
 * năm (năm học − lớp − 5) — giữa năm học (01/03) bé ≈ lớp + 5,5 tuổi. KHÔNG phải ngày sinh thật: nơi nào dùng phải gắn cờ `nsUocTinh` và nói «ước tính theo lớp».
 * Ngược lại `lopTuNgaySinh(kết quả, homNay) === lop` trong cùng năm học.
 */
export function ngaySinhUocTinhTuLop(lop: number, homNay: string): string | undefined {
  if (!laLopHopLe(lop) || !laNgayHopLe(homNay)) return undefined;
  const namNay = Number(homNay.slice(0, 4));
  const namHoc = Number(homNay.slice(5, 7)) >= 9 ? namNay : namNay - 1;
  return `${namHoc - lop - 5}-09-01`;
}

/**
 * KHOẢNG ngày sinh có thể của bé chỉ biết lớp (L5-F): mọi tháng sinh của năm sinh theo quy tắc VN (năm học − lớp − 5) và, quanh mốc đổi năm học,
 * cả năm sinh liền kề — cuối năm học + hè (05–08) ba mẹ hay trả lời lớp SẮP vào (bé trẻ hơn 1 năm), tháng 9 còn có thể nói lớp năm trước (bé già hơn 1 năm).
 * Ngày sinh ước tính (`ngaySinhUocTinhTuLop`) luôn nằm TRONG khoảng. Lớp/ngày không hợp lệ ⇒ `undefined`.
 */
export function khoangNgaySinhTheoLop(lop: number, homNay: string): { tu: string; den: string } | undefined {
  if (!laLopHopLe(lop) || !laNgayHopLe(homNay)) return undefined;
  const namNay = Number(homNay.slice(0, 4));
  const thang = Number(homNay.slice(5, 7));
  const namHoc = thang >= 9 ? namNay : namNay - 1;
  const y = namHoc - lop - 5;
  const som = thang === 9 ? y - 1 : y;
  const muon = thang >= 5 && thang <= 8 ? y + 1 : y;
  return { tu: `${som}-01-01`, den: `${muon}-12-31` };
}

// ───────────────────────── đọc / kiểm hình dạng ─────────────────────────

function chuanHoa(x: unknown): BeDangChon | null {
  if (typeof x !== "object" || x === null || Array.isArray(x)) return null;
  const o = x as Record<string, unknown>;
  if (o.v !== 1 || !NGUON.includes(o.nguon as NguonBe) || typeof o.luc !== "number" || !Number.isFinite(o.luc)) return null;
  const be: BeDangChon = { v: 1, nguon: o.nguon as NguonBe, luc: o.luc };
  if (laLopHopLe(o.lop)) {
    be.lop = o.lop;
    if (o.uocTinh === true) be.uocTinh = true;
  }
  if (laNgayHopLe(o.ns)) be.ns = o.ns;
  return be.lop === undefined && be.ns === undefined ? null : be;
}

function phanTich(chuoi: string | null): unknown {
  if (!chuoi) return null;
  try {
    return JSON.parse(chuoi);
  } catch {
    return null;
  }
}

/** `window.*Storage` có thể NÉM (cửa sổ riêng tư, bị chặn, chạy ở máy chủ). */
function kho(loai: "tab" | "may"): Storage | null {
  try {
    return loai === "tab" ? window.sessionStorage : window.localStorage;
  } catch {
    return null;
  }
}

function layChuoi(loai: "tab" | "may", khoa: string): string | null {
  try {
    return kho(loai)?.getItem(khoa) ?? null;
  } catch {
    return null;
  }
}

function xoaKhoa(loai: "tab" | "may", khoa: string): void {
  try {
    kho(loai)?.removeItem(khoa);
  } catch {
    /* không xoá được: không có gì để làm */
  }
}

/** Xoá bản giữ lâu của «bé đang chọn» (bỏ tích «giữ 30 ngày» / bấm xoá). Bản trong tab giữ nguyên. */
export function boBanGiuLau(): void {
  xoaKhoa("may", KHOA_BE_MAY);
}

function docBanMay(now: number): BeDangChon | null {
  const chuoi = layChuoi("may", KHOA_BE_MAY);
  if (chuoi === null) return null;
  // Không còn đồng ý giữ lâu (bỏ tích, hết hạn, bị xoá) ⇒ bản này không được phép tồn tại.
  if (hanGiuLau(now) === null) {
    boBanGiuLau();
    return null;
  }
  const o = phanTich(chuoi) as { v?: unknown; den?: unknown; be?: unknown } | null;
  const be = o && o.v === 1 && typeof o.den === "number" && o.den > now ? chuanHoa(o.be) : null;
  if (!be) boBanGiuLau(); // hỏng / quá hạn
  return be;
}

/** «Bé đang chọn» hiện tại (tab, hoặc bản giữ lâu nếu khách đã đồng ý; bản nào mới hơn thì lấy). Không có / hỏng / storage bị chặn ⇒ `null`. */
export function docBe(now: number = Date.now()): BeDangChon | null {
  const tab = chuanHoa(phanTich(layChuoi("tab", KHOA_BE_TAB)));
  const may = docBanMay(now);
  if (tab && may) return may.luc > tab.luc ? may : tab;
  return tab ?? may;
}

// ───────────────────────── ghi ─────────────────────────

function ghiRa(be: BeDangChon | null, now: number): void {
  try {
    const t = kho("tab");
    if (t) {
      if (be) t.setItem(KHOA_BE_TAB, JSON.stringify(be));
      else t.removeItem(KHOA_BE_TAB);
    }
  } catch {
    /* tab không cho lưu: công cụ chạy như cũ */
  }
  const den = be ? hanGiuLau(now) : null;
  if (be && den !== null) {
    try {
      kho("may")?.setItem(KHOA_BE_MAY, JSON.stringify({ v: 1, den, be }));
    } catch {
      boBanGiuLau(); // không cập nhật được thì đừng để lại bản CŨ.
    }
  } else {
    boBanGiuLau(); // chưa đồng ý (hoặc xoá hết) ⇒ không có bản trên máy.
  }
}

/**
 * Ghi MỘT phần của «bé đang chọn», GỘP với phần công cụ khác đã ghi (không xoá trường có sẵn trừ khi truyền `null`).
 * Nếu `lop` và `ns` đã cùng có mà lệch nhau hơn 1 lớp (nhiều khả năng là hai bé khác nhau), trường CŨ bị bỏ — trường vừa ghi thắng.
 * `homNay` («YYYY-MM-DD») để so lệch lớp; công cụ có đồng hồ riêng (Sức khỏe) truyền vào, mặc định giờ Việt Nam. Trả bản đã gộp (hoặc `null` nếu không còn gì). Không ném lỗi.
 */
export function ghiBe(phan: PhanBe, now: number = Date.now(), homNay: string = homNayVN(now)): BeDangChon | null {
  const cu = docBe(now);
  const be: BeDangChon = { v: 1, nguon: phan.nguon, luc: now, ...(cu?.lop !== undefined ? { lop: cu.lop } : {}), ...(cu?.uocTinh ? { uocTinh: true as const } : {}), ...(cu?.ns !== undefined ? { ns: cu.ns } : {}) };

  const ghiLop = phan.lop === null || laLopHopLe(phan.lop);
  const ghiNs = phan.ns === null || laNgayHopLe(phan.ns);
  if (phan.lop === null) delete be.lop;
  else if (laLopHopLe(phan.lop)) {
    be.lop = phan.lop;
    if (phan.lopUocTinh === true) be.uocTinh = true;
    else delete be.uocTinh;
  }
  if (phan.ns === null) delete be.ns;
  else if (laNgayHopLe(phan.ns)) be.ns = phan.ns;

  if (be.lop !== undefined && be.ns !== undefined) {
    const suy = lopTuNgaySinh(be.ns, homNay);
    if (suy === undefined || Math.abs(suy - be.lop) > LECH_LOP) {
      // Hai thứ không khớp: giữ cái VỪA ghi. Cả hai cùng vừa ghi ⇒ ngày sinh (chính xác hơn) thắng.
      if (ghiNs && phan.ns !== null) delete be.lop;
      else if (ghiLop && phan.lop !== null) delete be.ns;
    }
  }

  if (be.lop === undefined) delete be.uocTinh;
  const ra = be.lop === undefined && be.ns === undefined ? null : be;
  ghiRa(ra, now);
  return ra;
}

/** Xoá «bé đang chọn» ở cả tab lẫn bản giữ lâu. */
export function xoaBe(): void {
  xoaKhoa("tab", KHOA_BE_TAB);
  boBanGiuLau();
}

/** Khách vừa tích «giữ lâu»: nhân bản trong tab sang máy (cùng hạn). Không có gì để nhân / máy không cho ghi ⇒ không làm gì. */
export function nhanBeSangMay(now: number = Date.now()): void {
  const tab = chuanHoa(phanTich(layChuoi("tab", KHOA_BE_TAB)));
  if (tab) ghiRa(tab, now);
}

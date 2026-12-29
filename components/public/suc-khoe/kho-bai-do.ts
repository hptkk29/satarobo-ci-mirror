/**
 * NƠI GIỮ BÀI ĐANG LÀM của «Sức khỏe cả nhà» V2 (công cụ nhỏ + bài dở của Sổ). Bài này có tuổi / tháng năm sinh, giới tính, câu trả lời và
 * số đo — dữ liệu sức khỏe, thường là của trẻ.
 *
 * OD-07 (kiểm toán F5, 30/11/2026): không giữ lâu trên máy (có thể dùng chung) khi phụ huynh chưa đồng ý.
 *  · MẶC ĐỊNH chỉ trong tab (`sessionStorage`): lỡ rời trang rồi quay lại trong tab đó vẫn làm tiếp được; đóng tab là mất.
 *  · Phụ huynh TỰ TÍCH «Lưu trên máy này 30 ngày» (không tích sẵn) ⇒ thêm MỘT bản ở `localStorage`, hạn CỐ ĐỊNH tính từ lúc tích
 *    (ghi thêm không gia hạn), quá hạn là không đọc nữa và bị xoá. Có nút xoá.
 *  · Hai khoá cũ mà bản trước ghi thẳng vào `localStorage` (không hạn, không hỏi) bị XOÁ ngay khi đọc.
 *  · KHÔNG đụng sổ `sata.suc-khoe.v1` (OD-03 giữ nguyên).
 */
import { docSoLuu, KHOA_LUU } from "./luu-tru";

export const KHOA_CONG_CU = "sata.suc-khoe.cong-cu.v1";
export const KHOA_PHIEN_DO = "sata.suc-khoe.phien-do.v1";
const KHOA_BAI = [KHOA_CONG_CU, KHOA_PHIEN_DO] as const;
export type KhoaBai = (typeof KHOA_BAI)[number];

export const KHOA_GIU_LAU = "sata.suc-khoe.bai-giu-30-ngay.v1";
export const SO_NGAY_GIU = 30;
const HAN_MS = SO_NGAY_GIU * 86_400_000;
/** Hạn xa hơn mức hợp lệ chừng này ⇒ đồng hồ lệch hoặc bị sửa tay, không tin. */
const LECH_TOI_DA_MS = 86_400_000;

type BanGiu = { v: 1; den: number; du: Partial<Record<KhoaBai, string>> };

/** Truy cập `window.*Storage` có thể NÉM (cửa sổ riêng tư, bị chặn). */
function kho(loai: "tab" | "may"): Storage | null {
  try {
    return loai === "tab" ? window.sessionStorage : window.localStorage;
  } catch {
    return null;
  }
}

/** Dọn bản bài làm mà phiên bản trước ghi thẳng vào máy. */
export function donKhoaCu(): void {
  for (const k of KHOA_BAI) {
    try {
      kho("may")?.removeItem(k);
    } catch {
      /* máy không cho ghi: không có gì để dọn */
    }
  }
}

export function xoaGiuLau(): void {
  try {
    kho("may")?.removeItem(KHOA_GIU_LAU);
  } catch {
    /* bỏ qua */
  }
}

function docBanGiu(now: number): BanGiu | null {
  let chuoi: string | null;
  try {
    chuoi = kho("may")?.getItem(KHOA_GIU_LAU) ?? null;
  } catch {
    return null;
  }
  if (!chuoi) return null;
  try {
    const o = JSON.parse(chuoi) as Partial<BanGiu> | null;
    if (o?.v === 1 && typeof o.den === "number" && o.den > now && o.den - now <= HAN_MS + LECH_TOI_DA_MS && typeof o.du === "object" && o.du !== null) {
      const du: BanGiu["du"] = {};
      for (const k of KHOA_BAI) if (typeof o.du[k] === "string") du[k] = o.du[k];
      return { v: 1, den: o.den, du };
    }
  } catch {
    /* hỏng ⇒ xoá bên dưới */
  }
  xoaGiuLau();
  return null;
}

/** Hạn (ms) của bản giữ lâu đang còn hiệu lực; `null` = phụ huynh không chọn giữ, hoặc đã hết hạn. */
export function hanGiuLau(now: number = Date.now()): number | null {
  return docBanGiu(now)?.den ?? null;
}

export function docBai(khoa: KhoaBai, now: number = Date.now()): string | null {
  donKhoaCu();
  const giu = docBanGiu(now);
  if (giu) return giu.du[khoa] ?? null;
  try {
    return kho("tab")?.getItem(khoa) ?? null;
  } catch {
    return null;
  }
}

/** `chuoi = null` ⇒ xoá. Trả `false` khi TAB không cho lưu (giao diện không được hứa «quay lại làm tiếp»). */
export function ghiBai(khoa: KhoaBai, chuoi: string | null, now: number = Date.now()): boolean {
  let duocTab = false;
  try {
    const t = kho("tab");
    if (t) {
      if (chuoi === null) t.removeItem(khoa);
      else t.setItem(khoa, chuoi);
      duocTab = true;
    }
  } catch {
    duocTab = false;
  }
  const giu = docBanGiu(now);
  if (giu) {
    if (chuoi === null) delete giu.du[khoa];
    else giu.du[khoa] = chuoi;
    try {
      kho("may")?.setItem(KHOA_GIU_LAU, JSON.stringify(giu));
    } catch {
      xoaGiuLau(); // không cập nhật được thì đừng để lại bản CŨ (có thể còn câu phụ huynh vừa xoá).
    }
  }
  return duocTab;
}

/** Phụ huynh vừa tích: chụp bài đang có trong tab sang máy. Trả hạn, hoặc `null` nếu máy không cho lưu. */
export function batGiuLau(now: number = Date.now()): number | null {
  const du: BanGiu["du"] = {};
  for (const k of KHOA_BAI) {
    const v = docBai(k, now);
    if (v !== null) du[k] = v;
  }
  const den = now + HAN_MS;
  try {
    const m = kho("may");
    if (!m) return null;
    m.setItem(KHOA_GIU_LAU, JSON.stringify({ v: 1, den, du } satisfies BanGiu));
    return den;
  } catch {
    return null;
  }
}

/** Bỏ tích / bấm xoá: bài đang mở vẫn còn trong tab, bản trên máy mất. */
export function tatGiuLau(now: number = Date.now()): void {
  const giu = docBanGiu(now);
  if (giu) {
    // Tab này có thể mở sau khi đã tích ở lần trước (tab trống): chép lại để bài không biến mất ngay trước mắt.
    for (const k of KHOA_BAI) {
      try {
        const t = kho("tab");
        if (giu.du[k] !== undefined) t?.setItem(k, giu.du[k]);
      } catch {
        /* tab không cho lưu */
      }
    }
  }
  xoaGiuLau();
}

/** Còn dữ liệu sức khỏe nào trên máy (sổ gia đình có người, bài đang làm ở tab hoặc bản giữ 30 ngày). Đọc không được ⇒ coi như CÒN. */
export function conDuLieuSucKhoeTrenMay(now: number = Date.now()): boolean {
  try {
    const so = window.localStorage.getItem(KHOA_LUU);
    if (so !== null && docSoLuu(so)?.ds.length !== 0) return true;
    return conBaiDangLamTrenMay(now);
  } catch {
    return true;
  }
}

/** Như trên nhưng KHÔNG xét sổ — cho nơi vừa xoá người cuối mà sổ chỉ được ghi lại ở lượt vẽ sau. */
export function conBaiDangLamTrenMay(now: number = Date.now()): boolean {
  try {
    const giu = docBanGiu(now);
    return KHOA_BAI.some((k) => window.sessionStorage.getItem(k) !== null || giu?.du[k] !== undefined);
  } catch {
    return true;
  }
}

/** Ghi thử rồi xoá: biết ngay kho có cho lưu không. */
export function thuGhi(loai: "tab" | "may"): boolean {
  try {
    const s = kho(loai);
    if (!s) return false;
    s.setItem("sata.suc-khoe.thu", "1");
    s.removeItem("sata.suc-khoe.thu");
    return true;
  } catch {
    return false;
  }
}

/** «dd/mm/yyyy» theo giờ Việt Nam. */
export function ngayHetHan(den: number): string {
  const d = new Date(den + 7 * 3_600_000).toISOString();
  return `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
}

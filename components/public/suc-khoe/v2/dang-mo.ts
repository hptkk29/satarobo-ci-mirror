/**
 * «Kết quả của công cụ nào vừa xem» — để rời trang rồi Back TRONG CÙNG TAB (vd từ trang nhận quà) thì về đúng màn kết quả, NHƯNG chỉ khi tab đó
 * vừa tương tác trong `HAN_MO_LAI_MS` (15 phút, quyết định của Điều phối 01/12 theo yêu cầu Owner «tránh tự hiện kết quả cũ trên máy / tab dùng chung»):
 *  · quá hạn, tab mới, mở lại tab đã đóng ⇒ màn nhập, KHÔNG dữ liệu cũ (bài của công cụ đó bị bỏ, trừ khi phụ huynh tự chọn giữ 30 ngày trên máy);
 *  · vào lại bằng đường KHÔNG phải Back/Forward/tải lại (bấm menu, gõ địa chỉ: mục lịch sử mới, không mang dấu) ⇒ không tự bày kết quả;
 *  · «Xoá kết quả này» xoá dấu ngay nên Back không sống lại.
 * Chỉ có dấu khi ĐANG XEM kết quả; phiếu đang điền dở giữ nguyên cách cũ (về danh sách, ghi «Có bài đang làm dở»).
 * CHỈ `sessionStorage`: không lên máy, không theo bản giữ 30 ngày, không cookie, không URL. Chỉ có tên công cụ + mốc thời gian tương tác cuối, không
 * câu trả lời hay số đo; không còn bài trong tab thì dấu này không mở được gì.
 */
import { MA_CONG_CU, type MaCongCu } from "@/lib/suc-khoe/cong-cu/adapter";

export const KHOA_DANG_MO = "sata.suc-khoe.dang-mo.v1";
/** Dấu của «màn kết quả» trong lịch sử trình duyệt: chỉ TÊN CÔNG CỤ, URL không đổi. (Router của Next tự chép trạng thái của nó vào mục ta đẩy.) */
export const KHOA_LICH_SU = "sataKetQuaSucKhoe";
/** Back chỉ sống lại kết quả khi tab đã yên không quá chừng này. */
export const HAN_MO_LAI_MS = 15 * 60_000;
/** Mốc ở tương lai quá chừng này ⇒ đồng hồ lệch hoặc dấu bị sửa tay: coi như hết hạn. */
const LECH_DONG_HO_MS = 60_000;
/** Tương tác dày thì chỉ ghi lại mốc mỗi chừng này. */
export const GIAN_CACH_GHI_MOC_MS = 5_000;

export type DauDangMo = { ma: MaCongCu; luc: number };

export function docDauDangMo(): DauDangMo | null {
  try {
    const o = JSON.parse(window.sessionStorage.getItem(KHOA_DANG_MO) ?? "null") as { v?: unknown; kq?: unknown; t?: unknown } | null;
    if (o?.v !== 1 || typeof o.t !== "number" || !Number.isFinite(o.t)) return null;
    const ma = MA_CONG_CU.find((m) => m === o.kq);
    return ma ? { ma, luc: o.t } : null;
  } catch {
    return null;
  }
}

export function docDangMo(): MaCongCu | null {
  return docDauDangMo()?.ma ?? null;
}

/** `null` ⇒ bỏ dấu. `luc` là mốc tương tác cuối (mặc định bây giờ). */
export function ghiDangMo(ma: MaCongCu | null, luc: number = Date.now()): void {
  try {
    if (ma) window.sessionStorage.setItem(KHOA_DANG_MO, JSON.stringify({ v: 1, kq: ma, t: luc }));
    else window.sessionStorage.removeItem(KHOA_DANG_MO);
  } catch {
    /* máy không cho lưu: quay lại thì về danh sách công cụ như trước */
  }
}

export const daHetHan = (d: DauDangMo, bay: number): boolean => {
  const tuoi = bay - d.luc;
  return !(tuoi >= -LECH_DONG_HO_MS && tuoi <= HAN_MO_LAI_MS);
};

/** Dấu còn trong hạn nhưng mục lịch sử đang đứng không mang dấu của đúng công cụ này ⇒ không phải Back/Forward/tải lại ⇒ không tự bày. */
export type TinhTrangDau = "mo-lai" | "het-han" | "khong-phai-back";

export function xetDauDangMo(d: DauDangMo, bay: number, trangThaiLichSu: unknown): TinhTrangDau {
  if (daHetHan(d, bay)) return "het-han";
  const o = typeof trangThaiLichSu === "object" && trangThaiLichSu !== null ? (trangThaiLichSu as Record<string, unknown>) : null;
  return o?.[KHOA_LICH_SU] === d.ma ? "mo-lai" : "khong-phai-back";
}

/** Dấu đang có mà đã quá hạn (đọc tại thời điểm gọi). */
export function dauDaHetHan(bay: number = Date.now()): boolean {
  const d = docDauDangMo();
  return !!d && daHetHan(d, bay);
}

/**
 * Trang về từ bộ nhớ đệm «đi lùi/đi tới» (bfcache) giữ NGUYÊN màn lúc rời — kể cả màn kết quả của người trước. Hễ dấu đã quá hạn thì tải lại để
 * đi qua đường nạp bình thường (màn nhập, bài cũ bị bỏ). Trong hạn thì để nguyên (đúng như Back). Trả hàm gỡ.
 */
export function dangKyLamMoiKhiVeTuBfcache(canLamMoi: () => boolean = () => dauDaHetHan(), lamMoi: () => void = () => window.location.reload()): () => void {
  const nghe = (e: Event) => {
    if ((e as PageTransitionEvent).persisted && canLamMoi()) lamMoi();
  };
  window.addEventListener("pageshow", nghe);
  return () => window.removeEventListener("pageshow", nghe);
}

/**
 * Đang xem kết quả của `ma`: mỗi lần tương tác (chạm, bấm phím, cuộn) và lúc rời trang / ẩn tab thì ghi lại mốc «tương tác cuối» của dấu.
 * Trả hàm gỡ. `bay` để test không đọc đồng hồ thật.
 */
export function ghiMocTuongTac(ma: MaCongCu, bay: () => number = Date.now): () => void {
  let cuoi = bay(); // dấu vừa được ghi lúc dựng màn kết quả
  const ghi = (ep: boolean) => (): void => {
    const t = bay();
    if (!ep && t - cuoi < GIAN_CACH_GHI_MOC_MS && t >= cuoi) return;
    cuoi = t;
    ghiDangMo(ma, t);
  };
  const nhe = ghi(false);
  const ngay = ghi(true);
  const an = () => {
    if (document.visibilityState === "hidden") ngay();
  };
  const sk = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
  for (const s of sk) window.addEventListener(s, nhe, { passive: true, capture: true });
  window.addEventListener("pagehide", ngay);
  document.addEventListener("visibilitychange", an);
  return () => {
    for (const s of sk) window.removeEventListener(s, nhe, { capture: true });
    window.removeEventListener("pagehide", ngay);
    document.removeEventListener("visibilitychange", an);
  };
}

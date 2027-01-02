/**
 * Nhắc cập nhật sổ sức khỏe — TÙY CHỌN, mặc định TẮT, chỉ hiện trên màn khi mở cổng ở máy này. Không email, không Zalo, không cron, không máy chủ.
 * Chỉ nhớ nhịp nhắc + ngày đo gần nhất (không tên, không số đo).
 */
import { laNgayHopLe } from "@/lib/format/thoi-gian-vn";

export const KHOA_NHAC = "sata.portal-suc-khoe.nhac.v1";
export const NHIP_NHAC = [1, 3, 6] as const;
export type NhacLich = { thang: (typeof NHIP_NHAC)[number]; moc: string | null; hoanToi: string | null };

export function docNhac(chuoi: string | null): NhacLich | null {
  try {
    const x = JSON.parse(chuoi ?? "null") as Partial<NhacLich> | null;
    const thang = NHIP_NHAC.find((t) => t === x?.thang);
    if (!x || !thang) return null;
    const ngay = (d: unknown) => (typeof d === "string" && laNgayHopLe(d) ? d : null);
    return { thang, moc: ngay(x.moc), hoanToi: ngay(x.hoanToi) };
  } catch {
    return null;
  }
}

/** Cộng tháng, kẹp về cuối tháng khi ngày không có (31/01 + 1 tháng = 28/02). */
export function congThang(iso: string, thang: number): string {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  const cuoi = new Date(Date.UTC(y, m - 1 + thang + 1, 0));
  cuoi.setUTCDate(Math.min(d, cuoi.getUTCDate()));
  return cuoi.toISOString().slice(0, 10);
}
export function congNgay(iso: string, ngay: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + ngay * 86_400_000).toISOString().slice(0, 10);
}

export const denHan = (n: NhacLich | null, homNay: string): boolean => !!n?.moc && congThang(n.moc, n.thang) <= homNay && (n.hoanToi === null || n.hoanToi <= homNay);

export function layNhac(): NhacLich | null {
  try {
    return docNhac(window.localStorage.getItem(KHOA_NHAC));
  } catch {
    return null;
  }
}
/** `false` = trình duyệt không cho lưu. */
export function luuNhac(n: NhacLich | null): boolean {
  try {
    if (n) window.localStorage.setItem(KHOA_NHAC, JSON.stringify(n));
    else window.localStorage.removeItem(KHOA_NHAC);
    return true;
  } catch {
    return false;
  }
}

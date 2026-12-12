// lib/parttime/ke-hoach-dong-bo-luoi.ts — KẾ HOẠCH đồng bộ lưới ca từ Phân công cho một khoảng ngày (backfill). THUẦN, không chạm DB.
// Dùng bởi scripts/parttime/dong-bo-luoi-tu-truc.ts (cổng ghi Wave 1). Luật từng ô = `quyetDinhDongBo` (dong-bo-luoi-ca.ts), không viết lại ở đây.
import { quyetDinhDongBo, GHI_CHU_PHAN_CONG } from "./dong-bo-luoi-ca";

export type OHienCo = { source: string; templateCode: string; note: string | null };
export type DongGhiLuoi = { userId: string; ngay: string; hanhDong: "GHI" | "XOA"; code: string | null };
export type KeHoachLuoi = { ghi: DongGhiLuoi[]; boQua: { userId: string; ngay: string; lyDo: string }[] };

/**
 * `truc`: ca trực còn sống theo (người, ngày). `o`: ô lưới ACTIVE hiện có theo (người, ngày). Khoá = `${userId}|${YYYY-MM-DD}`.
 * Duyệt hợp của hai tập khoá: ngày có trực + ngày có ô do Phân công ghi mà hết trực (mồ côi ⇒ XOA).
 * Ô ĐÃ KHỚP (cùng mã; nếu là ô do Phân công ghi thì cũng cùng dấu) ⇒ không ghi lại.
 */
export function lapKeHoachLuoi(truc: ReadonlyMap<string, readonly string[]>, o: ReadonlyMap<string, OHienCo>): KeHoachLuoi {
  const khoa = [...new Set([...truc.keys(), ...[...o.entries()].filter(([, v]) => v.note === GHI_CHU_PHAN_CONG).map(([k]) => k)])].sort();
  const ghi: DongGhiLuoi[] = [];
  const boQua: KeHoachLuoi["boQua"] = [];
  for (const k of khoa) {
    const [userId, ngay] = k.split("|");
    const hien = o.get(k) ?? null;
    const q = quyetDinhDongBo(truc.get(k) ?? [], hien);
    if (q.loai === "BO_QUA") { boQua.push({ userId, ngay, lyDo: q.lyDo }); continue; }
    if (q.loai === "XOA") { ghi.push({ userId, ngay, hanhDong: "XOA", code: null }); continue; }
    if (hien && hien.templateCode === q.code) { boQua.push({ userId, ngay, lyDo: "đã khớp" }); continue; }
    ghi.push({ userId, ngay, hanhDong: "GHI", code: q.code });
  }
  return { ghi, boQua };
}

/** Mỗi dòng = một ô sẽ ghi/xoá. Chỉ id + ngày + mã ô — KHÔNG tên/SĐT. */
export function dongDauRaLuoi(ghi: readonly DongGhiLuoi[]): string[] {
  return ghi.map((g) => ["dong-bo-luoi-tu-truc/v1", g.userId, g.ngay, g.hanhDong, g.code ?? "-"].join("|"));
}

const RE_NGAY = /^\d{4}-\d{2}-\d{2}$/;
export function docKhoangNgay(tu: string | null, den: string | null): { ok: true; tu: string; den: string } | { ok: false; loi: string } {
  if (!tu || !den || !RE_NGAY.test(tu) || !RE_NGAY.test(den)) return { ok: false, loi: "Thiếu hoặc sai khuôn --tu=YYYY-MM-DD --den=YYYY-MM-DD." };
  if (tu > den) return { ok: false, loi: "--tu phải ≤ --den." };
  const ngay = (Date.parse(`${den}T00:00:00Z`) - Date.parse(`${tu}T00:00:00Z`)) / 86_400_000;
  if (!(ngay >= 0) || ngay > 92) return { ok: false, loi: "Khoảng ngày tối đa 93 ngày." };
  return { ok: true, tu, den };
}

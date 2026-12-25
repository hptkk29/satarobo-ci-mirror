/**
 * Báo cáo «link giới thiệu (aff) theo trang Góc gia đình» — phần tính THUẦN (Owner 23/12/2026: QLCS xem lượt bấm, lượt điền SĐT và lead của aff nào).
 * Đầu vào do `./aff.ts` đọc từ DB; ở đây chỉ gom số, không truy vấn.
 *
 * Trục và giới hạn — màn hình phải nói đúng như vậy:
 *  - lượt bấm gom theo TRANG CỦA LINK (`AffiliateTrackingAsset.landingPath`);
 *  - lead «điền SĐT» gom theo TRANG của lead = trang tạo lead (`Lead.landingPage`: phiếu nhận quà, lưu bài DISC, tải ebook đều ghi `/disc` · `/suc-khoe` ·
 *    `/tu-sach`) ∪ các bộ quà đã nhận (`Lead.familyGifts` — lead cũ nhận thêm quà giữ `landingPage` cũ). Một lead dính hai trang được đếm ở CẢ HAI hàng;
 *  - «nhận quà» = bộ quà của đúng trang đó có trong `familyGifts` (lưu bài DISC / tải ebook là điền SĐT nhưng KHÔNG cấp bộ quà);
 *  - học thử / ghi danh là trạng thái HIỆN TẠI của lead, không phải «nhờ quà»;
 *  - đếm theo LEAD, không theo referral ⇒ không bằng số «referral» ở màn Affiliate (màn đó đếm referral theo trạng thái).
 */
import { NGUON_QUA, type NguonQua } from "../hop-dong";
import { docGiaiDoan, docNguonDaCap } from "./lead";

/** Trang công khai của từng bộ quà — đường dẫn mà link aff trỏ tới (đo PROD 23/12/2026: asset chỉ có `/`, `/disc`, `/suc-khoe`, `/tu-sach`). */
export const DUONG_TRANG_QUA: Record<NguonQua, string> = { disc: "/disc", "suc-khoe": "/suc-khoe", "tu-sach": "/tu-sach" };

/** Trần danh sách từng lead (mới nhất trước) — màn nói rõ khi bị cắt. */
export const TOI_DA_DONG_LEAD = 200;

/** `landingPath` / `landingPage` ⇒ bộ quà của trang; trang ngoài Góc gia đình (vd `/`) ⇒ null. Bỏ query/hash, dấu `/` cuối, chữ hoa. */
export function nguonCuaDuong(duong: string | null | undefined): NguonQua | null {
  if (!duong) return null;
  const sach = duong.split(/[?#]/)[0]!.trim().toLowerCase().replace(/\/+$/, "") || "/";
  return NGUON_QUA.find((n) => DUONG_TRANG_QUA[n] === sach) ?? null;
}

/** Các trang Góc gia đình mà một lead thuộc về: trang tạo lead ∪ bộ quà đã nhận, theo thứ tự `NGUON_QUA`. */
export function trangCuaLead(l: { landingPage: string | null; familyGifts: readonly string[] | null }): NguonQua[] {
  const tu = nguonCuaDuong(l.landingPage);
  const qua = docNguonDaCap(l.familyGifts);
  return NGUON_QUA.filter((n) => n === tu || qua.includes(n));
}

export type TaiSanLink = { id: string; landingPath: string; partyId: string };
export type DemLuotBam = { assetId: string; outcome: string; n: number };
export type DongLeadAff = {
  landingPage: string | null;
  familyGifts: readonly string[] | null;
  familyConsentStage: string | null;
  convertedAt: Date | null;
  hocThu: boolean;
  /** Đối tác của referral còn hiệu lực gần nhất; null = lead không qua link aff. */
  partyId: string | null;
};

export type SoDem = { lead: number; nhanQua: number; tuVan: number; hocThu: number; ghiDanh: number };
export type SoDoiTac = SoDem & { partyId: string; bam: number };
export type SoTrang = {
  nguon: NguonQua;
  /** Lượt bấm hợp lệ (`outcome = OK`) vào link aff của trang. */
  bam: number;
  /** Lượt bấm vào link đã thu hồi / hết hạn (vẫn được ghi lại). */
  bamLinkHong: number;
  /** Mọi lead điền SĐT ở trang (mọi nguồn). */
  tong: SoDem;
  /** Phần không qua link aff. */
  khongAff: SoDem;
  doiTac: SoDoiTac[];
};

const rongDem = (): SoDem => ({ lead: 0, nhanQua: 0, tuVan: 0, hocThu: 0, ghiDanh: 0 });

export function tinhBaoCaoAff(p: { taiSan: readonly TaiSanLink[]; luotBam: readonly DemLuotBam[]; lead: readonly DongLeadAff[] }): SoTrang[] {
  const trang = new Map<NguonQua, { bam: number; bamLinkHong: number; tong: SoDem; khongAff: SoDem; doiTac: Map<string, SoDoiTac> }>(
    NGUON_QUA.map((n) => [n, { bam: 0, bamLinkHong: 0, tong: rongDem(), khongAff: rongDem(), doiTac: new Map() }]),
  );
  const doiTacCua = (n: NguonQua, partyId: string): SoDoiTac => {
    const m = trang.get(n)!.doiTac;
    let d = m.get(partyId);
    if (!d) m.set(partyId, (d = { partyId, bam: 0, ...rongDem() }));
    return d;
  };

  const taiSan = new Map(p.taiSan.map((a) => [a.id, a]));
  for (const c of p.luotBam) {
    const a = taiSan.get(c.assetId);
    const n = a ? nguonCuaDuong(a.landingPath) : null;
    if (!a || !n) continue;
    const t = trang.get(n)!;
    if (c.outcome === "OK") {
      t.bam += c.n;
      doiTacCua(n, a.partyId).bam += c.n;
    } else t.bamLinkHong += c.n;
  }

  for (const l of p.lead) {
    const qua = docNguonDaCap(l.familyGifts);
    const tuVan = docGiaiDoan(l.familyConsentStage) === "TU_VAN";
    const ghiDanh = l.convertedAt !== null;
    for (const n of trangCuaLead(l)) {
      const t = trang.get(n)!;
      for (const s of [t.tong, l.partyId ? doiTacCua(n, l.partyId) : t.khongAff]) {
        s.lead += 1;
        if (qua.includes(n)) s.nhanQua += 1;
        if (tuVan) s.tuVan += 1;
        if (l.hocThu) s.hocThu += 1;
        if (ghiDanh) s.ghiDanh += 1;
      }
    }
  }

  return NGUON_QUA.map((n) => {
    const t = trang.get(n)!;
    const doiTac = [...t.doiTac.values()].sort((a, b) => b.lead - a.lead || b.bam - a.bam || a.partyId.localeCompare(b.partyId));
    return { nguon: n, bam: t.bam, bamLinkHong: t.bamLinkHong, tong: t.tong, khongAff: t.khongAff, doiTac };
  });
}

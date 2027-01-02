/**
 * Phần Ở LẠI MÁY khi phụ huynh lưu sổ trong tài khoản, và phép chuẩn bị đưa sổ trên máy lên. Không đụng `sata.portal-suc-khoe.v1` (sổ trên máy).
 *  - bổ sung: giới tính, mức vận động, thai kỳ, bệnh nền, vai trò trong nhà — công thức cần nhưng KHÔNG gửi lên máy chủ. Khoá theo id thành viên, không kèm tên.
 *    Khi ba mẹ bấm lưu một báo cáo, tài khoản nhận riêng giới tính và CÓ/KHÔNG việc cần hỏi bác sĩ của báo cáo đó.
 *  - thử thách đã tích.
 */
import { chuCua, cauTheoMa, MA_CAU, type TraLoiBaoCao } from "@/lib/suc-khoe/bao-cao/cau-hoi";
import { laTre, layHomNay } from "@/lib/suc-khoe/dong-co-goc";
import { laTreEm, type Ban, type HoatDong, type KhaoSatDaLam, type NguoiCong } from "@/lib/suc-khoe/so-cong";
import {
  boCauHopLe,
  docTraLoi,
  duLieuNguoiHopLe,
  gonTraLoi,
  ngaySinhTuThang,
  nguoiNhapSchema,
  nhomTuoiTai,
  PHIEN_BAN_CAU_HOI,
  type BoCau,
  type NguoiNhap,
  type SoTaiKhoan,
  type ThanhVien,
} from "@/lib/suc-khoe/so-may-chu";

export const KHOA_BO_SUNG = "sata.portal-suc-khoe.tai-khoan.v1";

export type BoSung = { gt: "nu" | "nam" | null; hoatDong: HoatDong; mt: boolean; benhNen: boolean; vt: string };
export type TrenMay = { boSung: Record<string, BoSung>; thu: Record<string, boolean[]> };
export const TREN_MAY_TRONG: TrenMay = { boSung: {}, thu: {} };

const laDoiTuong = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

export function docTrenMay(chuoi: string | null): TrenMay {
  let tho: unknown;
  try {
    tho = JSON.parse(chuoi ?? "null");
  } catch {
    return TREN_MAY_TRONG;
  }
  if (!laDoiTuong(tho)) return TREN_MAY_TRONG;
  const kq: TrenMay = { boSung: {}, thu: {} };
  if (laDoiTuong(tho.boSung))
    for (const [k, b] of Object.entries(tho.boSung))
      if (laDoiTuong(b))
        kq.boSung[k] = {
          gt: b.gt === "nam" || b.gt === "nu" ? b.gt : null,
          hoatDong: b.hoatDong === "it" || b.hoatDong === "nhieu" ? b.hoatDong : "vua",
          mt: b.mt === true,
          benhNen: b.benhNen === true,
          vt: typeof b.vt === "string" ? b.vt.slice(0, 20) : "Người thân khác",
        };
  if (laDoiTuong(tho.thu)) for (const [k, v] of Object.entries(tho.thu)) if (Array.isArray(v) && v.length === 3) kq.thu[k] = v.map((x) => x === true);
  return kq;
}

/** Thành viên trong tài khoản + bổ sung trên máy ⇒ hình dạng mà màn cổng đang vẽ. */
export function thanhNguoiCong(n: ThanhVien, bs: BoSung | undefined): NguoiCong {
  const ns = ngaySinhTuThang(n.thangSinh, layHomNay());
  const tre = laTreEm(ns);
  const bo: BoCau = tre ? "tre" : "lon";
  const ks = n.khaoSat.find((k) => k.docDuoc && k.bo === bo);
  return {
    id: n.id,
    ten: n.ten,
    vt: bs?.vt ?? (tre ? "Con" : "Người lớn"),
    ns,
    gt: bs?.gt ?? null,
    hoatDong: bs?.hoatDong ?? "vua",
    mt: bs?.mt ?? false,
    benhNen: bs?.benhNen ?? false,
    ban: n.lanDo.map((d): Ban => ({ id: d.id, ngay: d.ngay, cao: d.cao, nang: d.nang, eo: null })),
    ks: ks ? ({ ngay: ks.ngay, ai: "lưu trong tài khoản", tl: ks.tl } satisfies KhaoSatDaLam) : null,
  };
}

const ma = (s: string) => s.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 64);
/** Dấu ngắn của câu trả lời: đưa lên lại cùng một khảo sát thì không nhân đôi, khảo sát làm lại trong ngày vẫn là lần khác. */
const dau = (s: string) => Array.from(s).reduce((h, c) => (h * 33 + c.charCodeAt(0)) >>> 0, 5381).toString(36);

export type ChuanBiNhap = { nguoi: NguoiNhap[]; /** Số lần đo + khảo sát trên máy không đúng khuôn nên không đưa lên. */ boQua: number };
/** `ten`: tên gọi đã sửa ở bước xem lại, theo id trên máy. `null` = còn tên chưa hợp lệ. */
export function chuanBiNhap(ds: readonly NguoiCong[], ten: Record<string, string>, homNay: string): ChuanBiNhap | null {
  const nguoi: NguoiNhap[] = [];
  let boQua = 0;
  for (const n of ds) {
    const thangSinh = n.ns.slice(0, 7);
    const hop = (p: Pick<NguoiNhap, "lanDo" | "khaoSat">) => duLieuNguoiHopLe({ thangSinh, ...p }, homNay);
    const lanDo = n.ban.map((b) => ({ khoa: ma(b.id), ngay: b.ngay, cao: b.cao, nang: b.nang })).filter((d) => hop({ lanDo: [d], khaoSat: null }));
    boQua += n.ban.length - lanDo.length;
    let khaoSat: NguoiNhap["khaoSat"] = null;
    if (n.ks) {
      const tl = gonTraLoi(n.ks.tl);
      const bo: BoCau = laTre(nhomTuoiTai(n.ns, n.ks.ngay)) ? "tre" : "lon";
      const k = { khoa: `ks-${n.ks.ngay}-${dau(JSON.stringify(tl))}`, ngay: n.ks.ngay, bo, phienBan: PHIEN_BAN_CAU_HOI, tl } as const;
      if (boCauHopLe(thangSinh, k.ngay).includes(bo) && hop({ lanDo: [], khaoSat: k })) khaoSat = k;
      else boQua += 1;
    }
    if (lanDo.length === 0) continue;
    const p = nguoiNhapSchema.safeParse({ khoa: ma(n.id), ten: ten[n.id] ?? n.ten, thangSinh, lanDo, khaoSat });
    if (!p.success) return null;
    nguoi.push(p.data);
  }
  return { nguoi, boQua };
}

/** Giữ bổ sung + thử thách của người vừa đưa lên: khớp mã chống trùng (= id trên máy) với id trong tài khoản. */
export function noiBoSung(cu: TrenMay, ds: readonly NguoiCong[], thu: Record<string, boolean[]>, so: SoTaiKhoan): TrenMay {
  const kq: TrenMay = { boSung: { ...cu.boSung }, thu: { ...cu.thu } };
  for (const n of ds) {
    const id = so.nguoi.find((x) => x.khoa === ma(n.id))?.id;
    if (!id) continue;
    kq.boSung[id] ??= { gt: n.gt, hoatDong: n.hoatDong, mt: n.mt, benhNen: n.benhNen, vt: n.vt };
    if (thu[n.id]) kq.thu[id] ??= thu[n.id]!;
  }
  return kq;
}

const bangChuBaoCao = (tl: TraLoiBaoCao, ten: string, tre: boolean) =>
  MA_CAU.flatMap((id) => (tl[id] ? [{ cau: cauTheoMa(id).hoi.replaceAll("{ten}", ten), traLoi: tl[id].map((x) => chuCua(id, x, tre)).join(", ") }] : []));

/** Bản sao đầy đủ để tải về: phần trong tài khoản (kèm câu hỏi/câu trả lời bằng chữ), phần bổ sung, sổ và các báo cáo trên máy này. */
export function banSaoTaiKhoan(so: SoTaiKhoan, trenMay: TrenMay, soTrenMay: unknown, baoCaoTrenMay: unknown): string {
  return JSON.stringify(
    {
      v: 2,
      trongTaiKhoan: { ...so, nguoi: so.nguoi.map((n) => ({ ...n, khaoSat: n.khaoSat.map((k) => ({ ...k, bangChu: k.docDuoc ? docTraLoi(k.bo, k.tl, n.ten).map((c) => ({ cau: c.cau, traLoi: c.traLoi })) : [] })), baoCao: n.baoCao.map((b) => ({ ...b, bangChu: bangChuBaoCao(b.tl, n.ten, laTre(nhomTuoiTai(ngaySinhTuThang(n.thangSinh, b.ngay), b.ngay))) })) })) },
      trenMayNay: { boSung: trenMay.boSung, thuThach: trenMay.thu, so: soTrenMay, baoCao: baoCaoTrenMay },
    },
    null,
    2,
  );
}

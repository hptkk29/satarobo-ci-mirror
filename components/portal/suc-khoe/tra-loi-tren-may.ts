/**
 * Câu trả lời của BÁO CÁO CÁ NHÂN TRÊN MÁY này. Chỉ lên tài khoản khi ba mẹ đã đồng ý văn bản hiện hành VÀ bấm lưu từng báo cáo; tệp này không gọi mạng.
 * Gồm cả lịch sử các lần làm báo cáo (FIX-05). Khoá theo id thành viên, không kèm tên. Người đã bị xoá khỏi sổ thì câu trả lời bị xoá theo.
 */
import { docTraLoiBaoCao, type MaCau, type TraLoiBaoCao } from "@/lib/suc-khoe/bao-cao/cau-hoi";
import { laTre } from "@/lib/suc-khoe/dong-co-goc";
import { laTreEm, type Ban, type NguoiCong } from "@/lib/suc-khoe/so-cong";
import { nhomTuoiTai, type LanBaoCaoTk } from "@/lib/suc-khoe/so-may-chu";

export const KHOA_BAO_CAO = "sata.portal-suc-khoe.bao-cao.v1";
/**
 * MỘT LẦN làm báo cáo: đủ đầu vào để dựng lại đúng báo cáo hôm đó (câu trả lời, số đo dùng hôm đó, có cần hỏi bác sĩ không) và bản quy tắc đã dùng.
 * Mỗi ngày một lần (sửa trong ngày thì thay). Không chép tên.
 */
export type LanBaoCao = { ngay: string; v: string; tl: TraLoiBaoCao; gt: "nu" | "nam" | null; can?: boolean; do: { ngay: string; cao: number; nang: number } | null };
export const TOI_DA_LAN = 12;
/** Một lần trong lịch sử đang xem: của máy này hay của tài khoản. `docDuoc` = bộ câu còn đúng phiên bản. */
export type LanXem = LanBaoCao & { noi: "may" | "tk"; id: string; docDuoc: boolean };
export type MotNguoi = { tl: TraLoiBaoCao; /** Chỉ hỏi khi máy chưa biết giới tính của bé. */ gt?: "nu" | "nam"; ngay: string; /** Mới nhất đứng đầu. */ lan?: LanBaoCao[] };
export type KhoBaoCao = Record<string, MotNguoi>;

const laDoiTuong = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

const laNgay = (x: unknown): x is string => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x);
const laSo = (x: unknown, tu: number, den: number): x is number => typeof x === "number" && x >= tu && x <= den;
function docLan(x: unknown): LanBaoCao[] {
  if (!Array.isArray(x)) return [];
  return x
    .flatMap((l): LanBaoCao[] => {
      if (!laDoiTuong(l) || !laNgay(l.ngay) || typeof l.v !== "string") return [];
      const d = l.do;
      return [
        {
          ngay: l.ngay,
          v: l.v.slice(0, 40),
          tl: docTraLoiBaoCao(l.tl),
          gt: l.gt === "nu" || l.gt === "nam" ? l.gt : null,
          ...(typeof l.can === "boolean" ? { can: l.can } : {}),
          do: laDoiTuong(d) && laNgay(d.ngay) && laSo(d.cao, 30, 250) && laSo(d.nang, 1, 400) ? { ngay: d.ngay, cao: d.cao, nang: d.nang } : null,
        },
      ];
    })
    .sort((a, b) => b.ngay.localeCompare(a.ngay))
    .slice(0, TOI_DA_LAN);
}

/** Ba mẹ xoá một lần đo khỏi sổ ⇒ các báo cáo trước cũng bỏ chiều cao, cân nặng của lần đo đó. */
export function boSoDo(kho: KhoBaoCao, id: string, ngayXoa: ReadonlySet<string>): KhoBaoCao {
  const cua = kho[id];
  if (!cua?.lan?.some((l) => l.do && ngayXoa.has(l.do.ngay))) return kho;
  return { ...kho, [id]: { ...cua, lan: cua.lan.map((l) => (l.do && ngayXoa.has(l.do.ngay) ? { ...l, do: null } : l)) } };
}

/** Dấu nội dung (không tính ngày làm và bản quy tắc): biết báo cáo đang xem đã nằm trong tài khoản chưa. */
export const dauNoiDung = (l: LanBaoCao): string =>
  JSON.stringify([Object.entries(l.tl).map(([k, v]) => [k, [...v].sort()] as const).sort(([a], [b]) => a.localeCompare(b)), l.gt, l.can ?? null, l.do ? [l.do.ngay, l.do.cao, l.do.nang] : null]);

export const lanTuTaiKhoan = (ds: readonly LanBaoCaoTk[], ban: readonly Ban[]): LanXem[] =>
  ds.map((b) => {
    const d = ban.find((x) => x.id === b.doId);
    return { noi: "tk", id: b.id, docDuoc: b.docDuoc, ngay: b.ngay, v: b.quyTac, tl: b.tl, gt: b.gt, ...(b.canHoiBacSi === null ? {} : { can: b.canHoiBacSi }), do: d ? { ngay: d.ngay, cao: d.cao, nang: d.nang } : null };
  });

/** Lịch sử chung, mới nhất đứng đầu; lần trên máy đã có bản y hệt cùng ngày trong tài khoản thì chỉ hiện một. */
export function gopLan(tk: readonly LanXem[], may: readonly LanBaoCao[]): LanXem[] {
  const co = new Set(tk.map((l) => l.ngay + dauNoiDung(l)));
  return [...tk, ...may.filter((l) => !co.has(l.ngay + dauNoiDung(l))).map((l): LanXem => ({ ...l, noi: "may", id: `may-${l.ngay}`, docDuoc: true }))].sort((a, b) => b.ngay.localeCompare(a.ngay));
}

export function boLan(kho: KhoBaoCao, id: string, ngay: string): KhoBaoCao {
  const cua = kho[id];
  return cua ? { ...kho, [id]: { ...cua, lan: (cua.lan ?? []).filter((l) => l.ngay !== ngay) } } : kho;
}

/** Ghi lần làm báo cáo của hôm nay; y hệt lần gần nhất thì trả NGUYÊN kho cũ (không đẻ thêm lần mới chỉ vì mở lại trang). */
export function ghiLan(kho: KhoBaoCao, id: string, lan: LanBaoCao): KhoBaoCao {
  const cua = kho[id];
  if (!cua) return kho;
  const ds = cua.lan ?? [];
  // So qua `docLan` để thứ tự khoá không làm lệch.
  const noiDung = (l: LanBaoCao) => JSON.stringify([l.v, Object.entries(l.tl).sort(([a], [b]) => a.localeCompare(b)), l.gt, l.can ?? null, l.do ? [l.do.ngay, l.do.cao, l.do.nang] : null]);
  if (ds[0] && noiDung(ds[0]) === noiDung(lan)) return kho;
  return { ...kho, [id]: { ...cua, lan: [lan, ...ds.filter((l) => l.ngay !== lan.ngay)].slice(0, TOI_DA_LAN) } };
}

export function docKho(chuoi: string | null): KhoBaoCao {
  let tho: unknown;
  try {
    tho = JSON.parse(chuoi ?? "null");
  } catch {
    return {};
  }
  if (!laDoiTuong(tho)) return {};
  return Object.fromEntries(
    Object.entries(tho).flatMap(([id, x]) =>
      laDoiTuong(x) ? [[id, { tl: docTraLoiBaoCao(x.tl), ngay: typeof x.ngay === "string" ? x.ngay.slice(0, 10) : "", ...(x.gt === "nu" || x.gt === "nam" ? { gt: x.gt } : {}), ...(docLan(x.lan).length ? { lan: docLan(x.lan) } : {}) } satisfies MotNguoi]] : [],
    ),
  );
}

export const boNguoiDaXoa = (kho: KhoBaoCao, con: ReadonlySet<string>): KhoBaoCao => Object.fromEntries(Object.entries(kho).filter(([id]) => con.has(id)));

const TRE_MH = ["duoi1", "1-2", "2-3", "tren3"];
const RAU = ["0-2", "3-5", "6-7"];
const VD_TUAN = ["duoi60", "60-149", "150-300", "tren300"];
/**
 * Câu khảo sát cũ có lựa chọn TRÙNG Y HỆT ⇒ lấy sang, không hỏi lại. Câu chỉ gần giống thì bỏ, không đoán.
 * Ngân hàng câu theo tuổi TẠI NGÀY khảo sát; nay đã sang nhóm tuổi khác thì không lấy gì.
 */
export function tuKhaoSat(n: Pick<NguoiCong, "ns" | "ks">): TraLoiBaoCao {
  if (!n.ks) return {};
  const tre = laTre(nhomTuoiTai(n.ns, n.ks.ngay));
  if (tre !== laTreEm(n.ns)) return {};
  const { tl } = n.ks;
  const kq: TraLoiBaoCao = {};
  const lay = (id: MaCau, cau: number, ma: readonly string[]) => {
    const v = tl[String(cau)];
    const m = typeof v === "number" ? ma[v] : undefined;
    if (m) kq[id] = [m];
  };
  lay("rau", tre ? 17 : 0, RAU);
  if (tre) lay("mh", 4, TRE_MH);
  else lay("vdTuan", 2, VD_TUAN);
  return kq;
}

/** Đau, tức ngực đã khai ở khảo sát người lớn ⇒ hỏi bác sĩ trước (câu 17, hai lựa chọn «Có»). */
export const daKhaiDauNguc = (n: Pick<NguoiCong, "ns" | "ks">): boolean => !laTreEm(n.ns) && typeof n.ks?.tl["17"] === "number" && n.ks.tl["17"] > 0;

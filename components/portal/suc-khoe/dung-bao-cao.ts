"use client";
/**
 * Trạng thái của BÁO CÁO CÁ NHÂN cho người đang xem: câu trả lời trên máy, lịch sử (máy này + tài khoản), và các câu đang hỏi. Dùng chung cho bốn khu.
 * KHÔNG gọi mạng: lưu lên tài khoản chỉ xảy ra khi ba mẹ bấm nút (`luu-bao-cao.tsx`).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { cauCho, cauTheoMa, type CauBaoCao, type MaCau, type TraLoiBaoCao } from "@/lib/suc-khoe/bao-cao/cau-hoi";
import { PHIEN_BAN_QUY_TAC, taoBaoCao } from "@/lib/suc-khoe/bao-cao/tao-bao-cao";
import { laTreEm, type NguoiCong } from "@/lib/suc-khoe/so-cong";
import type { LanBaoCaoTk } from "@/lib/suc-khoe/so-may-chu";
import { boLan, boNguoiDaXoa, boSoDo, dauNoiDung, daKhaiDauNguc, docKho, ghiLan, gopLan, KHOA_BAO_CAO, lanTuTaiKhoan, tuKhaoSat, type KhoBaoCao, type LanBaoCao, type MotNguoi } from "./tra-loi-tren-may";

export type TrangHoi = { ten: string; mo: string; cau: readonly CauBaoCao[] };

/** «Cập nhật báo cáo»: ba mẹ chọn mục đã đổi, chỉ mục đó được hỏi lại. */
export const MUC_CAP_NHAT: readonly { ten: string; cau: readonly MaCau[] }[] = [
  { ten: "Ngủ, vận động, màn hình, rau", cau: ["ngu", "nguDeu", "vd", "vdTuan", "mh", "rau"] },
  { ten: "Sở thích vận động", cau: ["thich", "khongThich", "kieu"] },
  { ten: "Chỗ chơi, đồ đang có", cau: ["cho", "dungCu"] },
  { ten: "Điều cần tránh khi vận động", cau: ["hanChe"] },
  { ten: "Dị ứng, món không ăn", cau: ["diUng", "khongAn"] },
  { ten: "Món ưa thích", cau: ["mon"] },
  { ten: "Lịch rảnh của cả nhà", cau: ["cung", "ranh"] },
];

/** Câu trả lời đang dùng: bản sửa SAU cùng giữa máy này và tài khoản. Bằng ngày thì tin máy này. */
function chonNen(cua: MotNguoi | undefined, tk: LanBaoCaoTk | undefined): { tl: TraLoiBaoCao; gt: "nu" | "nam" | null; tuTk: boolean } {
  const may = cua && (Object.keys(cua.tl).length > 0 || cua.gt) ? cua : undefined;
  if (tk && (!may || tk.ngay > may.ngay)) return { tl: tk.tl, gt: tk.gt, tuTk: true };
  return { tl: cua?.tl ?? {}, gt: cua?.gt ?? tk?.gt ?? null, tuTk: false };
}

export function useBaoCao({
  nguoi: n,
  idMay,
  conLai,
  daNap,
  thieuThongTin,
  homNay,
  baoCaoTk,
}: {
  nguoi: NguoiCong | null;
  /** Id của chính người này ở sổ trên máy, nếu sổ đã được đưa lên tài khoản từ máy này: dùng tiếp câu trả lời cũ, khỏi hỏi lại. */
  idMay?: string;
  /** Mọi id còn ở sổ trên máy HOẶC sổ trong tài khoản: câu trả lời của người khác thì dọn. `null` = chưa đọc được sổ trong tài khoản, không dọn gì. */
  conLai: readonly string[] | null;
  daNap: boolean;
  /** Sổ trong tài khoản, máy này chưa có bệnh nền của người này: không được đoán. */
  thieuThongTin: boolean;
  homNay: string;
  /** Các báo cáo của người này đã lưu trong tài khoản, mới nhất đứng đầu. */
  baoCaoTk: readonly LanBaoCaoTk[];
}) {
  const [kho, setKho] = useState<KhoBaoCao>({});
  const [daDoc, setDaDoc] = useState(false);
  const [luuDuoc, setLuuDuoc] = useState(true);
  /** Các trang câu đang hỏi; null = không hỏi. */
  const [hoi, setHoi] = useState<{ trang: readonly TrangHoi[]; buoc: number } | null>(null);
  const [chonMuc, setChonMuc] = useState(false);
  /** Lần cũ đang mở lại; null = báo cáo hiện tại. */
  const [xemLai, setXemLai] = useState<string | null>(null);
  const goc = useRef<HTMLElement>(null);
  const khoaCon = conLai?.join("|") ?? null;
  const nid = n?.id;

  useEffect(() => {
    try {
      setKho(docKho(window.localStorage.getItem(KHOA_BAO_CAO)));
    } catch {
      setLuuDuoc(false);
    }
    setDaDoc(true);
  }, []);
  useEffect(() => {
    if (!daDoc || !daNap) return;
    const sach = khoaCon === null ? kho : boNguoiDaXoa(kho, new Set(khoaCon.split("|")));
    try {
      if (Object.keys(sach).length) window.localStorage.setItem(KHOA_BAO_CAO, JSON.stringify(sach));
      else window.localStorage.removeItem(KHOA_BAO_CAO);
    } catch {
      setLuuDuoc(false);
    }
    if (Object.keys(sach).length !== Object.keys(kho).length) setKho(sach);
  }, [kho, daDoc, daNap, khoaCon]);
  useEffect(() => {
    setHoi(null);
    setChonMuc(false);
    setXemLai(null);
  }, [nid]);

  const cua = nid ? (kho[nid] ?? (idMay ? kho[idMay] : undefined)) : undefined;
  const tkMoi = baoCaoTk.find((b) => b.docDuoc);
  const nen = chonNen(cua, tkMoi);
  const san = n ? tuKhaoSat(n) : {};
  const tre = n ? laTreEm(n.ns) : true;
  const nhom = cauCho(tre);
  const cau = nhom.flatMap((g) => g.cau);
  // Chỉ dùng câu của nhóm tuổi hiện nay: người vừa đủ 18 không mang theo câu riêng của trẻ em.
  const tl: TraLoiBaoCao = {};
  for (const c of cau) {
    const v = nen.tl[c.id] ?? san[c.id];
    if (v) tl[c.id] = v;
  }
  // Câu «bé gái hay bé trai» trong báo cáo sửa được giới tính đã khai lúc thêm người.
  const gt = nen.gt ?? n?.gt ?? null;
  const can = !n ? undefined : n.mt || n.benhNen || daKhaiDauNguc(n) ? true : thieuThongTin ? (tkMoi?.canHoiBacSi ?? undefined) : false;
  const do0 = n?.ban[0] ?? null;
  const lanNay: LanBaoCao | null = n && Object.keys(tl).length ? { ngay: homNay, v: PHIEN_BAN_QUY_TAC, tl, gt, ...(can === undefined ? {} : { can }), do: do0 && { ngay: do0.ngay, cao: do0.cao, nang: do0.nang } } : null;
  const lanTk = useMemo(() => (n ? lanTuTaiKhoan(baoCaoTk, n.ban) : []), [baoCaoTk, n]);
  /** Báo cáo đang xem đã nằm trong tài khoản: lần có nội dung y hệt. */
  const dau = lanNay && dauNoiDung(lanNay);
  const daLuu = dau ? lanTk.find((l) => l.docDuoc && dauNoiDung(l) === dau) : undefined;

  // Lần làm của hôm nay được chép vào lịch sử của MÁY khi đang XEM báo cáo (không chép lúc đang bấm dở từng câu, không chép bản vừa đọc từ tài khoản).
  const dangHoi = hoi !== null || chonMuc;
  const chuLan = lanNay && !(nen.tuTk && daLuu) ? JSON.stringify(lanNay) : null;
  useEffect(() => {
    if (daDoc && daNap && nid && chuLan && !dangHoi) setKho((k) => ghiLan(k[nid] ? k : { ...k, [nid]: (idMay && k[idMay]) || { tl: {}, ngay: homNay } }, nid, JSON.parse(chuLan) as LanBaoCao));
  }, [daDoc, daNap, nid, idMay, chuLan, dangHoi, homNay]);

  // Danh sách số đo NGẮN ĐI = ba mẹ vừa xoá (sổ đầy thì lần cũ bị thay, độ dài giữ nguyên) ⇒ lịch sử bỏ số đo đó theo.
  const banCu = useRef<{ id: string; ngay: string[] } | null>(null);
  useEffect(() => {
    if (!n || !daDoc) return;
    const cu = banCu.current;
    const ngay = n.ban.map((b) => b.ngay);
    banCu.current = { id: n.id, ngay };
    if (cu?.id !== n.id || cu.ngay.length <= ngay.length) return;
    const xoa = new Set(cu.ngay.filter((x) => !ngay.includes(x)));
    if (xoa.size) setKho((k) => boSoDo(k, n.id, xoa));
  }, [n, daDoc]);

  const dauKhoi = () => window.setTimeout(() => goc.current?.scrollIntoView({ block: "start", behavior: "smooth" }), 40);
  const moHoi = (trang: readonly TrangHoi[], buoc = 0) => {
    setChonMuc(false);
    setXemLai(null);
    setHoi(trang.length ? { trang, buoc } : null);
    dauKhoi();
  };
  const dungLai = (l: LanBaoCao) => (n ? taoBaoCao({ ten: n.ten, ns: n.ns, gt: l.gt, canHoiBacSi: l.can, do: l.do, tl: l.tl }, l.ngay) : null);

  return {
    sanSang: daDoc && daNap,
    goc,
    luuDuoc,
    tre,
    tl,
    gt,
    do0,
    lanNay,
    daLuu,
    tuTk: nen.tuTk,
    layTuKhaoSat: Object.keys(san).some((k) => !(k in nen.tl)),
    bc: n ? taoBaoCao({ ten: n.ten, ns: n.ns, gt, canHoiBacSi: can, do: do0, tl }, homNay) : null,
    tong: cau.length,
    soPhan: nhom.length,
    /** Ngày của báo cáo đang xem: lần sửa gần nhất, không phải ngày mở trang. */
    ngayMoi: nen.tuTk && daLuu ? daLuu.ngay : (cua?.lan?.[0]?.ngay ?? homNay),
    daTraLoi: cau.filter((c) => tl[c.id]).length,
    cacLan: gopLan(lanTk, (cua?.lan ?? []).filter((l) => l.ngay !== homNay)),
    dungLai,
    /** Sửa câu trả lời: luôn chép đủ phần đang dùng, vì phần đó có thể vừa đọc từ tài khoản. */
    ghi: (doi: { tl?: TraLoiBaoCao; gt?: "nu" | "nam" }) => {
      if (!nid) return;
      const g = doi.gt ?? nen.gt;
      setKho((k) => ({ ...k, [nid]: { ...(k[nid] ?? cua), tl: doi.tl ?? tl, ngay: homNay, ...(g ? { gt: g } : {}) } }));
    },
    xoaLanMay: (ngay: string) => nid && setKho((k) => boLan(k, nid, ngay)),
    hoi,
    /** Hỏi từ đầu, hoặc từ phần đầu tiên còn câu trống. */
    hoiHet: () => moHoi(nhom, Math.max(0, nhom.findIndex((g) => g.cau.some((c) => !tl[c.id])))),
    hoiMuc: (chon: ReadonlySet<string>) => {
      const co = new Set(cau.map((c) => c.id));
      moHoi(MUC_CAP_NHAT.filter((m) => chon.has(m.ten)).map((m) => ({ ten: m.ten, mo: "Chỉ hỏi mục ba mẹ vừa chọn.", cau: m.cau.filter((x) => co.has(x)).map(cauTheoMa) })));
    },
    hoiMotCau: (ma: MaCau) => moHoi(MUC_CAP_NHAT.filter((m) => m.cau.includes(ma)).map((m) => ({ ten: m.ten, mo: "Trả lời xong là báo cáo tính lại ngay.", cau: [cauTheoMa(ma)] }))),
    toiBuoc: (buoc: number | null) => {
      setHoi((h) => (h && buoc !== null ? { ...h, buoc } : null));
      dauKhoi();
    },
    chonMuc,
    moChonMuc: (mo: boolean) => {
      setHoi(null);
      setXemLai(null);
      setChonMuc(mo);
      dauKhoi();
    },
    xemLai,
    moLai: (id: string | null) => {
      setHoi(null);
      setChonMuc(false);
      setXemLai(id);
      dauKhoi();
    },
  };
}
export type BaoCaoHook = ReturnType<typeof useBaoCao>;

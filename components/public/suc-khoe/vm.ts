"use client";
/**
 * VIEW-MODEL của trang «Sức khỏe cả nhà» — chuyển từ khối `renderVals` của thiết kế (artifact «Sata Robo — Website mới», SucKhoe.dc.html) sang React.
 * `suc-khoe-view.tsx` (sinh từ markup artifact) chỉ vẽ những gì hook này trả về; kiểu của view = `SucKhoeVm` (suy ra từ đây ⇒ thiếu khoá là lỗi biên dịch).
 *
 * Khác thiết kế (có chủ đích):
 *  · Câu xoay vòng lấy từ NGÂN HÀNG 1000 CÂU (`lib/suc-khoe/ngan-hang`), chọn MỘT LẦN khi người dùng sang bước «câu thêm hôm nay»
 *    (bản thiết kế chọn ngay trong lúc vẽ, bằng `setTimeout` — hiệu ứng phụ trong render).
 *  · Sổ lưu bền trong localStorage (thiết kế chỉ giữ trong bộ nhớ trang); ĐỌC LẠI sau khi trang đã vẽ (để HTML máy chủ và lần vẽ đầu của trình duyệt giống nhau).
 *  · «Tải bản sao lưu» tải thật một tệp JSON (dữ liệu của chính máy này). KHÔNG còn nút In / tải PDF kết quả trên Public Site (chỉ thị Owner 02/12, HF4-D1).
 *  · Cổng «để lại thông tin» là hộp dùng chung `CongThongTinProvider` (nguồn `suc-khoe`); phiếu CHỈ mang liên hệ, KHÔNG kèm câu trả lời/số đo/kết quả.
 *
 * ⚠️ Luật 19: không đọc đồng hồ ở cấp module; ngày hôm nay hỏi `layHomNay()` mỗi lần cần.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCongThongTin } from "@/components/public/cong-thong-tin/hop-de-lai-thong-tin";
import * as Dong from "@/lib/suc-khoe/dong-co-goc";
import { KHUON_KET_QUA, type TenKhuon } from "@/lib/suc-khoe/khuon-ket-qua";
import { cauConLai, chonXoayVong, NGAN_HANG_XOAY_VONG, phanHoiCauKienThuc, thayTen, type CauXoayVong } from "@/lib/suc-khoe/ngan-hang/xoay-vong";
import { THEM_TRONG, type GioiTinh, type Nguoi, type Phien, type ThemNguoi, type TraLoi, type TrangThai } from "./kieu";
import { banSaoLuu, docSoLuu, ghiSoLuu, KHOA_LUU } from "./luu-tru";
import { nguoiViDu } from "./vi-du";
import { docPhienDoTuMay, ghiPhienDoVaoMay, type SoPhienDo } from "./phien-do";
import { useCongAnLoiMoi, xoaAnLoiMoiNeuHetBai } from "./an-loi-moi";
import { hanGiuLau, ngayHetHan } from "./kho-bai-do";
import { docBe, ghiBe, khoangNgaySinhTheoLop, laNgayHopLe, lopHienThi, lopTuNgaySinh, ngaySinhUocTinhTuLop, tuoiUocTinhTuLop } from "@/lib/goc-gia-dinh/be-dang-chon";
import { phanTichUocTinh, type PhanTichUocTinh } from "@/lib/suc-khoe/khoang-tuoi";
import { boDongTheoKhoang } from "@/lib/suc-khoe/dong-co-theo-khoang";
import { dongHienThi, soLieuHienThi } from "@/lib/suc-khoe/cong-cu/trinh-bay";
import { duocMoiSauKetQua } from "@/lib/suc-khoe/cong-cu/duoc-moi";

// ───────────── Động cơ (chép nguyên văn từ thiết kế, khai kiểu hẹp cho phần dùng ở đây) ─────────────
type Lua = readonly (readonly [string, string | number])[];
type CauLoi = {
  id: string;
  g: readonly string[];
  d: string;
  q: string;
  t?: "so" | "chon";
  o?: Lua;
  dv?: string;
  src?: string;
  goiY?: string;
  tuy?: boolean;
  min?: number;
  max?: number;
};
type KhoiDaoSau = { id: string; d: string; lyDo: string; cau: readonly Omit<CauLoi, "g" | "t" | "d">[] };
type MucKq = "on" | "cy" | "gap" | "chua";
type TheKq = { lv: string; muc: MucKq; soLieu: string; dong: readonly (readonly [string, string])[] };
type NguCanhKq = { bmi: number; can: number; nl: boolean; mt: boolean; phutTuan: number; gio: number; who5: number | null; coDo: boolean };
type NhomTuoi = "u5" | "c6" | "c12" | "nl" | "gia";
type NguoiDong = { ns: string; gt: GioiTinh; mt?: boolean };

const DGoc = Dong as unknown as {
  TOI_DA_NGUOI: number;
  TOI_DA_LUOT: number;
  ngay07: unknown;
  NG: { thieu: number; thua: number };
  NGUON: Record<string, string>;
  LV: readonly { id: string; ten: string; moTa: string }[];
  LOI: readonly CauLoi[];
  DS: readonly { cau: readonly unknown[] }[];
  MUC: Record<MucKq, readonly [string, string]>;
  TEN_NHOM: Record<NhomTuoi, string>;
  layHomNay: () => string;
  ngayVN: (iso: string) => string;
  soGon: (n: number) => string;
  docSo: (s: unknown) => number;
  thangTuoi: (ns: string) => number | null;
  tuoiChu: (ns: string) => string;
  nhomTuoi: (ns: string) => NhomTuoi | null;
  laTre: (g: NhomTuoi | null) => boolean;
  manHinh: (ng: NguoiDong, a: TraLoi) => string[];
  cauCuaLv: (lv: string, ng: NguoiDong, a: TraLoi) => CauLoi[];
  daoSau: (lv: string, ng: NguoiDong, a: TraLoi) => KhoiDaoSau[];
  nhanTl: (it: CauLoi, v: unknown) => string;
  thuongDau: (t: string) => string;
  ngCtx: (ng: NguoiDong, a: TraLoi) => NguCanhKq & { coDo: boolean };
  ketQua: (ng: NguoiDong, a: TraLoi) => { the: TheKq[]; coDo: boolean; hoTro: boolean; c: NguCanhKq };
};

// ───────────── Người CHỈ-LỚP: khoảng tuổi thật (L5-F) ─────────────
// Lớp bọc động cơ theo khoảng tuổi dùng CHUNG với 6 công cụ nhỏ: `lib/suc-khoe/dong-co-theo-khoang.ts` (chắc ⇒ như thường + nhãn; mơ hồ ⇒ không ngưỡng tuổi, gộp câu cảnh báo).
const BO = boDongTheoKhoang(Dong);
const moHo = (ng: NguoiDong): PhanTichUocTinh | null => BO.moHo(ng);
const D = {
  ...DGoc,
  ngCtx: BO.ngCtx as unknown as typeof DGoc.ngCtx,
  cauCuaLv: BO.cauCuaLv as unknown as typeof DGoc.cauCuaLv,
  manHinh: BO.manHinh as unknown as typeof DGoc.manHinh,
  daoSau: BO.daoSau as unknown as typeof DGoc.daoSau,
  ketQua: BO.ketQua as unknown as typeof DGoc.ketQua,
  /** Nhóm tuổi DÙNG ĐỂ HIỂN THỊ / chọn bộ câu cho một người: mơ hồ ⇒ nhóm trẻ nhất (thận trọng). */
  nhomNguoi: BO.nhomNguoi as unknown as (ng: NguoiDong) => NhomTuoi | null,
};

const TOI_DA_NGUOI = D.TOI_DA_NGUOI;
const TOI_DA_LUOT = D.TOI_DA_LUOT;
const NGAN_HANG_THEO_ID: ReadonlyMap<string, CauXoayVong> = new Map(NGAN_HANG_XOAY_VONG.map((c) => [c.id, c]));

const VAI_TRO = ["Bố", "Mẹ", "Con", "Ông", "Bà", "Người thân khác"] as const;

/** Tuổi hiển thị của một người: nếu `ns` chỉ là ƯỚC TÍNH theo lớp thì chỉ nói số năm tròn + «ước tính theo lớp» (không giả vờ biết tháng). */
const tuoiHT = (n: Pick<Nguoi, "ns" | "nsUocTinh">): string => {
  if (!n.nsUocTinh) return D.tuoiChu(n.ns);
  const thang = D.thangTuoi(n.ns);
  return thang != null && thang >= 0 ? `khoảng ${Math.floor(thang / 12)} tuổi (ước tính theo lớp)` : "tuổi ước tính theo lớp";
};
const KHOA_NHOM_DOI = "sata.suc-khoe.nhom-doi.v1";
const NHAN_NHOM_UOC_TINH = " · tuổi ước tính theo lớp";
/** Nhãn nhóm tuổi: chỉ-lớp mà khoảng tuổi vắt qua biên ⇒ nói thật «chưa rõ nhóm», liệt kê các nhóm khả dĩ. */
const nhanNhom = (ng: Pick<Nguoi, "ns" | "nsUocTinh" | "nsTu" | "nsDen">, g: NhomTuoi | null): string => {
  if (!ng.nsUocTinh) return g ? D.TEN_NHOM[g] : "";
  const pt = moHo(ng as unknown as NguoiDong);
  if (pt) return "Chưa rõ nhóm tuổi (" + pt.nhoms.map((x) => D.TEN_NHOM[x]).join(" hoặc ") + ")" + NHAN_NHOM_UOC_TINH;
  return (g ? D.TEN_NHOM[g] : "") + NHAN_NHOM_UOC_TINH;
};
const chuDau = (t: string) => (Array.from(t.trim())[0] ?? "?").toUpperCase();
const thayAi = (s: string, tre: boolean) => s.replace(/\{ai\}/g, tre ? "con" : "bạn").replace(/\{Ai\}/g, tre ? "Con" : "Bạn");
const taoId = (tien: string) => tien + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
const phienMoi = (mid: string): Phien => ({ mid, buoc: 0, tl: {}, xoay: null, xtl: {}, loi: "" });
const giaTriO = (e: { target?: { value?: string } } | null | undefined) => (e && e.target && typeof e.target.value === "string" ? e.target.value : "");

/** Chọn 3 câu xoay vòng cho MỘT người: đúng nhóm tuổi, chưa từng thấy, ưu tiên 1 câu đố + mỗi lĩnh vực một câu. */
export function chonCauXoayChoNguoi(ng: Pick<Nguoi, "ns" | "daThay" | "nsUocTinh" | "nsTu" | "nsDen">, ngauNhien?: () => number): string[] {
  const tre = D.laTre(D.nhomNguoi(ng as unknown as NguoiDong));
  return chonXoayVong({ laTre: tre, daThay: ng.daThay, ngauNhien }).map((c) => c.id);
}

/** Người «ví dụ» còn NGUYÊN (người dùng chưa thêm lượt nào của mình) — bản cũ có ghi họ xuống máy. */
function laViDuNguyen(n: Nguoi): boolean {
  const goc = nguoiViDu().find((x) => x.id === n.id);
  return !!n.viDu && !!goc && n.luot.every((l) => goc.luot.some((g) => g.id === l.id));
}

/**
 * [Owner 18/12/2026] Bỏ gia đình ví dụ ở MỌI bản (cả trang cũ khi cờ V2 tắt): sổ bắt đầu TRỐNG. Trang cũ mở sẵn form «Thêm người» —
 * ba mẹ thêm người rồi vào làm bài ngay (`themNguoi` mở phiên đo cho người vừa thêm). Có sổ đã lưu thì đóng form lại sau khi đọc.
 */
function trangThaiDau(v2: boolean): TrangThai {
  return {
    ds: [],
    // Trang cũ (cờ V2 tắt — PROD): form mở sẵn. V2 giữ thẻ «Thêm người» như cũ (form V2 đọc «bé đang chọn» lúc bấm mở).
    them: { ...THEM_TRONG, mo: !v2 },
    ph: null,
    kqId: null,
    thu: {},
    toast: "",
    hop: null,
    moiNhat: null,
    vuaXong: null,
  };
}

function veCauHienThi(it: CauLoi, laDs: boolean, a: TraLoi, g: NhomTuoi | null, truoc: TraLoi | null, loiPhien: string, datTraLoi: (k: string, v: string | number) => void) {
  const tre = D.laTre(g);
  const v = a[it.id];
  const oo = (it.o ?? []).map((o) => ({
    t: o[0],
    cls: "sk-op" + (String(v) === String(o[1]) ? " on" : ""),
    on: String(v) === String(o[1]),
    pick: () => datTraLoi(it.id, o[1]),
  }));
  const tv = truoc && !laDs ? D.nhanTl(it, truoc[it.id]) : "";
  const sai = !!loiPhien && !it.tuy && (v == null || v === "");
  return {
    id: it.id,
    q: thayAi(it.q, tre),
    laSo: it.t === "so",
    laChon: it.t !== "so",
    ngan: it.o === D.ngay07,
    o: oo,
    dv: it.dv ?? "",
    v: v == null ? "" : String(v),
    nhap: (e: { target?: { value?: string } } | null) => datTraLoi(it.id, giaTriO(e)),
    tag: it.src ?? "",
    coTag: !!it.src,
    tagTitle: it.src ? (D.NGUON[it.src] ?? it.src) : "",
    coTruoc: !!tv,
    truoc: "Lần trước: " + tv,
    coGoiY: !!it.goiY,
    goiY: it.goiY ?? "",
    tuy: !!it.tuy,
    cls: "sk-cau" + (sai ? " sai" : "") + (laDs ? " sk-cau-ds" : ""),
    luoi: it.o === D.ngay07 ? "sk-ops sk-ops-ngay" : it.o && it.o.length > 4 ? "sk-ops sk-ops-doc" : "sk-ops",
  };
}

/** Sổ gia đình không bày khung so bảng WHO ⇒ `whoKhuyenBacSi` luôn false ở luồng này. */
const khongMoiTheo = (r: { coDo: boolean; hoTro: boolean; the: readonly { muc: string }[] }) =>
  !duocMoiSauKetQua({ coDo: r.coDo, canHoTro: r.hoTro, muc: r.the.map((t) => t.muc), whoKhuyenBacSi: false });

/** Một người trong sổ đang KHÔNG được mời: xét lượt mới nhất và bài đang tạm dừng. */
const nguoiDangCanhBao = (n: Nguoi, doDang: Phien | undefined): boolean => {
  const l = n.luot[0];
  return (!!l && khongMoiTheo(D.ketQua(n, l.tl))) || (!!doDang && khongMoiTheo(D.ketQua(n, doDang.tl)));
};

/**
 * Sổ ĐÃ LƯU trên máy này có người đang cảnh báo không — cho các công cụ nhỏ, vốn không mở sổ (W13 W2-05b; OD-06 «cả sổ»). CHỈ ĐỌC.
 * Người «ví dụ» còn nguyên không tính, đúng như Sổ V2.
 */
export function soTrenMayDangCanhBao(): boolean {
  try {
    const so = docSoLuu(window.localStorage.getItem(KHOA_LUU));
    if (!so) return false;
    const phienDo = docPhienDoTuMay();
    return so.ds.some((n) => !laViDuNguyen(n) && nguoiDangCanhBao(n, phienDo[n.id]));
  } catch {
    return false;
  }
}

/** Đọc sau lượt vẽ đầu: máy chủ không biết gì về máy khách. */
export function useSoTrenMayDangCanhBao(): boolean {
  const [co, setCo] = useState(false);
  useEffect(() => setCo(soTrenMayDangCanhBao()), []);
  return co;
}

/**
 * `v2` (cờ GOC_GIA_DINH_V2_ENABLED, luồng «Sổ sức khỏe gia đình»): không bày gia đình ví dụ; CHỈ ghi sổ cũ khi người dùng thật sự đổi gì
 * (mở xem không đổi byte nào); bài làm dở được giữ lại thật. `v2 = false` ⇒ y như cũ.
 */
export function useSucKhoeVm({ v2 = false }: { v2?: boolean } = {}) {
  const lg = useCongThongTin();
  const [S, setS] = useState<TrangThai>(() => trangThaiDau(v2));
  /** Các cặp (ds, thu) KHÔNG do người dùng tạo ra: trạng thái đầu và sổ vừa đọc. */
  const khongPhaiThaoTac = useRef<[Nguoi[], TrangThai["thu"]][]>([[S.ds, S.thu]]);
  const phienDo = useRef<SoPhienDo>({});
  const daNap = useRef(false);
  const henToast = useRef<ReturnType<typeof setTimeout> | null>(null);

  const set = useCallback((p: Partial<TrangThai>) => setS((truoc) => ({ ...truoc, ...p })), []);

  /** LỚP của «bé đang chọn» ở công cụ khác (FA2 W-BE) — đọc SAU khi vẽ (tránh lệch HTML máy chủ) và đọc lại mỗi lần mở form «Thêm người». */
  const [lopBe, setLopBe] = useState<{ lop: number; uocTinh: boolean } | null>(null);
  // Chỉ bản V2 (cờ GOC_GIA_DINH_V2_ENABLED): trang cũ (cờ tắt, PROD) KHÔNG đọc/ghi «bé đang chọn», form «Thêm người» giữ nguyên như trước.
  useEffect(() => (v2 ? setLopBe(lopHienThi(docBe(), Dong.layHomNay() as string) ?? null) : undefined), [v2]);
  /** Ô «Cập nhật ngày sinh» của người đang xem kết quả mà tuổi mới là ƯỚC TÍNH theo lớp. */
  const [nsBoSung, setNsBoSung] = useState("");
  const [loiNsBoSung, setLoiNsBoSung] = useState("");
  const [nhomDoiId, setNhomDoiIdTho] = useState<string | null>(null);
  // Thông báo «Nhóm tuổi đã đổi…» sống qua tải lại TRONG TAB (sessionStorage, chỉ mã người — không PII), đến khi ba mẹ đóng hoặc thăm dò lại (L5-F đợt 2).
  const setNhomDoiId = (id: string | null) => {
    setNhomDoiIdTho(id);
    try {
      if (id) window.sessionStorage.setItem(KHOA_NHOM_DOI, id);
      else window.sessionStorage.removeItem(KHOA_NHOM_DOI);
    } catch {
      /* tab chặn lưu: thông báo chỉ còn trong trang */
    }
  };
  useEffect(() => {
    try {
      const id = window.sessionStorage.getItem(KHOA_NHOM_DOI);
      if (id) setNhomDoiIdTho(id);
    } catch {
      /* bỏ qua */
    }
  }, []);

  // Đọc sổ đã lưu SAU khi vẽ lần đầu (tránh lệch HTML máy chủ). Có sổ ⇒ thay sổ trống; không ⇒ giữ sổ trống + form «Thêm người» mở sẵn.
  useEffect(() => {
    let chuoi: string | null;
    try {
      chuoi = window.localStorage.getItem(KHOA_LUU);
    } catch {
      chuoi = null;
    }
    const so = docSoLuu(chuoi);
    if (so) {
      // Người «ví dụ» còn nguyên (bản cũ đã ghi họ xuống máy) bị lọc ở MỌI bản — Owner 18/12/2026.
      const ds = so.ds.filter((n) => !laViDuNguyen(n));
      khongPhaiThaoTac.current.push([ds, so.thu]);
      setS((truoc) => ({ ...truoc, ds, thu: so.thu, ph: null, kqId: ds.find((n) => n.luot.length)?.id ?? null, them: ds.length ? { ...truoc.them, mo: false } : truoc.them }));
    }
    if (v2) phienDo.current = docPhienDoTuMay();
    daNap.current = true;
  }, [v2]);

  // Ghi sổ mỗi khi danh sách / thử thách đổi (không ghi phiên đang dở, không ghi trước khi đọc xong).
  useEffect(() => {
    if (!daNap.current) return;
    if (v2 && khongPhaiThaoTac.current.some(([ds, thu]) => ds === S.ds && thu === S.thu)) return;
    try {
      window.localStorage.setItem(KHOA_LUU, ghiSoLuu(S.ds, S.thu));
    } catch {
      /* chế độ riêng tư / hết dung lượng: bỏ qua, trang vẫn dùng được trong phiên */
    }
  }, [v2, S.ds, S.thu]);

  // V2: giữ bài đang làm dở của từng người (đã trả lời ít nhất một câu hoặc đã sang bước sau).
  useEffect(() => {
    const p = S.ph;
    if (!v2 || !p || (p.buoc === 0 && Object.keys(p.tl).length === 0)) return;
    phienDo.current = { ...phienDo.current, [p.mid]: p };
    ghiPhienDoVaoMay(phienDo.current);
  }, [v2, S.ph]);
  const boPhienDo = (mid: string) => {
    if (!v2) return;
    const { [mid]: _bo, ...conLai } = phienDo.current;
    phienDo.current = conLai;
    ghiPhienDoVaoMay(conLai);
  };
  const moPhien = (mid: string): Phien => (v2 ? phienDo.current[mid] : undefined) ?? phienMoi(mid);

  useEffect(() => () => {
    if (henToast.current) clearTimeout(henToast.current);
  }, []);

  // Hẹn giờ chạm `window`/`document` (in, cuộn, focus) phải chết cùng trang: rời trang rồi mà vẫn mở hộp in là sai,
  // và trong test nó nổ «window is not defined» sau khi jsdom đã bị gỡ.
  const henCho = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const ds = henCho.current;
    return () => {
      ds.forEach(clearTimeout);
      ds.clear();
    };
  }, []);
  const hen = (viec: () => void, ms: number) => {
    const id = setTimeout(() => {
      henCho.current.delete(id);
      viec();
    }, ms);
    henCho.current.add(id);
  };

  // Dự phòng: đang ở bước «câu thêm hôm nay» mà chưa có câu (không xảy ra qua `tiep`, nhưng đừng để màn trống).
  const phienHT = S.ph;
  const ngPhienHT = phienHT ? S.ds.find((n) => n.id === phienHT.mid) : undefined;
  const canXoay = !!phienHT && !!ngPhienHT && phienHT.xoay === null && phienHT.buoc >= D.manHinh(ngPhienHT, phienHT.tl).length;
  useEffect(() => {
    if (!canXoay) return;
    setS((truoc) => {
      const ng = truoc.ph ? truoc.ds.find((n) => n.id === truoc.ph?.mid) : undefined;
      if (!truoc.ph || truoc.ph.xoay !== null || !ng) return truoc;
      return { ...truoc, ph: { ...truoc.ph, xoay: chonCauXoayChoNguoi(ng) } };
    });
  }, [canXoay]);

  const baoTin = useCallback(
    (t: string) => {
      set({ toast: t });
      if (henToast.current) clearTimeout(henToast.current);
      henToast.current = setTimeout(() => set({ toast: "" }), 6000);
    },
    [set],
  );
  const cuon = (id: string) =>
    hen(() => {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ block: "start", behavior: "smooth" });
    }, 60);

  const homNay = D.layHomNay();

  // ───────────── [01] CẢ NHÀ GỒM AI ─────────────
  const T = S.them;
  const setT = (p: Partial<ThemNguoi>) => set({ them: { ...S.them, ...p } });
  const gT = T.ns ? D.nhomTuoi(T.ns) : null;

  /** Dòng «Nhóm tuổi» của form: có ngày sinh ⇒ nhóm thật (ở nơi gọi); chỉ có LỚP (v2, «Con») ⇒ nói theo lớp, khoảng vắt biên thì nói CHƯA xác định; chưa có gì ⇒ câu cũ. */
  const nhomTheoLopDangChon = (): string => {
    const lop = v2 && T.vt === "Con" && /^(?:[1-9]|1[0-2])$/.test(T.lop) ? Number(T.lop) : undefined;
    if (lop === undefined) return "Nhóm tuổi tự xác định theo ngày sinh";
    const kl = khoangNgaySinhTheoLop(lop, homNay);
    const nsU = ngaySinhUocTinhTuLop(lop, homNay);
    const pt = kl && nsU ? phanTichUocTinh({ ns: nsU, nsUocTinh: true, nsTu: kl.tu, nsDen: kl.den }, homNay) : null;
    if (!pt || !nsU) return "Theo lớp đã chọn (ước tính)";
    if (!pt.chac) return "Chưa xác định nhóm tuổi theo lớp — nhập ngày sinh để chính xác";
    const g = D.nhomTuoi(nsU);
    return g ? "Nhóm: " + D.TEN_NHOM[g] + " (ước tính theo lớp)" : "Theo lớp đã chọn (ước tính)";
  };

  const themNguoi = (xoaId?: string) => {
    const ten = T.ten.trim();
    if (!ten) return setT({ loi: "Ba mẹ nhập tên hoặc biệt danh nhé." });
    // «Con» có thể chọn LỚP thay cho ngày sinh (Owner 03/12): chỉ lớp ⇒ ngày sinh ƯỚC TÍNH nội bộ, gắn cờ `nsUocTinh`. Bố/Mẹ/… vẫn bắt buộc ngày sinh.
    const lopForm = v2 && T.vt === "Con" && /^(?:[1-9]|1[0-2])$/.test(T.lop) ? Number(T.lop) : undefined;
    if (!T.ns && lopForm === undefined) return setT({ loi: v2 && T.vt === "Con" ? "Ba mẹ chọn lớp của bé hoặc nhập ngày sinh nhé." : "Ba mẹ nhập ngày sinh hợp lệ nhé." });
    const nsUocTinh = !T.ns;
    const kl = nsUocTinh ? khoangNgaySinhTheoLop(lopForm as number, homNay) : undefined;
    const khoangLop = kl ? { nsTu: kl.tu, nsDen: kl.den } : undefined;
    const nsDung = T.ns || ngaySinhUocTinhTuLop(lopForm as number, homNay) || "";
    const thang = nsDung ? D.thangTuoi(nsDung) : null;
    if (!nsDung || thang == null || thang < 0) return setT({ loi: "Ba mẹ nhập ngày sinh hợp lệ nhé." });
    const ds = xoaId ? S.ds.filter((n) => n.id !== xoaId) : S.ds;
    if (ds.length >= TOI_DA_NGUOI) return set({ hop: { loai: "day", chon: null } });
    if (xoaId) boPhienDo(xoaId);
    const id = taoId("n");
    const gNs = D.nhomTuoi(nsDung);
    const ng: Nguoi = { id, ten, vt: T.vt, ns: nsDung, gt: T.gt, mt: !!T.mt && gNs === "nl" && T.gt === "nu", ...(nsUocTinh ? { nsUocTinh: true, ...(khoangLop ?? {}) } : {}), daThay: [], luot: [] };
    // «Bé đang chọn» (CHỈ lớp, không ngày sinh): CHỈ khi người vừa thêm là «Con» dưới 18 tuổi. Ba mẹ chọn lớp ⇒ ghi lớp đó (thắng). Chỉ nhập ngày sinh thật ⇒
    // chỉ ghi lớp suy ra (đánh dấu ước tính) khi hồ sơ CHƯA có lớp; đã có thì giữ lớp ba mẹ đã chọn.
    if (v2 && T.vt === "Con" && thang < 216) {
      if (lopForm !== undefined) ghiBe({ lop: lopForm, nguon: "suc-khoe" });
      else if (docBe()?.lop === undefined) {
        const suy = lopTuNgaySinh(T.ns, homNay);
        if (suy !== undefined) ghiBe({ lop: suy, lopUocTinh: true, nguon: "suc-khoe" }, Date.now(), homNay);
      }
    }
    set({ ds: [ng, ...ds], them: { ...THEM_TRONG }, hop: null, moiNhat: id, ph: phienMoi(id) });
    baoTin("Đã thêm " + ten + ". Bắt đầu thăm dò ngay bên dưới.");
    cuon("sk-hoi");
  };

  /** Câu nói thật về độ lệch của tuổi ước tính: số tháng lấy từ KHOẢNG tuổi thật (không phải «8 tháng» cố định); mơ hồ ⇒ nói rõ chưa đưa khuyến nghị theo tuổi. */
  const ghiUocTinhCua = (n: Nguoi): string => {
    const pt = phanTichUocTinh(n, homNay);
    const lech = pt ? Math.max(1, pt.lech) : 8;
    const dau = `${n.ten} mới có lớp, chưa có ngày sinh: tuổi dùng để so số đo (${tuoiHT(n)}) chỉ là ƯỚC TÍNH, nên các mốc so theo tuổi có thể lệch tới ${lech} tháng.`;
    const giua = pt && !pt.chac ? " Với lớp này, tuổi thật có thể rơi vào nhóm tuổi hoặc ngưỡng khác nhau nên Sata Robo CHƯA đưa khuyến nghị theo tuổi (giấc ngủ, vận động, màn hình); câu cảnh báo vẫn được hỏi đủ." : "";
    return `${dau}${giua} Ba mẹ nhập ngày sinh để chính xác hơn.`;
  };

  const nguoi = S.ds.map((n, i) => {
    const g = D.nhomNguoi(n);
    const l0 = n.luot[0];
    const bmis = n.luot
      .slice()
      .reverse()
      .map((l) => {
        const c = D.docSo(l.tl.can);
        const h = D.docSo(l.tl.cao);
        return c > 0 && h > 0 ? c / Math.pow(h / 100, 2) : Number.NaN;
      })
      .filter(Number.isFinite);
    let spark = "";
    let cx = "0";
    let cy = "0";
    if (bmis.length >= 2) {
      const mn = Math.min(...bmis);
      const r = Math.max(...bmis) - mn || 1;
      const d = bmis.map((y, j): [number, number] => [4 + j * (76 / (bmis.length - 1)), 22 - ((y - mn) / r) * 18]);
      spark = d.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");
      cx = d[d.length - 1]![0].toFixed(1);
      cy = d[d.length - 1]![1].toFixed(1);
    }
    const dangHoi = S.ph?.mid === n.id;
    return {
      ten: n.ten,
      chu: chuDau(n.ten),
      vt: n.vt,
      nhom: g ? D.TEN_NHOM[g] : "",
      tuoi: tuoiHT(n),
      viDu: !!n.viDu,
      moi: S.moiNhat === n.id,
      luot: n.luot.length + "/" + TOI_DA_LUOT + " lần",
      ngay: l0 ? "Gần nhất " + D.ngayVN(l0.ngay) : "Chưa thăm dò",
      coSpark: bmis.length >= 2,
      spark,
      cx,
      cy,
      coKq: n.luot.length > 0,
      coMt: !!n.mt,
      tre: g === "u5" || g === "c6",
      cls: "sk-cn sk-c" + (i % 4) + (dangHoi ? " on" : ""),
      bdChu: dangHoi ? "Đang thăm dò" : v2 && phienDo.current[n.id] ? "Làm tiếp bài dở" : n.luot.length ? "Thăm dò lần mới" : "Bắt đầu thăm dò",
      batDau: () => {
        set({ ph: moPhien(n.id) });
        cuon("sk-hoi");
      },
      xemKq: () => {
        set({ kqId: n.id });
        cuon("sk-kq");
      },
      xoa: () => set({ hop: { loai: "nguoi", nid: n.id, ten: n.ten } }),
    };
  });

  // ───────────── [02] THĂM DÒ ─────────────
  const P = S.ph;
  const ngP = P ? S.ds.find((n) => n.id === P.mid) : undefined;
  type XoayMuc = { id: string; q: string; laKt: boolean; loai: string; nguon: string; o: { t: string; cls: string; pick: () => void }[]; coGiai: boolean; dung: boolean; giai: string };
  type CauHienThi = ReturnType<typeof veCauHienThi>;

  type Hoi =
    | { co: false }
    | {
        co: true;
        ten: string;
        chu: string;
        nhom: string;
        tuoi: string;
        ghiTre: string;
        coGhiTre: boolean;
        coTruoc: boolean;
        truocNgay: string;
        buocChu: string;
        pct: string;
        cham: { t: string; cls: string }[];
        laLoi: boolean;
        laXoay: boolean;
        lvTen: string;
        lvMoTa: string;
        laMoc: boolean;
        laDo: boolean;
        coDo: boolean;
        cau: CauHienThi[];
        coDs: boolean;
        ds: { lyDo: string; cau: CauHienThi[] }[];
        xoay: XoayMuc[];
        xoayCon: number;
        coLoi: boolean;
        loi: string;
        coLui: boolean;
        lui: () => void;
        tiep: () => void;
        xong: () => void;
        nutTiep: string;
        huy: () => void;
        phut: string;
      };
  let hoi: Hoi = { co: false };
  let khongMoiDangLam = false;
  if (P && ngP) {
    const g = D.nhomNguoi(ngP);
    const tre = D.laTre(g);
    const a = P.tl;
    const ds = D.manHinh(ngP, a);
    const tong = ds.length + 1;
    const buoc = Math.min(P.buoc, ds.length);
    const laXoay = buoc === ds.length;
    const lvId = ds[buoc] ?? "";
    const truoc = ngP.luot[0] ? ngP.luot[0].tl : null;
    const datTraLoi = (k: string, v: string | number) => set({ ph: { ...P, tl: { ...P.tl, [k]: v }, loi: "" } });
    const lv = D.LV.find((x) => x.id === lvId);
    let cau: CauHienThi[] = [];
    let dsBlocks: { lyDo: string; cau: CauHienThi[] }[] = [];
    let xoayItems: XoayMuc[] = [];
    const cauLv = laXoay ? [] : D.cauCuaLv(lvId, ngP, a);
    const khoiDs = laXoay ? [] : D.daoSau(lvId, ngP, a);
    if (!laXoay) {
      cau = cauLv.map((it) => veCauHienThi(it, false, a, g, truoc, P.loi, datTraLoi));
      dsBlocks = khoiDs.map((d) => ({
        lyDo: d.lyDo,
        cau: d.cau.map((it) => veCauHienThi({ t: "chon", g: [g ?? ""], d: lvId, ...it } as CauLoi, true, a, g, truoc, P.loi, datTraLoi)),
      }));
    } else {
      xoayItems = (P.xoay ?? [])
        .map((id) => NGAN_HANG_THEO_ID.get(id))
        .filter((c): c is CauXoayVong => c !== undefined)
        .map((c) => {
          const v = P.xtl[c.id];
          const daTl = v !== undefined;
          const kt = c.loai === "kt";
          const ph = daTl ? phanHoiCauKienThuc(c, v) : null;
          return {
            id: c.id,
            q: thayAi(thayTen(c.cau, tre), tre),
            laKt: kt,
            loai: kt ? "Đố vui" : "Thói quen",
            nguon: c.nguon,
            o: c.luaChon.map((t, j) => ({
              t,
              cls: "sk-op" + (v === j ? " on" : "") + (daTl && kt ? (j === c.dapAn ? " dung" : v === j ? " sai" : "") : ""),
              pick: () => set({ ph: { ...P, xtl: { ...P.xtl, [c.id]: j } } }),
            })),
            coGiai: daTl && kt,
            dung: ph?.dung ?? false,
            giai: ph?.loiGiai ?? "",
          };
        });
    }
    const tatCaCau: CauLoi[] = [
      ...cauLv,
      ...khoiDs.flatMap((d) => d.cau.map((x) => ({ g: [g ?? ""], d: lvId, ...x }) as CauLoi)),
    ];
    const thieu = !laXoay && tatCaCau.some((it) => !it.tuy && (a[it.id] == null || a[it.id] === ""));
    const ngoaiKhoang = laXoay
      ? undefined
      : cauLv.find((it) => it.t === "so" && a[it.id] != null && a[it.id] !== "" && !(D.docSo(a[it.id]) >= (it.min ?? -Infinity) && D.docSo(a[it.id]) <= (it.max ?? Infinity)));
    const c = D.ngCtx(ngP, a);
    const tiep = () => {
      if (thieu) return set({ ph: { ...P, loi: "Ba mẹ trả lời các câu còn trống giúp Sata Robo nhé." } });
      if (ngoaiKhoang) {
        return set({ ph: { ...P, loi: ngoaiKhoang.q.replace("{ai}", "").trim() + ": nên trong khoảng " + ngoaiKhoang.min + "–" + ngoaiKhoang.max + " " + (ngoaiKhoang.dv ?? "") + "." } });
      }
      const sangXoay = buoc + 1 === ds.length;
      set({ ph: { ...P, buoc: buoc + 1, loi: "", xoay: sangXoay && P.xoay === null ? chonCauXoayChoNguoi(ngP) : P.xoay } });
      cuon("sk-hoi");
    };
    const xong = () => {
      boPhienDo(ngP.id);
      const l = { id: taoId("l"), ngay: D.layHomNay(), tl: { ...a }, xoay: (P.xoay ?? []).slice(), xtl: { ...P.xtl } };
      let luot = [l, ...ngP.luot];
      let tin = "Đã lưu kết quả lần này của " + ngP.ten + ".";
      if (luot.length > TOI_DA_LUOT) {
        const bo = luot[luot.length - 1]!;
        luot = luot.slice(0, TOI_DA_LUOT);
        tin += " Lần làm cũ nhất (" + D.ngayVN(bo.ngay) + ") đã được thay để giữ tối đa " + TOI_DA_LUOT + " lần.";
      }
      const daThay = ngP.daThay.concat((P.xoay ?? []).filter((id) => !ngP.daThay.includes(id)));
      set({ ds: S.ds.map((n) => (n.id === ngP.id ? { ...n, luot, daThay } : n)), ph: null, kqId: ngP.id, vuaXong: ngP.id });
      baoTin(tin);
      cuon("sk-kq");
    };
    khongMoiDangLam = khongMoiTheo(D.ketQua(ngP, a));
    hoi = {
      co: true,
      ten: ngP.ten + (ngP.viDu ? " (ví dụ)" : ""),
      chu: chuDau(ngP.ten),
      nhom: nhanNhom(ngP, g),
      tuoi: tuoiHT(ngP),
      ghiTre: g === "u5" || g === "c6" ? "Phụ huynh trả lời thay cho con." : g === "c12" ? "Phần thể chất phụ huynh có thể trả lời; phần Tinh thần nên để con tự trả lời." : "",
      coGhiTre: tre,
      coTruoc: !!truoc,
      truocNgay: truoc && ngP.luot[0] ? "Lần trước: " + D.ngayVN(ngP.luot[0].ngay) : "",
      buocChu: "Phần " + (buoc + 1) + "/" + tong,
      pct: Math.round(((buoc + 1) / tong) * 100) + "%",
      cham: ds
        .map((id, j) => ({ t: D.LV.find((x) => x.id === id)?.ten ?? id, cls: "sk-cham" + (j < buoc ? " xong" : j === buoc ? " on" : "") }))
        .concat([{ t: "Câu thêm hôm nay", cls: "sk-cham" + (laXoay ? " on" : "") }]),
      laLoi: !laXoay,
      laXoay,
      lvTen: laXoay ? "Câu hỏi thêm hôm nay (đổi mỗi lần)" : (lv?.ten ?? ""),
      lvMoTa: laXoay ? "Thói quen và đố vui nhỏ, không tính điểm. Mỗi lần Sata Robo chọn câu mới, không lặp câu " + ngP.ten + " đã gặp." : (lv?.moTa ?? ""),
      laMoc: lvId === "moc",
      laDo: lvId === "do",
      coDo: lvId === "do" && c.coDo,
      cau,
      coDs: dsBlocks.length > 0,
      ds: dsBlocks,
      xoay: xoayItems,
      xoayCon: cauConLai(tre, ngP.daThay).length,
      coLoi: !!P.loi,
      loi: P.loi,
      coLui: buoc > 0,
      lui: () => {
        set({ ph: { ...P, buoc: Math.max(0, buoc - 1), loi: "" } });
        cuon("sk-hoi");
      },
      tiep,
      xong,
      nutTiep: buoc === ds.length - 1 ? "Sang câu thêm hôm nay" : "Phần tiếp theo",
      huy: () => {
        set({ ph: null });
        if (!v2 || !phienDo.current[P.mid]) return;
        const han = hanGiuLau();
        const noi = han === null ? "trong tab này (đóng tab là mất)" : "trên máy này đến ngày " + ngayHetHan(han);
        baoTin("Đã tạm dừng. Phần đang làm của " + ngP.ten + " được giữ " + noi + ", bấm «Làm tiếp bài dở» để làm tiếp.");
      },
      phut: g === "nl" || g === "gia" ? "khoảng 7–8 phút" : "khoảng 5 phút",
    };
  }

  // ───────────── [03] KẾT QUẢ ─────────────
  const ngK = S.ds.find((n) => n.id === S.kqId && n.luot.length) ?? S.ds.find((n) => n.luot.length);
  type Kq =
    | { co: false; the: []; chon: [] }
    | {
        co: true;
        ten: string;
        chu: string;
        nhom: string;
        ngay: string;
        vuaXong: boolean;
        tomTat: string;
        mo: boolean;
        khoa: boolean;
        xemKq: () => void;
        chon: { t: string; cls: string; pick: () => void }[];
        the: { ten: string; nhan: string; pill: string; cls: string; soLieu: string; coSoLieu: boolean; dong: { t: string; nguon: string }[] }[];
        gia: { ten: string }[];
        coDo: boolean;
        hoTro: boolean;
        coXh: boolean;
        xh: { t: string }[];
        xhNgay: string;
        tuan: { thu: string; viec: string }[];
        coTuan: boolean;
        thu: { t: string; on: boolean; cls: string; bat: () => void }[];
        ttXong: boolean;
        ttLoi: string;
        lamLai: () => void;
        /** Tuổi của người này mới là ƯỚC TÍNH theo lớp ⇒ hiện câu nói thật + ô nhập ngày sinh thật. */
        coUocTinh: boolean;
        ghiUocTinh: string;
        /** Vừa nhập ngày sinh thật làm ĐỔI nhóm tuổi ⇒ báo, không để thẻ theo tuổi biến mất lặng lẽ. */
        nhomDoi: boolean;
        dongNhomDoi: () => void;
        nsNhap: string;
        loiNs: string;
        doiNs: (e: { target?: { value?: string } } | null) => void;
        luuNs: () => void;
      };
  let kq: Kq = { co: false, the: [], chon: [] };
  const l0 = ngK?.luot[0];
  if (ngK && l0) {
    const g = D.nhomNguoi(ngK);
    const r = D.ketQua(ngK, l0.tl);
    const lvMo = D.manHinh(ngK, l0.tl).length;
    const lTruoc = ngK.luot[1];
    const xh: string[] = [];
    if (lTruoc) {
      const r2 = D.ketQua(ngK, lTruoc.tl).c;
      const c = r.c;
      if (Number.isFinite(c.bmi) && Number.isFinite(r2.bmi)) {
        const d = c.can - r2.can;
        xh.push("Cân nặng " + (d > 0 ? "tăng " + D.soGon(d) : d < 0 ? "giảm " + D.soGon(-d) : "không đổi") + (d ? " kg" : ""));
      }
      // Số phút vận động và giờ ngủ nay là CHỌN khoảng (12/11/2026) ⇒ con số là ước tính; giờ ngủ nói bằng chính nhãn phương án đã chọn.
      if (c.nl && Number.isFinite(c.phutTuan) && Number.isFinite(r2.phutTuan)) xh.push("Vận động ≈ " + Math.round(r2.phutTuan) + " → ≈ " + Math.round(c.phutTuan) + " phút/tuần");
      if (Number.isFinite(c.gio) && Number.isFinite(r2.gio)) {
        const idNgu = g === "u5" ? "ngu_u5" : "ngu_gio";
        const cauNgu = D.LOI.find((x) => x.id === idNgu);
        const nayNgu = cauNgu ? D.thuongDau(D.nhanTl(cauNgu, l0.tl[idNgu])) : "";
        const truocNgu = cauNgu ? D.thuongDau(D.nhanTl(cauNgu, lTruoc.tl[idNgu])) : "";
        if (nayNgu && truocNgu) xh.push(nayNgu === truocNgu ? "Giấc ngủ giữ ở " + nayNgu : "Giấc ngủ " + truocNgu + " → " + nayNgu);
        else xh.push("Giấc ngủ " + D.soGon(r2.gio) + " → " + D.soGon(c.gio) + " giờ");
      }
      if (c.who5 != null && r2.who5 != null) xh.push("WHO-5 " + r2.who5 + " → " + c.who5);
    }
    const bmiK = Number.isFinite(r.c.bmi) && r.c.nl && !r.c.mt ? r.c.bmi : Number.NaN;
    const khuon: TenKhuon = D.laTre(g)
      ? g === "u5"
        ? "tre-nho"
        : "tre"
      : r.c.mt
        ? "dac-biet"
        : !Number.isFinite(bmiK)
          ? "nl-binh-thuong"
          : bmiK < D.NG.thieu
            ? "nl-nhe-can"
            : bmiK >= D.NG.thua
              ? "nl-can-chu-y"
              : "nl-binh-thuong";
    const kh = KHUON_KET_QUA[khuon];
    const thuDs = S.thu[ngK.id] ?? [false, false, false];
    const soXong = thuDs.filter(Boolean).length;
    kq = {
      co: true,
      ten: ngK.ten + (ngK.viDu ? " (ví dụ)" : ""),
      chu: chuDau(ngK.ten),
      nhom: nhanNhom(ngK, g),
      ngay: D.ngayVN(l0.ngay),
      vuaXong: S.vuaXong === ngK.id,
      tomTat: "Đã xong " + lvMo + "/" + lvMo + " phần",
      mo: lg.daMo,
      khoa: !lg.daMo,
      xemKq: () => lg.yeuCau(() => void cuon("sk-kq"), "xem-ket-qua"),
      chon: S.ds.filter((n) => n.luot.length).map((n) => ({ t: n.ten, cls: "sk-chip-n" + (n.id === ngK.id ? " on" : ""), pick: () => set({ kqId: n.id }) })),
      the: r.the.map((t) => {
        const m = D.MUC[t.muc];
        // Sổ không bày khung so theo tuổi ⇒ chú giải «BMI thô» của động cơ còn đúng, giữ nguyên.
        const soLieu = v2 ? soLieuHienThi(t, { ng: { ns: ngK.ns, gt: ngK.gt, mt: !!ngK.mt }, tl: l0.tl as Record<string, string | number>, coWho: false }) : t.soLieu;
        return {
          ten: D.LV.find((x) => x.id === t.lv)?.ten ?? t.lv,
          nhan: m[0],
          pill: m[1],
          cls: "sk-kq-the sk-kq-" + t.muc,
          soLieu,
          coSoLieu: !!soLieu,
          // V2: kết quả không còn khoá ⇒ dùng cùng cách trình bày trung thực của công cụ mới cho các dòng chưa duyệt.
          dong: v2 ? dongHienThi({ ...t, dong: [...t.dong] }, false).map((d) => ({ t: d.noiDung, nguon: d.nguon })) : t.dong.map((d) => ({ t: d[0], nguon: d[1] })),
        };
      }),
      gia: r.the.map((t) => ({ ten: D.LV.find((x) => x.id === t.lv)?.ten ?? t.lv })),
      coDo: r.coDo,
      hoTro: r.hoTro,
      coXh: xh.length > 0,
      xh: xh.map((t) => ({ t })),
      xhNgay: lTruoc ? "So với lần " + D.ngayVN(lTruoc.ngay) : "",
      tuan: (kh.vanDong.tuan ?? []).map((d) => ({ thu: d[0], viec: d[1] })),
      coTuan: !!(kh.vanDong.tuan && kh.vanDong.tuan.length),
      thu: kh.thuThach.map((tt, j) => ({
        t: tt,
        on: !!thuDs[j],
        cls: "sk-tt-o-wrap" + (thuDs[j] ? " on" : ""),
        bat: () => {
          const nx = thuDs.slice();
          nx[j] = !nx[j];
          set({ thu: { ...S.thu, [ngK.id]: nx } });
        },
      })),
      ttXong: soXong > 0,
      ttLoi: soXong === 3 ? "Tuyệt vời! Cả 3 thử thách tuần này đã xong." : "Đã xong " + soXong + "/3 — Sata Robo cổ vũ " + ngK.ten + "!",
      lamLai: () => {
        setNhomDoiId(null);
        set({ ph: moPhien(ngK.id) });
        cuon("sk-hoi");
      },
      coUocTinh: !!ngK.nsUocTinh,
      ghiUocTinh: ghiUocTinhCua(ngK),
      nhomDoi: nhomDoiId === ngK.id,
      dongNhomDoi: () => setNhomDoiId(null),
      nsNhap: nsBoSung,
      loiNs: loiNsBoSung,
      doiNs: (e) => {
        setNsBoSung(giaTriO(e));
        setLoiNsBoSung("");
      },
      luuNs: () => {
        const moi = nsBoSung;
        const thang = laNgayHopLe(moi) ? D.thangTuoi(moi) : null;
        if (thang == null || thang < 0 || moi > homNay) return setLoiNsBoSung("Ba mẹ nhập ngày sinh hợp lệ nhé.");
        // Ngày sinh THẬT thay ngày ước tính: bỏ cờ; các lượt đã làm giữ nguyên câu trả lời (kết quả tính lại theo tuổi mới khi vẽ).
        const nhomCu = D.nhomNguoi(ngK);
        const nhomMoi = D.nhomTuoi(moi);
        // Ngày thật đổi NHÓM ⇒ các thẻ theo tuổi (ngủ/vận động/màn hình) đọc khoá câu trả lời khác ⇒ phải BÁO, không để biến mất lặng lẽ (F-1b).
        setNhomDoiId(nhomCu !== nhomMoi ? ngK.id : null);
        set({
          ds: S.ds.map((n) => {
            if (n.id !== ngK.id) return n;
            const m: Nguoi = { ...n, ns: moi };
            delete m.nsUocTinh;
            delete m.nsTu;
            delete m.nsDen;
            return m;
          }),
        });
        setNsBoSung("");
        setLoiNsBoSung("");
        baoTin("Đã cập nhật ngày sinh của " + ngK.ten + ".");
      },
    };
  }

  // ───────────── HỘP XOÁ / ĐỦ NGƯỜI ─────────────
  const H = S.hop;
  const saoLuu = () => {
    try {
      const blob = new Blob([banSaoLuu(S.ds, S.thu)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "sata-robo-suc-khoe-" + D.layHomNay() + ".json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      baoTin("Đã tải bản sao lưu về máy.");
    } catch {
      baoTin("Chưa tải được bản sao lưu — ba mẹ thử lại giúp Sata Robo nhé.");
    }
  };
  const hop = { tieuDe: "", moTa: "", coDs: false, ds: [] as { t: string; on: boolean; cls: string; pick: () => void }[], coSaoLuu: false, nut: "Xoá", khoa: false, xoa: () => {}, huy: () => {}, nen: (_e?: unknown) => {}, saoLuu };
  if (H) {
    const dong = () => set({ hop: null });
    hop.huy = dong;
    hop.nen = (e) => {
      const ev = e as { target?: unknown; currentTarget?: unknown } | undefined;
      if (ev && ev.target === ev.currentTarget) dong();
    };
    if (H.loai === "day") {
      hop.tieuDe = "Cả nhà đã đủ " + TOI_DA_NGUOI + " người";
      hop.moTa = "Sổ chứa tối đa " + TOI_DA_NGUOI + " người. Để thêm " + (T.ten.trim() || "người mới") + ", ba mẹ chọn một người để xoá bớt (toàn bộ các lần làm của người đó sẽ bị xoá khỏi máy):";
      hop.coDs = true;
      hop.coSaoLuu = true;
      hop.nut = "Xoá người đã chọn và thêm";
      hop.khoa = !H.chon;
      hop.ds = S.ds
        .slice()
        .reverse()
        .map((n) => ({ t: n.ten + " · " + tuoiHT(n) + " · " + n.luot.length + " lần", on: H.chon === n.id, cls: "sk-hop-o" + (H.chon === n.id ? " on" : ""), pick: () => set({ hop: { ...H, chon: n.id } }) }));
      hop.xoa = () => {
        if (H.chon) themNguoi(H.chon);
      };
    } else {
      hop.tieuDe = "Xoá " + H.ten + "?";
      hop.moTa = "Toàn bộ các lần làm của người này sẽ bị xoá khỏi máy.";
      hop.coSaoLuu = true;
      hop.xoa = () => {
        boPhienDo(H.nid);
        const conLai = S.ds.filter((n) => n.id !== H.nid);
        set({ ds: conLai, hop: null, ph: S.ph && S.ph.mid === H.nid ? null : S.ph });
        if (v2 && conLai.length === 0) xoaAnLoiMoiNeuHetBai();
        baoTin("Đã xoá " + H.ten + " khỏi sổ.");
      };
    }
  }

  /**
   * OD-06, mức chặt (W2-05): cổng lời mời theo CẢ SỔ, không theo người đang xem — bé đang cờ đỏ thì xem kết quả bình thường của mẹ cũng không mời.
   * Xét lượt MỚI NHẤT của từng người và bài đã tạm dừng. Bài ĐANG MỞ đọc từ `S.ph` (`khongMoiDangLam`): bản trong `phienDo` trễ một nhịp,
   * đọc nó thì đổi «Có» → «Không» xong cổng vẫn đóng.
   */
  const soDangCanhBao = S.ds.some((n) => nguoiDangCanhBao(n, v2 && S.ph?.mid !== n.id ? phienDo.current[n.id] : undefined));

  // Cảnh báo đã hiện thì không mất theo tab: mốc «ẩn lời mời» (24 giờ, không dữ liệu sức khỏe) — `./an-loi-moi`. Chỉ dưới cờ V2.
  const khongMoiTheoBai = khongMoiDangLam || soDangCanhBao;
  const khongMoiCaMoc = useCongAnLoiMoi(khongMoiTheoBai, v2);

  const tv = (k: "ten" | "ns" | "vt" | "lop") => (e: { target?: { value?: string } } | null) => setT({ [k]: giaTriO(e), loi: "" });
  const soXv = useMemo(() => NGAN_HANG_XOAY_VONG.length, []);

  return {
    homNay,
    /** BẤT KỲ người nào trong sổ, hoặc bài đang làm, KHÔNG được mời (`duocMoiSauKetQua`) — hoặc còn mốc ẩn ⇒ V2 không quà, không lời mời học. */
    khongMoi: khongMoiCaMoc,
    /** Phần tính từ dữ liệu đang có (không kể mốc). */
    khongMoiTheoBai,
    nguoi,
    soNguoi: S.ds.length + "/" + TOI_DA_NGUOI,
    soLuot: S.ds.reduce((s, n) => s + n.luot.length, 0),
    coViDu: S.ds.some((n) => n.viDu),
    xoaViDu: () => set({ ds: S.ds.filter((n) => !n.viDu), ph: S.ph && S.ph.mid.startsWith("vd-") ? null : S.ph, kqId: null }),
    trong: S.ds.length === 0,
    conCho: S.ds.length < TOI_DA_NGUOI,
    conChoChu: "còn " + (TOI_DA_NGUOI - S.ds.length) + " chỗ",
    them: T,
    themMo: !!T.mo,
    coThemLoi: !!T.loi,
    themNhom: gT ? "Nhóm: " + D.TEN_NHOM[gT] : nhomTheoLopDangChon(),
    coMtOpt: gT === "nl" && T.gt === "nu",
    moThem: () => {
      if (T.mo) return setT({ mo: false });
      // Mở form: đọc lại «bé đang chọn». Hồ sơ có LỚP ⇒ «Con» chọn sẵn lớp đó (ba mẹ đổi được); KHÔNG điền ngày sinh.
      const moi = v2 ? (lopHienThi(docBe(), homNay) ?? null) : null;
      setLopBe(moi);
      setT(moi && T.vt === "Con" && T.lop === "" ? { mo: true, lop: String(moi.lop) } : { mo: true });
      hen(() => document.getElementById("sk-ten")?.focus({ preventScroll: true }), 200);
    },
    /** Ô chọn lớp của «Con» (chỉ hiện khi vai trò là «Con»). */
    laCon: v2 && T.vt === "Con",
    lopOpts: [{ v: "", t: "Chọn lớp" }, ...Array.from({ length: 12 }, (_, i) => ({ v: String(i + 1), t: "Lớp " + (i + 1) }))],
    nhanNs: v2 && T.vt === "Con" ? "Ngày sinh (nếu có)" : "Ngày sinh",
    /** Dòng nói thật dưới ô lớp: «bé đang chọn» từ công cụ khác, và việc chỉ chọn lớp thì tuổi là ƯỚC TÍNH. Rỗng ⇒ không hiện. */
    beGoiY: !(v2 && T.mo && T.vt === "Con")
      ? ""
      : [
          lopBe && T.lop === String(lopBe.lop) ? `Bé đang chọn: lớp ${lopBe.lop} (khoảng ${tuoiUocTinhTuLop(lopBe.lop)} tuổi${lopBe.uocTinh ? ", ước tính theo ngày sinh" : ""}).` : "",
          /^(?:[1-9]|1[0-2])$/.test(T.lop) && !T.ns ? "Chỉ chọn lớp thì tuổi dùng để tính số đo là ước tính theo lớp. Ba mẹ nhập ngày sinh nếu có để chính xác hơn." : "",
        ]
          .filter(Boolean)
          .join(" "),
    tOn: {
      ten: tv("ten"),
      ns: tv("ns"),
      vt: tv("vt"),
      lop: tv("lop"),
      mt: (e: { target?: { checked?: boolean } } | null) => setT({ mt: !!(e && e.target && e.target.checked) }),
    },
    gtOpts: ([["nu", "Nữ"], ["nam", "Nam"]] as const).map((o) => ({ t: o[1], cls: "sk-seg-o" + (T.gt === o[0] ? " on" : ""), on: T.gt === o[0], pick: () => setT({ gt: o[0] }) })),
    vtOpts: VAI_TRO.map((t) => ({ v: t, t })),
    themNguoi: () => themNguoi(),
    hoi,
    coHoi: hoi.co,
    khongHoi: !hoi.co,
    kq,
    coKq: kq.co,
    soLoi: D.LOI.length,
    soDs: D.DS.reduce((s, d) => s + d.cau.length, 0),
    soXv,
    hopMo: !!H,
    hop,
    coToast: !!S.toast,
    toast: S.toast,
  };
}

export type SucKhoeVm = ReturnType<typeof useSucKhoeVm>;

"use client";
/**
 * VIEW-MODEL «Sức khỏe cả nhà» ở CỔNG PHỤ HUYNH — chuyển từ khối `renderVals` của thiết kế (artifact «Cổng Phụ Huynh — Thiết kế lại»: Suc-khoe.dc.html +
 * Suc-khoe-khao-sat.dc.html) sang React. 30/12/2026: bốn khu «Báo cáo · Số đo · Thay đổi · Hồ sơ và lưu trữ» (`suc-khoe-cong.tsx`) vẽ những gì hook này trả về;
 * khảo sát 28/30 câu không còn lối làm mới (báo cáo là khảo sát DUY NHẤT), bản đã làm xem lại ở `khao-sat-cu.tsx`.
 *
 * Quyết định của chủ dự án (08/11/2026): dữ liệu ở lại TRÊN MÁY (localStorage `sata.portal-suc-khoe.v1`); khuyến nghị DÙNG CHUNG khuôn với trang công khai.
 *
 * Khác thiết kế (có chủ đích, đều vì dữ liệu THẬT — không bịa):
 *  · Thiết kế mẫu có 4 người bịa; ở đây bắt đầu TRỐNG, thêm người qua form «Thêm số đo» (mục «Thêm người mới» của thiết kế cần thêm tên/ngày sinh/giới tính/vai trò).
 *  · Trẻ em: thiết kế ghi «trong vùng tham khảo thông thường» (số mẫu). KHÔNG phân loại BMI trẻ từ một lần đo; so chiều cao theo bảng WHO nằm ở báo cáo (`BaoCaoCaNhan`).
 *  · Gợi ý theo khuôn nhóm tuổi + thử thách tuần: phần phụ gập dưới báo cáo (`goi-y-chung.tsx`).
 *  · Owner 27/12/2026: truyền `tk` (sổ trong tài khoản, phụ huynh đã bật và đồng ý riêng) ⇒ danh sách người + mọi phép ghi đi qua tài khoản, sổ trên máy đứng yên.
 *    Không truyền ⇒ y như cũ.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { tenGoiNgan, trungTen, type NguoiNha } from "@/lib/portal/nguoi-nha";
import { KHUON_KET_QUA } from "@/lib/suc-khoe/khuon-ket-qua";
import { khoiCua, uuTienTheoKhaoSat } from "@/lib/suc-khoe/uu-tien-khao-sat";
import { layHomNay, thangTuoi, tuoiChu } from "@/lib/suc-khoe/dong-co-goc";
import {
  bmiCua,
  f1,
  f1Gon,
  khuonCua,
  kiemBan,
  laTreEm,
  nangLuongUocTinh,
  ngayHienThi,
  ngayNgan,
  nhanThu,
  phanLoaiBmi,
  themBan,
  TOI_DA_BAN,
  TOI_DA_NGUOI_CONG,
  type Ban,
  type HoatDong,
  type LoiBan,
  type NguoiCong,
  type PhanLoaiBmi,
  viTriKim,
} from "@/lib/suc-khoe/so-cong";
import { ngaySinhTuThang, tenHopLe, TRAN_DO } from "@/lib/suc-khoe/so-may-chu";
import { CAU_TAM_DUNG, type SoTaiKhoanHook } from "./dung-so-tai-khoan";
import { banSaoLuuCong, docSoCong, ghiSoCong, KHOA_LUU_CONG } from "./luu-tru";
import { docKho, KHOA_BAO_CAO } from "./tra-loi-tren-may";

type Nhom = "an" | "vd" | "ng";
export type Khu = "bao-cao" | "so-do" | "thay-doi" | "ho-so";
export type FormSoDo = {
  mo: boolean;
  nguoiId: string;
  ngay: string;
  nang: string;
  cao: string;
  eo: string;
  hoatDong: HoatDong;
  mt: boolean;
  benhNen: boolean;
  ten: string;
  vt: string;
  ns: string;
  /** `null` = chưa chọn; không mặc định giới nào. */
  gt: "nu" | "nam" | null;
  loi: string;
};
/** Danh sách người nhà dùng chung với DISC và Tủ sách; `null` = không có (chế độ học sinh, đọc lỗi). */
export type NguoiNhaChung = { ds: NguoiNha[]; coDisc: boolean } | null;

export const VAI_TRO_CONG = ["Bố", "Mẹ", "Con", "Ông", "Bà", "Người thân khác"] as const;
const MOI = "moi";

const formTrong = (nguoiId: string = MOI): FormSoDo => ({ mo: false, nguoiId, ngay: "", nang: "", cao: "", eo: "", hoatDong: "vua", mt: false, benhNen: false, ten: "", vt: "Con", ns: "", gt: null, loi: "" });

const boGach = (s: string) => s.replace(/\*\*/g, "");
const taoId = (tien: string) => tien + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
const docSoNhap = (s: string): number => {
  const t = s.trim().replace(",", ".");
  return t === "" ? Number.NaN : Number(t);
};

/**
 * Tên tự đặt khi ba mẹ để trống: theo vai (Mẹ, Bố…), trẻ thì «Bé»; từ hai bé chưa đặt tên thì «Bé 1», «Bé 2». Sửa được sau.
 * `doi` = người đang tên «Bé» cần đổi thành «Bé 1».
 */
export function tenTuDong(vt: string, ns: string, ds: readonly { id: string; ten: string }[]): { ten: string; doi: { id: string; ten: string } | null } {
  const co = (t: string) => ds.find((n) => trungTen(n.ten, t));
  const goc = vt === "Con" ? (laTreEm(ns) ? "Bé" : "Người lớn") : vt === "Người thân khác" ? "Người thân" : vt;
  const don = co(goc);
  const danhSo = goc === "Bé" && ds.some((n) => /^bé \d{1,2}$/i.test(n.ten.trim()));
  if (!don && !danhSo) return { ten: goc, doi: null };
  const doi = don && goc === "Bé" && !co("Bé 1") ? { id: don.id, ten: "Bé 1" } : null;
  let k = don ? 2 : 1;
  while (co(`${goc} ${k}`)) k++;
  return { ten: `${goc} ${k}`, doi };
}

const LOI_BAN: Record<LoiBan, string> = {
  THIEU_NGAY: "Ba mẹ chọn ngày đo nhé.",
  NGAY_TUONG_LAI: "Ngày đo chưa tới, ba mẹ chọn ngày hôm nay hoặc trước đó nhé.",
  CAO_SAI: "Chiều cao nên trong khoảng 40–230 cm.",
  NANG_SAI: "Cân nặng nên trong khoảng 2–250 kg.",
  EO_SAI: "Vòng eo nên trong khoảng 30–200 cm.",
};

/** Câu trả lời và các báo cáo trên máy, để kèm vào bản sao tải về. */
export function baoCaoTrenMay(): unknown {
  try {
    return docKho(window.localStorage.getItem(KHOA_BAO_CAO));
  } catch {
    return {};
  }
}

export function useSucKhoeCongVm(tk: SoTaiKhoanHook | null = null, nguoiNha: NguoiNhaChung = null) {
  const [dsMay, setDs] = useState<NguoiCong[]>([]);
  const [thuMay, setThu] = useState<Record<string, boolean[]>>({});
  const ds = tk ? tk.ds : dsMay;
  const thu = tk ? tk.trenMay.thu : thuMay;
  const [dongY, setDongY] = useState(false);
  const [daNap, setDaNap] = useState(false);
  const [khu, setKhu] = useState<Khu>("bao-cao");
  const [chon, setChon] = useState<string | null>(null);
  const [nhom, setNhom] = useState<Nhom>("an");
  const [xoa, setXoa] = useState(false);
  const [form, setForm] = useState<FormSoDo>(formTrong());
  /** Mỗi lần mở là một form mới (ô tháng/năm sinh giữ trạng thái riêng trong form). */
  const [lanMoForm, setLanMoForm] = useState(0);
  const [toast, setToast] = useState("");
  const henToast = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Đọc sổ SAU khi vẽ lần đầu (HTML máy chủ = lần vẽ đầu của trình duyệt).
  useEffect(() => {
    let chuoi: string | null;
    try {
      chuoi = window.localStorage.getItem(KHOA_LUU_CONG);
    } catch {
      chuoi = null;
    }
    const so = docSoCong(chuoi);
    if (so) {
      setDs(so.ds);
      setThu(so.thu);
      setDongY(so.dongY);
      setChon(so.ds[0]?.id ?? null);
    }
    setDaNap(true);
  }, []);
  useEffect(() => {
    if (!daNap) return;
    try {
      window.localStorage.setItem(KHOA_LUU_CONG, ghiSoCong({ ds: dsMay, thu: thuMay, dongY }));
    } catch {
      /* chế độ riêng tư / hết dung lượng: bỏ qua, trang vẫn dùng được trong phiên */
    }
  }, [daNap, dsMay, thuMay, dongY]);
  useEffect(() => () => {
    if (henToast.current) clearTimeout(henToast.current);
  }, []);

  const baoTin = useCallback((t: string) => {
    setToast(t);
    if (henToast.current) clearTimeout(henToast.current);
    henToast.current = setTimeout(() => setToast(""), 5200);
  }, []);
  const cuon = (id: string) =>
    setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ block: "start", behavior: "smooth" });
    }, 60);

  const nguoiDangXem = ds.find((n) => n.id === chon) ?? ds[0] ?? null;
  const homNay = layHomNay();

  // ───────────── FORM «Thêm số đo mới» ─────────────
  const capNhatForm = (p: Partial<FormSoDo>) => setForm((f) => ({ ...f, ...p, loi: "" }));
  const moFormCho = (n: NguoiCong | null) => {
    if (tk?.tamDung) return baoTin(CAU_TAM_DUNG);
    setForm({ ...formTrong(n?.id ?? MOI), mo: true, ngay: homNay, hoatDong: n?.hoatDong ?? "vua", mt: n?.mt ?? false, benhNen: n?.benhNen ?? false });
    setLanMoForm((x) => x + 1);
    cuon("form-sk");
  };
  /** «Thêm số đo mới»: cho người đang xem. */
  const moForm = () => moFormCho(nguoiDangXem);
  /** «Thêm người»: luôn là thành viên MỚI, không mang theo người đang xem. */
  const themNguoi = () => {
    if (!tk?.tamDung && ds.length >= TOI_DA_NGUOI_CONG) return baoTin(`Sổ chứa tối đa ${TOI_DA_NGUOI_CONG} người. Ba mẹ xoá bớt một người trước nhé.`);
    moFormCho(null);
  };
  const dongForm = () => setForm((f) => ({ ...f, mo: false }));
  const chonNguoiForm = (id: string) => {
    const n = ds.find((x) => x.id === id);
    setForm((f) => ({ ...f, nguoiId: id, loi: "", ...(n ? { hoatDong: n.hoatDong, mt: n.mt, benhNen: n.benhNen } : {}) }));
  };

  const luuForm = async () => {
    const loi = (t: string) => setForm((f) => ({ ...f, loi: t }));
    const tuDat = (ns: string) => {
      if (form.ten.trim()) return { ten: form.ten.trim(), doi: null };
      const dat = tenTuDong(form.vt, ns, ds);
      const cu = dat.doi && ds.find((n) => n.id === dat.doi?.id);
      // Tên «Bé» đang dùng chung với DISC / hồ sơ con ⇒ giữ nguyên: đổi một bên là hai chỗ lệch tên và form lại mời thêm chính bé đó lần nữa.
      return cu && (nguoiNha?.ds ?? []).some((g) => trungTen(g.ten, cu.ten)) ? { ...dat, doi: null } : dat;
    };
    const laMoi = form.nguoiId === MOI || !ds.some((n) => n.id === form.nguoiId);
    const cao = docSoNhap(form.cao);
    const nang = docSoNhap(form.nang);
    const eo = form.eo.trim() === "" ? null : docSoNhap(form.eo);
    if (laMoi) {
      const thang = form.ns ? thangTuoi(form.ns) : null;
      if (thang === null || thang < 0) return loi("Ba mẹ nhập ngày sinh hợp lệ nhé.");
      if (ds.length >= TOI_DA_NGUOI_CONG) return loi(`Sổ chứa tối đa ${TOI_DA_NGUOI_CONG} người. Ba mẹ xoá bớt một người trước nhé.`);
    }
    if (!Number.isFinite(cao) || !Number.isFinite(nang)) return loi("Ba mẹ nhập đủ cân nặng và chiều cao nhé.");
    const sai = kiemBan({ ngay: form.ngay, cao, nang, eo: eo !== null && Number.isFinite(eo) ? eo : eo === null ? null : Number.NaN });
    if (sai) return loi(LOI_BAN[sai]);
    if (tk) {
      const cu = laMoi ? null : ds.find((x) => x.id === form.nguoiId)!;
      const ns = cu?.ns ?? form.ns;
      const gt = cu && tk.trenMay.boSung[cu.id] ? cu.gt : form.gt;
      if (form.ngay.slice(0, 7) < ns.slice(0, 7)) return loi("Ngày đo đang trước tháng sinh, ba mẹ kiểm tra lại nhé.");
      const bs = { gt, hoatDong: form.hoatDong, mt: form.mt && !laTreEm(ns) && gt !== "nam", benhNen: form.benhNen, vt: cu?.vt ?? form.vt };
      const so = { ngay: form.ngay, cao, nang };
      if (!cu) {
        const dat = tuDat(ns);
        const ten = dat.ten;
        if (!tenHopLe(ten)) return loi("Tên gọi chỉ gồm chữ, tối đa 20 ký tự và không có số điện thoại. Ba mẹ dùng tên gọi ở nhà nhé.");
        const kq = await tk.themNguoi({ ten, thangSinh: ns.slice(0, 7), do: so }, bs);
        if (!kq.ok) return loi(kq.loi);
        // «Bé» thành «Bé 1» cho dễ phân biệt; không đổi được thì hai tên vẫn khác nhau, ba mẹ sửa sau.
        const cuBe = dat.doi && tk.so.nguoi.find((x) => x.id === dat.doi?.id);
        if (dat.doi && cuBe) await tk.suaNguoi(cuBe.id, dat.doi.ten, cuBe.thangSinh);
        setChon(kq.id);
        setKhu("bao-cao");
        baoTin(`Đã thêm ${ten} và lưu số đo đầu tiên vào tài khoản.`);
      } else {
        const kq = await tk.themDo(cu.id, so);
        if (!kq.ok) return loi(kq.loi);
        // Máy chưa biết giới tính của người này thì để khối «Bổ sung» hỏi, không tự ghi giá trị mặc định của form.
        if (tk.trenMay.boSung[cu.id]) tk.luuBoSung(cu.id, bs);
        setChon(cu.id);
        setKhu("so-do");
        baoTin(`Đã lưu số đo mới cho ${cu.ten} vào tài khoản.`);
      }
      setForm(formTrong());
      setNhom("an");
      cuon("dau-sk");
      return;
    }
    const ban: Ban = { id: taoId("b"), ngay: form.ngay, cao, nang, eo };
    if (laMoi) {
      const dat = tuDat(form.ns);
      const n: NguoiCong = { id: taoId("n"), ten: dat.ten.slice(0, 40), vt: form.vt, ns: form.ns, gt: form.gt, hoatDong: form.hoatDong, mt: form.mt && !laTreEm(form.ns) && form.gt !== "nam", benhNen: form.benhNen, ban: [ban], ks: null };
      setDs((d) => [n, ...d.map((x) => (x.id === dat.doi?.id ? { ...x, ten: dat.doi.ten } : x))]);
      setChon(n.id);
      setKhu("bao-cao");
      baoTin(`Đã thêm ${n.ten} và lưu số đo đầu tiên.`);
    } else {
      const hien = ds.find((x) => x.id === form.nguoiId)!;
      const kq = themBan(hien.ban, ban);
      setDs((d) => d.map((x) => (x.id === hien.id ? { ...x, ban: kq.ban, hoatDong: form.hoatDong, mt: form.mt && !laTreEm(x.ns) && x.gt !== "nam", benhNen: form.benhNen } : x)));
      setChon(hien.id);
      setKhu("so-do");
      baoTin(kq.bi_thay ? `Đã lưu số đo mới cho ${hien.ten}. Lần cũ nhất (${ngayHienThi(kq.bi_thay.ngay)}) đã được thay để giữ tối đa ${TOI_DA_BAN} lần đo.` : `Đã lưu số đo mới cho ${hien.ten}.`);
    }
    setForm(formTrong());
    setNhom("an");
    cuon("dau-sk");
  };

  /** Người lớn chưa có bổ sung trên máy này ⇒ không biết thai kỳ / bệnh nền: không phân loại, không ước tính, chỉ lời khuyên chung. */
  const phanLoai = (n: NguoiCong, bmi: number): PhanLoaiBmi => (tk?.thieuBoSung(n) ? { ten: "Chưa phân loại, cần bổ sung thông tin trên máy này", loai: "chua", mau: "#620c8b" } : phanLoaiBmi(n, bmi));
  const xoaBan = (nguoiId: string, id: string) => {
    if (tk) return void tk.xoa("xoa-do", id).then((kq) => baoTin(kq.ok ? "Đã xoá lần đo này." : kq.loi));
    setDs((d) => d.map((x) => (x.id === nguoiId ? { ...x, ban: x.ban.filter((y) => y.id !== id) } : x)));
    baoTin("Đã xoá lần đo này.");
  };
  const taiTep = (chuoi: string) => {
    try {
      const url = URL.createObjectURL(new Blob([chuoi], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `sata-robo-suc-khoe-cong-${homNay}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      baoTin("Chưa tải được bản sao, ba mẹ thử lại nhé.");
    }
  };

  // ───────────── TỔNG QUAN ─────────────
  const nguoi = ds.map((n) => ({
    id: n.id,
    ten: n.ten,
    tuoi: tuoiChu(n.ns),
    on: n.id === nguoiDangXem?.id,
    bam: () => {
      setChon(n.id);
      setNhom("an");
      setXoa(false);
    },
  }));

  let ct = null as null | {
    chao: string;
    so: { nhan: string; so: string; dv: string; doi: string }[];
    vungTen: string;
    vung: string;
    /** Vị trí kim trên thước BMI (0–100); `null` = không vẽ thước. */
    kim: number | null;
    giaiThich: string;
  };
  let loi = { tieuDe: "", tomTat: "", muc: [] as { t: string; tag: string }[], luuY: "" };
  let dauHieu: string[] = [];
  let tuan: { thu: string; viec: string; nay: boolean }[] = [];
  let thuV: { t: string; on: boolean; bam: () => void }[] = [];
  let soXong = 0;
  let tuanGhi = "";

  const n0 = nguoiDangXem;
  if (n0) {
    const moi = n0.ban[0]!;
    const truoc = n0.ban[1];
    const bmi = bmiCua(moi);
    const pl = phanLoai(n0, bmi);
    const thieu = tk?.thieuBoSung(n0) ?? false;
    const tre = laTreEm(n0.ns);
    const uuTien = uuTienTheoKhaoSat(n0, khuonCua(n0, thieu ? Number.NaN : bmi), homNay, thieu);
    const khuon = KHUON_KET_QUA[uuTien.khuon];
    const doi = (a: number, b: number | undefined, dv: string): string => {
      if (b === undefined || !truoc) return "Lần đo đầu tiên";
      const d = a - b;
      if (Math.abs(d) < 0.05) return `Không đổi so với ${ngayNgan(truoc.ngay)}`;
      return `${d > 0 ? "Tăng" : "Giảm"} ${f1Gon(Math.abs(d))} ${dv} so với ${ngayNgan(truoc.ngay)}`;
    };
    const so: NonNullable<typeof ct>["so"] = [
      { nhan: "Chiều cao", so: f1Gon(moi.cao), dv: "cm", doi: doi(moi.cao, truoc?.cao, "cm") },
      { nhan: "Cân nặng", so: f1Gon(moi.nang), dv: "kg", doi: doi(moi.nang, truoc?.nang, "kg") },
      { nhan: "BMI", so: f1(bmi), dv: "", doi: tre ? "BMI của trẻ phải đọc theo tuổi và giới" : thieu ? "BMI thô, chưa phân loại" : "Theo ngưỡng châu Á" },
    ];
    const nl = thieu ? null : nangLuongUocTinh(n0, moi);
    if (!tre && nl !== null) so.push({ nhan: "Năng lượng ước tính", so: String(nl).replace(/\B(?=(\d{3})+(?!\d))/g, "."), dv: "kcal/ngày", doi: "Tham khảo, không phải chỉ tiêu" });
    if (tre) {
      const dau = n0.ban[n0.ban.length - 1]!;
      so.push({ nhan: "Lớn thêm", so: n0.ban.length > 1 ? f1Gon(moi.cao - dau.cao) : "Chưa rõ", dv: n0.ban.length > 1 ? "cm" : "", doi: n0.ban.length > 1 ? `Từ ${ngayNgan(dau.ngay)} tới nay` : "Cần 2 lần đo trở lên" });
    }
    const coThuoc = !tre && !n0.mt && !thieu;
    ct = {
      chao: boGach(khuon.loiChao).replace(/\{ten\}/g, n0.ten),
      so,
      vungTen: tre ? "BMI của bé, số thô" : "BMI theo ngưỡng châu Á",
      vung: pl.ten,
      kim: coThuoc ? viTriKim(bmi) : null,
      giaiThich: tre
        ? "BMI của trẻ dưới 18 tuổi không dùng ngưỡng người lớn. Khu «Báo cáo» so chiều cao với bảng WHO theo đúng tuổi và giới; riêng BMI thì ba mẹ xem cùng bác sĩ qua nhiều lần đo. Xin đừng tự cho bé ăn kiêng."
        : n0.mt
          ? "BMI không áp dụng khi mang thai hoặc cho con bú; tăng cân thai kỳ cần theo chuẩn riêng, ba mẹ trao đổi với bác sĩ sản khoa."
          : "Theo ngưỡng BMI châu Á: dưới 18,5 nhẹ cân · 18,5–22,9 bình thường · 23–24,9 thừa cân · từ 25 béo phì. BMI không phân biệt cơ và mỡ nên chỉ là mốc tham khảo.",
    };

    const kh = khoiCua(uuTien.khuon, nhom);
    dauHieu = uuTien.dauHieu.map((m) => boGach(m[1]).replace(/\{ten\}/g, n0.ten));
    // Các dòng khớp câu trả lời khảo sát, rồi phần còn lại của khuôn theo thứ tự cũ.
    const len = uuTien.dong[nhom];
    const nhanKs = n0.ks ? `Theo khảo sát ${ngayNgan(n0.ks.ngay)}` : "";
    const cacMuc = [
      ...len.flatMap((t) => kh.muc.filter((m) => m[1] === t)).map((m) => ({ m, tag: nhanKs })),
      ...kh.muc.filter((m) => !len.includes(m[1])).map((m) => ({ m, tag: "" })),
    ];
    loi = {
      tieuDe: kh.tieuDe,
      tomTat: kh.tomTat,
      luuY: kh.luuY ?? "",
      muc: cacMuc.map(({ m, tag }) => ({ t: boGach(m[1]).replace(/\{ten\}/g, n0.ten), tag })),
    };
    const nayThu = nhanThu(homNay);
    tuan = (khuon.vanDong.tuan ?? []).map((t) => ({ thu: t[0], viec: t[1], nay: t[0] === nayThu }));
    const tick = thu[n0.id] ?? [false, false, false];
    thuV = khuon.thuThach.map((t, i) => {
      const on = !!tick[i];
      if (on) soXong++;
      return {
        t,
        on,
        bam: () => {
          const nx = (thu[n0.id] ?? [false, false, false]).slice();
          nx[i] = !nx[i];
          if (tk) return tk.datThu(n0.id, nx);
          setThu((x) => ({ ...x, [n0.id]: nx }));
        },
      };
    });
    tuanGhi = "Gợi ý chung theo nhóm tuổi và số đo";
  }

  const tq = {
    coNguoi: ds.length > 0,
    toiDaNguoi: TOI_DA_NGUOI_CONG,
    toiDaBan: tk ? TRAN_DO : TOI_DA_BAN,
    trenTaiKhoan: tk !== null,
    dangLuu: tk?.dangLuu ?? false,
    conCho: TOI_DA_NGUOI_CONG - ds.length,
    nguoi,
    ct: ct ?? { chao: "", so: [], vungTen: "", vung: "", kim: null, giaiThich: "" },
    dauHieu,
    nhom: ([["an", "Ăn uống"], ["vd", "Vận động"], ["ng", "Nghỉ ngơi"]] as const).map((g) => ({ ten: g[1], on: g[0] === nhom, bam: () => setNhom(g[0]) })),
    loi,
    tuan,
    tuanGhi,
    thu: thuV,
    thuXong: soXong,
    xongHet: soXong === 3,
    // form
    coForm: form.mo,
    moForm,
    themNguoi,
    lanMoForm,
    dongForm,
    form,
    capNhatForm,
    chonNguoiForm,
    luuForm,
    ngaySinhTuThang: tk ? (thang: string) => ngaySinhTuThang(thang, homNay) : null,
    /** Người đã có ở DISC / hồ sơ con mà sổ sức khỏe chưa có ai trùng tên gọi. */
    goiYNguoiNha: (nguoiNha?.ds ?? []).filter((g) => !ds.some((n) => trungTen(n.ten, g.ten) || trungTen(n.ten, tenGoiNgan(g.ten)))),
    dsChonNguoi: ds.map((n) => ({ id: n.id, nhan: `${n.ten} · ${tuoiChu(n.ns)}` })),
    coXoa: xoa,
    moXoa: () => setXoa(true),
    huyXoa: () => setXoa(false),
    xoaThat: () => {
      if (!n0) return;
      if (tk)
        return void tk.xoa("xoa-nguoi", n0.id).then((kq) => {
          if (!kq.ok) return baoTin(kq.loi);
          setChon(null);
          setXoa(false);
          baoTin(`Đã xoá ${n0.ten} khỏi sổ trong tài khoản.`);
        });
      setDs((d) => d.filter((x) => x.id !== n0.id));
      setThu((t) => {
        const { [n0.id]: _bo, ...con } = t;
        return con;
      });
      setChon(null);
      setXoa(false);
      baoTin(`Đã xoá ${n0.ten} khỏi sổ.`);
    },
    saoLuu: () => taiTep(banSaoLuuCong({ ds: dsMay, thu: thuMay, dongY }, baoCaoTrenMay())),
  };

  return {
    khu,
    setKhu,
    tq,
    daNap,
    toast,
    coToast: toast !== "",
    ds,
    nguoiDangXem,
    baoTin,
    taiTep,
    xoaBan: (id: string) => nguoiDangXem && xoaBan(nguoiDangXem.id, id),
    /** Sổ TRÊN MÁY, kể cả khi đang xem sổ trong tài khoản. */
    may: {
      so: { ds: dsMay, thu: thuMay, dongY },
      suaNguoi: (id: string, p: Pick<NguoiCong, "ten" | "gt">) => {
        setDs((d) => d.map((x) => (x.id === id ? { ...x, ...p, mt: x.mt && p.gt !== "nam" } : x)));
        baoTin("Đã sửa.");
      },
      xoa: () => {
        setDs([]);
        setThu({});
        setDongY(false);
      },
    },
  };
}

export type SucKhoeCongVm = ReturnType<typeof useSucKhoeCongVm>["tq"];

"use client";

/**
 * Hành trình DISC V2 (Owner 27/12/2026 đảo quyết định 01/12 «SĐT trước bài»): KHÔNG hỏi SĐT/email trước kết quả.
 *   xưng hô → lớp của con → khảo sát ba/mẹ + con → kết quả tóm tắt → (chỉ khi ba mẹ chủ động nhận quà / nhận hồ sơ) SĐT → email.
 *   SĐT sau kết quả có hai cửa: phiếu quà `KhoiNhanQua`, hoặc bước «sdt» (`BuocSdt`) khi không có phiếu quà nào đang hiện.
 *   `meta.lead`: `KHAO_SAT` = chưa cho SĐT (mặc định); `DA_TAO` = đã có lead (kể cả phiên cũ đã cho SĐT trước bài: sau bài vào thẳng bước email).
 *
 *  - Không năm sinh, không tên con, không họ tên/email/địa chỉ trước kết quả. Bộ của ba/mẹ không phụ thuộc gì — máy chủ dựng sẵn.
 *  - Máy khách không chấm: gửi câu trả lời tới `/api/disc/ket-qua` (không PII, không lưu).
 *  - Ba cổng tiêm nối API của W2/W4 (`goiBatDau`, `goiCapNhatVai`, `goiGuiHoSo`): xem `cong-pp.ts`. SĐT/email chỉ nằm trong state của ô nhập.
 *  - Bản nháp và kết quả chỉ ở sessionStorage (`may-pp.ts`, `components/disc/may-v2.ts`).
 *  - Đo lường qua `ghiSuKien`: chỉ tên mốc + SỐ THỨ TỰ câu; không đáp án, không nhóm, không lớp, không SĐT/email.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { BoDeChoKhach } from "@/lib/disc/engine";
import type { KetQuaCongKhai, KetQuaTomTat } from "@/lib/disc/ket-qua-cong-khai/kieu";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import { ghiSuKien } from "@/lib/goc-gia-dinh/su-kien";
import { docBe, ghiBe, homNayVN, lopHienThi, xoaBe } from "@/lib/goc-gia-dinh/be-dang-chon";
import { HAN_BAN_NHAP_GIO, khoMacDinh, type KhoLuuTru } from "@/components/disc/ban-nhap";
import { sinhKhoaMacDinh } from "@/components/disc/hanh-trinh";
import { nhanBacHoc } from "@/components/disc/ho-so-form";
import { KHOA_KET_QUA_V2, KHOA_NHAP_V2, docKetQuaDayDuMay, docKetQuaMay, ghiKetQuaMay, xoaKhoaMay } from "@/components/disc/may-v2";
import { KhoiNhanQua } from "@/components/public/goc-gia-dinh/khoi-nhan-qua";
import type { BoKhac } from "@/components/public/goc-gia-dinh/niem-vui-tiep-theo";
import { KhoiKhamPhaQua } from "@/components/public/goc-gia-dinh/khoi-kham-pha-qua";
import { CongMocLoiMoi } from "./cong-moc-loi-moi";
import { boQuaDiscDeMoiSauKetQua } from "@/lib/goc-gia-dinh/qua/disc";
import { ArrowRight, TriangleAlert } from "lucide-react";
import { ORobot } from "@/components/public/goc-gia-dinh/v2/o-robot";
import { LOP_GGD2 } from "@/components/public/goc-gia-dinh/v2/phong";
import { useKeoToiLoi } from "@/components/public/goc-gia-dinh/keo-toi-loi";
import { LamBaiV2 } from "./lam-bai";
import { ThanhDauBai } from "./thanh-dau-bai";
import { KetQuaV2, ManTomTat } from "./ket-qua";
import { LuuVaoSo } from "./luu-vao-so";
import { MoManRobot, boQuaMoMan, coMoMan } from "./mo-man-robot";
import { BuocEmail, BuocLop, BuocSdt, BuocVai, KhungMoDau } from "./buoc-pp";
import {
  goiBatDauDisc,
  goiBoDeConDisc,
  goiCapNhatVaiDisc,
  goiGuiHoSoDisc,
  goiLuuHoSoDisc,
  type GoiBatDau,
  type GoiBoDeCon,
  type GoiCapNhatVai,
  type GoiGuiHoSo,
  type GoiLuuHoSo,
  type VaiPP,
} from "./cong-pp";
import { KHOA_HANH_TRINH_PP, KHOA_NHAP_PP, docMetaPP, docNhapPP, ghiMetaPP, ghiNhapPP, type MetaPP, type NhapPP } from "./may-pp";
import { useTaiKhoanTrang } from "@/components/public/goc-gia-dinh/tai-khoan-context";
import { TaoTaiKhoanCta } from "@/components/public/goc-gia-dinh/tao-tai-khoan-cta";

export const DUONG_DAN_KET_QUA = "/api/disc/ket-qua";

/** `mang` = không tới được máy chủ (đứt mạng / phản hồi không đọc được) ⇒ gửi lại y nguyên là có thể xong. Chỉ máy khách dùng. */
export type PhanHoiCham = { ok: true; ketQua: KetQuaTomTat; /** Toàn bộ kết quả (Owner 29/12/2026). */ dayDu?: KetQuaCongKhai } | { ok: false; thongBao: string; mang?: true };
/** Chỉ LỚP của con (không năm sinh): máy chủ định tuyến bộ đề theo lớp. */
export type GoiCham = (body: { con: { bacHoc: string; duDu8?: boolean }; bai: unknown }) => Promise<PhanHoiCham>;

export const goiChamDisc: GoiCham = async (body) => {
  try {
    const res = await fetch(DUONG_DAN_KET_QUA, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), credentials: "same-origin" });
    if (res.status === 404) return { ok: false, thongBao: "Tính năng khám phá DISC đang tạm tắt nên chưa chấm được. Ba mẹ quay lại sau nhé, câu trả lời vẫn còn trong tab này." };
    if (res.status === 429) return { ok: false, thongBao: "Bạn thử nhiều lần trong thời gian ngắn. Đợi vài phút rồi bấm “Xem kết quả” lại, câu trả lời vẫn còn." };
    const j = (await res.json()) as { ok?: boolean; ketQua?: KetQuaTomTat; dayDu?: KetQuaCongKhai; loi?: string };
    if (res.ok && j.ok && j.ketQua) return { ok: true, ketQua: j.ketQua, ...(j.dayDu ? { dayDu: j.dayDu } : {}) };
    if (j.loi === "BO_DE_KHONG_KHOP" || j.loi === "BAI_CHUA_HOP_LE") return { ok: false, thongBao: "Bài làm chưa khớp bộ câu hỏi. Hãy bấm “Làm lại từ đầu” để lấy bộ câu hỏi mới." };
    return { ok: false, thongBao: "Chưa chấm được, đây là lỗi phía chúng tôi. Câu trả lời vẫn còn, bấm “Xem kết quả” lại sau ít phút." };
  } catch {
    return { ok: false, mang: true, thongBao: "Chưa kết nối được tới máy chủ. Câu trả lời vẫn còn, có mạng thì bấm “Xem kết quả” lại." };
  }
};

type TraLoi = { PH: Record<string, number>; HS: Record<string, number> };
/** `momang` = màn lộ diện Robot, chỉ ngay sau lượt chấm (tải lại trang thì vào thẳng kết quả). `sdt` và `email` chỉ tới được SAU kết quả. */
type Buoc = "sdt" | "vai" | "lop" | "lam" | "momang" | "email" | "ketqua";
const RONG: TraLoi = { PH: {}, HS: {} };
const BAI_RONG = { phuHuynh: { maBoDe: "", traLoi: {} }, hocSinh: { maBoDe: "", traLoi: {} } };
const SO_LAN_THU_VAI = 4;
const CHO_THU_VAI_MS = 5000;

function loiMoiSauKetQua(boQua: BoQua | null, coKetLuanVeCon: boolean, khiThanhCong?: () => void) {
  const bo = boQuaDiscDeMoiSauKetQua(boQua, coKetLuanVeCon);
  return bo ? (
    <CongMocLoiMoi cheDo="cho-biet">
      <KhoiNhanQua boQua={bo} nguCanh="ket-qua" khiThanhCong={khiThanhCong} />
    </CongMocLoiMoi>
  ) : null;
}

export function HanhTrinhDiscV2({
  boDePH,
  namNay: _namNay,
  boQua,
  coQua = true,
  soCauCon = null,
  dsKhac = [],
  layBoDe = goiBoDeConDisc,
  goiCham = goiChamDisc,
  goiBatDau = goiBatDauDisc,
  goiCapNhatVai = goiCapNhatVaiDisc,
  goiGuiHoSo = goiGuiHoSoDisc,
  goiLuuHoSo = goiLuuHoSoDisc,
  kho: khoProp,
  sinhKhoa = sinhKhoaMacDinh,
}: {
  boDePH: BoDeChoKhach;
  /** Giữ để trang cũ truyền được; luồng mới không dùng năm. */
  namNay?: number;
  boQua: BoQua | null;
  /**
   * W15: quà là nghiệp vụ Góc gia đình V2. `false` (máy chủ truyền khi cờ V2 tắt) ⇒ KHÔNG vẽ khu «Khám phá bộ quà tặng» và lời mời nhận quà
   * (máy chủ cũng truyền `boQua = null`). Mặc định `true` ⇒ y như trước W15.
   */
  coQua?: boolean;
  /** Số câu phần của con (khoảng theo lớp), máy chủ đọc từ engine; `null` ⇒ không nói số. */
  soCauCon?: string | null;
  /** Bộ quà THẬT đang bật ở tính năng khác (khu «Niềm vui chưa dừng lại ở đây!»); rỗng ⇒ không vẽ. */
  dsKhac?: readonly BoKhac[];
  layBoDe?: GoiBoDeCon;
  goiCham?: GoiCham;
  goiBatDau?: GoiBatDau;
  goiCapNhatVai?: GoiCapNhatVai;
  goiGuiHoSo?: GoiGuiHoSo;
  goiLuuHoSo?: GoiLuuHoSo;
  kho?: KhoLuuTru | null;
  sinhKhoa?: () => string;
}) {
  const [buoc, setBuoc] = useState<Buoc>("vai");
  /** `null` = chưa chọn cách xưng hô. */
  const [meta, setMeta] = useState<MetaPP | null>(null);
  const [bacHoc, setBacHoc] = useState("");
  /** Chỉ lớp 3: `undefined` = chưa hỏi/không áp dụng. Gửi CÙNG giá trị ở bo-de, ket-qua, luu (máy chủ đối chiếu `maBoDe`). */
  const [duDu8, setDuDu8] = useState<boolean | undefined>(undefined);
  const [hoiDu8, setHoiDu8] = useState(false);
  const [boDeHS, setBoDeHS] = useState<BoDeChoKhach | null>(null);
  const [phan, setPhan] = useState<"PH" | "HS">("PH");
  const [traLoi, setTraLoi] = useState<TraLoi>(RONG);
  const [cau, setCau] = useState({ PH: 0, HS: 0 });
  const [ketQua, setKetQua] = useState<KetQuaTomTat | null>(null);
  /** Kết quả ĐẦY ĐỦ của cùng lượt; `null` = tab còn bản ghi cũ chỉ có tóm tắt. */
  const [dayDu, setDayDu] = useState<KetQuaCongKhai | null>(null);
  const [nhapDo, setNhapDo] = useState<NhapPP | null>(null);
  /** Chỉ bật khi MỞ TRANG mà thấy bài dở ⇒ màn chào quay lại. «Quay lại» từ câu 1 thì về B3 như cũ. */
  const [chaoLai, setChaoLai] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  /** Câu lỗi đang hiện là lỗi đường truyền ⇒ kèm lối «Thử kết nối lại». */
  const [loiMang, setLoiMang] = useState(false);
  /** `thu` = đang thử lại nền; `dung` = máy chủ nói thử lại vô ích (hết phiên) ⇒ không hứa thử lại. */
  /** Người chưa cho SĐT đã nộp form nhận quà tại chỗ: form giữ lại (hiện «Mở quà đã nhận»), bước email đi tiếp. */
  const [nhanQuaTaiCho, setNhanQuaTaiCho] = useState(false);
  /** Đếm số lần có lead mới ⇒ lưu lại vai, kể cả khi lần lưu trước đã thôi vì hết phiên. */
  const [lanLead, setLanLead] = useState(0);
  const [vaiChuaLuu, setVaiChuaLuu] = useState<"thu" | "dung" | null>(null);
  /** «Bé đang chọn» từ công cụ khác (FA2 W-BE): đọc SAU khi vào bước chọn lớp (tránh lệch hydration). Chỉ GỢI Ý, không tự vào bài. */
  const [beGoiY, setBeGoiY] = useState<{ lop: number; uocTinh: boolean } | null>(null);
  const oLoi = useRef<HTMLElement | null>(null);
  const ganOLoi = (e: HTMLElement | null) => {
    oLoi.current = e;
  };
  const keoLoi = useKeoToiLoi(() => oLoi.current);
  /** Một lượt bấm gửi bị từ chối / hỏng: đặt câu lỗi RỒI kéo nó vào tầm nhìn (QA TB-3). Đổi câu trả lời chỉ xoá lỗi, không kéo. */
  const baoHong = (m: string, mang = false) => {
    setLoi(m);
    setLoiMang(mang);
    keoLoi();
  };
  const [dangCho, setDangCho] = useState(false);
  /** Tải lại trang ở màn kết quả: đang lấy lại bộ đề để dựng câu trả lời của lượt này / lấy hỏng. `null` = không có việc đó. */
  const [napLai, setNapLai] = useState<"dang" | "hong" | null>(null);

  const khoRef = useRef<KhoLuuTru | null>(null);
  const khoaRef = useRef<string | null>(null);
  const dangGui = useRef(false);
  const veTieuDe = useRef(false);
  const daDoKetQua = useRef(false);
  const dauKhung = useRef<HTMLDivElement>(null);
  /** Chỉ ghi `meta` xuống kho SAU khi đã nạp xong (không đè bản cũ bằng `null`). */
  const daNap = useRef(false);

  const layKhoa = useCallback(() => (khoaRef.current ??= sinhKhoa()), [sinhKhoa]);

  /** Nạp lại bài đang dở vào state (kể cả khi đang đứng ở màn kết quả — cần câu trả lời để gửi hồ sơ). */
  const nap = useCallback((n: NhapPP, bo: BoDeChoKhach) => {
    setBacHoc(n.bacHoc);
    setDuDu8(n.duDu8);
    setBoDeHS(bo);
    setPhan(n.phan);
    setTraLoi(n.traLoi);
    setCau(n.cau);
    khoaRef.current = n.idempotencyKey ?? null;
  }, []);

  const layBoDeCua = useCallback(
    async (bac: string, du8?: boolean) => {
      const r = await layBoDe({ vai: "HS", bacHoc: bac, ...(bac === "3" && du8 !== undefined ? { duDu8: du8 } : {}) }).catch(() => null);
      return r && r.ok ? (r.boDe as BoDeChoKhach) : null;
    },
    [layBoDe],
  );

  useEffect(() => {
    khoRef.current = khoProp === undefined ? khoMacDinh() : khoProp;
    const m = docMetaPP(khoRef.current);
    const n = docNhapPP(khoRef.current, Date.now());
    const hopBo = n && n.maBoDe.PH === boDePH.ma ? n : null;
    const kq = docKetQuaMay(khoRef.current);
    if (m) setMeta(m);
    if (kq) {
      setKetQua(kq);
      setDayDu(docKetQuaDayDuMay(khoRef.current));
      setBuoc("ketqua");
      if (hopBo) {
        setNapLai("dang");
        void layBoDeCua(hopBo.bacHoc, hopBo.duDu8).then((bo) => {
          const khop = bo !== null && bo.ma === hopBo.maBoDe.HS;
          if (khop) nap(hopBo, bo);
          setNapLai(khop ? null : "hong");
        });
      }
    } else if (hopBo) {
      setNhapDo(hopBo);
      setChaoLai(true);
      setBuoc("lop");
    } else if (m) {
      setBuoc(m.vai ? "lop" : "vai");
    }
    daNap.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (daNap.current && meta) ghiMetaPP(khoRef.current, meta);
  }, [meta]);

  // Vai → máy chủ, CHỈ khi đã có lead: không chặn hành trình; hỏng thì thử lại nền (có giới hạn) và NÓI THẬT ở bước lớp.
  const vaiCanLuu = meta?.lead === "DA_TAO" && meta.vai && !meta.vaiDaLuu ? meta.vai : null;
  useEffect(() => {
    if (!vaiCanLuu) {
      setVaiChuaLuu(null);
      return;
    }
    let huy = false;
    let hen: ReturnType<typeof setTimeout> | undefined;
    let lan = 0;
    const thu = async () => {
      const r: { ok: boolean; khongThuLai?: true } = await goiCapNhatVai({ vai: vaiCanLuu }).catch(() => ({ ok: false }));
      if (huy) return;
      if (r.ok) {
        setVaiChuaLuu(null);
        setMeta((m) => (m && m.vai === vaiCanLuu ? { ...m, vaiDaLuu: true } : m));
        return;
      }
      if (r.khongThuLai) {
        setVaiChuaLuu("dung");
        return;
      }
      setVaiChuaLuu("thu");
      if (++lan < SO_LAN_THU_VAI) hen = setTimeout(() => void thu(), CHO_THU_VAI_MS * lan);
    };
    void thu();
    return () => {
      huy = true;
      if (hen) clearTimeout(hen);
    };
  }, [vaiCanLuu, goiCapNhatVai, lanLead]);

  // Ghi nháp mỗi khi bài thay đổi.
  useEffect(() => {
    if (!boDeHS || buoc === "sdt" || buoc === "vai" || buoc === "lop") return;
    ghiNhapPP(khoRef.current, { bacHoc: bacHoc as NhapPP["bacHoc"], ...(bacHoc === "3" && duDu8 !== undefined ? { duDu8 } : {}), maBoDe: { PH: boDePH.ma, HS: boDeHS.ma }, phan, traLoi, cau, ...(khoaRef.current ? { idempotencyKey: khoaRef.current } : {}) }, Date.now());
  }, [boDeHS, buoc, bacHoc, duDu8, boDePH.ma, phan, traLoi, cau]);

  useEffect(() => {
    if (buoc !== "ketqua" || !ketQua || daDoKetQua.current) return;
    daDoKetQua.current = true;
    ghiSuKien("result_view", { tinhNang: "disc" });
  }, [buoc, ketQua]);

  // Đổi chặng ⇒ về đầu khung.
  const lanDau = useRef(true);
  useEffect(() => {
    if (lanDau.current) {
      lanDau.current = false;
      return;
    }
    dauKhung.current?.scrollIntoView?.({ block: "start" });
  }, [buoc, phan]);

  /** `xoaHet` = xoá cả dấu «đã cho SĐT» + cách xưng hô (nút xoá dữ liệu trên máy). Làm lại bài thì giữ: người đã cho SĐT không phải nhập lại. */
  const lamLai = (xoaHet = false) => {
    xoaKhoaMay(khoRef.current, KHOA_NHAP_V2);
    xoaKhoaMay(khoRef.current, KHOA_KET_QUA_V2);
    xoaKhoaMay(khoRef.current, KHOA_NHAP_PP);
    if (xoaHet) {
      xoaKhoaMay(khoRef.current, KHOA_HANH_TRINH_PP);
      xoaBe(); // nút «xoá dữ liệu trên máy» xoá cả lớp của bé đã nhớ chung (L5-F F-4)
    }
    khoaRef.current = null;
    daDoKetQua.current = false;
    setNhapDo(null);
    setChaoLai(false);
    setKetQua(null);
    setDayDu(null);
    setBoDeHS(null);
    setTraLoi(RONG);
    setCau({ PH: 0, HS: 0 });
    setPhan("PH");
    setBacHoc("");
    setDuDu8(undefined);
    setHoiDu8(false);
    setLoi(null);
    if (xoaHet || !meta) {
      setMeta(null);
      setNhanQuaTaiCho(false);
      setBuoc("vai");
    } else {
      setMeta(meta.emailDaGui || meta.baiDaLuu || meta.daVaoSo ? { ...meta, emailDaGui: false, baiDaLuu: false, daVaoSo: false } : meta);
      setBuoc("lop");
    }
  };

  const lamTiep = async () => {
    if (!nhapDo || dangCho) return;
    setDangCho(true);
    setLoi(null);
    const bo = await layBoDeCua(nhapDo.bacHoc, nhapDo.duDu8);
    setDangCho(false);
    if (!bo || bo.ma !== nhapDo.maBoDe.HS) {
      baoHong("Chưa lấy lại được bộ câu hỏi. Kiểm tra mạng rồi bấm “Làm tiếp” lại.");
      return;
    }
    nap(nhapDo, bo);
    setNhapDo(null);
    setChaoLai(false);
    setBuoc("lam");
    ghiSuKien("experience_resume", { tinhNang: "disc" });
  };

  const hienChao = buoc === "lop" && chaoLai && !!nhapDo;
  useEffect(() => {
    setBeGoiY(buoc === "lop" ? (lopHienThi(docBe(), homNayVN()) ?? null) : null);
  }, [buoc]);

  // ── Xưng hô / lớp ──
  const chonVai = (v: VaiPP) => {
    setMeta((m) => ({ lead: m?.lead ?? "KHAO_SAT", ...(m?.emailDaGui ? { emailDaGui: true } : {}), vai: v, vaiDaLuu: false }));
    setBuoc("lop");
  };
  /** Lớp 3 chọn xong chưa vào bài: hỏi «đã đủ 8 tuổi chưa» (hai nút); các lớp khác vào bài ngay như cũ. */
  const chonLop = async (b: string, du8?: boolean) => {
    if (dangCho) return;
    setBacHoc(b);
    setLoi(null);
    // Nhớ «bé đang chọn» cho Tủ sách / Sức khỏe: chỉ LỚP (không bao giờ tuổi; «đủ 8 tuổi» của lớp 3 không được ghi). Mầm non không có lớp 1–12 ⇒ bỏ lớp cũ.
    if (du8 === undefined) ghiBe({ lop: b === "MN" ? null : Number(b), nguon: "disc" });
    if (b === "3" && du8 === undefined) {
      setHoiDu8(true);
      setDuDu8(undefined);
      return;
    }
    setHoiDu8(false);
    setDuDu8(b === "3" ? du8 : undefined);
    setDangCho(true);
    const bo = await layBoDeCua(b, du8);
    setDangCho(false);
    if (!bo) {
      if (b === "3") setHoiDu8(true);
      return baoHong("Chưa lấy được câu hỏi. Kiểm tra mạng rồi bấm “Thử lại” hoặc chọn lớp lần nữa.");
    }
    khoaRef.current = null;
    setBoDeHS(bo);
    setTraLoi(RONG);
    setCau({ PH: 0, HS: 0 });
    setPhan("PH");
    setNhapDo(null);
    setChaoLai(false);
    setBuoc("lam");
    ghiSuKien("experience_start", { tinhNang: "disc" });
  };

  // ── B4 ──
  const bai = boDeHS
    ? {
        phuHuynh: { maBoDe: boDePH.ma, traLoi: chiCauCua(boDePH, traLoi.PH) },
        hocSinh: { maBoDe: boDeHS.ma, traLoi: chiCauCua(boDeHS, traLoi.HS) },
      }
    : null;
  const duCau = !!boDeHS && boDePH.cauHoi.every((q) => traLoi.PH[q.id] !== undefined) && boDeHS.cauHoi.every((q) => traLoi.HS[q.id] !== undefined);

  const xemKetQua = async () => {
    if (!bai || !duCau || dangGui.current) return;
    dangGui.current = true;
    setDangCho(true);
    setLoi(null);
    const r = await goiCham({ con: { bacHoc, ...(bacHoc === "3" && duDu8 !== undefined ? { duDu8 } : {}) }, bai });
    dangGui.current = false;
    setDangCho(false);
    if (!r.ok) return baoHong(r.thongBao, r.mang === true);
    // Đổi câu trả lời rồi chấm lại là MỘT lượt bài khác ⇒ khoá gửi mới. Sinh NGAY để nháp giữ được nó qua lần tải lại trang
    // (gửi mất phản hồi rồi bấm lại không được thành hai lượt).
    try {
      khoaRef.current = sinhKhoa();
    } catch {
      khoaRef.current = null; // không có nguồn ngẫu nhiên mật mã: bước gửi hồ sơ sẽ báo lỗi.
    }
    daDoKetQua.current = false;
    ghiKetQuaMay(khoRef.current, r.ketQua, r.dayDu);
    setKetQua(r.ketQua);
    setDayDu(r.dayDu ?? null);
    // Lượt chấm mới ⇒ hồ sơ cũ (nếu đã gửi) không còn là hồ sơ của bài này.
    setMeta((m) => (m?.emailDaGui || m?.baiDaLuu || m?.daVaoSo ? { ...m, emailDaGui: false, baiDaLuu: false, daVaoSo: false } : m));
    veTieuDe.current = true;
    ghiSuKien("experience_complete", { tinhNang: "disc" });
    setBuoc(coMoMan(r.ketQua) && !boQuaMoMan() ? "momang" : "ketqua");
  };

  // Cờ chỉ bật sau một lượt chấm; tải lại trang rồi vào thẳng kết quả KHÔNG giành tiêu điểm.
  useEffect(() => {
    if (!veTieuDe.current) return;
    if (buoc === "sdt") {
      veTieuDe.current = false;
      document.getElementById("dv2-sdt-td")?.focus({ preventScroll: true });
    } else if (buoc === "email") {
      veTieuDe.current = false;
      document.getElementById("dv2-email-td")?.focus({ preventScroll: true });
    } else if (buoc === "ketqua") {
      veTieuDe.current = false;
      document.getElementById("dv2-kq-td")?.focus({ preventScroll: true });
    }
  }, [buoc]);

  const suaBai = (p: "PH" | "HS") => {
    xoaKhoaMay(khoRef.current, KHOA_KET_QUA_V2);
    setKetQua(null);
    setDayDu(null);
    setPhan(p);
    setBuoc("lam");
  };

  const xemKq = () => {
    veTieuDe.current = true;
    setBuoc("ketqua");
  };

  /** Vừa có lead SAU kết quả (phiếu quà hoặc bước «sdt»): GIỮ vai để lưu lên lead mới, rồi sang bước email — bài được lưu ở đó. */
  const daCoLead = () => {
    setLanLead((n) => n + 1);
    setMeta((m) => ({ lead: "DA_TAO", ...(m?.vai ? { vai: m.vai, vaiDaLuu: false } : {}), ...(m?.daVaoSo ? { daVaoSo: true } : {}) }));
    if (ketQua && coTheGuiHoSo(ketQua) && baiChoGui) {
      veTieuDe.current = true;
      setBuoc("email");
      return true;
    }
    return false;
  };
  /** Form quà (lát 14) nộp xong: ở LẠI luồng DISC (không sang trang quà). */
  const khiNhanQuaXong = () => {
    setNhanQuaTaiCho(true);
    daCoLead();
  };
  const moBuocSdt = () => {
    veTieuDe.current = true;
    setBuoc("sdt");
  };
  /**
   * «Nhận hồ sơ đầy đủ»: đã có lead ⇒ bước email. Chưa ⇒ ô SĐT của phiếu quà nếu phiếu ĐANG hiện (không bày hai ô SĐT); phiếu không hiện
   * (quản trị tắt lời mời, đã ẩn lời mời, máy này từng nhận quà) ⇒ bước «sdt». Luôn có một lối đi tiếp.
   */
  const moNhanHoSo = () => {
    if (daLead) {
      veTieuDe.current = true;
      return setBuoc("email");
    }
    const o = dauKhung.current?.querySelector<HTMLInputElement>('input[type="tel"]');
    if (!o) return moBuocSdt();
    o.scrollIntoView?.({ block: "center" });
    o.focus({ preventScroll: true });
  };
  // Khu quà có hình + CTA «Khám phá bộ quà tặng» (khối dùng chung của Góc gia đình, tự nạp CSS). `.dv2-khu-qua` = bề rộng/khoảng cách của DISC.
  const khoiQuaTiepTheo = coQua ? (
    <div className="dv2-khu-qua">
      <KhoiKhamPhaQua nguon="disc" dsKhac={dsKhac} />
    </div>
  ) : null;
  const daLead = meta?.lead === "DA_TAO";
  const baiChoGui = bai && duCau ? bai : null;
  /** Phụ huynh đang đăng nhập nhận QUÀ bằng một lần bấm; HỒ SƠ vẫn đi đường SĐT → email (bài lưu bằng phiên SĐT). */
  const dangDangNhap = useTaiKhoanTrang()?.kieu === "phu-huynh";

  const lamBaiConLai = () => (boDeHS ? suaBai("HS") : lamLai());
  const nhanHoSo = ketQua && coTheGuiHoSo(ketQua) && (daLead || (baiChoGui && meta?.vai)) ? <NhanHoSoDayDu dayDu={dayDu !== null} daGui={!!meta?.emailDaGui} canSdt={!daLead} viecRieng={dangDangNhap && boQua !== null} onMo={moNhanHoSo} /> : null;
  const khoiNhanQua = !ketQua || (daLead && !nhanQuaTaiCho) ? null : loiMoiSauKetQua(coQua ? boQua : null, ketQua.hocSinh.ok, daLead ? undefined : khiNhanQuaXong);
  /** Bước kế tiếp sau kết quả: khách ⇒ đăng nhập; phụ huynh đang đăng nhập ⇒ lưu lượt này rồi mời cả nhà làm tiếp trong Sổ. */
  const caNha = !ketQua ? null : dangDangNhap ? (
    baiChoGui || meta?.daVaoSo ? (
      <div>
        <LuuVaoSo
          bai={baiChoGui ?? BAI_RONG}
          coKetQua={{ phuHuynh: ketQua.phuHuynh.ok, con: ketQua.hocSinh.ok }}
          bacHoc={bacHoc}
          duDu8={bacHoc === "3" ? duDu8 : undefined}
          vai={meta?.vai}
          khoa={layKhoa}
          daLuu={!!meta?.daVaoSo}
          onDaLuu={() => setMeta((m) => ({ lead: "KHAO_SAT", ...m, daVaoSo: true }))}
        />
      </div>
    ) : napLai !== "dang" ? (
      <p className="dv2-nho" data-testid="disc-vao-so-mat-bai">
        {napLai === "hong"
          ? "Chưa lấy lại được bộ câu hỏi của lượt này nên chưa lưu được vào Sổ gia đình. Ba mẹ kiểm tra mạng rồi tải lại trang này nhé."
          : `Tab này chỉ còn kết quả, không còn câu trả lời (chỉ giữ tối đa ${HAN_BAN_NHAP_GIO} giờ), nên không lưu được vào Sổ gia đình. Muốn có trong Sổ, ba mẹ làm lại bài rồi bấm lưu ngay ở màn kết quả.`}
      </p>
    ) : null
  ) : (
    <TaoTaiKhoanCta nguon="disc" coQua={boQua !== null} />
  );

  return (
    <div className={`${LOP_GGD2} dv2-hanh`} ref={dauKhung} data-testid="disc-v2">
      {buoc === "sdt" || buoc === "vai" || buoc === "lop" ? <ThanhDauBai /> : null}

      {buoc === "sdt" ? (
        <KhungMoDau loi="Kết quả vẫn được giữ trong tab này.">
          <BuocSdt goiBatDau={goiBatDau} coQua={coQua && boQua !== null} onDaTaoLead={() => void (daCoLead() || xemKq())} onVeKetQua={xemKq} />
        </KhungMoDau>
      ) : null}

      {buoc === "vai" ? (
        <KhungMoDau>
          <BuocVai vaiDangChon={meta?.vai} onChon={chonVai} />
        </KhungMoDau>
      ) : null}

      {hienChao ? (
        <div className="dv2-chao">
          <ORobot nhom="BDH" co="M" ten="Bạn đồng hành" phu="Linh vật Sata Robo" />
          <ChaoQuayLai nhap={nhapDo} soCauPH={boDePH.cauHoi.length} dangCho={dangCho} onTiep={lamTiep} onXoa={() => lamLai()} />
          {/* Câu lỗi đứng NGOÀI vùng bài dở, cùng ô lỗi được kéo tới (QA TB-3). */}
          {loi ? (
            <p ref={ganOLoi} className="g2-bao g2-bao--loi" role="alert">
              {loi}
            </p>
          ) : null}
        </div>
      ) : null}

      {buoc === "lop" && !hienChao ? (
        <KhungMoDau>
          <BuocLop
            soCauPH={boDePH.cauHoi.length}
            soCauCon={soCauCon}
            bacHocChon={bacHoc}
            beDangChon={nhapDo ? null : beGoiY}
            hoiDu8={hoiDu8}
            dangCho={dangCho}
            loi={loi}
            ganOLoi={ganOLoi}
            thongBaoVai={vaiChuaLuu === "thu" ? "Chưa lưu được cách xưng hô vì mạng. Hệ thống sẽ tự thử lại, ba mẹ cứ làm tiếp." : vaiChuaLuu === "dung" ? "Chưa lưu được cách xưng hô (phiên đã hết hạn). Ba mẹ vẫn làm khảo sát được." : null}
            onChon={(b) => void chonLop(b)}
            onChonDu8={(v) => void chonLop("3", v)}
            onDoiVai={() => setBuoc("vai")}
          >
            {nhapDo ? (
              <div className="dv2-do" role="region" aria-label="Bài đang làm dở" data-testid="disc-v2-lam-tiep">
                <p className="g2-body">
                  <strong>Có một bài đang làm dở trong tab này</strong> ({nhanBacHoc(nhapDo.bacHoc)}, đã trả lời {Object.keys(nhapDo.traLoi.PH).length + Object.keys(nhapDo.traLoi.HS).length} câu).
                </p>
                <div className="dv2-nut">
                  <button type="button" className="g2-nut g2-nut--muc" onClick={lamTiep} disabled={dangCho}>
                    Làm tiếp
                  </button>
                  <button type="button" className="g2-lk" onClick={() => lamLai()}>
                    Xoá và làm lại
                  </button>
                </div>
              </div>
            ) : null}
          </BuocLop>
        </KhungMoDau>
      ) : null}

      {buoc === "lam" && boDeHS ? (
        <>
          <LamBaiV2
            key={phan}
            phan={phan}
            boDe={phan === "PH" ? boDePH : boDeHS}
            traLoi={traLoi[phan]}
            cau={cau[phan]}
            truoc={phan === "PH" ? 0 : boDePH.cauHoi.length}
            tong={boDePH.cauHoi.length + boDeHS.cauHoi.length}
            dangCham={dangCho}
            dauCau={loi ? <BangLoiGui ganO={ganOLoi} loi={loi} thuLai={loiMang ? () => void xemKetQua() : null} /> : null}
            onTraLoi={(id, v) => {
              setLoi(null);
              const bo = phan === "PH" ? boDePH : boDeHS;
              if (traLoi[phan][id] === undefined) {
                ghiSuKien("experience_step", { tinhNang: "disc", buoc: (phan === "PH" ? 0 : boDePH.cauHoi.length) + bo.cauHoi.findIndex((q) => q.id === id) + 1 });
              }
              setTraLoi((t) => ({ ...t, [phan]: { ...t[phan], [id]: v } }));
            }}
            onCau={(i) => setCau((c) => ({ ...c, [phan]: i }))}
            onXongPhan={() => (phan === "PH" ? setPhan("HS") : void xemKetQua())}
            onLui={() => {
              if (phan === "HS") setPhan("PH");
              else {
                // Về B3 mà không mất bài: nháp vẫn còn, hiện lại lối «Làm tiếp».
                setNhapDo(docNhapPP(khoRef.current, Date.now()));
                setBuoc("lop");
              }
            }}
          />
          <div className="dv2-cot-giua dv2-chan-bai">
            <button type="button" className="dv2-link" onClick={() => lamLai()}>
              Làm lại từ đầu (xoá bài trên máy này)
            </button>
          </div>
        </>
      ) : null}

      {buoc === "momang" && ketQua ? <MoManRobot ketQua={ketQua} onXem={() => setBuoc("ketqua")} /> : null}

      {buoc === "email" && ketQua ? (
        <BuocEmail onDaLuu={() => setMeta((m) => (m ? { ...m, baiDaLuu: true } : { lead: "KHAO_SAT", baiDaLuu: true }))} goiLuuHoSo={goiLuuHoSo} goiGuiHoSo={goiGuiHoSo} vai={meta?.vai} bacHoc={bacHoc} duDu8={bacHoc === "3" ? duDu8 : undefined} bai={baiChoGui} khoa={layKhoa} daGui={!!meta?.emailDaGui} onDaGui={() => setMeta((m) => (m ? { ...m, emailDaGui: true } : { lead: "KHAO_SAT", emailDaGui: true }))} onXemKetQua={xemKq} onNhapLaiSdt={moBuocSdt}>
          {khoiQuaTiepTheo}
        </BuocEmail>
      ) : null}

      {buoc === "ketqua" && ketQua ? (
        <div className="dv2-khung">
          {/* Owner 29/12/2026: làm xong thấy TOÀN BỘ kết quả ngay (đảo D1 02/12), rồi được đưa tới bước «cả nhà cùng làm»: khách ⇒ đăng nhập, phụ huynh
              đang đăng nhập ⇒ lưu vào Sổ gia đình. Email chỉ còn là bản để mở lại sau. Người ĐÃ cho SĐT không thấy lại form nhận quà. */}
          {dayDu ? (
            <>
              <KetQuaV2 ketQua={dayDu} moHet onLamBaiConLai={lamBaiConLai} caNha={caNha} loiMoiQua={khoiNhanQua} />
              {nhanHoSo}
            </>
          ) : (
            <>
              <ManTomTat ketQua={ketQua} onLamBaiConLai={lamBaiConLai} nhanHoSo={nhanHoSo} loiMoiQua={khoiNhanQua} />
              {caNha}
            </>
          )}
          {khoiQuaTiepTheo}
          <div className="dv2-luu">
            {meta?.baiDaLuu ? (
              <p className="dv2-nho" data-testid="disc-v2-ghi-da-luu">
                {meta?.emailDaGui ? "Hồ sơ đã được lưu cho lượt khảo sát này và mở lại bằng liên kết bảo mật trong email gửi tới ba mẹ." : "Hồ sơ đã được lưu cho lượt khảo sát này; ba mẹ nhận bằng liên kết bảo mật qua email khi thư được gửi đi."}{" "}Kết quả trên màn hình này chỉ nằm trong tab, đóng tab là mất bản đang xem.
              </p>
            ) : (
              <p className="dv2-nho" data-testid="disc-v2-ghi-chua-luu">
                {meta?.daVaoSo ? "Kết quả lượt này đã nằm trong Sổ gia đình ở Cổng phụ huynh. Kết quả trên màn hình này chỉ nằm trong tab, đóng tab không ảnh hưởng tới Sổ." : "Kết quả đang được giữ trong tab này của máy ba mẹ, chưa lưu trên máy chủ và không nằm trên đường link. Đóng tab là mất."}
              </p>
            )}
            <div className="dv2-nut">
              {boDeHS ? (
                <button type="button" className="dv2-link" onClick={() => suaBai("HS")}>
                  Sửa câu trả lời
                </button>
              ) : null}
              {boDeHS && !ketQua.phuHuynh.ok ? (
                <button type="button" className="dv2-link" onClick={() => suaBai("PH")} data-testid="disc-v2-sua-ph">
                  Sửa phần của ba/mẹ
                </button>
              ) : null}
              <button type="button" className="dv2-link" onClick={() => lamLai(true)} data-testid="disc-v2-xoa">
                Xoá kết quả trên máy này
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Lối gửi hồ sơ qua email. `dayDu` = toàn bộ kết quả đang ở ngay trên màn ⇒ email chỉ là bản để mở lại sau; không có thì đây là bản tóm tắt cũ. Đã gửi ⇒ nói đúng trạng thái và vẫn cho gửi lại tới email khác. */
function NhanHoSoDayDu({ dayDu, daGui, canSdt, viecRieng, onMo }: { dayDu: boolean; daGui: boolean; canSdt: boolean; /** Quà nhận bằng tài khoản ở khối dưới ⇒ nói rõ đây là việc khác. */ viecRieng: boolean; onMo: () => void }) {
  return (
    <div className="dv2-nhan-ho-so" data-testid="disc-v2-nhan-ho-so">
      <p className="g2-body">
        {dayDu
          ? daGui
            ? "Hồ sơ này đã được gửi qua email, ba mẹ mở lại bằng liên kết bảo mật trong thư."
            : "Muốn đọc lại sau, ba mẹ gửi hồ sơ này về email bằng một liên kết bảo mật. Không bắt buộc: toàn bộ kết quả đã ở ngay trên trang này."
          : daGui
          ? "Hồ sơ đầy đủ đã được gửi qua email. Đây là bản tóm tắt."
          : "Đây là bản tóm tắt. Hồ sơ đầy đủ (biểu đồ bốn xu hướng, diễn giải chi tiết, phần của ba/mẹ và gợi ý đồng hành) được gửi qua liên kết bảo mật trong email."}
        {canSdt ? " Để nhận, ba mẹ nhập số điện thoại rồi tới email." : null}
        {canSdt && viecRieng ? " Bộ quà thì khác: ba mẹ nhận vào tài khoản bằng một lần bấm ở bên dưới, không cần nhập số." : null}
      </p>
      <button type="button" className={daGui || dayDu ? "g2-nut g2-nut--vien g2-nut--lon" : "g2-nut g2-nut--cta g2-nut--lon"} onClick={onMo} data-testid="disc-v2-gui-ho-so-sau">
        {daGui ? "Gửi lại hồ sơ qua email" : dayDu ? "Gửi hồ sơ này về email" : "Nhận hồ sơ đầy đủ qua email"}
        {daGui || dayDu ? null : <ArrowRight aria-hidden="true" size={18} />}
      </button>
    </div>
  );
}

/** Bước 5 CHỈ chặn khi chấm/lưu lỗi thật (đã xử lý ở trên); phía «giới hạn» (trả lời phẳng) vẫn là một bài hoàn thành và vẫn gửi được hồ sơ (Owner 02/12, đảo yêu cầu cũ của W6). */
function coTheGuiHoSo(_kq: KetQuaTomTat): boolean {
  return true;
}
/**
 * Mở lại trang mà trong tab còn bài dở (Figma 227:246288). Chỉ nói thứ bản nháp THẬT có: phần + câu đang đứng, lớp, số câu đã trả lời,
 * giờ hết hạn giữ (lần ghi gần nhất + hạn). Bản nháp không có tên con, cũng không biết số câu phần của con trước khi tải lại bộ đề.
 */
function ChaoQuayLai({ nhap, soCauPH, dangCho, onTiep, onXoa }: { nhap: NhapPP; soCauPH: number; dangCho: boolean; onTiep: () => void; onXoa: () => void }) {
  const cuaPH = nhap.phan === "PH";
  const cau = cuaPH ? Math.min(nhap.cau.PH + 1, soCauPH) : nhap.cau.HS + 1;
  const hetHan = new Date(nhap.luuLuc + HAN_BAN_NHAP_GIO * 3_600_000).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  return (
    <div className="dv2-chao-than" role="region" aria-label="Bài đang làm dở" data-testid="disc-v2-lam-tiep">
      <p className="g2-eyebrow dv2-mat-bai">Chào mừng ba mẹ quay lại</p>
      <h1 className="g2-d2 dv2-hoa">Bài đang chờ ở câu {cau}</h1>
      <div className="dv2-tien">
        <div className="g2-small-sb dv2-tien-hang">
          <span>{cuaPH ? "Phần 1/2 · ba/mẹ" : "Phần 2/2 · con"}</span>
          <span>{cuaPH ? `Câu ${cau}/${soCauPH}` : `Câu ${cau}`}</span>
        </div>
        {cuaPH ? (
          <div className="dv2-thanh" role="progressbar" aria-valuemin={0} aria-valuemax={soCauPH} aria-valuenow={cau} aria-label="Tiến độ làm bài">
            <span style={{ flex: 1 }}>
              <i style={{ width: `${(cau / soCauPH) * 100}%` }} />
            </span>
          </div>
        ) : null}
      </div>
      <p className="g2-body">
        Có một bài đang làm dở trong tab này ({nhanBacHoc(nhap.bacHoc)}, đã trả lời {Object.keys(nhap.traLoi.PH).length + Object.keys(nhap.traLoi.HS).length} câu). Bài được giữ trong tab này tới {hetHan}. Đóng tab là mất.
      </p>
      <div className="dv2-nut">
        <button type="button" className="g2-nut g2-nut--cta g2-nut--lon" onClick={onTiep} disabled={dangCho} aria-busy={dangCho}>
          Làm tiếp từ câu {cau}
          <ArrowRight aria-hidden="true" size={18} />
        </button>
        <button type="button" className="g2-nut g2-nut--vien g2-nut--lon" onClick={onXoa}>
          Xoá và làm lại
        </button>
      </div>
    </div>
  );
}

/**
 * Gửi bài mà hỏng: bảng lỗi ở ĐẦU màn câu hỏi (Figma 227:245930). Lỗi đường truyền thì câu đầu tiên làm tiêu đề và có nút gửi lại đúng
 * lượt đó; không tự gửi khi có mạng lại (chưa có cơ chế ấy nên không hứa).
 */
function BangLoiGui({ ganO, loi, thuLai }: { ganO: (e: HTMLElement | null) => void; loi: string; thuLai: (() => void) | null }) {
  const cat = thuLai ? loi.indexOf(". ") : -1;
  return (
    <div ref={ganO} className="g2-bao g2-bao--loi dv2-bao-gui" role="alert">
      <TriangleAlert aria-hidden="true" size={20} />
      <span>
        {cat > 0 ? (
          <>
            <b>{loi.slice(0, cat + 1)}</b> {loi.slice(cat + 2)}
          </>
        ) : (
          loi
        )}
        {thuLai ? (
          <button type="button" className="g2-lk dv2-thu-lai" onClick={thuLai}>
            Thử kết nối lại
          </button>
        ) : null}
      </span>
    </div>
  );
}

/** Chỉ lấy đúng các id thuộc bộ đề. */
function chiCauCua(bo: BoDeChoKhach, t: Record<string, number>): Record<string, number> {
  return Object.fromEntries(bo.cauHoi.filter((q) => t[q.id] !== undefined).map((q) => [q.id, t[q.id]!]));
}

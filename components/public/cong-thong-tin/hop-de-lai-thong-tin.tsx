"use client";
/**
 * HỘP «ĐỂ LẠI THÔNG TIN» dùng chung của Tủ sách + Sức khỏe (07/11/2026).
 *
 * Giao diện chép từ artifact «Sata Robo — Website mới» (khối lead-gate trong `TuSach.dc.html`/`SucKhoe.dc.html`), CSS ở `pub-design/cong-thong-tin.css`.
 * Hành vi theo đúng thiết kế: «Miễn phí · một lần cho cả trang» — đã để lại thông tin thì mọi nơi cần mở khoá chạy ngay; chưa thì mở hộp, gửi xong mới chạy.
 *
 * Phiếu CHỈ gồm thông tin liên hệ (xem `lib/cong-thong-tin/phieu.ts`): họ tên · SĐT · tỉnh/thành · phường/xã (bắt buộc) · số nhà (tuỳ chọn) · hai ô đồng ý.
 * Cờ Góc gia đình V2 (W2-18): chỉ SĐT + đồng ý xử lý bắt buộc; họ tên và khu vực gập vào một mục «không bắt buộc».
 * Không có đường nào để câu trả lời/kết quả sức khỏe đi qua hộp này.
 *
 * Trạng thái «đã mở khoá» thật nằm ở cookie httpOnly do máy chủ đặt (`sr_ctt`); `daMoKhoaBanDau` do trang (server) đọc cookie rồi truyền xuống. Cờ ở trình duyệt
 * chỉ để giao diện biết nên mở hộp hay chạy ngay — các đường cần mở khoá vẫn được máy chủ kiểm lại.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useKeoToiLoi } from "@/components/public/goc-gia-dinh/keo-toi-loi";
import { docLienHeDaNho, ghiLienHeDaNho, khoLienHeMacDinh, xoaLienHeDaNho } from "@/lib/lien-he-da-nho";
import { VAN_BAN_DONG_Y_CTT_V2 } from "@/lib/cong-thong-tin/van-ban-dong-y";

export type NguonHop = "tu-sach" | "suc-khoe";
export type CauHinhHop = { tieuDe: string; moTa: string; nut: string; okMoTa: string; okNut: string };

type DanhMuc = { thanhPho: string[]; macDinh: string; phuong: string[]; gocGiaDinhV2?: boolean };
type TruongLoi = "hoTen" | "soDienThoai" | "thanhPho" | "phuong" | "soNha" | "dongY" | "khac";

type CongThongTin = {
  /** Đã để lại thông tin (hoặc đã có thẻ từ trước). */
  daMo: boolean;
  /** Đã mở khoá ⇒ chạy `viec` ngay; chưa ⇒ mở hộp, gửi xong mới chạy. `nguCanh` (vd `ebook:12`) chỉ để ghi chú lead. */
  yeuCau: (viec: () => void, nguCanh?: string) => void;
  /** Mở lại hộp để SỬA thông tin đã để lại (không gửi lại ⇒ không chạy việc nào). */
  suaThongTin: () => void;
};

const Ctx = createContext<CongThongTin | null>(null);

export function useCongThongTin(): CongThongTin {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCongThongTin phải nằm trong <CongThongTinProvider>");
  return c;
}

const khoa = (s: string) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
const boTienTo = (s: string) => s.replace(/^(phuong|xa|dac khu|thi tran)\s+/, "");

/** Bản V2: các ô không bắt buộc gập lại một chỗ. Bản cũ: không bọc gì, thứ tự và khung y như trước. */
function KhoiTuyChon({ gap, mo, onDoiMo, children }: { gap: boolean; mo: boolean; onDoiMo: (mo: boolean) => void; children: ReactNode }) {
  if (!gap) return <>{children}</>;
  return (
    <details className="lg-them" open={mo} onToggle={(e) => onDoiMo(e.currentTarget.open)}>
      <summary>Thêm họ tên, khu vực (không bắt buộc)</summary>
      <div className="lg-them-than">{children}</div>
    </details>
  );
}

const TINH_MAC_DINH = "Tp Đà Nẵng";
const RIENG_TU =
  "Phiếu chỉ gồm thông tin liên hệ ở trên — không kèm câu trả lời hay kết quả. Thông tin được xử lý theo Luật Bảo vệ dữ liệu cá nhân 2025 và Nghị định 356/2025/NĐ-CP.";

type Gia = { ten: string; sdt: string; tinh: string; phuong: string; q: string; dc: string; dy: boolean; tt: boolean; bay: string };
const GIA_TRI_DAU: Gia = { ten: "", sdt: "", tinh: TINH_MAC_DINH, phuong: "", q: "", dc: "", dy: false, tt: false, bay: "" };

export function CongThongTinProvider({
  nguon,
  daMoKhoaBanDau,
  cauHinh,
  lienHeToiThieu = false,
  keoToiLoiKhiHong = false,
  children,
}: {
  nguon: NguonHop;
  daMoKhoaBanDau: boolean;
  cauHinh: CauHinhHop;
  /** Trang V2 (máy chủ đã đọc cờ) ⇒ hộp là bản V2 NGAY, kể cả khi danh mục địa chỉ tải hỏng. Danh mục báo `gocGiaDinhV2` cũng cho cùng kết quả. */
  lienHeToiThieu?: boolean;
  /** V2: bấm gửi mà bị từ chối / hỏng ⇒ cuộn tới chỗ lỗi và đặt tiêu điểm (QA TB-3). Trang cờ TẮT không bật nên giữ nguyên. */
  keoToiLoiKhiHong?: boolean;
  children: ReactNode;
}) {
  const theHop = useRef<HTMLDivElement>(null);
  const oLoiChung = useRef<HTMLSpanElement>(null);
  // Câu lỗi chung (mất mạng / máy bận) trước; rồi ô sai đầu tiên; ô không mang `aria-invalid` thì tới câu lỗi đầu tiên.
  const keoLoi = useKeoToiLoi(
    () => oLoiChung.current ?? theHop.current?.querySelector<HTMLElement>('[aria-invalid="true"]') ?? theHop.current?.querySelector<HTMLElement>('.lg-loi[role="alert"]'),
  );
  const keoNeuBat = () => {
    if (keoToiLoiKhiHong) keoLoi();
  };
  const [daMo, setDaMo] = useState(daMoKhoaBanDau);
  const [mo, setMo] = useState(false);
  const [daGui, setDaGui] = useState(false);
  const [thu, setThu] = useState(false);
  const [dangGui, setDangGui] = useState(false);
  const [loiMay, setLoiMay] = useState<Partial<Record<TruongLoi, string>>>({});
  const [v, setV] = useState<Gia>(GIA_TRI_DAU);
  const [danhMuc, setDanhMuc] = useState<DanhMuc | null>(null);
  // Ô tư vấn riêng (cờ Góc gia đình V2, máy chủ báo qua danh mục). KHÔNG tích sẵn.
  const [tuVan, setTuVan] = useState(false);
  const tachTuVan = lienHeToiThieu || danhMuc?.gocGiaDinhV2 === true;
  // Mục «họ tên, khu vực» của bản V2: đóng sẵn; tự mở khi có thứ cần xem trong đó.
  const [moThem, setMoThem] = useState(false);
  const [loiDanhMuc, setLoiDanhMuc] = useState(false);
  const [lanThuLai, setLanThuLai] = useState(0);
  // «Nhớ trên máy này» (14/11/2026): người dùng TÍCH thì lần sau (kể cả bên DISC/Tủ sách/Sức khoẻ) điền sẵn; mặc định KHÔNG tích.
  const [nho, setNho] = useState(false);
  const [coDaNho, setCoDaNho] = useState(false);
  const sau = useRef<(() => void) | null>(null);
  const nguCanhRef = useRef<string | undefined>(undefined);
  const oTen = useRef<HTMLInputElement | null>(null);
  const oSdt = useRef<HTMLInputElement | null>(null);
  const daNapDaNho = useRef(false);

  // Mở hộp lần đầu ⇒ điền sẵn từ liên hệ đã nhớ (chỉ khi ô còn trống — không đè thứ người dùng đang gõ).
  useEffect(() => {
    if (!mo || daNapDaNho.current) return;
    daNapDaNho.current = true;
    const d = docLienHeDaNho(khoLienHeMacDinh(), Date.now());
    if (!d) return;
    setCoDaNho(true);
    setNho(true);
    setMoThem(true);
    setV((cu) =>
      cu.ten || cu.sdt
        ? cu
        : { ...cu, ten: d.hoTen, sdt: d.soDienThoai, tinh: d.thanhPho || cu.tinh, phuong: d.phuong ?? "", q: d.phuong ?? "", dc: d.soNha ?? "" },
    );
  }, [mo]);

  const quenLienHe = () => {
    xoaLienHeDaNho(khoLienHeMacDinh());
    setCoDaNho(false);
    setNho(false);
    setV(GIA_TRI_DAU);
    setLoiMay({});
  };

  // Danh mục tỉnh/phường: chỉ tải KHI hộp mở lần đầu (người chưa cần mở khoá không tốn một byte nào).
  useEffect(() => {
    if (!mo) return;
    const huy = new AbortController();
    setLoiDanhMuc(false);
    fetch(`/api/cong-thong-tin/dia-chi?thanhPho=${encodeURIComponent(v.tinh)}`, { signal: huy.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("dm"))))
      .then((b: { ok: boolean } & DanhMuc) => {
        if (!b.ok) throw new Error("dm");
        setDanhMuc({ thanhPho: b.thanhPho, macDinh: b.macDinh, phuong: b.phuong, gocGiaDinhV2: b.gocGiaDinhV2 === true });
      })
      .catch(() => {
        if (!huy.signal.aborted) setLoiDanhMuc(true);
      });
    return () => huy.abort();
  }, [mo, v.tinh, lanThuLai]);

  // Tiêu điểm vào ô BẮT BUỘC đầu tiên: bản cũ là họ tên, bản V2 là số điện thoại.
  useEffect(() => {
    if (mo && !daGui) (lienHeToiThieu ? oSdt : oTen).current?.focus();
  }, [mo, daGui, lienHeToiThieu]);

  const dong = useCallback(() => {
    sau.current = null;
    setMo(false);
    setDaGui(false);
    setThu(false);
  }, []);

  useEffect(() => {
    if (!mo) return;
    const bam = (e: KeyboardEvent) => {
      if (e.key === "Escape") dong();
    };
    document.addEventListener("keydown", bam);
    return () => document.removeEventListener("keydown", bam);
  }, [mo, dong]);

  const yeuCau = useCallback(
    (viec: () => void, nguCanh?: string) => {
      if (daMo) {
        viec();
        return;
      }
      sau.current = viec;
      nguCanhRef.current = nguCanh;
      setMo(true);
      setDaGui(false);
      setThu(false);
    },
    [daMo],
  );

  const dsPhuong = danhMuc?.phuong ?? [];
  const sdtSach = v.sdt.replace(/[\s.\-()]/g, "");
  const loi = {
    ten: (tachTuVan ? v.ten.trim().length === 1 : v.ten.trim().length < 2) ? (tachTuVan ? "Họ tên cần ít nhất 2 ký tự, hoặc để trống." : "Anh chị nhập họ và tên giúp Sata Robo nhé.") : "",
    sdt: !sdtSach ? "Anh chị nhập số điện thoại nhé." : /^0\d{9}$/.test(sdtSach) ? "" : "Số điện thoại gồm 10 chữ số, bắt đầu bằng 0.",
    tinh: tachTuVan || v.tinh ? "" : "Anh chị chọn tỉnh/thành phố nhé.",
    phuong: tachTuVan
      ? // Tuỳ chọn, nhưng đã gõ thì phải chọn trong danh sách (đừng lặng lẽ bỏ thứ vừa gõ). Danh mục chưa tải được thì không chặn gửi.
        v.phuong
        ? danhMuc && dsPhuong.indexOf(v.phuong) < 0
          ? "Phường/xã không thuộc tỉnh/thành phố đã chọn."
          : ""
        : v.q.trim() && danhMuc
          ? "Chọn phường/xã trong danh sách, hoặc xoá ô này để bỏ qua."
          : ""
      : !v.phuong
        ? "Anh chị chọn phường/xã trong danh sách — Sata Robo cần thông tin này để kết nối cơ sở gần nhà."
        : danhMuc && dsPhuong.indexOf(v.phuong) < 0
          ? "Phường/xã không thuộc tỉnh/thành phố đã chọn."
          : "",
    dy: v.dy ? "" : "Anh chị cần đồng ý để Sata Robo gửi kết quả.",
  };
  const hien = (k: keyof typeof loi) => (thu && !!loi[k]) || !!(k === "phuong" && loiMay.phuong) || !!(k === "sdt" && loiMay.soDienThoai) || !!(k === "ten" && loiMay.hoTen);
  const thongBao = (k: keyof typeof loi, truong: TruongLoi) => loiMay[truong] || loi[k];
  // Máy chủ còn từ chối được hai ô không có phép kiểm ở trình duyệt. CHỈ bản V2 bày câu đó (bản cờ tắt giữ nguyên).
  const loiTinhMay = tachTuVan ? loiMay.thanhPho : undefined;
  const loiSoNhaMay = tachTuVan ? loiMay.soNha : undefined;

  const qk = boTienTo(khoa(v.q));
  const goiY = !v.phuong && qk.length >= 1 ? dsPhuong.filter((w) => boTienTo(khoa(w)).indexOf(qk) >= 0 || khoa(w).indexOf(qk) >= 0).slice(0, 8) : [];
  const goiYMo = !v.phuong && qk.length >= 1;

  const datV = (p: Partial<Gia>) => {
    setV((cu) => ({ ...cu, ...p }));
    setLoiMay({});
  };

  async function gui() {
    if (Object.values(loi).some(Boolean)) {
      setThu(true);
      keoNeuBat();
      return;
    }
    setDangGui(true);
    setLoiMay({});
    try {
      const r = await fetch("/api/cong-thong-tin/de-lai", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          hoTen: v.ten.trim(),
          soDienThoai: sdtSach,
          thanhPho: v.tinh,
          phuong: v.phuong,
          soNha: v.dc.trim() || null,
          dongY: { xuLyHoSo: true, tiepThi: v.tt, ...(tachTuVan ? { tuVan } : {}) },
          nguon,
          nguCanh: nguCanhRef.current ?? null,
          bay: v.bay,
        }),
      });
      const b = (await r.json().catch(() => null)) as { ok?: boolean; loi?: { truong: TruongLoi; thongBao: string }[] } | null;
      if (r.ok && b?.ok) {
        // Chỉ SAU khi máy chủ nhận: tích ⇒ nhớ (chỉ liên hệ của người lớn), bỏ tích ⇒ quên bản đã nhớ trước đó.
        const kho = khoLienHeMacDinh();
        if (!nho) {
          xoaLienHeDaNho(kho);
          setCoDaNho(false);
        } else if (ghiLienHeDaNho(kho, { hoTen: v.ten, soDienThoai: sdtSach, thanhPho: v.tinh, phuong: v.phuong, soNha: v.dc }, Date.now())) {
          // Kho nhớ đòi có họ tên: gửi không tên thì không ghi gì (ô «Nhớ» cũng ẩn), bản đã nhớ trước đó giữ nguyên.
          setCoDaNho(true);
        }
        setDaMo(true);
        setDaGui(true);
        setThu(false);
        return;
      }
      const m: Partial<Record<TruongLoi, string>> = {};
      for (const l of b?.loi ?? []) m[l.truong] = l.thongBao;
      if (Object.keys(m).length === 0) m.khac = "Hệ thống đang bận, anh chị thử lại giúp Sata Robo nhé.";
      setLoiMay(m);
      setThu(true);
      keoNeuBat();
    } catch {
      setLoiMay({ khac: "Chưa gửi được — anh chị kiểm tra kết nối mạng rồi thử lại nhé." });
      keoNeuBat();
    } finally {
      setDangGui(false);
    }
  }

  const tiepTuc = () => {
    const f = sau.current;
    sau.current = null;
    setMo(false);
    setDaGui(false);
    if (f) setTimeout(f, 0);
  };

  const suaThongTin = useCallback(() => {
    sau.current = null;
    setMo(true);
    setDaGui(false);
    setThu(false);
  }, []);

  const ctx = useMemo<CongThongTin>(() => ({ daMo, yeuCau, suaThongTin }), [daMo, yeuCau, suaThongTin]);

  const sao = (
    <i className="lg-bb" aria-hidden="true">
      *
    </i>
  );
  const tuyChon = <small className="lg-tuy">(không bắt buộc)</small>;
  const oHoTen = (
    <div className="fld">
      <label htmlFor="lg-ten">
        Họ và tên {tachTuVan ? tuyChon : sao}
      </label>
      <input
        id="lg-ten"
        ref={oTen}
        className={"inp" + (hien("ten") ? " lg-sai" : "")}
        autoComplete="name"
        placeholder="VD: Nguyễn Thị Lan"
        value={v.ten}
        onChange={(e) => datV({ ten: e.target.value })}
        aria-invalid={hien("ten")}
      />
      {hien("ten") && (
        <span className="lg-loi" role="alert">
          {thongBao("ten", "hoTen")}
        </span>
      )}
    </div>
  );
  const oDienThoai = (
    <div className="fld">
      <label htmlFor="lg-sdt">
        Số điện thoại {sao}
      </label>
      <input
        id="lg-sdt"
        ref={oSdt}
        className={"inp" + (hien("sdt") ? " lg-sai" : "")}
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="VD: 0905 123 456"
        value={v.sdt}
        onChange={(e) => datV({ sdt: e.target.value })}
        aria-invalid={hien("sdt")}
      />
      {hien("sdt") && (
        <span className="lg-loi" role="alert">
          {thongBao("sdt", "soDienThoai")}
        </span>
      )}
    </div>
  );

  return (
    <Ctx.Provider value={ctx}>
      {children}
      {mo && (
        <div
          className="modal lg-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lg-t"
          data-testid="hop-de-lai-thong-tin"
          onClick={(e) => {
            if (e.target === e.currentTarget) dong();
          }}
        >
          <div ref={theHop} className="modal-card lg-card">
            <button type="button" className="modal-x" onClick={dong} aria-label="Đóng">
              ×
            </button>
            {!daGui ? (
              <>
                <p className="lg-eyebrow">Miễn phí · một lần cho cả trang</p>
                <h2 id="lg-t" className="lg-t">
                  {cauHinh.tieuDe}
                </h2>
                <p className="lg-p">{cauHinh.moTa}</p>
                <div className="lg-f">
                  {tachTuVan ? oDienThoai : null}
                  <KhoiTuyChon gap={tachTuVan} mo={moThem || hien("ten") || hien("phuong") || !!loiMay.thanhPho || !!loiMay.soNha} onDoiMo={setMoThem}>
                  {oHoTen}
                  {tachTuVan ? null : oDienThoai}
                  <div className="lg-hai">
                    <div className="fld">
                      <label htmlFor="lg-tinh">
                        Tỉnh / Thành phố {tachTuVan ? null : sao}
                      </label>
                      <select
                        id="lg-tinh"
                        className={"inp" + (hien("tinh") || loiTinhMay ? " lg-sai" : "")}
                        value={v.tinh}
                        onChange={(e) => datV({ tinh: e.target.value, phuong: "", q: "" })}
                        aria-invalid={loiTinhMay ? true : undefined}
                      >
                        {(danhMuc?.thanhPho ?? [v.tinh]).map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                      {loiTinhMay && (
                        <span className="lg-loi" role="alert">
                          {loiTinhMay}
                        </span>
                      )}
                    </div>
                    <div className="fld lg-phuong">
                      <label htmlFor="lg-phuong">
                        Phường / Xã {tachTuVan ? null : sao}
                        {tachTuVan ? null : <span className="lg-batbuoc">Bắt buộc</span>}
                      </label>
                      <div className="lg-cb">
                        <input
                          id="lg-phuong"
                          className={"inp" + (hien("phuong") ? " lg-sai" : v.phuong ? " lg-dung" : "")}
                          role="combobox"
                          aria-expanded={goiYMo}
                          aria-controls="lg-phuong-ds"
                          aria-autocomplete="list"
                          autoComplete="off"
                          placeholder="Gõ tên phường/xã, không cần dấu"
                          value={v.q}
                          onChange={(e) => {
                            const t = e.target.value;
                            datV({ q: t, phuong: dsPhuong.indexOf(t) >= 0 ? t : "" });
                          }}
                          aria-invalid={hien("phuong")}
                        />
                        {!!v.phuong && (
                          <button type="button" className="lg-cb-x" onClick={() => datV({ phuong: "", q: "" })} aria-label="Chọn lại phường/xã">
                            ×
                          </button>
                        )}
                        {goiYMo && (
                          <ul id="lg-phuong-ds" className="lg-cb-ds" role="listbox" aria-label="Phường/xã phù hợp">
                            {goiY.map((w) => (
                              <li key={w} role="option" aria-selected="false">
                                <button type="button" className="lg-cb-o" onClick={() => datV({ phuong: w, q: w })}>
                                  {w}
                                </button>
                              </li>
                            ))}
                            {goiY.length === 0 && <li className="lg-cb-rong">Không thấy phường/xã nào khớp trong {v.tinh}. Kiểm tra lại tỉnh/thành phố.</li>}
                          </ul>
                        )}
                      </div>
                      <span className="lg-help">Dùng để Sata Robo kết nối cơ sở gần nhà anh chị. Tên theo danh mục hành chính mới (2025).</span>
                      {loiDanhMuc && (
                        <span className="lg-loi" role="alert">
                          Chưa tải được danh sách phường/xã.{" "}
                          <button type="button" className="linkbtn" onClick={() => setLanThuLai((n) => n + 1)}>
                            Thử lại
                          </button>
                        </span>
                      )}
                      {hien("phuong") && (
                        <span className="lg-loi" role="alert">
                          {thongBao("phuong", "phuong")}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="fld">
                    <label htmlFor="lg-dc">
                      Số nhà, tên đường <small className="lg-tuy">(không bắt buộc)</small>
                    </label>
                    <input id="lg-dc" className={"inp" + (loiSoNhaMay ? " lg-sai" : "")} autoComplete="street-address" placeholder="VD: 12 Nguyễn Văn Linh" value={v.dc} onChange={(e) => datV({ dc: e.target.value })} aria-invalid={loiSoNhaMay ? true : undefined} />
                    {loiSoNhaMay && (
                      <span className="lg-loi" role="alert">
                        {loiSoNhaMay}
                      </span>
                    )}
                  </div>
                  </KhoiTuyChon>
                  {/* Ô BẪY: ẩn khỏi người dùng (không dùng display:none để bot điền thử). Người thật luôn để trống. */}
                  <div aria-hidden="true" style={{ position: "absolute", left: "-9999px", top: "auto", width: 1, height: 1, overflow: "hidden" }}>
                    <label htmlFor="lg-web">Trang web</label>
                    <input id="lg-web" name="website" tabIndex={-1} autoComplete="off" value={v.bay} onChange={(e) => datV({ bay: e.target.value })} />
                  </div>
                  <label className="lg-ck">
                    <input type="checkbox" checked={v.dy} onChange={(e) => datV({ dy: e.target.checked })} aria-invalid={hien("dy")} />
                    <span>
                      {tachTuVan ? VAN_BAN_DONG_Y_CTT_V2.xuLy : "Tôi đồng ý cho Sata Robo xử lý thông tin liên hệ này để gửi tài liệu và tư vấn."}{" "}
                      <i className="lg-bb" aria-hidden="true">
                        *
                      </i>
                    </span>
                  </label>
                  {hien("dy") && (
                    <span className="lg-loi" role="alert">
                      {loi.dy}
                    </span>
                  )}
                  <label className="lg-ck">
                    <input type="checkbox" checked={v.tt} onChange={(e) => datV({ tt: e.target.checked })} />
                    <span>Nhận thông tin chương trình học từ Sata Robo (không bắt buộc).</span>
                  </label>
                  {tachTuVan && (
                    <label className="lg-ck">
                      <input type="checkbox" checked={tuVan} onChange={(e) => setTuVan(e.target.checked)} data-testid="lg-tu-van" />
                      <span>{VAN_BAN_DONG_Y_CTT_V2.tuVan}</span>
                    </label>
                  )}
                  {(!tachTuVan || v.ten.trim()) && (
                    <label className="lg-ck">
                      <input type="checkbox" checked={nho} onChange={(e) => setNho(e.target.checked)} data-testid="lg-nho" />
                      <span>
                        Nhớ họ tên, số điện thoại và địa chỉ của tôi <strong>trên máy này</strong> để lần sau (DISC, Tủ sách, Sức khoẻ) khỏi gõ lại — không lưu thông tin của bé. Đừng chọn nếu đây là máy dùng chung.
                      </span>
                    </label>
                  )}
                  {coDaNho && (
                    <button type="button" className="linkbtn" onClick={quenLienHe} data-testid="lg-quen">
                      Xoá thông tin đã nhớ trên máy này
                    </button>
                  )}
                  {loiMay.khac && (
                    <span ref={oLoiChung} className="lg-loi" role="alert">
                      {loiMay.khac}
                    </span>
                  )}
                  <button type="button" className="btn btn-acc lg-gui" onClick={gui} disabled={dangGui}>
                    {dangGui ? "Đang gửi…" : cauHinh.nut}
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 12h14M13 6l6 6-6 6" />
                    </svg>
                  </button>
                  <p className="lg-rieng">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M12 3.2 19 6v5.4c0 4.1-2.9 7.5-7 8.4-4.1-.9-7-4.3-7-8.4V6l7-2.8Z" />
                      <path d="m9.1 12.1 2 2 3.8-4.1" />
                    </svg>
                    <span>{RIENG_TU}</span>
                  </p>
                </div>
              </>
            ) : (
              <div className="lg-ok" role="status">
                <span className="lg-ok-ic" aria-hidden="true">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m5 12.5 4.5 4.5L19 7.5" />
                  </svg>
                </span>
                <h2 className="lg-t">Đã nhận thông tin</h2>
                <p className="lg-p">
                  Cảm ơn {v.ten.trim() || "anh chị"}. {cauHinh.okMoTa}
                </p>
                <button type="button" className="btn btn-acc" onClick={tiepTuc}>
                  {cauHinh.okNut}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}

"use client";

/**
 * KHỐI NHẬN QUÀ dùng chung của DISC · Sức khỏe · Tủ sách: lời mời → phiếu (mở tại chỗ, không popup) → sang trang mở quà.
 * Ba chức năng CHỈ gắn khối này (đặt SAU khi phụ huynh đã nhận giá trị: kết quả / công cụ / chơi thử), không tự dựng phiếu riêng.
 *
 *  - chỉ SĐT bắt buộc; KHÔNG có ô tích: nút «Đồng ý và nhận quà» chính là hành động đồng ý (Owner 02/12, mục 2), dòng mục đích in NGAY trên nút.
 *    Vẫn gửi `dongY {xuLy:true, nhanTin:false, tuVan:false}` (không nâng quyền nhận tin / tư vấn); chữ + phiên bản đồng ý do MÁY CHỦ ghi (`VAN_BAN_DONG_Y`);
 *  - «Nhớ trên máy này» (CRM-03): chỉ khi tự tích, chỉ liên hệ người lớn, ghi SAU khi máy chủ nhận. Kho nhớ đòi có họ tên ⇒ ô chỉ hiện khi đã gõ tên;
 *  - lỗi mạng giữ nguyên chữ đã gõ; khoá `dangGuiRef` chặn gửi đôi.
 *
 * Owner 01/12 (FINAL UX): người CHƯA nhận quà thấy PHIẾU NGAY, bày sẵn tại chỗ ở MỌI cỡ màn hình — không nút «Nhận quà» để bấm, không tờ trượt,
 * không trang phụ. Phụ huynh ĐANG đăng nhập (Owner 27/12): một nút nhận vào tài khoản thay cho phiếu (có `khiThanhCong` thì nhận xong ở lại màn).
 * Lời mời tài khoản cho khách: CHỈ ở trang phiếu đứng riêng; trên màn kết quả do màn đó đặt (`TaoTaiKhoanCta`), để mỗi màn đúng một lời mời. KHÔNG có trạng thái «số này đã có» / «đã nhận bằng số này»: không câu trả lời nào được cho biết số đã tồn tại hay chưa.
 */
import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { ArrowRight, Check, TriangleAlert } from "lucide-react";
import { LOP_GGD2 } from "./v2/phong";
import { DUONG_DAN_MAN_MO_QUA, DUONG_DAN_TINH_NANG, NHAN_BO_QUA } from "./nhan-bo-qua";
import { DuongDanTrang } from "./duong-dan-trang";
import { DanhSachMonMoi } from "./danh-sach-mon-moi";
import { MoiTaiKhoan, NhanBangTaiKhoan } from "./nhan-bang-tai-khoan";
import { useTaiKhoanTrang } from "./tai-khoan-context";
import { DUONG_DAN_API_NHAN_QUA, DUONG_DAN_QUA, NUT_DONG_Y_NHAN_QUA, THONG_BAO_MUC_DICH_NHAN_QUA, type BoQua, type NguonQua, type PhanHoiNhanQua, type TruongLoiNhanQua } from "@/lib/goc-gia-dinh/hop-dong";
import { ghiSuKien } from "@/lib/goc-gia-dinh/su-kien";
import { useMocAnLoiMoi } from "@/components/public/suc-khoe/an-loi-moi";
import { docDaNhan, ghiDaNhan } from "@/lib/goc-gia-dinh/dau-da-nhan";
import { chiaMonTheoAnh, duongDanAnhXemTruoc, KICH_XEM_TRUOC } from "@/lib/goc-gia-dinh/xem-truoc";
import { docLienHeDaNho, ghiLienHeDaNho, khoLienHeMacDinh, xoaLienHeDaNho } from "@/lib/lien-he-da-nho";
import "@/app/(public)/pub-design/goc-gia-dinh-phieu.css";
import "@/app/(public)/pub-design/ggd2-phieu.css";

export type KhoiNhanQuaProps = {
  /** Lấy từ `boQuaDangBat(nguon)` ở server. Không có món nào bật thì ĐỪNG render khối này. */
  boQua: BoQua;
  /** Ngữ cảnh ngắn của chỗ đặt khối, vd `ket-qua`, `sau-tro-choi` (chữ/số/`:` `-` `_`). */
  nguCanh: string;
  /** Khối chiếm cả trang `/goc-gia-dinh/qua/<bộ>` (người chưa có thẻ). */
  trangRieng?: boolean;
  /** Khối đứng trong cột hẹp: ở màn rộng, nút mời dẫn sang trang phiếu hai cột. */
  moTrangPhieu?: boolean;
  /** Người đang xem kết quả là người lớn: hai dòng chữ nói về «con» đổi sang «cả nhà». Không đặt ⇒ giữ chữ cũ. KHÔNG đụng phiếu, đồng ý, logic. */
  doiTuong?: "nguoi-lon";
  /**
   * Có ⇒ gửi phiếu THÀNH CÔNG thì gọi hàm này THAY cho việc chuyển sang trang quà (người gọi giữ người dùng ở lại luồng của mình, vd DISC «Chỉ làm khảo sát»
   * rồi lưu bài + gửi hồ sơ). Không đặt ⇒ hành vi cũ. Không đổi consent, body, CRM.
   * KHÔNG gọi khi phụ huynh nhận bằng tài khoản: đường đó không tạo phiên SĐT nên bước lưu bài phía sau sẽ hỏng.
   */
  khiThanhCong?: () => void;
};

/** Trang mở quà chỉ dựng khối này khi máy chủ KHÔNG thấy thẻ ⇒ ở đó không được tin dấu ở máy (bấm «mở quà» sẽ quay vòng). */
const NGU_CANH_TRANG_QUA = "trang-qua";

type Loi = Partial<Record<TruongLoiNhanQua, string>>;

/** MỘT luật kiểm số cho cả lúc gửi lẫn lúc gõ lại (QA N-1: lỗi phải tự mất khi số đã đúng). */
const chuanSdt = (v: string) => v.replace(/[\s.\-()]/g, "");
function loiSdt(v: string): string | undefined {
  const s = chuanSdt(v);
  if (!s) return "Ba mẹ nhập số điện thoại nhé.";
  if (!/^(0|\+?84)\d{9}$/.test(s)) return "Số điện thoại gồm 10 chữ số, bắt đầu bằng 0.";
  return undefined;
}

/** Dấu bộ quà ở đầu phiếu: sticker chính thức. */
const DAU_BO: Record<NguonQua, string> = { disc: "chao", "suc-khoe": "tim", "tu-sach": "doc-sach" };

function HopQua() {
  return (
    <svg className="ggd-hop" viewBox="0 0 64 64" width="64" height="64" aria-hidden="true" focusable="false">
      <rect x="10" y="30" width="44" height="26" rx="4" className="ggd-hop-than" />
      <rect x="29" y="30" width="6" height="26" className="ggd-hop-day" />
      <g className="ggd-hop-nap">
        <rect x="7" y="21" width="50" height="11" rx="3" className="ggd-hop-than" />
        <rect x="29" y="21" width="6" height="11" className="ggd-hop-day" />
        <path d="M32 21c-3-10-17-11-14-3 1 3 8 3 14 3Zm0 0c3-10 17-11 14-3-1 3-8 3-14 3Z" className="ggd-hop-no" />
      </g>
    </svg>
  );
}

export function KhoiNhanQua({ boQua, nguCanh, trangRieng = false, doiTuong, khiThanhCong }: KhoiNhanQuaProps) {
  const nguon = boQua.nguon;
  const id = useId();
  const [daNhan, setDaNhan] = useState(false);
  const [xong, setXong] = useState(false);
  const [dangGui, setDangGui] = useState(false);
  const [ten, setTen] = useState("");
  const [sdt, setSdt] = useState("");
  const [nho, setNho] = useState(false);
  const [coDaNho, setCoDaNho] = useState(false);
  const [bay, setBay] = useState("");
  const [loi, setLoi] = useState<Loi>({});
  /** Lượt gửi vừa hỏng vì mạng / máy chủ bận ⇒ nút đổi thành «Thử lại». */
  const [thuLai, setThuLai] = useState(false);
  /** OD-06 + B5: máy còn mốc «ẩn lời mời» (cảnh báo sức khỏe) thì khối này không mời nhận quà ở BẤT KỲ trang nào đặt nó. `null` = chưa biết (máy chủ, lượt hydrate). */
  const conMocAn = useMocAnLoiMoi() === true;
  const taiKhoan = useTaiKhoanTrang();
  const [veLaiPhieu, setVeLaiPhieu] = useState(false);
  const phuHuynh = !veLaiPhieu && taiKhoan?.kieu === "phu-huynh" ? taiKhoan : null;
  const khach = trangRieng && taiKhoan?.kieu === "khach" ? taiKhoan : null;
  const dangGuiRef = useRef(false);
  const oSdt = useRef<HTMLInputElement | null>(null);
  const form = useRef<HTMLFormElement | null>(null);
  const oBao = useRef<HTMLDivElement | null>(null);
  const oKhoi = useRef<HTMLElement | null>(null);
  /** Số lượt gửi vừa bị từ chối / hỏng. CHỈ nó kéo tiêu điểm: lỗi mất đi trong lúc gõ (`loi` đổi) không được giành con trỏ. */
  const [lanHong, setLanHong] = useState(0);

  useEffect(() => {
    ghiSuKien("gift_offer_view", { tinhNang: nguon });
    // Trang phiếu đứng riêng chỉ dựng khi máy chủ KHÔNG thấy thẻ, dù ngữ cảnh là gì ⇒ cũng không tin dấu ở máy.
    if (!trangRieng && nguCanh !== NGU_CANH_TRANG_QUA) setDaNhan(docDaNhan().includes(nguon));
  }, [nguon, nguCanh, trangRieng]);

  // Lời mời thật sự LỌT VÀO MÀN HÌNH (khác `gift_offer_view`: khối chỉ mới dựng trong trang, có thể còn ở dưới). Một lần mỗi lượt vào trang.
  useEffect(() => {
    const khoi = oKhoi.current;
    if (!khoi || daNhan || typeof IntersectionObserver === "undefined") return;
    const mat = new IntersectionObserver((ds) => {
      if (!ds.some((x) => x.isIntersecting)) return;
      mat.disconnect();
      ghiSuKien("gift_preview_view", { tinhNang: nguon });
    });
    mat.observe(khoi);
    return () => mat.disconnect();
  }, [nguon, daNhan, conMocAn]);

  // Chạy SAU khi màn đã vẽ lỗi. Có khối báo chung (mất mạng, máy bận, lời mời vừa tắt) ⇒ đặt tiêu điểm và cuộn nó vào giữa vùng nhìn
  // (QA TB-1: trong tờ trượt đáy thấp, khối ở đầu phiếu bị khuất, tiêu điểm rơi về BODY); không có thì tới ô sai đầu tiên.
  useEffect(() => {
    if (lanHong === 0) return;
    const bao = oBao.current;
    if (!bao) {
      form.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
      return;
    }
    bao.focus({ preventScroll: true });
    bao.scrollIntoView?.({ block: "center" });
  }, [lanHong]);

  // Phiếu bày sẵn: lúc vào trang chỉ điền sẵn liên hệ ĐÃ NHỚ trên máy (nếu phụ huynh từng tự tích). Không giành con trỏ, không cuộn trang.
  useEffect(() => {
    const d = docLienHeDaNho(khoLienHeMacDinh(), Date.now());
    if (d) {
      setTen((cu) => cu || d.hoTen);
      setSdt((cu) => cu || d.soDienThoai);
      setNho(true);
      setCoDaNho(true);
    }
    if (!phuHuynh) ghiSuKien("lead_form_open", { tinhNang: nguon });
    // Chỉ một lần lúc vào trang.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const quenLienHe = () => {
    xoaLienHeDaNho(khoLienHeMacDinh());
    setCoDaNho(false);
    setNho(false);
    setTen("");
    setSdt("");
  };

  const baoLoi = (m: Loi, choThuLai = false) => {
    setLoi(m);
    setThuLai(choThuLai);
    setLanHong((n) => n + 1);
  };

  /** Ô vừa được sửa cho ĐÚNG ⇒ bỏ riêng câu lỗi của ô đó. Không đụng tiêu điểm. */
  const boLoi = (truong: TruongLoiNhanQua) => setLoi(({ [truong]: _bo, ...conLai }: Loi) => conLai);
  const doiSdt = (v: string) => {
    setSdt(v);
    if (loi.soDienThoai && !loiSdt(v)) boLoi("soDienThoai");
  };

  async function gui(e: React.FormEvent) {
    e.preventDefault();
    if (dangGuiRef.current) return;
    ghiSuKien("gift_claim_click", { tinhNang: nguon });
    const sdtSach = chuanSdt(sdt);
    const m: Loi = {};
    const saiSo = loiSdt(sdt);
    if (saiSo) m.soDienThoai = saiSo;
    if (Object.keys(m).length > 0) return baoLoi(m);

    dangGuiRef.current = true;
    setDangGui(true);
    setLoi({});
    setThuLai(false);
    try {
      const r = await fetch(DUONG_DAN_API_NHAN_QUA, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          nguon,
          hoTen: ten.trim() || null,
          soDienThoai: sdtSach,
          dongY: { xuLy: true, nhanTin: false, tuVan: false },
          thanhPho: null,
          phuong: null,
          nguCanh,
          bay,
        }),
      });
      const b = (await r.json().catch(() => null)) as PhanHoiNhanQua | null;
      if (r.ok && b?.ok) {
        const kho = khoLienHeMacDinh();
        if (nho && ten.trim()) {
          // Giữ phần địa chỉ/email đã nhớ từ màn khác; phiếu này chỉ đổi tên + số.
          const cu = docLienHeDaNho(kho, Date.now());
          ghiLienHeDaNho(kho, { ...cu, hoTen: ten, soDienThoai: sdtSach }, Date.now());
        } else if (!nho) xoaLienHeDaNho(kho);
        ghiDaNhan(nguon);
        ghiSuKien("lead_submit_success", { tinhNang: nguon });
        ghiSuKien("gift_granted", { tinhNang: nguon });
        if (khiThanhCong) {
          // Ở lại luồng của người gọi: giữ khoá gửi đôi (đã gửi xong), người gọi quyết bước tiếp.
          setXong(true);
          khiThanhCong();
          return;
        }
        setXong(true);
        // Chuyển NGAY (tải trang đầy đủ để cookie thẻ quà có hiệu lực). Đường dẫn tự dựng từ mã bộ quà, không lấy từ phản hồi.
        window.location.assign(DUONG_DAN_MAN_MO_QUA(nguon));
        return;
      }
      ghiSuKien("lead_submit_failure", { tinhNang: nguon });
      const tuMay: Loi = {};
      // 404 không thân = máy chủ không còn cấp bộ này (lời mời vừa bị tắt trong lúc trang đang mở): nói đúng, đừng bảo «thử lại».
      if (r.status === 404) tuMay.khac = "Sata Robo đang tạm ngừng tặng bộ quà này nên chưa gửi được phiếu.";
      // Không còn ô đồng ý trên phiếu: lỗi `dongY` (nếu máy chủ trả) hiện ở khối báo chung.
      for (const l of b && !b.ok ? b.loi : []) tuMay[l.truong === "dongY" ? "khac" : l.truong] = l.thongBao;
      const may = Object.keys(tuMay).length === 0;
      if (may) tuMay.khac = "Hệ thống đang bận, ba mẹ thử lại giúp Sata Robo nhé.";
      baoLoi(tuMay, may);
    } catch {
      ghiSuKien("lead_submit_failure", { tinhNang: nguon });
      baoLoi({ khac: "Ba mẹ kiểm tra kết nối mạng rồi bấm gửi lại. Thông tin đã gõ vẫn còn đây." }, true);
    }
    dangGuiRef.current = false;
    setDangGui(false);
  }

  const loiId = (k: TruongLoiNhanQua) => `${id}-loi-${k}`;
  const oLoi = (k: TruongLoiNhanQua) =>
    loi[k] ? (
      <span id={loiId(k)} className="g2-loi" role="alert">
        <TriangleAlert size={16} strokeWidth={1.8} aria-hidden="true" />
        <span>{loi[k]}</span>
      </span>
    ) : null;

  const dauBo = (
    <div className="g2-pn-nguon">
      <span className="g2-pn-dau">
        <img src={`/portal/sticker/${DAU_BO[nguon]}.webp`} alt="" />
      </span>
      <p className="g2-small-sb">Bộ quà · {boQua.ten}</p>
    </div>
  );

  // Chỉ giấu LỜI MỜI: máy đã nhận quà vẫn thấy «Mở quà đã nhận»; lượt vừa gửi xong vẫn thấy nút «Mở quà ngay».
  if (conMocAn && !daNhan && !xong) return null;

  if (xong) {
    return (
      <section className={`wrap ggd-p ${LOP_GGD2}`}>
        <div className="g2-pn g2-pn-xong" role="status">
          {dauBo}
          <span className="g2-pn-ok" aria-hidden="true">
            <Check size={26} strokeWidth={2.4} />
          </span>
          <p className="g2-h1">Món quà của con đã sẵn sàng.</p>
          <a className="g2-nut g2-nut--cta g2-nut--lon g2-nut--rong" href={DUONG_DAN_MAN_MO_QUA(nguon)}>
            Mở quà ngay <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
          </a>
        </div>
      </section>
    );
  }

  // Ảnh xem trước thật của tối đa ba món ĐANG BẬT (`boQua` đã trừ món quản trị tắt); món còn lại hiện bằng chữ.
  const { coAnh, conLai } = chiaMonTheoAnh(nguon, boQua.mon);

  const TieuDeKhoi = trangRieng ? "h1" : "h2";
  const TieuDePhieu = trangRieng ? "h2" : "h3";
  /** Hai cột chỉ có ở trang phiếu đứng riêng; chỗ khác giữ nguyên cây cũ. */
  const cot = (lop: string, con: React.ReactNode) => (trangRieng ? <div className={lop}>{con}</div> : con);

  const phieu = (trongTam: boolean) => (
    <>
    {khach ? <MoiTaiKhoan nguon={nguon} khach={khach} dich={DUONG_DAN_QUA(nguon)} /> : null}
    <form ref={form} className={`g2-pn${trongTam ? " g2-pn--tam" : ""}`} onSubmit={gui} noValidate>
      {dauBo}
      {trongTam ? null : <TieuDePhieu className="g2-h1">{doiTuong === "nguoi-lon" ? "Nhận món quà cho cả nhà." : "Nhận món quà dành cho con."}</TieuDePhieu>}
      <p className="g2-body g2-pn-mo">Để lại số điện thoại, Sata Robo mở bộ quà ngay để cả nhà dùng.</p>

      {veLaiPhieu ? <p className="g2-small" role="status">Phiên đăng nhập đã hết hạn. Ba mẹ để lại số điện thoại để nhận quà ngay, hoặc đăng nhập lại.</p> : null}

      {loi.khac ? (
        <div ref={oBao} tabIndex={-1} className="g2-bao g2-bao--loi" role="alert">
          <TriangleAlert size={20} strokeWidth={1.8} aria-hidden="true" />
          <div>
            <b>Chưa gửi được</b>
            <span>{loi.khac}</span>
          </div>
        </div>
      ) : null}

      <fieldset className="g2-pn-khoi" disabled={dangGui}>
        <div className="g2-truong">
          <label className="g2-nhan" htmlFor={`${id}-ten`}>
            Họ và tên ba/mẹ
          </label>
          <input
            id={`${id}-ten`}
            className="g2-o"
            type="text"
            autoComplete="name"
            maxLength={80}
            value={ten}
            onChange={(e) => setTen(e.target.value)}
          />
        </div>

        <div className="g2-truong">
          <div>
            <label className="g2-nhan" htmlFor={`${id}-sdt`}>
              Số điện thoại
            </label>
            <span className="g2-bat-buoc" aria-hidden="true">
              *
            </span>
          </div>
          <input
            id={`${id}-sdt`}
            ref={oSdt}
            className="g2-o"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            required
            value={sdt}
            onChange={(e) => doiSdt(e.target.value)}
            aria-invalid={!!loi.soDienThoai}
            aria-describedby={loi.soDienThoai ? loiId("soDienThoai") : undefined}
          />
          {oLoi("soDienThoai")}
        </div>


        {coDaNho && (
          <button type="button" className="g2-lk g2-pn-quen" onClick={quenLienHe}>
            Xoá thông tin đã nhớ trên máy này
          </button>
        )}
      </fieldset>

      {/* Ô BẪY: ẩn khỏi người dùng, người thật luôn để trống. */}
      <div className="ggd-p-bay" aria-hidden="true">
        <label htmlFor={`${id}-web`}>Trang web</label>
        <input id={`${id}-web`} name="website" tabIndex={-1} autoComplete="off" value={bay} onChange={(e) => setBay(e.target.value)} />
      </div>

      <div className="g2-pn-chan">
        <p>Chỉ cần số điện thoại, không cần tài khoản.</p>
        {/* Tab mới để chữ đã gõ không mất. */}
        <a href="/chinh-sach-bao-mat" target="_blank" rel="noopener">
          Chính sách bảo mật
        </a>
      </div>
      <div className="g2-pn-hanh">
        {/* Mục đích đứng NGAY trên nút: bấm nút = đồng ý. Nối với nút bằng aria-describedby để máy đọc màn hình đọc cùng lúc. */}
        <p id={`${id}-muc-dich`} className="g2-small g2-pn-muc-dich" data-testid="nhan-qua-muc-dich">
          {THONG_BAO_MUC_DICH_NHAN_QUA}
        </p>
        <button type="submit" className="g2-nut g2-nut--cta g2-nut--lon g2-nut--rong" disabled={dangGui} aria-describedby={`${id}-muc-dich`}>
          {dangGui ? "Đang gửi…" : thuLai ? "Thử lại" : NUT_DONG_Y_NHAN_QUA}
          {dangGui ? null : <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />}
        </button>
        <p className="g2-goi-y">{khiThanhCong ? "Gửi xong, ba mẹ nhận hồ sơ ngay ở bước tiếp theo." : "Gửi xong là chuyển ngay sang trang quà, không gửi qua tin nhắn."}</p>
      </div>
    </form>
    </>
  );

  const khoi = (
    <section ref={oKhoi} className={`wrap ggd-p${trangRieng ? " ggd-p--trang" : ""} ${LOP_GGD2}`} aria-labelledby={`${id}-t`} data-testid="khoi-nhan-qua">
      <div className="ggd-p-khung">
        {cot("ggd-p-trai", <>
        <div className="ggd-p-moi">
          {!trangRieng && coAnh.length === 0 ? <HopQua /> : null}
          <div>
            <p className="g2-eyebrow ggd-p-nhan">{trangRieng ? `Bộ quà ${NHAN_BO_QUA[nguon]}` : doiTuong === "nguoi-lon" ? "Bộ quà cho cả nhà" : "Bộ quà dành cho con"}</p>
            <TieuDeKhoi id={`${id}-t`} className={`${trangRieng ? "g2-d2" : "g2-h2"} ggd-p-ten`}>
              {boQua.loiMoi?.tieuDe ?? `Quà tặng: ${boQua.ten}`}
            </TieuDeKhoi>
            <p className="g2-body ggd-p-mota">{boQua.loiMoi?.moTa ?? boQua.moTa}</p>
          </div>
        </div>
        {trangRieng ? <DanhSachMonMoi boQua={boQua} /> : null}
        {!trangRieng && coAnh.length > 0 ? (
          <ul className="ggd-p-xt" aria-label="Xem trước vài món trong bộ quà">
            {coAnh.map((m) => (
              <li key={m.id}>
                {/* Tệp tĩnh nhỏ có chủ đích (xem trước, không dùng thay món quà) ⇒ phục vụ nguyên, không qua bộ tối ưu ảnh. */}
                <Image src={duongDanAnhXemTruoc(nguon, m.id)} alt="" width={KICH_XEM_TRUOC.rong} height={KICH_XEM_TRUOC.cao} unoptimized loading="lazy" />
                <span>{m.ten}</span>
                <small>{m.quyMo}</small>
              </li>
            ))}
          </ul>
        ) : null}
        {!trangRieng && conLai.length > 0 ? (
          <>
            {coAnh.length > 0 ? <p className="ggd-p-them">Trong bộ còn {conLai.length} món nữa:</p> : null}
            <ul className="ggd-p-ds">
              {conLai.map((m) => (
                <li key={m.id}>
                  <Check size={16} strokeWidth={2.4} aria-hidden="true" />
                  <span>{m.ten}</span>
                  <small>{m.quyMo}</small>
                </li>
              ))}
            </ul>
          </>
        ) : null}
        </>)}

        {cot("ggd-p-phai", <>
        {daNhan ? (
          <div className="ggd-p-hanh ggd-p-da-nhan">
            <p className="g2-small">
              <Check size={18} strokeWidth={2.4} aria-hidden="true" /> Máy này đã nhận bộ quà này.
            </p>
            <a className="g2-nut g2-nut--muc" href={DUONG_DAN_QUA(nguon)}>
              Mở quà đã nhận
            </a>
          </div>
        ) : null}
        {daNhan ? null : phuHuynh ? <NhanBangTaiKhoan nguon={nguon} daCo={phuHuynh.daCo.includes(nguon)} oLai={!!khiThanhCong} dauBo={dauBo} veLaiPhieu={() => setVeLaiPhieu(true)} /> : phieu(false)}
        </>)}
      </div>
    </section>
  );

  if (!trangRieng) return khoi;
  return (
    <div className={`ggd-nq ${LOP_GGD2}`}>
      <DuongDanTrang muc={[{ nhan: "Góc gia đình", href: "/goc-gia-dinh" }, { nhan: NHAN_BO_QUA[nguon], href: DUONG_DAN_TINH_NANG[nguon] }, { nhan: "Nhận quà" }]} />
      {khoi}
    </div>
  );
}

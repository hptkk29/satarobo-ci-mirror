"use client";

/**
 * KHỐI NHẬN QUÀ dùng chung của DISC · Sức khỏe · Tủ sách: lời mời → phiếu (mở tại chỗ, không popup) → sang trang mở quà.
 * Ba chức năng CHỈ gắn khối này (đặt SAU khi phụ huynh đã nhận giá trị: kết quả / công cụ / chơi thử), không tự dựng phiếu riêng.
 *
 *  - chỉ SĐT và ô xử lý dữ liệu bắt buộc; ô nhận tin và ô tư vấn KHÔNG tích sẵn; phường/xã chỉ hiện khi tích tư vấn và không bắt buộc;
 *  - «Nhớ trên máy này» (CRM-03): chỉ khi tự tích, chỉ liên hệ người lớn, ghi SAU khi máy chủ nhận. Kho nhớ đòi có họ tên ⇒ ô chỉ hiện khi đã gõ tên;
 *  - lỗi mạng giữ nguyên chữ đã gõ; khoá `dangGuiRef` chặn gửi đôi.
 */
import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { DUONG_DAN_API_NHAN_QUA, DUONG_DAN_QUA, VAN_BAN_DONG_Y, type BoQua, type PhanHoiNhanQua, type TruongLoiNhanQua } from "@/lib/goc-gia-dinh/hop-dong";
import { ghiSuKien } from "@/lib/goc-gia-dinh/su-kien";
import { docDaNhan, ghiDaNhan } from "@/lib/goc-gia-dinh/dau-da-nhan";
import { chiaMonTheoAnh, duongDanAnhXemTruoc, KICH_XEM_TRUOC } from "@/lib/goc-gia-dinh/xem-truoc";
import { docLienHeDaNho, ghiLienHeDaNho, khoLienHeMacDinh, xoaLienHeDaNho } from "@/lib/lien-he-da-nho";
import "@/app/(public)/pub-design/goc-gia-dinh-phieu.css";

export type KhoiNhanQuaProps = {
  /** Lấy từ `boQuaDangBat(nguon)` ở server. Không có món nào bật thì ĐỪNG render khối này. */
  boQua: BoQua;
  /** Ngữ cảnh ngắn của chỗ đặt khối, vd `ket-qua`, `sau-tro-choi` (chữ/số/`:` `-` `_`). */
  nguCanh: string;
};

/** Trang mở quà chỉ dựng khối này khi máy chủ KHÔNG thấy thẻ ⇒ ở đó không được tin dấu ở máy (bấm «mở quà» sẽ quay vòng). */
const NGU_CANH_TRANG_QUA = "trang-qua";

type Loi = Partial<Record<TruongLoiNhanQua, string>>;
type DanhMuc = { macDinh: string; phuong: string[] };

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

export function KhoiNhanQua({ boQua, nguCanh }: KhoiNhanQuaProps) {
  const nguon = boQua.nguon;
  const id = useId();
  const [mo, setMo] = useState(false);
  const [daNhan, setDaNhan] = useState(false);
  const [xong, setXong] = useState(false);
  const [dangGui, setDangGui] = useState(false);
  const [ten, setTen] = useState("");
  const [sdt, setSdt] = useState("");
  const [xuLy, setXuLy] = useState(false);
  const [nhanTin, setNhanTin] = useState(false);
  const [tuVan, setTuVan] = useState(false);
  const [phuong, setPhuong] = useState("");
  const [nho, setNho] = useState(false);
  const [coDaNho, setCoDaNho] = useState(false);
  const [bay, setBay] = useState("");
  const [loi, setLoi] = useState<Loi>({});
  const [danhMuc, setDanhMuc] = useState<DanhMuc | null>(null);
  const dangGuiRef = useRef(false);
  const oSdt = useRef<HTMLInputElement | null>(null);
  const form = useRef<HTMLFormElement | null>(null);

  useEffect(() => {
    ghiSuKien("gift_offer_view", { tinhNang: nguon });
    if (nguCanh !== NGU_CANH_TRANG_QUA) setDaNhan(docDaNhan().includes(nguon));
  }, [nguon, nguCanh]);

  useEffect(() => {
    if (mo) oSdt.current?.focus();
  }, [mo]);

  const moPhieu = () => {
    const d = docLienHeDaNho(khoLienHeMacDinh(), Date.now());
    if (d) {
      setTen((cu) => cu || d.hoTen);
      setSdt((cu) => cu || d.soDienThoai);
      setNho(true);
      setCoDaNho(true);
    }
    setMo(true);
    ghiSuKien("lead_form_open", { tinhNang: nguon });
  };

  // Danh mục phường chỉ tải khi phụ huynh tích tư vấn. Không tải được ⇒ ô ẩn, phiếu vẫn gửi được (phường không bắt buộc).
  const doiTuVan = (chon: boolean) => {
    setTuVan(chon);
    if (!chon || danhMuc) return;
    fetch("/api/cong-thong-tin/dia-chi")
      .then((r) => (r.ok ? r.json() : null))
      .then((b: ({ ok: boolean } & DanhMuc) | null) => {
        if (b?.ok) setDanhMuc({ macDinh: b.macDinh, phuong: b.phuong });
      })
      .catch(() => undefined);
  };

  const quenLienHe = () => {
    xoaLienHeDaNho(khoLienHeMacDinh());
    setCoDaNho(false);
    setNho(false);
    setTen("");
    setSdt("");
  };

  const baoLoi = (m: Loi) => {
    setLoi(m);
    // Đưa người dùng tới ô sai đầu tiên.
    setTimeout(() => form.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus(), 0);
  };

  async function gui(e: React.FormEvent) {
    e.preventDefault();
    if (dangGuiRef.current) return;
    const sdtSach = sdt.replace(/[\s.\-()]/g, "");
    const m: Loi = {};
    if (!sdtSach) m.soDienThoai = "Anh chị nhập số điện thoại nhé.";
    else if (!/^(0|\+?84)\d{9}$/.test(sdtSach)) m.soDienThoai = "Số điện thoại gồm 10 chữ số, bắt đầu bằng 0.";
    const phuongGon = phuong.trim();
    if (tuVan && phuongGon && danhMuc && !danhMuc.phuong.includes(phuongGon)) m.phuong = "Chọn phường/xã trong danh sách gợi ý, hoặc để trống.";
    if (!xuLy) m.dongY = "Anh chị tích ô đồng ý lưu số điện thoại để nhận quà nhé.";
    if (Object.keys(m).length > 0) return baoLoi(m);

    dangGuiRef.current = true;
    setDangGui(true);
    setLoi({});
    try {
      const r = await fetch(DUONG_DAN_API_NHAN_QUA, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          nguon,
          hoTen: ten.trim() || null,
          soDienThoai: sdtSach,
          dongY: { xuLy: true, nhanTin, tuVan },
          thanhPho: tuVan && phuongGon ? (danhMuc?.macDinh ?? null) : null,
          phuong: tuVan && phuongGon ? phuongGon : null,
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
        if (tuVan) ghiSuKien("consultation_consent", { tinhNang: nguon });
        ghiSuKien("gift_granted", { tinhNang: nguon });
        setXong(true);
        // Chuyển NGAY (tải trang đầy đủ để cookie thẻ quà có hiệu lực). Đường dẫn tự dựng từ mã bộ quà, không lấy từ phản hồi.
        window.location.assign(DUONG_DAN_QUA(nguon));
        return;
      }
      ghiSuKien("lead_submit_failure", { tinhNang: nguon });
      const tuMay: Loi = {};
      // 404 không thân = máy chủ không còn cấp bộ này (lời mời vừa bị tắt trong lúc trang đang mở): nói đúng, đừng bảo «thử lại».
      if (r.status === 404) tuMay.khac = "Sata Robo đang tạm ngừng tặng bộ quà này nên chưa gửi được phiếu.";
      for (const l of b && !b.ok ? b.loi : []) tuMay[l.truong] = l.thongBao;
      if (Object.keys(tuMay).length === 0) tuMay.khac = "Hệ thống đang bận, anh chị thử lại giúp Sata Robo nhé.";
      baoLoi(tuMay);
    } catch {
      ghiSuKien("lead_submit_failure", { tinhNang: nguon });
      baoLoi({ khac: "Chưa gửi được — anh chị kiểm tra kết nối mạng rồi bấm gửi lại. Thông tin đã gõ vẫn còn đây." });
    }
    dangGuiRef.current = false;
    setDangGui(false);
  }

  const loiId = (k: TruongLoiNhanQua) => `${id}-loi-${k}`;
  const oLoi = (k: TruongLoiNhanQua) =>
    loi[k] ? (
      <span id={loiId(k)} className="ggd-p-loi" role="alert">
        {loi[k]}
      </span>
    ) : null;

  if (xong) {
    return (
      <section className="wrap ggd-p">
        <div className="ggd-p-khung ggd-p-xong" role="status">
          <HopQua />
          <p className="ggd-p-ten">Quà đã sẵn sàng</p>
          <a className="btn btn-acc" href={DUONG_DAN_QUA(nguon)}>
            Mở quà
          </a>
        </div>
      </section>
    );
  }

  // Ảnh xem trước thật của tối đa ba món ĐANG BẬT (`boQua` đã trừ món quản trị tắt); món còn lại hiện bằng chữ.
  const { coAnh, conLai } = chiaMonTheoAnh(nguon, boQua.mon);

  return (
    <section className="wrap ggd-p" aria-labelledby={`${id}-t`} data-testid="khoi-nhan-qua">
      <div className="ggd-p-khung">
        <div className="ggd-p-moi">
          {coAnh.length === 0 ? <HopQua /> : null}
          <div>
            <h2 id={`${id}-t`} className="ggd-p-ten">
              {boQua.loiMoi?.tieuDe ?? `Quà tặng: ${boQua.ten}`}
            </h2>
            <p className="ggd-p-mota">{boQua.loiMoi?.moTa ?? boQua.moTa}</p>
          </div>
        </div>
        {coAnh.length > 0 ? (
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
        {conLai.length > 0 ? (
          <>
            {coAnh.length > 0 ? <p className="ggd-p-them">Trong bộ còn {conLai.length} món nữa:</p> : null}
            <ul className="ggd-p-ds">
              {conLai.map((m) => (
                <li key={m.id}>
                  <span>{m.ten}</span>
                  <small>{m.quyMo}</small>
                </li>
              ))}
            </ul>
          </>
        ) : null}

        {daNhan ? (
          <div className="ggd-p-hanh">
            <a className="btn btn-acc" href={DUONG_DAN_QUA(nguon)}>
              Mở quà đã nhận
            </a>
          </div>
        ) : !mo ? (
          <div className="ggd-p-hanh">
            <button type="button" className="btn btn-acc" onClick={moPhieu} aria-expanded={false}>
              {boQua.loiMoi?.nutNhan ?? "Nhận quà"}
            </button>
            <p className="ggd-p-phu">Miễn phí, chỉ cần số điện thoại. Không muốn tư vấn vẫn nhận đủ quà.</p>
          </div>
        ) : (
          <form ref={form} className="ggd-p-form" onSubmit={gui} noValidate>
            <div className="fld">
              <label htmlFor={`${id}-sdt`}>Số điện thoại</label>
              <input
                id={`${id}-sdt`}
                ref={oSdt}
                className="inp"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
                value={sdt}
                onChange={(e) => setSdt(e.target.value)}
                aria-invalid={!!loi.soDienThoai}
                aria-describedby={loi.soDienThoai ? loiId("soDienThoai") : undefined}
              />
              {oLoi("soDienThoai")}
            </div>
            <div className="fld">
              <label htmlFor={`${id}-ten`}>
                Tên của anh chị <span className="ggd-p-tuy">(không bắt buộc)</span>
              </label>
              <input id={`${id}-ten`} className="inp" autoComplete="name" maxLength={100} value={ten} onChange={(e) => setTen(e.target.value)} />
              {oLoi("hoTen")}
            </div>

            <label className="ggd-p-ck">
              <input type="checkbox" checked={xuLy} onChange={(e) => setXuLy(e.target.checked)} aria-invalid={!!loi.dongY} />
              <span>
                {VAN_BAN_DONG_Y.xuLy} <b>(bắt buộc)</b>
              </span>
            </label>
            {oLoi("dongY")}
            <label className="ggd-p-ck">
              <input type="checkbox" checked={nhanTin} onChange={(e) => setNhanTin(e.target.checked)} />
              <span>{VAN_BAN_DONG_Y.nhanTin}</span>
            </label>
            <label className="ggd-p-ck">
              <input type="checkbox" checked={tuVan} onChange={(e) => doiTuVan(e.target.checked)} />
              <span>{VAN_BAN_DONG_Y.tuVan}</span>
            </label>

            {tuVan && danhMuc && (
              <div className="fld">
                <label htmlFor={`${id}-phuong`}>
                  Phường / xã ở {danhMuc.macDinh} <span className="ggd-p-tuy">(không bắt buộc)</span>
                </label>
                <input
                  id={`${id}-phuong`}
                  className="inp"
                  list={`${id}-ds-phuong`}
                  autoComplete="off"
                  value={phuong}
                  onChange={(e) => setPhuong(e.target.value)}
                  aria-invalid={!!loi.phuong}
                />
                <datalist id={`${id}-ds-phuong`}>
                  {danhMuc.phuong.map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
                <span className="ggd-p-phu">Giúp chọn cơ sở gần nhà.</span>
                {oLoi("phuong")}
              </div>
            )}

            {ten.trim() !== "" && (
              <label className="ggd-p-ck">
                <input type="checkbox" checked={nho} onChange={(e) => setNho(e.target.checked)} data-testid="ggd-nho" />
                <span>Nhớ tên và số điện thoại của tôi trên máy này để lần sau khỏi gõ lại. Đừng chọn nếu là máy dùng chung.</span>
              </label>
            )}
            {coDaNho && (
              <button type="button" className="ggd-p-nut-chu" onClick={quenLienHe}>
                Xoá thông tin đã nhớ trên máy này
              </button>
            )}

            {/* Ô BẪY: ẩn khỏi người dùng, người thật luôn để trống. */}
            <div className="ggd-p-bay" aria-hidden="true">
              <label htmlFor={`${id}-web`}>Trang web</label>
              <input id={`${id}-web`} name="website" tabIndex={-1} autoComplete="off" value={bay} onChange={(e) => setBay(e.target.value)} />
            </div>

            {oLoi("khac")}
            <button type="submit" className="btn btn-acc ggd-p-gui" disabled={dangGui}>
              {dangGui ? "Đang gửi…" : "Nhận quà ngay"}
            </button>
            <p className="ggd-p-phu">Gửi xong là chuyển ngay sang trang quà, không gửi qua tin nhắn.</p>
          </form>
        )}
      </div>
    </section>
  );
}

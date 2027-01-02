"use client";

/**
 * Các bước ngoài bài làm của luồng DISC (Owner 27/12/2026): trước bài là xưng hô · lớp; SAU kết quả là SĐT · email. Khảo sát là `lam-bai.tsx`.
 * Chỉ giao diện + trạng thái ô nhập; mọi cuộc gọi đi qua cổng tiêm (`cong-pp.ts`). Không lưu SĐT/email ở đâu ngoài state của ô nhập.
 */
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowRight, Clock, Gift, Mail, TriangleAlert } from "lucide-react";
import { useKeoToiLoi } from "@/components/public/goc-gia-dinh/keo-toi-loi";
import { ORobot } from "@/components/public/goc-gia-dinh/v2/o-robot";
import { BAC_HOC } from "@/lib/disc/ho-so";
import { nhanBacHoc } from "@/components/disc/ho-so-form";
import { ghiSuKien, type SuKienTrinhDuyet } from "@/lib/goc-gia-dinh/su-kien";
import { chuanSdt, loiEmail, loiSdt, CHU_NUT_DONG_Y, DIEU_KIEN_NHAN_HO_SO, DIEU_KIEN_NHAN_HO_SO_KHONG_QUA, THONG_BAO_DONG_Y_BAT_DAU, THONG_BAO_DONG_Y_KHONG_QUA, VAI_PP, type GoiBatDau, type GoiGuiHoSo, type GoiLuuHoSo, type VaiPP } from "./cong-pp";
import { cauGiuBaiLam } from "./giu-bai";

/** Khung chung của các bước xưng hô · lớp · SĐT: Robot một bên (chỉ ≥861px), nội dung một cột. `loi` = câu cạnh Robot. */
export function KhungMoDau({ children, loi = "Kết quả không lộ ra cho tới câu cuối." }: { children: ReactNode; loi?: string }) {
  return (
    <div className="dv2-mo-dau">
      <div className="dv2-ban">
        <ORobot nhom="BDH" co="M" ten="Bạn đồng hành" phu="Linh vật Sata Robo" />
        <p className="g2-small">Bạn đồng hành Sata Robo đi cùng ba mẹ suốt bài. {loi}</p>
      </div>
      <div className="dv2-mo-dau-chinh">{children}</div>
    </div>
  );
}

function BangLoi({ ganO, loi, thuLai }: { ganO: (e: HTMLElement | null) => void; loi: string; thuLai?: (() => void) | null }) {
  return (
    <div ref={ganO} className="g2-bao g2-bao--loi" role="alert">
      <TriangleAlert aria-hidden="true" size={20} />
      <span>
        {loi}
        {thuLai ? (
          <button type="button" className="g2-lk dv2-thu-lai" onClick={thuLai}>
            Thử lại
          </button>
        ) : null}
      </span>
    </div>
  );
}

// ── Sau kết quả · Số điện thoại ───────────────────────────────────────────────────────────────────────────────

/**
 * CHỈ mở sau kết quả, khi ba mẹ bấm nhận hồ sơ (Owner 27/12/2026). Điều kiện, ô SĐT, câu mục đích lưu số, nút đồng ý, lối quay lại kết quả.
 * `coQua=false` (quản trị tắt lời mời quà) ⇒ chữ KHÔNG nhắc bộ quà; máy chủ cũng không cấp quà và ghi đúng văn bản này.
 */
export function BuocSdt({ goiBatDau, coQua, onDaTaoLead, onVeKetQua }: { goiBatDau: GoiBatDau; coQua: boolean; onDaTaoLead: () => void; onVeKetQua: () => void }) {
  const [sdt, setSdt] = useState("");
  const [loi, setLoi] = useState<string | null>(null);
  const [mang, setMang] = useState(false);
  const [dangCho, setDangCho] = useState(false);
  const dangGui = useRef(false);
  const oLoi = useRef<HTMLElement | null>(null);
  const keoLoi = useKeoToiLoi(() => oLoi.current);
  /** Phễu quà: cùng mốc với `KhoiNhanQua` (hai cửa không bao giờ cùng nộp một lượt). Bước này không có quà thì không phải một lần nhận quà. */
  const doQua = (ten: SuKienTrinhDuyet) => {
    if (coQua) ghiSuKien(ten, { tinhNang: "disc" });
  };

  const gui = async (e?: FormEvent) => {
    e?.preventDefault();
    if (dangGui.current) return;
    doQua("gift_claim_click");
    const l = loiSdt(sdt);
    if (l) {
      setLoi(l);
      setMang(false);
      keoLoi();
      return;
    }
    dangGui.current = true;
    setDangCho(true);
    setLoi(null);
    const r = await goiBatDau({ sdt: chuanSdt(sdt) }).catch(() => ({ ok: false as const, thongBao: "Chưa kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.", mang: true as const }));
    dangGui.current = false;
    setDangCho(false);
    if (!r.ok) {
      doQua("lead_submit_failure");
      // Giữ nguyên SĐT đã gõ; KHÔNG sang bước sau khi chưa có lead.
      setLoi(r.thongBao);
      setMang("mang" in r && r.mang === true);
      keoLoi();
      return;
    }
    doQua("lead_submit_success");
    doQua("gift_granted");
    setSdt("");
    onDaTaoLead();
  };

  return (
    <form className="dv2-form" onSubmit={gui} noValidate data-testid="disc-v2-sdt">
      <div>
        <p className="g2-eyebrow dv2-mat-bai">Nhận hồ sơ Robot</p>
        <h1 id="dv2-sdt-td" className="g2-d2 dv2-hoa" tabIndex={-1}>Nhập số điện thoại của ba mẹ</h1>
      </div>
      <p className="g2-bao g2-bao--tin dv2-dieu-kien" data-testid="disc-v2-dieu-kien">
        <Gift aria-hidden="true" size={20} />
        <span>{coQua ? DIEU_KIEN_NHAN_HO_SO : DIEU_KIEN_NHAN_HO_SO_KHONG_QUA}</span>
      </p>
      <div className="g2-truong">
        <label className="g2-nhan" htmlFor="dv2-sdt">
          Số điện thoại
        </label>
        <input
          id="dv2-sdt"
          className="g2-o"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="Ví dụ 0905123456"
          value={sdt}
          aria-invalid={loi && !mang ? true : undefined}
          aria-describedby="dv2-sdt-dongy"
          onChange={(e) => {
            setSdt(e.target.value);
            if (loi && !mang) setLoi(null);
          }}
        />
      </div>
      <p id="dv2-sdt-dongy" className="g2-body dv2-dong-y">
        Bấm «{CHU_NUT_DONG_Y}» là ba mẹ đồng ý. {coQua ? THONG_BAO_DONG_Y_BAT_DAU : THONG_BAO_DONG_Y_KHONG_QUA}
      </p>
      {loi ? <BangLoi ganO={(e) => (oLoi.current = e)} loi={loi} thuLai={mang ? () => void gui() : null} /> : null}
      <div className="dv2-nut dv2-nut-doc">
        <button type="submit" className="g2-nut g2-nut--cta g2-nut--lon dv2-gui" disabled={dangCho} aria-busy={dangCho}>
          {dangCho ? "Đang ghi nhận…" : CHU_NUT_DONG_Y}
          {dangCho ? null : <ArrowRight aria-hidden="true" size={18} />}
        </button>
        <button type="button" className="dv2-link" onClick={onVeKetQua} disabled={dangCho}>
          Quay lại kết quả
        </button>
      </div>
    </form>
  );
}

// ── B1 · Xưng hô ─────────────────────────────────────────────────────────────────────────────────────

export function BuocVai({ vaiDangChon, onChon }: { vaiDangChon?: VaiPP; onChon: (v: VaiPP) => void }) {
  return (
    <div className="dv2-form" data-testid="disc-v2-vai">
      <div>
        <p className="g2-eyebrow dv2-mat-bai">Bước 1 · Cách xưng hô</p>
        <h1 className="g2-d2 dv2-hoa" id="dv2-vai-td">
          Ba mẹ đang làm bài này với vai nào?
        </h1>
        <p className="g2-body-l dv2-phu">Chạm một thẻ, không cần gõ chữ.</p>
      </div>
      <div className="dv2-vai" role="group" aria-labelledby="dv2-vai-td">
        {VAI_PP.map((v) => (
          <button key={v.ma} type="button" className="g2-title dv2-the-vai" aria-pressed={vaiDangChon === v.ma} onClick={() => onChon(v.ma)}>
            {v.nhan}
          </button>
        ))}
      </div>
    </div>
  );
}

// ── B2 · Lớp ─────────────────────────────────────────────────────────────────────────────────────────

export function BuocLop({
  soCauPH,
  soCauCon,
  bacHocChon,
  beDangChon = null,
  hoiDu8,
  dangCho,
  loi,
  ganOLoi,
  thongBaoVai,
  onChon,
  onChonDu8,
  onDoiVai,
  children,
}: {
  soCauPH: number;
  soCauCon: string | null;
  bacHocChon: string;
  /** «Bé đang chọn» từ công cụ khác (lớp 1–12): hiện câu xác nhận nhanh, KHÔNG tự vào bài. `uocTinh` = lớp suy từ ngày sinh. */
  beDangChon?: { lop: number; uocTinh: boolean } | null;
  /** Lớp 3 vừa được chọn mà chưa trả lời «đã đủ 8 tuổi chưa» ⇒ hiện hai nút nhanh, KHÔNG ô năm sinh/ngày sinh. */
  hoiDu8: boolean;
  dangCho: boolean;
  loi: string | null;
  ganOLoi: (e: HTMLElement | null) => void;
  /** Câu nói thật về việc lưu cách xưng hô (chưa lưu được ⇒ đang thử lại). */
  thongBaoVai: string | null;
  onChon: (b: string) => void;
  onChonDu8: (duDu8: boolean) => void;
  onDoiVai: () => void;
  /** Khối «Có bài làm dở» (nếu có). */
  children?: ReactNode;
}) {
  return (
    <>
      {children}
      <div className="dv2-form" data-testid="disc-v2-lop">
        <div>
          <p className="g2-eyebrow dv2-mat-bai">Bước 2 · Lớp của con</p>
          <h1 className="g2-d2 dv2-hoa" id="dv2-lop-td">
            Con đang học lớp mấy?
          </h1>
          <p className="g2-body-l dv2-phu">Chỉ để chọn đúng bộ câu hỏi cho con. Chạm vào lớp là bắt đầu luôn.</p>
        </div>
        {beDangChon && !bacHocChon ? (
          <div className="dv2-be" role="group" aria-labelledby="dv2-be-td" data-testid="disc-v2-be-dang-chon">
            <p id="dv2-be-td" className="g2-body-sb">
              Bé lớp {beDangChon.lop}
              {beDangChon.uocTinh ? " (ước tính theo ngày sinh)" : ""} — đúng không?
            </p>
            <button type="button" className="g2-nut g2-nut--vien dv2-gui" disabled={dangCho} onClick={() => onChon(String(beDangChon.lop))}>
              Đúng rồi, bắt đầu
            </button>
            <p className="g2-caption">Không phải bé này thì chọn lớp khác bên dưới.</p>
          </div>
        ) : null}
        <div className="dv2-lop" role="group" aria-labelledby="dv2-lop-td">
          {BAC_HOC.map((b) => (
            <button key={b} type="button" className="g2-small-sb dv2-o-lop" aria-pressed={bacHocChon === b} disabled={dangCho} onClick={() => onChon(b)}>
              {nhanBacHoc(b)}
            </button>
          ))}
        </div>
        {hoiDu8 && !dangCho ? (
          <div className="dv2-du8" role="group" aria-labelledby="dv2-du8-td" data-testid="disc-v2-du8">
            <p id="dv2-du8-td" className="g2-body-sb">
              Lớp 3 có hai bộ câu hỏi theo tuổi. Con đã đủ 8 tuổi chưa?
            </p>
            <div className="dv2-nut dv2-nut-doc">
              <button type="button" className="g2-nut g2-nut--vien g2-nut--lon dv2-gui" onClick={() => onChonDu8(true)}>
                Con đã đủ 8 tuổi
              </button>
              <button type="button" className="g2-nut g2-nut--vien g2-nut--lon dv2-gui" onClick={() => onChonDu8(false)}>
                Con chưa đủ 8 tuổi
              </button>
            </div>
          </div>
        ) : null}
        {dangCho ? (
          <p className="g2-body" role="status">
            Đang lấy câu hỏi…
          </p>
        ) : null}
        {loi ? <BangLoi ganO={ganOLoi} loi={loi} thuLai={bacHocChon && !hoiDu8 ? () => onChon(bacHocChon) : null} /> : null}
        {thongBaoVai ? (
          <p className="g2-caption" role="status" data-testid="disc-v2-vai-chua-luu">
            {thongBaoVai}
          </p>
        ) : null}
        <p className="g2-caption dv2-ghi" data-testid="disc-v2-hai-phan">
          <Clock aria-hidden="true" size={16} />
          <span>
            Bài chia 2 phần: ba/mẹ trả lời {soCauPH} câu trước, rồi tới phần của con{soCauCon ? ` (${soCauCon} câu${/[–-]/.test(soCauCon) ? ", tuỳ lớp" : ""})` : ""}. {cauGiuBaiLam()}
          </span>
        </p>
        <button type="button" className="dv2-link dv2-tu-trai" onClick={onDoiVai}>
          Đổi cách xưng hô
        </button>
      </div>
    </>
  );
}

// ── Sau kết quả · Email ───────────────────────────────────────────────────────────────────────────────────────

export const TIEU_DE_HOAN_THANH = "Hành trình khám phá đã hoàn thành! Hồ sơ Robot tính cách của gia đình đã sẵn sàng.";

export function BuocEmail({
  goiLuuHoSo,
  goiGuiHoSo,
  vai,
  bacHoc,
  duDu8,
  bai,
  khoa,
  daGui,
  onDaLuu,
  onDaGui,
  onXemKetQua,
  onNhapLaiSdt,
  children,
}: {
  goiLuuHoSo: GoiLuuHoSo;
  goiGuiHoSo: GoiGuiHoSo;
  vai: VaiPP | undefined;
  bacHoc: string;
  duDu8?: boolean;
  /** Bài làm đã chấm: LƯU lên máy chủ (bằng phiên SĐT) ngay trước lần gửi hồ sơ đầu tiên. `null` (mở lại trang, bài đã mất) ⇒ không gửi được và nói thật. */
  bai: unknown | null;
  khoa: () => string;
  daGui: boolean;
  /** `/luu` vừa trả ok: bài ĐÃ nằm trên máy chủ (cờ thật cho chữ «đã lưu»). */
  onDaLuu?: () => void;
  onDaGui: () => void;
  onXemKetQua: () => void;
  /** Phiên SĐT đã hết hạn lúc lưu ⇒ nhập lại SĐT, bài và kết quả giữ nguyên. */
  onNhapLaiSdt: () => void;
  /** Khối «Niềm vui chưa dừng lại ở đây!» */
  children?: ReactNode;
}) {
  const [email, setEmail] = useState("");
  const [loi, setLoi] = useState<string | null>(null);
  const [hetPhien, setHetPhien] = useState(false);
  const [lanThu, setLanThu] = useState(0);
  const [dangCho, setDangCho] = useState(false);
  const [thanhCong, setThanhCong] = useState<"DA_GUI" | null>(null);
  const dangGui = useRef(false);
  /** Bài đã lưu lên máy chủ trong lần hiện bước này ⇒ gửi lại chỉ gửi lại thư, không lưu lại. */
  const daLuu = useRef(false);
  const oLoi = useRef<HTMLElement | null>(null);
  const keoLoi = useKeoToiLoi(() => oLoi.current);

  const baoLoi = (m: string) => {
    setLoi(m);
    keoLoi();
  };

  const gui = async (e: FormEvent) => {
    e.preventDefault();
    if (dangGui.current) return;
    const l = loiEmail(email);
    if (l) return baoLoi(l);
    if (bai === null || !vai) return baoLoi("Bài làm không còn trên máy này nên chưa gửi được hồ sơ. Kết quả vẫn xem được trên website.");
    let k: string;
    try {
      k = khoa();
    } catch {
      return baoLoi("Trình duyệt này chưa tạo được mã gửi an toàn. Thử mở lại bằng trình duyệt khác, kết quả vẫn xem được trên website.");
    }
    dangGui.current = true;
    setDangCho(true);
    setLoi(null);
    setHetPhien(false);
    const mang: { ok: false; thongBao: string; khongThuLai?: true } = { ok: false, thongBao: "Chưa kết nối được tới máy chủ. Kết quả vẫn còn, kiểm tra mạng rồi gửi lại." };
    // 1) Lưu bài (một lần). Hỏng ⇒ báo thật, KHÔNG gửi thư (hồ sơ chưa có để mở).
    if (!daLuu.current) {
      const l = await goiLuuHoSo({ idempotencyKey: k, vai, bacHoc, ...(duDu8 === undefined ? {} : { duDu8 }), bai }).catch(() => mang);
      if (!l.ok) {
        dangGui.current = false;
        setDangCho(false);
        setLanThu((n) => n + 1);
        setHetPhien(l.khongThuLai === true);
        return baoLoi(`Chưa lưu được hồ sơ nên chưa gửi thư. ${l.thongBao} Kết quả vẫn còn.`);
      }
      daLuu.current = true;
      onDaLuu?.();
    }
    // 2) Gửi thư. Chỉ báo thành công khi máy chủ xác nhận đã gửi / đã xếp thư.
    const r = await goiGuiHoSo({ email: email.trim(), idempotencyKey: k }).catch(() => mang);
    dangGui.current = false;
    setDangCho(false);
    setLanThu((n) => n + 1);
    if (!r.ok) return baoLoi(r.thongBao);
    setEmail("");
    setThanhCong(r.trangThai);
    onDaGui();
  };

  const xong = thanhCong !== null || daGui;
  // Bố cục màn hoàn thành (hotfix P0-03 02/12): (1) chúc mừng — Robot + tiêu đề; (2) thẻ nhận hồ sơ qua email; (3)+(4) khu quà có hình + CTA
  // (`children`, khối dùng chung của Góc gia đình). ≥861px: Robot cột trái 280px, tiêu đề + thẻ email cột phải — cùng lưới với B1–B3.
  return (
    <div className="dv2-khung dv2-email" data-testid="disc-v2-email">
      <div className="dv2-email-luoi">
        <div className="dv2-email-ban">
          <ORobot nhom="BDH" co="M" ten="Bạn đồng hành" phu="Linh vật Sata Robo" />
        </div>
        <div className="dv2-email-chinh">
          <h1 id="dv2-email-td" className="g2-h1" tabIndex={-1}>
            {TIEU_DE_HOAN_THANH}
          </h1>
          <section className="dv2-email-khoi" aria-labelledby="dv2-email-khoi-td">
            <h2 id="dv2-email-khoi-td" className="g2-title-l">
              Nhận hồ sơ qua email
            </h2>
            {xong ? (
              <p className="g2-bao g2-bao--tin" role="status" data-testid="disc-v2-email-xong">
                {thanhCong === "DA_GUI" ? "Đã gửi hồ sơ. Kiểm tra hộp thư (cả mục Spam) nhé." : "Hồ sơ đã được gửi trước đó. Kiểm tra hộp thư (cả mục Spam) nhé."}
              </p>
            ) : (
              <form className="dv2-form dv2-email-form" onSubmit={gui} noValidate data-testid="disc-v2-email-form">
                <div className="dv2-email-hang">
                  <div className="g2-truong">
                    <label className="g2-nhan" htmlFor="dv2-email">
                      Email nhận hồ sơ
                    </label>
                    <input
                      id="dv2-email"
                      className="g2-o"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      placeholder="ten@gmail.com"
                      value={email}
                      aria-invalid={loi ? true : undefined}
                      aria-describedby="dv2-email-ghi"
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (loi) setLoi(null);
                      }}
                    />
                  </div>
                  <button type="submit" className="g2-nut g2-nut--cta g2-nut--lon dv2-gui" disabled={dangCho} aria-busy={dangCho}>
                    {dangCho ? "Đang gửi…" : lanThu > 0 ? "Gửi lại hồ sơ cho tôi" : "Gửi hồ sơ cho tôi"}
                    {dangCho ? null : <ArrowRight aria-hidden="true" size={18} />}
                  </button>
                </div>
                <p id="dv2-email-ghi" className="g2-caption dv2-ghi">
                  <Mail aria-hidden="true" size={16} />
                  <span>Email chỉ dùng để gửi liên kết bảo mật mở lại hồ sơ của gia đình. Thư không kèm tên hay điểm của con.</span>
                </p>
                {loi ? <BangLoi ganO={(e) => (oLoi.current = e)} loi={loi} /> : null}
                {loi && hetPhien ? (
                  <button type="button" className="g2-nut g2-nut--vien g2-nut--lon dv2-gui" onClick={onNhapLaiSdt}>
                    Nhập lại số điện thoại
                  </button>
                ) : null}
              </form>
            )}
            <div className="dv2-email-xem">
              <button type="button" className={xong ? "g2-nut g2-nut--cta g2-nut--lon dv2-gui" : "g2-nut g2-nut--vien g2-nut--lon dv2-gui"} onClick={onXemKetQua}>
                Xem lại kết quả
              </button>
            </div>
          </section>
        </div>
      </div>
      {children}
    </div>
  );
}

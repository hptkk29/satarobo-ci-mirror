"use client";

/**
 * KHỐI «Ô EMAIL + GỬI» dùng chung của Góc gia đình (Sức khỏe · Tủ sách · DISC). THUẦN GIAO DIỆN: không biết API nào — nơi dùng truyền `onGui`.
 *
 *  - MỘT ô email + MỘT nút. Không xin SĐT/họ tên ở đây;
 *  - NÓI THẬT: «đã gửi» chỉ khi `onGui` trả `da-gui`; `da-xep-hang` hiện là «đã xếp hàng, chưa gửi đi»; lỗi ⇒ thông báo + nút «Gửi lại»;
 *  - lỗi KHÔNG làm mất gì: email đã gõ còn nguyên, ô sửa được ngay, khối không gỡ/dựng lại (kết quả ở trang quanh nó không bị chạm);
 *  - tiêu đề lỗi luôn là «Chưa thể gửi», dòng dưới là lời THẬT của máy chủ (chưa cấu hình gửi / quá nhiều lần / mạng…); không bao giờ dựng câu «đã gửi» thay nó;
 *  - khoá `dangGuiRef` chặn bấm đôi; email KHÔNG vào URL, analytics hay log;
 *  - L5-B T1: `nutKetQua` (tuỳ chọn) = NÚT THỨ HAI «Gửi kết quả của bé», chỉ do nơi dùng truyền khi PH đã đăng nhập ∧ có email đã xác minh. Câu đồng ý nằm NGAY TRÊN nút; nút «Gửi cho tôi»
 *    mặc định KHÔNG bao giờ mang kết quả. Nếu máy chủ trả `lien-ket` (không đủ điều kiện) thì màn xong nói THẬT: «chưa gửi kết quả của bé».
 */
import { useId, useRef, useState } from "react";
import { Check, Mail, TriangleAlert } from "lucide-react";
import { LOP_GGD2 } from "./v2/phong";
import "@/app/(public)/pub-design/goc-gia-dinh-phieu.css";
import "@/app/(public)/pub-design/ggd2-phieu.css";

export type KetQuaGuiEmail =
  | { ok: true; trangThai: "da-gui" | "da-xep-hang"; /** Máy chủ nói thư vừa gửi là kết quả thật hay chỉ liên kết (chỉ có khi lượt yêu cầu kết quả). */ loaiThu?: "ket-qua" | "lien-ket" }
  | { ok: false; thongBao: string; thuLaiDuoc?: boolean };

export type KhoiGuiEmailProps = {
  tieuDe: string;
  moTa?: string;
  /** Mặc định «Gửi cho tôi». */
  nhanNut?: string;
  /** Dòng nhỏ dưới nút (vd: email chỉ dùng để gửi tài liệu này). */
  ghiChu?: string;
  /** Gọi API gửi. KHÔNG được ném: lỗi trả `{ ok:false }`; nếu vẫn ném, khối coi như lỗi mạng. */
  onGui: (email: string) => Promise<KetQuaGuiEmail>;
  /** L5-B T1: nút thứ hai «gửi kết quả» + CÂU ĐỒNG Ý hiện ngay trên nút. Không truyền ⇒ không có nút. `onGui` của nó là nơi DUY NHẤT được mang đáp án/số đo lên máy chủ. */
  nutKetQua?: { nhan: string; cauDongY: string; onGui: (email: string) => Promise<KetQuaGuiEmail> };
  /** Tên lớp phụ để nơi dùng gắn kiểu (không bắt buộc). */
  lop?: string;
};

const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** MỘT luật cho cả lúc gửi lẫn lúc gõ lại: lỗi tự mất khi email đã đúng. */
export function loiEmail(v: string): string | undefined {
  const s = v.trim();
  if (!s) return "Ba mẹ nhập email nhé.";
  if (s.length > 254 || !RE_EMAIL.test(s)) return "Email chưa đúng dạng, ví dụ ten@gmail.com.";
  return undefined;
}

const LOI_MANG = "Ba mẹ kiểm tra kết nối mạng rồi bấm gửi lại. Email đã gõ vẫn còn đây.";

export function KhoiGuiEmail({ tieuDe, moTa, nhanNut = "Gửi cho tôi", ghiChu, onGui, nutKetQua, lop }: KhoiGuiEmailProps) {
  const id = useId();
  const [email, setEmail] = useState("");
  const [dangGui, setDangGui] = useState(false);
  const [loiO, setLoiO] = useState<string | undefined>();
  const [loiChung, setLoiChung] = useState<string | undefined>();
  const [thuLai, setThuLai] = useState(false);
  const [kq, setKq] = useState<{ trangThai: "da-gui" | "da-xep-hang"; den: string; daYeuCauKetQua: boolean; loaiThu?: "ket-qua" | "lien-ket" } | null>(null);
  const dangGuiRef = useRef(false);
  const oEmail = useRef<HTMLInputElement | null>(null);

  async function chay(kieu: "lien-ket" | "ket-qua") {
    if (dangGuiRef.current) return;
    const sai = loiEmail(email);
    if (sai) {
      setLoiO(sai);
      setLoiChung(undefined);
      oEmail.current?.focus();
      return;
    }
    dangGuiRef.current = true;
    setDangGui(true);
    setLoiO(undefined);
    setLoiChung(undefined);
    const den = email.trim();
    try {
      const r = await (kieu === "ket-qua" && nutKetQua ? nutKetQua.onGui(den) : onGui(den));
      if (r.ok) {
        setKq({ trangThai: r.trangThai, den, daYeuCauKetQua: kieu === "ket-qua", ...(r.loaiThu ? { loaiThu: r.loaiThu } : {}) });
      } else {
        setLoiChung(r.thongBao);
        setThuLai(r.thuLaiDuoc !== false);
      }
    } catch {
      setLoiChung(LOI_MANG);
      setThuLai(true);
    }
    dangGuiRef.current = false;
    setDangGui(false);
  }

  const gui = (e: React.FormEvent) => {
    e.preventDefault();
    void chay("lien-ket");
  };

  const doiEmail = (v: string) => {
    setEmail(v);
    if (loiO && !loiEmail(v)) setLoiO(undefined);
  };

  if (kq) {
    const daGui = kq.trangThai === "da-gui";
    const chuaGuiKetQua = kq.daYeuCauKetQua && kq.loaiThu !== "ket-qua";
    return (
      <section className={`wrap ggd-p ${LOP_GGD2}${lop ? ` ${lop}` : ""}`} data-testid="khoi-gui-email">
        <div className="g2-pn g2-pn-xong" role="status">
          <span className="g2-pn-ok" aria-hidden="true">
            <Check size={26} strokeWidth={2.4} />
          </span>
          <p className="g2-h1">{chuaGuiKetQua ? "Đã gửi liên kết, chưa gửi kết quả của bé." : daGui ? "Đã gửi thư cho ba mẹ." : "Thư đã được xếp hàng, chưa gửi đi."}</p>
          <p className="g2-body">
            {chuaGuiKetQua ? (
              <>
                Kết quả của bé <b>chưa được gửi</b> vì <b>{kq.den}</b> không phải email đã xác minh của tài khoản đang đăng nhập. Ba mẹ nhập đúng email đã xác minh rồi bấm lại nhé; liên kết cẩm nang đã gửi tới hộp thư này.
              </>
            ) : daGui ? (
              <>
                Ba mẹ kiểm tra hộp thư <b>{kq.den}</b> nhé (nếu chưa thấy, xem cả mục thư rác).
              </>
            ) : (
              <>Thư tới <b>{kq.den}</b> có thể đến chậm vài phút. Chưa thấy thì ba mẹ gửi lại, hoặc dùng bản trên website.</>
            )}
          </p>
          <button
            type="button"
            className="g2-lk"
            onClick={() => {
              setKq(null);
              setThuLai(false);
            }}
          >
            Gửi tới email khác
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className={`wrap ggd-p ${LOP_GGD2}${lop ? ` ${lop}` : ""}`} aria-labelledby={`${id}-t`} data-testid="khoi-gui-email">
      <form className="g2-pn" onSubmit={gui} noValidate>
        <div className="g2-pn-nguon">
          <span className="g2-pn-dau" aria-hidden="true">
            <Mail size={22} strokeWidth={1.8} />
          </span>
          <p id={`${id}-t`} className="g2-small-sb">
            {tieuDe}
          </p>
        </div>
        {moTa ? <p className="g2-body g2-pn-mo">{moTa}</p> : null}

        {loiChung ? (
          <div className="g2-bao g2-bao--loi" role="alert">
            <TriangleAlert size={20} strokeWidth={1.8} aria-hidden="true" />
            <div>
              <b>Chưa thể gửi</b>
              <span>{loiChung}</span>
            </div>
          </div>
        ) : null}

        <fieldset className="g2-pn-khoi" disabled={dangGui}>
          <div className="g2-truong">
            <label className="g2-nhan" htmlFor={`${id}-email`}>
              Email
            </label>
            <input
              id={`${id}-email`}
              ref={oEmail}
              className="g2-o"
              type="email"
              inputMode="email"
              autoComplete="email"
              maxLength={254}
              value={email}
              onChange={(e) => doiEmail(e.target.value)}
              aria-invalid={!!loiO}
              aria-describedby={loiO ? `${id}-loi` : undefined}
            />
            {loiO ? (
              <span id={`${id}-loi`} className="g2-loi" role="alert">
                <TriangleAlert size={16} strokeWidth={1.8} aria-hidden="true" />
                <span>{loiO}</span>
              </span>
            ) : null}
          </div>
        </fieldset>

        <div className="g2-pn-hanh">
          <button type="submit" className="g2-nut g2-nut--cta g2-nut--lon g2-nut--rong" disabled={dangGui}>
            {dangGui ? "Đang gửi…" : thuLai ? "Gửi lại" : nhanNut}
          </button>
          {ghiChu ? <p className="g2-goi-y">{ghiChu}</p> : null}
          {nutKetQua ? (
            <>
              <p className="g2-goi-y" data-testid="cau-dong-y-ket-qua">
                {nutKetQua.cauDongY}
              </p>
              <button type="button" className="g2-nut g2-nut--lon g2-nut--rong" disabled={dangGui} onClick={() => void chay("ket-qua")}>
                {nutKetQua.nhan}
              </button>
            </>
          ) : null}
        </div>
      </form>
    </section>
  );
}

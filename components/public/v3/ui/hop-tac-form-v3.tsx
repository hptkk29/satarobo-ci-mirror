"use client";

/**
 * Form «Nhận hồ sơ hợp tác» của giao diện V3 (Figma 225:275081 form; lỗi 225:282424; thành công 225:282534; mobile lỗi 225:283745). Primitive CLIENT (khối `sections/**` phải là Server Component).
 * GỬI: `dungPayloadLienHe` biến thể NGƯỜI LỚN (`nhuong-quyen`) → `POST /api/leads` (`leadCreateSchema` KHÔNG đổi), nguồn `nhuong-quyen`; honeypot `website`, attribution (UTM · ref · aff/clk · fbp/fbc),
 * ô đồng ý Chính sách bảo mật (nhãn nguyên văn hồ sơ BCT, mặc định CHƯA tích, liên kết ĐỨNG NGOÀI <label>). Lỗi hiện NGAY dưới ô (role=alert) + gửi lỗi hiện trong form (không toast).
 * Không dùng `useSearchParams` (kéo trang tĩnh sang động): query đọc từ `window.location.search` lúc gửi, như form học thử.
 */
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, ChevronDown, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useForm, type FieldErrors } from "react-hook-form";
import { NHAN_O_TICH_LINK, NHAN_O_TICH_SAU, NHAN_O_TICH_TRUOC } from "@/components/public/o-tich-chinh-sach";
import { HOP_TAC_HAU_TO_ID, HOP_TAC_RONG, HOP_TAC_THU_TU, hopTacSchema, type HopTacFormValues } from "@/lib/lead/hop-tac-form-chung";
import { dungPayloadLienHe } from "@/lib/lead/payload-lien-he";
import { legalHref } from "@/lib/legal-pages";
import { readAttribution } from "@/lib/marketing/attribution";
import { VN_PROVINCES } from "@/lib/vn-provinces";
import { Nut } from "./nut";
import "../sections/nhuong-quyen/pub3-nhuong-quyen.css";

export type FormHopTacV3Props = {
  bien: "nhuong-quyen" | "nha-dau-tu";
  thanhCong: { tieuDe: string; moTa: string };
};

const ID = "hp";
const idCua = (ten: keyof typeof HOP_TAC_HAU_TO_ID) => `${ID}-${HOP_TAC_HAU_TO_ID[ten]}`;

const kieuCuon = (): ScrollBehavior =>
  typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";

function layCookie(ten: string): string {
  if (typeof document === "undefined") return "";
  const m = document.cookie.match(new RegExp(`(^| )${ten}=([^;]+)`));
  return m?.[2] ?? "";
}

function O({ id, nhan, batBuoc, loi, goiY, children }: { id: string; nhan: string; batBuoc?: boolean; loi?: string; goiY?: string; children: ReactNode }) {
  return (
    <div className="pub-o">
      <label htmlFor={id} className="pub-o-nhan pub-t-label">
        {nhan}
        {batBuoc ? (
          <span className="pub-o-sao" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      {children}
      {loi ? (
        <p id={`${id}-loi`} className="pub-o-loi pub-t-caption" role="alert">
          <TriangleAlert size={16} aria-hidden="true" />
          <span>{loi}</span>
        </p>
      ) : goiY ? (
        <p id={`${id}-goi-y`} className="pub-o-goi-y pub-t-caption">
          {goiY}
        </p>
      ) : null}
    </div>
  );
}

export function FormHopTacV3({ bien, thanhCong }: FormHopTacV3Props) {
  const batDauRef = useRef<number>(Date.now());
  // Hẹn giờ cuộn tới ô lỗi (khiSai): huỷ khi form bị gỡ — callback chạy sau khi gỡ không còn DOM để chạm (cùng lỗi gốc #1443).
  const henCuonRef = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(henCuonRef.current), []);
  const [dangGui, datDangGui] = useState(false);
  const [xong, datXong] = useState(false);
  const [loiGui, datLoiGui] = useState<string | null>(null);

  const form = useForm<HopTacFormValues>({ resolver: zodResolver(hopTacSchema), defaultValues: HOP_TAC_RONG });
  const { register, handleSubmit, formState } = form;
  const errors = formState.errors;

  function khiSai(loi: FieldErrors<HopTacFormValues>) {
    const dau = HOP_TAC_THU_TU.find((f) => loi[f]);
    if (!dau) return;
    window.clearTimeout(henCuonRef.current);
    henCuonRef.current = window.setTimeout(() => {
      document.getElementById(idCua(dau))?.scrollIntoView({ behavior: kieuCuon(), block: "center" });
      form.setFocus(dau);
    }, 0);
  }

  async function khiGui(giaTri: HopTacFormValues) {
    datDangGui(true);
    datLoiGui(null);
    const payload = dungPayloadLienHe({
      giaTri: { hoTenPh: giaTri.hoTen, sdt: giaTri.sdt, tinh: giaTri.tinh || undefined, website: giaTri.website, dongYCsbm: giaTri.dongYCsbm },
      bien,
      searchParams: new URLSearchParams(window.location.search),
      attribution: readAttribution(),
      centerCode: undefined,
      eventId: `hp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      timeOnPage: Math.floor((Date.now() - batDauRef.current) / 1000),
      landingPage: window.location.href,
      referrer: document.referrer || undefined,
      fbp: layCookie("_fbp"),
      fbc: layCookie("_fbc"),
    });
    try {
      const res = await fetch("/api/leads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(typeof json.error === "string" ? json.error : "Lỗi hệ thống");
      form.reset(HOP_TAC_RONG);
      datXong(true);
    } catch (err) {
      datLoiGui(err instanceof Error ? err.message : "Lỗi hệ thống");
    } finally {
      datDangGui(false);
    }
  }

  const loiCua = (ten: keyof HopTacFormValues) => {
    const m = errors[ten]?.message;
    return typeof m === "string" ? m : undefined;
  };
  const aria = (ten: keyof typeof HOP_TAC_HAU_TO_ID) => ({ "aria-invalid": errors[ten] ? true : undefined, "aria-describedby": errors[ten] ? `${idCua(ten)}-loi` : undefined });

  if (xong) {
    return (
      <div className="pub-nq-the pub-nq-xong" role="status">
        <span className="pub-nq-xong-dau" aria-hidden="true">
          <Check size={28} />
        </span>
        <h3 className="pub-t-h3">{thanhCong.tieuDe}</h3>
        <p className="pub-t-body">{thanhCong.moTa}</p>
        <button type="button" className="pub-nut pub-nut--phu" onClick={() => datXong(false)}>
          <span>Gửi thêm một đăng ký</span>
        </button>
      </div>
    );
  }

  return (
    <div className="pub-nq-the">
      <form className="pub-nq-form" onSubmit={handleSubmit(khiGui, khiSai)} noValidate>
        {/* Honeypot — người dùng không thấy, bot sẽ điền. */}
        <input type="text" {...register("website")} className="pub-nq-bay" tabIndex={-1} autoComplete="off" aria-hidden="true" />

        <O id={idCua("hoTen")} nhan="Họ và tên" batBuoc loi={loiCua("hoTen")}>
          <input id={idCua("hoTen")} className="pub-o-dieu-khien pub-t-body" type="text" autoComplete="name" placeholder="Ví dụ: Nguyễn Văn A" {...aria("hoTen")} {...register("hoTen")} />
        </O>
        <O id={idCua("sdt")} nhan="Số di động" batBuoc loi={loiCua("sdt")} goiY="Để Sata Robo gọi lại tư vấn.">
          <input id={idCua("sdt")} className="pub-o-dieu-khien pub-t-body" type="tel" inputMode="tel" autoComplete="tel" placeholder="09xx xxx xxx" {...aria("sdt")} {...register("sdt")} />
        </O>
        <O id={idCua("tinh")} nhan="Tỉnh/thành quan tâm" loi={loiCua("tinh")}>
          <span className="pub-nq-chon">
            <select id={idCua("tinh")} className="pub-o-dieu-khien pub-t-body" {...aria("tinh")} {...register("tinh")}>
              <option value="">Chọn tỉnh/thành</option>
              {VN_PROVINCES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <ChevronDown size={20} aria-hidden="true" />
          </span>
        </O>

        <div className="pub-nq-dong-y">
          <div className="pub-nq-dong-y-dong">
            <input
              id={idCua("dongYCsbm")}
              type="checkbox"
              className="pub-nq-tich"
              disabled={dangGui}
              aria-labelledby={`${idCua("dongYCsbm")}-a ${idCua("dongYCsbm")}-lk ${idCua("dongYCsbm")}-b`}
              {...aria("dongYCsbm")}
              {...register("dongYCsbm")}
            />
            {/* Liên kết KHÔNG nằm trong <label>; tên truy cập ghép bằng aria-labelledby (cùng cách form học thử). */}
            <span className="pub-nq-dong-y-chu pub-t-small">
              <label id={`${idCua("dongYCsbm")}-a`} htmlFor={idCua("dongYCsbm")} className="pub-nq-dong-y-nhan">
                {NHAN_O_TICH_TRUOC.trimEnd()}
              </label>{" "}
              <a id={`${idCua("dongYCsbm")}-lk`} href={legalHref("chinh-sach-bao-mat")} target="_blank" rel="noopener noreferrer" className="pub-nq-lk">
                {NHAN_O_TICH_LINK}
              </a>
              <label id={`${idCua("dongYCsbm")}-b`} htmlFor={idCua("dongYCsbm")} className="pub-nq-dong-y-nhan">
                {NHAN_O_TICH_SAU}
              </label>
            </span>
          </div>
          {loiCua("dongYCsbm") ? (
            <p id={`${idCua("dongYCsbm")}-loi`} className="pub-o-loi pub-t-caption" role="alert">
              <TriangleAlert size={16} aria-hidden="true" />
              <span>{loiCua("dongYCsbm")}</span>
            </p>
          ) : null}
        </div>

        {loiGui ? (
          <p className="pub-o-loi pub-t-small pub-nq-loi-gui" role="alert">
            <TriangleAlert size={16} aria-hidden="true" />
            <span>Gửi chưa được: {loiGui}. Anh/chị thử lại hoặc liên hệ Sata Robo qua điện thoại giúp nhé.</span>
          </p>
        ) : null}

        <div className="pub-nq-gui">
          <Nut type="submit" disabled={dangGui}>
            {dangGui ? "Đang gửi..." : "Gửi đăng ký"}
          </Nut>
        </div>
      </form>
    </div>
  );
}

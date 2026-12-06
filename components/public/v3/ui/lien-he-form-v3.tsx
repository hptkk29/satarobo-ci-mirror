"use client";

/**
 * Form «Đặt buổi học thử 1-1» của giao diện V3 (Figma 225:273131). Primitive CLIENT (khối `sections/**` phải là Server Component nên form nằm ở `ui/`).
 * LOGIC GỬI giữ NGUYÊN như form V2 (`components/public/lien-he-form.tsx`): cùng schema zod (`lib/lead/lien-he-form-chung.ts`), cùng hàm dựng payload thuần
 * (`lib/lead/payload-lien-he.ts` ⇒ cùng bộ khoá với golden V2), cùng `POST /api/leads` (hợp đồng `leadCreateSchema` KHÔNG đổi), cùng honeypot `website`,
 * attribution (UTM · ref · aff/clk · fbp/fbc), ô đồng ý Chính sách bảo mật (nhãn nguyên văn hồ sơ BCT, mặc định CHƯA tích), nhảy tới form khi `?free-trial=true`.
 * Khác V2: giao diện theo Figma (lỗi hiện NGAY dưới ô + câu hướng dẫn; gửi lỗi hiện trong form thay vì toast); biến thể luôn là `page`.
 * Không dùng `useSearchParams` (kéo trang tĩnh sang động): query đọc từ `window.location.search` lúc cần, như V2.
 */
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, ChevronDown, Plus, TriangleAlert, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useForm, type FieldErrors } from "react-hook-form";
import { NHAN_O_TICH_LINK, NHAN_O_TICH_SAU, NHAN_O_TICH_TRUOC } from "@/components/public/o-tich-chinh-sach";
import { legalHref } from "@/lib/legal-pages";
import {
  CENTER_CODE_BY_LABEL,
  CENTER_OPTIONS,
  EMPTY_VALUES,
  FIELD_ORDER,
  HAU_TO_ID,
  PANEL_FIELDS,
  contactSchema,
  type ContactFormValues,
} from "@/lib/lead/lien-he-form-chung";
import { dungPayloadLienHe } from "@/lib/lead/payload-lien-he";
import { readAttribution } from "@/lib/marketing/attribution";
import { VN_PROVINCES } from "@/lib/vn-provinces";
import { Nut } from "./nut";
import "../sections/lien-he/pub3-lien-he.css";

export type FormLienHeV3Props = {
  tieuDe: string;
  moTa: string;
  /** Lời cảm ơn sau khi gửi xong (dòng thứ hai nói rõ giờ gọi lại). */
  thanhCong: { tieuDe: string; moTa: string; nhanGuiThem: string };
};

const ID = "f";
const idCua = (ten: keyof typeof HAU_TO_ID) => `${ID}-${HAU_TO_ID[ten]}`;

const giamChuyenDong = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const kieuCuon = (): ScrollBehavior => (giamChuyenDong() ? "auto" : "smooth");
const cuonToiForm = () => document.getElementById("dang-ky")?.scrollIntoView({ behavior: kieuCuon(), block: "start" });

function layCookie(ten: string): string {
  if (typeof document === "undefined") return "";
  const m = document.cookie.match(new RegExp(`(^| )${ten}=([^;]+)`));
  return m?.[2] ?? "";
}

/** Một ô: nhãn LUÔN hiện phía trên (placeholder không thay nhãn) · điều khiển · gợi ý hoặc lỗi cụ thể dưới ô. */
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

export function FormLienHeV3({ tieuDe, moTa, thanhCong }: FormLienHeV3Props) {
  const batDauRef = useRef<number>(Date.now());
  const daNhayRef = useRef(false);
  // Hẹn giờ cuộn tới ô lỗi (khiSai): huỷ khi form bị gỡ — callback chạy sau khi gỡ không còn DOM để chạm (cùng lỗi gốc #1443).
  const henCuonRef = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(henCuonRef.current), []);
  const [dangGui, datDangGui] = useState(false);
  const [moThem, datMoThem] = useState(false);
  const [xong, datXong] = useState(false);
  const [loiGui, datLoiGui] = useState<string | null>(null);

  const form = useForm<ContactFormValues>({ resolver: zodResolver(contactSchema), defaultValues: EMPTY_VALUES });
  const { register, handleSubmit, formState } = form;
  const errors = formState.errors;

  // Đang Ở TRÊN trang này mà bấm CTA «Đặt buổi học thử 1-1» (header / nút nổi / thanh dưới) thì URL không đổi ⇒ Next không điều hướng.
  // Bắt click (capture: `<Link>` của Next tự preventDefault trước listener bubble) và trượt xuống form.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const dich = e.target;
      if (!(dich instanceof Element)) return;
      const lk = dich.closest('a[href*="free-trial=true"]');
      if (!(lk instanceof HTMLAnchorElement) || lk.pathname !== window.location.pathname) return;
      e.preventDefault();
      e.stopPropagation();
      cuonToiForm();
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  // `/lien-he?free-trial=true` (hoặc `#dang-ky`) ⇒ chờ trang dựng xong rồi cuộn tới form. Cờ đặt BÊN TRONG timer (StrictMode chạy effect hai lần ở dev).
  useEffect(() => {
    if (daNhayRef.current) return;
    const can = new URLSearchParams(window.location.search).get("free-trial") === "true" || window.location.hash === "#dang-ky";
    if (!can) return;
    const timer = window.setTimeout(() => {
      daNhayRef.current = true;
      cuonToiForm();
      // Mobile: focus làm bàn phím ảo che form ⇒ chỉ focus từ md trở lên.
      if (typeof window.matchMedia === "function" && window.matchMedia("(min-width: 768px)").matches) form.setFocus("hoTenCon");
    }, 80);
    return () => window.clearTimeout(timer);
  }, [form]);

  function khiSai(loi: FieldErrors<ContactFormValues>) {
    const trongPanel = PANEL_FIELDS.some((f) => loi[f]);
    if (trongPanel) datMoThem(true);
    const dau = FIELD_ORDER.find((f) => loi[f]);
    if (!dau) return;
    window.clearTimeout(henCuonRef.current);
    henCuonRef.current = window.setTimeout(
      () => {
        document.getElementById(idCua(dau))?.scrollIntoView({ behavior: kieuCuon(), block: "center" });
        form.setFocus(dau);
      },
      trongPanel ? 80 : 0,
    );
  }

  async function khiGui(giaTri: ContactFormValues) {
    datDangGui(true);
    datLoiGui(null);
    const centerCode = giaTri.coSo ? CENTER_CODE_BY_LABEL.get(giaTri.coSo) : undefined;
    const payload = dungPayloadLienHe({
      giaTri,
      bien: "page",
      searchParams: new URLSearchParams(window.location.search),
      attribution: readAttribution(),
      centerCode,
      eventId: `lh-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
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
      form.reset(EMPTY_VALUES);
      datMoThem(false);
      datXong(true);
    } catch (err) {
      datLoiGui(err instanceof Error ? err.message : "Lỗi hệ thống");
    } finally {
      datDangGui(false);
    }
  }

  const loiCua = (ten: keyof ContactFormValues) => {
    const m = errors[ten]?.message;
    return typeof m === "string" ? m : undefined;
  };
  const aria = (ten: keyof typeof HAU_TO_ID) => ({ "aria-invalid": errors[ten] ? true : undefined, "aria-describedby": errors[ten] ? `${idCua(ten)}-loi` : undefined });

  if (xong) {
    return (
      <div id="dang-ky" className="pub-lh-the pub-lh-xong" role="status">
        <span className="pub-lh-xong-dau" aria-hidden="true">
          <Check size={28} />
        </span>
        <h2 className="pub-t-h2">{thanhCong.tieuDe}</h2>
        <p className="pub-t-body">{thanhCong.moTa}</p>
        <button type="button" className="pub-nut pub-nut--phu" onClick={() => datXong(false)}>
          <span>{thanhCong.nhanGuiThem}</span>
        </button>
      </div>
    );
  }

  return (
    <div id="dang-ky" className="pub-lh-the">
      <h2 className="pub-lh-the-h2 pub-t-h2">{tieuDe}</h2>
      <p className="pub-t-body pub-lh-the-mo-ta">{moTa}</p>
      <form className="pub-lh-form" onSubmit={handleSubmit(khiGui, khiSai)} noValidate>
        {/* Honeypot — người dùng không thấy, bot sẽ điền. */}
        <input type="text" {...register("website")} className="pub-lh-bay" tabIndex={-1} autoComplete="off" aria-hidden="true" />

        <div className="pub-lh-hai-cot">
          <O id={idCua("hoTenCon")} nhan="Họ và tên con" batBuoc loi={loiCua("hoTenCon")} goiY="Tư vấn viên gọi lại trong khoảng 30 phút.">
            <input id={idCua("hoTenCon")} className="pub-o-dieu-khien pub-t-body" type="text" autoComplete="off" placeholder="Ví dụ: Nguyễn Minh Khoa" {...aria("hoTenCon")} {...register("hoTenCon")} />
          </O>
          <O id={idCua("sdt")} nhan="Số di động phụ huynh" batBuoc loi={loiCua("sdt")} goiY="Tư vấn viên gọi lại trong khoảng 30 phút.">
            <input id={idCua("sdt")} className="pub-o-dieu-khien pub-t-body" type="tel" inputMode="tel" autoComplete="tel" placeholder="09xx xxx xxx" {...aria("sdt")} {...register("sdt")} />
          </O>
        </div>

        <O id={idCua("coSo")} nhan="Cơ sở muốn học" batBuoc loi={loiCua("coSo")}>
          <span className="pub-lh-chon">
            <select id={idCua("coSo")} className="pub-o-dieu-khien pub-t-body" {...aria("coSo")} {...register("coSo")}>
              {CENTER_OPTIONS.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
            <ChevronDown size={20} aria-hidden="true" />
          </span>
        </O>

        <button type="button" className="pub-lh-mo-them" onClick={() => datMoThem((v) => !v)} aria-expanded={moThem} aria-controls="f-them">
          {moThem ? <X size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}
          <span className="pub-lh-mo-them-chu">
            <span className="pub-lh-mo-them-ten pub-t-small-sb">Thêm thông tin để xếp lớp nhanh hơn</span>
            <span className="pub-t-caption pub-lh-mo-them-phu">Trường, lớp, tỉnh/thành – không bắt buộc</span>
          </span>
        </button>
        {/* Panel LUÔN mount, chỉ ẩn/hiện — đóng lại không mất giá trị đã nhập. */}
        <div id="f-them" className="pub-lh-them" hidden={!moThem}>
          <O id={idCua("hoTenPh")} nhan="Họ tên phụ huynh" loi={loiCua("hoTenPh")}>
            <input id={idCua("hoTenPh")} className="pub-o-dieu-khien pub-t-body" type="text" autoComplete="name" placeholder="Ví dụ: Nguyễn Văn A" {...aria("hoTenPh")} {...register("hoTenPh")} />
          </O>
          <O id={idCua("email")} nhan="Email phụ huynh" loi={loiCua("email")}>
            <input id={idCua("email")} className="pub-o-dieu-khien pub-t-body" type="email" inputMode="email" autoComplete="email" placeholder="Không bắt buộc" {...aria("email")} {...register("email")} />
          </O>
          <O id={idCua("truong")} nhan="Trường con đang học" loi={loiCua("truong")}>
            <input id={idCua("truong")} className="pub-o-dieu-khien pub-t-body" type="text" placeholder="Ví dụ: Trường Tiểu học Hoàng Văn Thụ" {...aria("truong")} {...register("truong")} />
          </O>
          <O id={idCua("lop")} nhan="Lớp con đang học" loi={loiCua("lop")}>
            <input id={idCua("lop")} className="pub-o-dieu-khien pub-t-body" type="text" placeholder="Ví dụ: Lớp 4" {...aria("lop")} {...register("lop")} />
          </O>
          <O id={idCua("tinh")} nhan="Tỉnh/Thành phố" loi={loiCua("tinh")}>
            <span className="pub-lh-chon">
              <select id={idCua("tinh")} className="pub-o-dieu-khien pub-t-body" {...aria("tinh")} {...register("tinh")}>
                {VN_PROVINCES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <ChevronDown size={20} aria-hidden="true" />
            </span>
          </O>
        </div>

        {/* Hồ sơ BCT mục 3: ô tích đồng ý; `z.literal(true)` trong schema chặn submit và hiện lỗi dưới ô. Nhãn + liên kết lấy NGUYÊN văn từ `OTichChinhSach` (một nguồn). */}
        <div className="pub-lh-dong-y">
          <div className="pub-lh-dong-y-dong">
            <input
              id={idCua("dongYCsbm")}
              type="checkbox"
              className="pub-lh-tich"
              disabled={dangGui}
              aria-labelledby={`${idCua("dongYCsbm")}-a ${idCua("dongYCsbm")}-lk ${idCua("dongYCsbm")}-b`}
              {...aria("dongYCsbm")}
              {...register("dongYCsbm")}
            />
            {/* Liên kết KHÔNG nằm trong <label> (nội dung tương tác lồng trong nhãn): hai nhãn cùng trỏ về ô tích, liên kết đứng giữa; tên truy cập ghép bằng aria-labelledby. */}
            <span className="pub-lh-dong-y-chu pub-t-small">
              <label id={`${idCua("dongYCsbm")}-a`} htmlFor={idCua("dongYCsbm")} className="pub-lh-dong-y-nhan">
                {NHAN_O_TICH_TRUOC.trimEnd()}
              </label>{" "}
              <a id={`${idCua("dongYCsbm")}-lk`} href={legalHref("chinh-sach-bao-mat")} target="_blank" rel="noopener noreferrer" className="pub-lh-lk pub-lh-lk-vung">
                {NHAN_O_TICH_LINK}
              </a>
              <label id={`${idCua("dongYCsbm")}-b`} htmlFor={idCua("dongYCsbm")} className="pub-lh-dong-y-nhan">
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
          <p className="pub-o-loi pub-t-small pub-lh-loi-gui" role="alert">
            <TriangleAlert size={16} aria-hidden="true" />
            <span>Gửi chưa được: {loiGui}. Ba mẹ thử lại hoặc nhắn Zalo giúp Sata Robo nhé.</span>
          </p>
        ) : null}

        <div className="pub-lh-gui">
          <Nut type="submit" disabled={dangGui}>
            {dangGui ? "Đang gửi..." : "Gửi đăng ký học thử"}
          </Nut>
        </div>
        <p className="pub-t-caption pub-lh-ghi-chu">
          Gửi thông tin nghĩa là ba mẹ đồng ý để Sata Robo liên hệ tư vấn theo{" "}
          <a href={legalHref("chinh-sach-bao-mat")} className="pub-lh-lk pub-lh-lk-vung">
            Chính sách bảo mật
          </a>
          .
        </p>
      </form>
    </div>
  );
}

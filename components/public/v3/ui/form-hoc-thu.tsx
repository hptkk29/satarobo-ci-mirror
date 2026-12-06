"use client";

/**
 * Form «Đăng ký học thử» GIAO DIỆN V3 (Figma SR/Input · SR/Select · SR/Checkbox · CTA «Gửi đăng ký»; khung «Form · lỗi / đã điền / mở trường lớp / chọn cơ sở»).
 *
 * CHỈ ĐỔI GIAO DIỆN so với `LienHeForm` (V2): luật kiểm (`contactSchema`), cơ sở + mã cơ sở, ô, honeypot `website`, ô tích Chính sách bảo mật
 * (`OTichChinhSach` — nhãn + link đúng hồ sơ BCT), `dungPayloadLienHe` (đúng MỘT lần, attribution từ `readAttribution()`), `POST /api/leads`
 * đều dùng lại / giữ nguyên. Không thêm trường nào vào payload; `leadCreateSchema` không đổi. Lưới `[PUB3-LP]` + `[ATT-W1]` + bản chụp payload V2 vẫn canh;
 * test `form-hoc-thu.test.tsx` so body V3 với body V2 trên cùng đầu vào.
 *
 * `bien` quyết định nhãn nguồn trong ghi chú lead (`home` cho khối trang chủ, `popup` cho hộp thoại) — giữ đúng như V2 để báo cáo nguồn không đổi.
 * `quanTam` (vd «Lắp thử: Khủng long (bộ Alpha)») đi vào dòng «Quan tâm: …» của ghi chú qua tham số `product` — cơ chế sẵn có của `dungGhiChuLienHe`.
 */
import { useEffect, useRef, useState } from "react";
import { useForm, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { ChevronDown, Plus, TriangleAlert } from "lucide-react";
import { dungPayloadLienHe, type BienTheFormLienHe } from "@/lib/lead/payload-lien-he";
import { readAttribution } from "@/lib/marketing/attribution";
import { VN_PROVINCES } from "@/lib/vn-provinces";
import { OTichChinhSach } from "@/components/public/o-tich-chinh-sach";
import { CAU_PHAN_HOI } from "@/components/public/gio-lam-viec";
import {
  CENTER_CODE_BY_LABEL,
  CENTER_OPTIONS,
  EMPTY_VALUES,
  FIELD_ORDER,
  HAU_TO_ID,
  PANEL_FIELDS,
  contactSchema,
  getCookie,
  type ContactFormValues,
} from "@/components/public/lien-he-form";

export type FormHocThuProps = {
  bien: BienTheFormLienHe;
  /** Tiền tố id của các ô (tránh trùng id khi một trang có hai form). */
  formId: string;
  /** Hai ô tên + SĐT cạnh nhau (khối trang chủ, ≥ 640px) hay xếp dọc (hộp thoại). */
  hai?: boolean;
  nhanGui?: string;
  /** Chủ đề người dùng chọn (vd lắp thử mô hình nào) — đi vào dòng «Quan tâm» của ghi chú lead. */
  quanTam?: string;
  /** Có panel «Thêm trường, lớp của con» không (khối trang chủ có; hộp thoại không). */
  coThem?: boolean;
  onSuccess?: () => void;
};

/** Một ô: nhãn LUÔN phía trên; lỗi = icon + câu; không lỗi thì dòng gợi ý (nếu có). Khai ngoài thân form để KHÔNG bị dựng lại mỗi lần render (mất tiêu điểm khi gõ). */
function Truong({ id, nhan, batBuoc, goiY, loi, children }: { id: string; nhan: string; batBuoc?: boolean; goiY?: string; loi?: string; children: React.ReactNode }) {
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
        <p className="pub-o-goi-y pub-t-caption">{goiY}</p>
      ) : null}
    </div>
  );
}

export function FormHocThu({ bien, formId, hai = false, nhanGui = "Gửi đăng ký", quanTam, coThem = false, onSuccess }: FormHocThuProps) {
  const idCua = (ten: keyof typeof HAU_TO_ID) => `${formId}-${HAU_TO_ID[ten]}`;
  const startTimeRef = useRef<number>(Date.now());
  const [dangGui, setDangGui] = useState(false);
  const [moThem, setMoThem] = useState(false);
  const [xong, setXong] = useState(false);

  const form = useForm<ContactFormValues>({ resolver: zodResolver(contactSchema), defaultValues: EMPTY_VALUES });
  const { register, handleSubmit, formState } = form;
  const errors = formState.errors;

  // Đặt lại thời điểm bắt đầu khi form được dựng lại (mở hộp thoại lần nữa).
  useEffect(() => {
    startTimeRef.current = Date.now();
  }, []);

  // Hẹn giờ cuộn/tiêu điểm sau lỗi kiểm: huỷ khi form bị gỡ (đóng hộp thoại, rời trang) — callback chạy sau khi gỡ thì không còn DOM để chạm
  // (CI: «document is not defined» khi jsdom đã huỷ, mirror run 47575890548).
  const henCuonRef = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(henCuonRef.current), []);

  function onInvalid(errs: FieldErrors<ContactFormValues>) {
    const trongPanel = PANEL_FIELDS.some((f) => errs[f]);
    if (trongPanel) setMoThem(true);
    const dau = FIELD_ORDER.find((f) => errs[f]);
    if (!dau) return;
    window.clearTimeout(henCuonRef.current);
    henCuonRef.current = window.setTimeout(
      () => {
        document.getElementById(idCua(dau))?.scrollIntoView({ block: "center" });
        form.setFocus(dau);
      },
      trongPanel ? 80 : 0,
    );
  }

  async function onSubmit(values: ContactFormValues) {
    setDangGui(true);
    const searchParams = new URLSearchParams(window.location.search);
    if (quanTam) searchParams.set("product", quanTam);
    const timeOnPage = Math.floor((Date.now() - startTimeRef.current) / 1000);
    const eventId = `lh-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const centerCode = values.coSo ? CENTER_CODE_BY_LABEL.get(values.coSo) : undefined;

    const payload = dungPayloadLienHe({
      giaTri: values,
      bien,
      searchParams,
      attribution: readAttribution(),
      centerCode,
      eventId,
      timeOnPage,
      landingPage: typeof window !== "undefined" ? window.location.href : undefined,
      referrer: typeof document !== "undefined" ? document.referrer || undefined : undefined,
      fbp: getCookie("_fbp"),
      fbc: getCookie("_fbc"),
    });

    try {
      const res = await fetch("/api/leads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Lỗi hệ thống");
      form.reset(EMPTY_VALUES);
      setMoThem(false);
      setXong(true);
      onSuccess?.();
    } catch (err) {
      toast.error("Gửi thất bại", { description: err instanceof Error ? err.message : "Lỗi hệ thống" });
    } finally {
      setDangGui(false);
    }
  }

  const loi = (ten: keyof ContactFormValues) => {
    const m = errors[ten]?.message;
    return typeof m === "string" ? m : undefined;
  };
  const aria = (ten: keyof typeof HAU_TO_ID) => ({ "aria-invalid": errors[ten] ? true : undefined, "aria-describedby": errors[ten] ? `${idCua(ten)}-loi` : undefined });

  if (xong && !onSuccess) {
    return (
      <p className="pub-form-xong pub-t-body" role="status">
        Đã nhận đăng ký. {CAU_PHAN_HOI}.
      </p>
    );
  }

  return (
    <form className="pub-form" onSubmit={handleSubmit(onSubmit, onInvalid)} noValidate>
      {/* Honeypot — ẩn khỏi người dùng, bot sẽ điền (giữ nguyên như V2). */}
      <input type="text" {...register("website")} style={{ display: "none" }} tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <div className={hai ? "pub-form-hai" : "pub-form-mot"}>
        <Truong id={idCua("hoTenCon")} loi={loi("hoTenCon")} nhan="Họ và tên con" batBuoc goiY="Tư vấn viên gọi lại trong khoảng 30 phút.">
          <input id={idCua("hoTenCon")} className="pub-o-dieu-khien pub-t-body" type="text" autoComplete="off" placeholder="Ví dụ: Nguyễn Minh Khoa" {...aria("hoTenCon")} {...register("hoTenCon")} />
        </Truong>
        <Truong id={idCua("sdt")} loi={loi("sdt")} nhan="Số di động phụ huynh" batBuoc goiY="Tư vấn viên gọi lại trong khoảng 30 phút.">
          <input id={idCua("sdt")} className="pub-o-dieu-khien pub-t-body" type="tel" inputMode="tel" autoComplete="tel" placeholder="09xx xxx xxx" {...aria("sdt")} {...register("sdt")} />
        </Truong>
      </div>
      <Truong id={idCua("coSo")} loi={loi("coSo")} nhan="Cơ sở muốn học" batBuoc>
        <span className="pub-o-chon">
          <select id={idCua("coSo")} className="pub-o-dieu-khien pub-t-body" {...aria("coSo")} {...register("coSo")}>
            {CENTER_OPTIONS.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
          <ChevronDown size={20} aria-hidden="true" className="pub-o-chon-mui" />
        </span>
      </Truong>

      {coThem ? (
        <>
          <button type="button" className="pub-form-mo-them pub-t-small-sb" aria-expanded={moThem} aria-controls={`${formId}-them`} hidden={moThem} onClick={() => setMoThem(true)}>
            <Plus size={18} aria-hidden="true" />
            <span>Thêm trường, lớp của con (không bắt buộc)</span>
          </button>
          {/* Panel LUÔN mount, chỉ ẩn / hiện — thu gọn không mất giá trị đã nhập (như V2). */}
          <div id={`${formId}-them`} className="pub-form-them" hidden={!moThem}>
            <Truong id={idCua("hoTenPh")} loi={loi("hoTenPh")} nhan="Họ tên phụ huynh">
              <input id={idCua("hoTenPh")} className="pub-o-dieu-khien pub-t-body" type="text" autoComplete="name" placeholder="Ví dụ: Nguyễn Văn A" {...aria("hoTenPh")} {...register("hoTenPh")} />
            </Truong>
            <Truong id={idCua("email")} loi={loi("email")} nhan="Email phụ huynh">
              <input id={idCua("email")} className="pub-o-dieu-khien pub-t-body" type="email" inputMode="email" autoComplete="email" placeholder="Không bắt buộc" {...aria("email")} {...register("email")} />
            </Truong>
            <Truong id={idCua("truong")} loi={loi("truong")} nhan="Trường con đang học">
              <input id={idCua("truong")} className="pub-o-dieu-khien pub-t-body" type="text" placeholder="Ví dụ: Trường Tiểu học Hoàng Văn Thụ" {...aria("truong")} {...register("truong")} />
            </Truong>
            <Truong id={idCua("lop")} loi={loi("lop")} nhan="Lớp con đang học">
              <input id={idCua("lop")} className="pub-o-dieu-khien pub-t-body" type="text" placeholder="Ví dụ: Lớp 4" {...aria("lop")} {...register("lop")} />
            </Truong>
            <Truong id={idCua("tinh")} loi={loi("tinh")} nhan="Tỉnh/Thành phố">
              <span className="pub-o-chon">
                <select id={idCua("tinh")} className="pub-o-dieu-khien pub-t-body" {...aria("tinh")} {...register("tinh")}>
                  {VN_PROVINCES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <ChevronDown size={20} aria-hidden="true" className="pub-o-chon-mui" />
              </span>
            </Truong>
            <button type="button" className="pub-form-thu-gon pub-t-small-sb" onClick={() => setMoThem(false)}>
              Thu gọn
            </button>
          </div>
        </>
      ) : null}

      {/* Hồ sơ BCT mục 3 — ô tích đồng ý Chính sách bảo mật; `z.literal(true)` trong schema chặn gửi + hiện lỗi dưới ô. */}
      <OTichChinhSach {...register("dongYCsbm")} id={idCua("dongYCsbm")} loi={loi("dongYCsbm") ?? null} disabled={dangGui} wrapperClassName="pub-o-dong-y" />

      <button type="submit" disabled={dangGui} className="pub-nut pub-nut--chinh pub-form-gui">
        <span>{dangGui ? "Đang gửi…" : nhanGui}</span>
      </button>
    </form>
  );
}

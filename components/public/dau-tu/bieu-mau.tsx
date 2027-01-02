"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { guiDangKyDauTuAction } from "@/app/(public)/dau-tu/_actions";
import { legalHref } from "@/lib/legal-pages";
import {
  cuaSoNgayHen, HINH_THUC, KHUNG_GIO, HUONG_DONG_HANH, NHAN_HINH_THUC, NHAN_KHUNG_GIO, NHAN_HUONG_DONG_HANH, ngayHienThi, taoSchemaDauTu, type GiaTriDauTu,
} from "@/lib/dau-tu/thuan";

const RONG: GiaTriDauTu = {
  hoTen: "", sdt: "", email: "", tinh: "", donVi: "", ngayGap: "", khungGio: "" as never, hinhThuc: "" as never, huongDongHanh: "", noiDung: "", ngonNgu: "vi", dongY: false, website: "",
};

function O({ id, nhan, batBuoc, loi, rong, children }: { id: string; nhan: string; batBuoc?: boolean; loi?: string; rong?: boolean; children: ReactNode }) {
  return (
    <div className={`dt-o${rong ? " dt-o--rong" : ""}`}>
      <label htmlFor={id} className="pub-t-label">
        {nhan}
        {batBuoc ? <span aria-hidden="true"> *</span> : null}
      </label>
      {children}
      {loi ? (
        <p id={`${id}-loi`} className="dt-loi pub-t-caption" role="alert">
          {loi}
        </p>
      ) : null}
    </div>
  );
}

export function BieuMauDauTu({ tinhThanh }: { tinhThanh: readonly { ma: string; ten: string }[] }) {
  const moLuc = useRef(0);
  const maLan = useRef("");
  const [cuaSo, datCuaSo] = useState<{ tu: string; den: string }>();
  const [xong, datXong] = useState<string | null>(null);
  const [loiGui, datLoiGui] = useState<string | null>(null);
  const schema = useMemo(() => taoSchemaDauTu(), []);
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<GiaTriDauTu>({ resolver: zodResolver(schema), defaultValues: RONG });

  // Trang được đệm (ISR) ⇒ ngày min/max và mốc mở trang chỉ tính ở trình duyệt.
  useEffect(() => {
    moLuc.current = Date.now();
    maLan.current = `dt-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    datCuaSo(cuaSoNgayHen());
  }, []);

  async function gui(v: GiaTriDauTu) {
    datLoiGui(null);
    const sp = new URLSearchParams(window.location.search);
    const nguon: Record<string, string> = { landingPage: window.location.href.slice(0, 2000), referrer: document.referrer.slice(0, 2000) };
    for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]) {
      const x = sp.get(k);
      if (x) nguon[k] = x.slice(0, 500);
    }
    try {
      const r = await guiDangKyDauTuAction({ ...v, eventId: maLan.current, timeOnPage: Math.floor((Date.now() - moLuc.current) / 1000), nguon });
      if (!r.ok) {
        for (const [ten, thongDiep] of Object.entries(r.loi ?? {})) setError(ten as keyof GiaTriDauTu, { message: thongDiep });
        datLoiGui(r.error);
        return;
      }
      datXong(`Tổng Giám đốc sẽ liên hệ xác nhận lịch gặp vào ${ngayHienThi(v.ngayGap)}, buổi ${NHAN_KHUNG_GIO[v.khungGio as (typeof KHUNG_GIO)[number]]}. Hồ sơ chi tiết sẽ được gửi sau khi ký thoả thuận bảo mật.`);
    } catch {
      datLoiGui("Chưa gửi được. Anh/chị kiểm tra kết nối mạng rồi bấm gửi lại giúp nhé.");
    }
  }

  if (xong) {
    return (
      <div className="dt-the dt-xong" role="status">
        <h3 className="pub-t-h3">Đã nhận đăng ký</h3>
        <p className="pub-t-body">{xong}</p>
      </div>
    );
  }

  const o = (ten: keyof GiaTriDauTu) => {
    const id = `dt-${ten}`;
    return { id, className: "dt-nhap pub-t-body", "aria-invalid": errors[ten] ? true : undefined, "aria-describedby": errors[ten] ? `${id}-loi` : undefined, ...register(ten) };
  };
  const loi = (ten: keyof GiaTriDauTu) => errors[ten]?.message;

  return (
    <form className="dt-form" data-form-lead onSubmit={handleSubmit(gui)} noValidate>
      <input type="text" {...register("website")} className="dt-bay" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <O id="dt-hoTen" nhan="Họ và tên" batBuoc loi={loi("hoTen")}>
        <input {...o("hoTen")} autoComplete="name" />
      </O>
      <O id="dt-sdt" nhan="Số điện thoại (Zalo)" batBuoc loi={loi("sdt")}>
        <input {...o("sdt")} type="tel" inputMode="tel" autoComplete="tel" />
      </O>
      <O id="dt-email" nhan="Email" batBuoc loi={loi("email")}>
        <input {...o("email")} type="email" autoComplete="email" />
      </O>
      <O id="dt-tinh" nhan="Tỉnh, thành phố" batBuoc loi={loi("tinh")}>
        <select {...o("tinh")}>
          <option value="">Chọn tỉnh, thành phố</option>
          {tinhThanh.map((t) => (
            <option key={t.ma} value={t.ma}>
              {t.ten}
            </option>
          ))}
        </select>
      </O>
      <O id="dt-donVi" nhan="Đơn vị công tác, lĩnh vực đang đầu tư" loi={loi("donVi")} rong>
        <input {...o("donVi")} autoComplete="organization" />
      </O>
      <O id="dt-ngayGap" nhan="Ngày muốn gặp 1-1" batBuoc loi={loi("ngayGap")}>
        <input {...o("ngayGap")} type="date" min={cuaSo?.tu} max={cuaSo?.den} />
      </O>
      <O id="dt-khungGio" nhan="Khung giờ muốn gặp" batBuoc loi={loi("khungGio")}>
        <select {...o("khungGio")}>
          <option value="">Chọn khung giờ</option>
          {KHUNG_GIO.map((k) => (
            <option key={k} value={k}>
              {NHAN_KHUNG_GIO[k]}
            </option>
          ))}
        </select>
      </O>
      <O id="dt-hinhThuc" nhan="Hình thức gặp" batBuoc loi={loi("hinhThuc")}>
        <select {...o("hinhThuc")}>
          <option value="">Chọn hình thức</option>
          {HINH_THUC.map((k) => (
            <option key={k} value={k}>
              {NHAN_HINH_THUC[k]}
            </option>
          ))}
        </select>
      </O>
      <O id="dt-huongDongHanh" nhan="Anh chị quan tâm đồng hành theo hướng nào?" loi={loi("huongDongHanh")}>
        <select {...o("huongDongHanh")}>
          <option value="">Không chọn</option>
          {HUONG_DONG_HANH.map((k) => (
            <option key={k} value={k}>
              {NHAN_HUONG_DONG_HANH[k]}
            </option>
          ))}
        </select>
      </O>
      <O id="dt-noiDung" nhan="Anh chị muốn trao đổi điều gì?" loi={loi("noiDung")} rong>
        <textarea {...o("noiDung")} rows={4} maxLength={1000} />
      </O>
      <O id="dt-ngonNgu" nhan="Ngôn ngữ nhận thư" batBuoc loi={loi("ngonNgu")}>
        <select {...o("ngonNgu")}>
          <option value="vi">Tiếng Việt</option>
          <option value="en">English</option>
        </select>
      </O>
      <div className="dt-o dt-o--rong">
        <label className="dt-dong-y pub-t-small">
          <input type="checkbox" {...register("dongY")} aria-invalid={errors.dongY ? true : undefined} />
          <span>Tôi đồng ý cho Sata Robo dùng thông tin này để liên hệ về cơ hội đầu tư.</span>
        </label>
        <a className="pub-t-caption" href={legalHref("chinh-sach-bao-mat")} target="_blank" rel="noopener noreferrer">
          Xem chính sách bảo mật
        </a>
        {errors.dongY ? (
          <p className="dt-loi pub-t-caption" role="alert">
            {errors.dongY.message}
          </p>
        ) : null}
      </div>
      {loiGui ? (
        <p className="dt-loi dt-o--rong pub-t-small" role="alert">
          {loiGui}
        </p>
      ) : null}
      <div className="dt-o--rong">
        <button type="submit" className="pub-nut pub-nut--chinh pub-nut--lon" disabled={isSubmitting}>
          <span>{isSubmitting ? "Đang gửi..." : "Gửi đăng ký"}</span>
        </button>
      </div>
    </form>
  );
}

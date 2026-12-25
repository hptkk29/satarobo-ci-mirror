"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { xinCapTaiKhoanGiaDinhAction } from "@/app/(public)/goc-gia-dinh/xac-nhan-tai-khoan/_actions/actions";
import { guiYeuCauTaoTaiKhoan } from "@/lib/parents/gui-yeu-cau-tao-tai-khoan";
import { DUONG_DANG_NHAP, DUONG_QUEN_MAT_KHAU, TB_DA_NHAN_YEU_CAU } from "@/lib/parents/cap-tai-khoan-thong-bao";
import { GIA_DINH_TK_DONG_Y, GIA_DINH_TK_PHIEN_BAN, GIA_DINH_TK_TIEU_DE } from "@/lib/legal/gia-dinh-tai-khoan-content";

/** Giây chờ trước khi cho «Gửi lại» — khớp cooldown 60 s theo cặp (SĐT, email) ở máy chủ; chỉ để người dùng đỡ bấm vô ích, KHÔNG phải cổng bảo mật. */
export const GIAY_CHO_GUI_LAI = 60;

type Buoc = { k: "nhap"; loi: string | null } | { k: "da-nhan" };

/**
 * FA2 W1 — form «Tạo tài khoản gia đình» (một form: SĐT, email, tick đồng ý riêng, ô bẫy).
 * Công khai ⇒ phản hồi của máy chủ ĐỒNG NHẤT cho mọi nhánh phụ thuộc đích; form KHÔNG đoán và KHÔNG nói «đã có tài khoản» / «đã gửi» thật.
 * SĐT/email chỉ sống trong state này (không URL, không storage). Khoá chống bấm đúp bằng `ref` (đồng bộ, không chờ render).
 */
export function FormTaoTaiKhoanGiaDinh() {
  const id = useId();
  const khoa = useRef(false);
  const [sdt, setSdt] = useState("");
  const [email, setEmail] = useState("");
  const [dongY, setDongY] = useState(false);
  const [bay, setBay] = useState("");
  const [buoc, setBuoc] = useState<Buoc>({ k: "nhap", loi: null });
  const [dangGui, setDangGui] = useState(false);
  const [conLai, setConLai] = useState(0);

  useEffect(() => {
    if (conLai <= 0) return;
    const t = setTimeout(() => setConLai((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [conLai]);

  async function guiDi(e?: FormEvent) {
    e?.preventDefault();
    setDangGui(true);
    const kq = await guiYeuCauTaoTaiKhoan({ sdt, email, dongY, bay, khoa, goi: xinCapTaiKhoanGiaDinhAction });
    if (!kq) return; // đang có lượt gửi khác chạy (bấm đúp) — bỏ qua; lượt đầu sẽ tự nhả `dangGui`
    setDangGui(false);
    if (kq.k === "da-nhan") {
      setBuoc({ k: "da-nhan" });
      setConLai(GIAY_CHO_GUI_LAI);
    } else {
      setBuoc({ k: "nhap", loi: kq.loi });
    }
  }

  const goiY = (
    <p className="text-sm text-muted-foreground">
      Đã có tài khoản? <Link className="underline" href={DUONG_DANG_NHAP}>Đăng nhập</Link> · <Link className="underline" href={DUONG_QUEN_MAT_KHAU}>Quên mật khẩu</Link>
    </p>
  );

  if (buoc.k === "da-nhan") {
    return (
      <div role="status" data-testid="tao-tk-da-nhan" className="space-y-4">
        <h2 className="text-xl font-semibold">Đã tiếp nhận yêu cầu</h2>
        <p className="break-words">{TB_DA_NHAN_YEU_CAU}</p>
        <Button type="button" variant="outline" disabled={conLai > 0} onClick={() => setBuoc({ k: "nhap", loi: null })} className="min-h-11">
          {conLai > 0 ? `Gửi lại sau ${conLai} giây` : "Gửi lại yêu cầu"}
        </Button>
        {goiY}
      </div>
    );
  }

  return (
    <form onSubmit={guiDi} noValidate className="space-y-4" data-testid="tao-tk-form" aria-busy={dangGui}>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-sdt`}>Số điện thoại (là tên đăng nhập)</Label>
        <Input id={`${id}-sdt`} name="sdt" type="tel" inputMode="tel" autoComplete="tel" required maxLength={20} value={sdt} onChange={(e) => setSdt(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-email`}>Email nhận thư xác nhận</Label>
        <Input id={`${id}-email`} name="email" type="email" inputMode="email" autoComplete="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      {/* Ô bẫy: ẩn khỏi người dùng, bàn phím và trình đọc màn hình. Có giá trị ⇒ máy chủ trả lời chung và không làm gì. */}
      <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
        <label htmlFor={`${id}-bay`}>Để trống</label>
        <input id={`${id}-bay`} name="website" type="text" tabIndex={-1} autoComplete="off" value={bay} onChange={(e) => setBay(e.target.value)} />
      </div>
      <fieldset className="space-y-2 rounded-md border p-3">
        <legend className="px-1 text-sm font-medium">{GIA_DINH_TK_TIEU_DE}</legend>
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          {GIA_DINH_TK_DONG_Y.map((d) => (
            <li key={d} className="break-words">{d}</li>
          ))}
        </ul>
        <div className="flex items-start gap-3 pt-1">
          <input id={`${id}-dongy`} name="dongY" type="checkbox" className="mt-1 size-5 shrink-0" checked={dongY} onChange={(e) => setDongY(e.target.checked)} />
          <Label htmlFor={`${id}-dongy`} className="leading-snug">Tôi đồng ý tạo tài khoản gia đình (văn bản phiên bản {GIA_DINH_TK_PHIEN_BAN})</Label>
        </div>
      </fieldset>
      {buoc.loi ? (
        <p role="alert" className="text-sm text-destructive break-words" data-testid="tao-tk-loi">
          {buoc.loi}
        </p>
      ) : null}
      <Button type="submit" disabled={dangGui} className="min-h-11 w-full sm:w-auto">
        {dangGui ? "Đang xử lý…" : "Gửi email xác nhận"}
      </Button>
      {goiY}
    </form>
  );
}

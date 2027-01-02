"use client";

/**
 * Popup «Đăng ký học thử» / «Đăng ký lắp thử» / «Đã nhận đăng ký» (Figma 163:5501: Popup ×3 Desktop + ×3 Mobile bottom sheet).
 *
 * KHÔNG có nút riêng: bắt click (uỷ quyền ở `document`) trên
 *  - `a[href^="/lien-he?free-trial"]` ⇒ mở «Đăng ký học thử»;
 *  - `[data-pub3-lap-thu]` (giá trị = tên mô hình, kèm `data-pub3-bo` = tên bộ) ⇒ mở «Đăng ký lắp thử».
 * Liên kết VẪN là `<a href="/lien-he?free-trial=true">` bình thường: không JS / Ctrl-click / chuột giữa ⇒ đi tới trang liên hệ như cũ, và selector OD-06 sẵn có
 * (`html[data-ggd-an-loi-moi] .page a[href^="/lien-he?free-trial"]`) vẫn ẩn lời mời khi có cảnh báo sức khoẻ. Popup không tự bật, không có `.fab` / `.mbar`.
 * Form là `FormHocThu` (giao diện V3 của đúng luồng lead V2: payload, `/api/leads`, ô đồng ý chính sách giữ nguyên), biến thể nguồn `popup`.
 */
import { Check, X } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { FormHocThu } from "./form-hoc-thu";
import { HopThoai } from "./hop-thoai-chung";

export type PopupDangKyProps = {
  hocThu: { tieuDe: string; moTa: string };
  lapThu: { tieuDe: string; /** `{moHinh}` và `{bo}` được thay bằng mô hình / bộ khách chọn. */ moTaMau: string };
  thanhCong: { tieuDe: string; moTa: string; nhanDong: string };
  nhanGui: string;
};

type Che = { loai: "hoc-thu" } | { loai: "lap-thu"; moHinh: string; bo: string };

export function PopupDangKy({ hocThu, lapThu, thanhCong, nhanGui }: PopupDangKyProps) {
  const [che, setChe] = useState<Che | null>(null);
  const [xong, setXong] = useState(false);
  const idTieuDe = useId();

  useEffect(() => {
    const bam = (e: MouseEvent) => {
      // Ctrl / Cmd / Shift / chuột giữa: để trình duyệt mở tab mới như thường.
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const dich = e.target instanceof Element ? e.target : null;
      if (!dich || dich.closest(".pub-ht")) return;
      const lap = dich.closest<HTMLElement>("[data-pub3-lap-thu]");
      const moi = dich.closest<HTMLAnchorElement>('a[href^="/lien-he?free-trial"]');
      if (!lap && !moi) return;
      // Chặn TRƯỚC `next/link` (nó tự preventDefault + điều hướng mềm ở pha bubble): bắt ở pha CAPTURE rồi dừng lan truyền.
      e.preventDefault();
      e.stopPropagation();
      setXong(false);
      setChe(lap ? { loai: "lap-thu", moHinh: lap.dataset.pub3LapThu ?? "", bo: lap.dataset.pub3Bo ?? "" } : { loai: "hoc-thu" });
    };
    document.addEventListener("click", bam, true);
    return () => document.removeEventListener("click", bam, true);
  }, []);

  const dong = () => setChe(null);
  const lap = che?.loai === "lap-thu" ? che : null;
  const tieuDe = xong ? thanhCong.tieuDe : lap ? lapThu.tieuDe : hocThu.tieuDe;
  const moTa = lap ? lapThu.moTaMau.replace("{moHinh}", lap.moHinh).replace("{bo}", lap.bo) : hocThu.moTa;

  return (
    <HopThoai mo={che !== null} onDong={dong} nhan={tieuDe} idTieuDe={idTieuDe} manHinh={xong ? "xong" : "form"}>
      <span className="pub-ht-tay-nam" aria-hidden="true" />
      {xong ? (
        <div className="pub-ht-thanh-cong">
          <span className="pub-ht-tich" aria-hidden="true">
            <Check size={28} />
          </span>
          <h2 id={idTieuDe} className="pub-ht-tieu-de pub-t-h1">
            {thanhCong.tieuDe}
          </h2>
          <p className="pub-ht-mo-ta pub-t-body" role="status">
            {thanhCong.moTa}
          </p>
          <button type="button" className="pub-nut pub-nut--phu" onClick={dong} data-vao-dau="">
            <span>{thanhCong.nhanDong}</span>
          </button>
        </div>
      ) : (
        <div className="pub-ht-than">
          <div className="pub-ht-dau">
            <h2 id={idTieuDe} className="pub-ht-tieu-de pub-t-h1">
              {tieuDe}
            </h2>
            <button type="button" className="pub-ht-dong" aria-label="Đóng" onClick={dong}>
              <X size={24} aria-hidden="true" />
            </button>
          </div>
          <p className="pub-ht-mo-ta pub-t-body">{moTa}</p>
          <FormHocThu bien="popup" formId="pph" nhanGui={nhanGui} quanTam={lap ? `Lắp thử: ${lap.moHinh} (${lap.bo})` : undefined} onSuccess={() => setXong(true)} />
        </div>
      )}
    </HopThoai>
  );
}

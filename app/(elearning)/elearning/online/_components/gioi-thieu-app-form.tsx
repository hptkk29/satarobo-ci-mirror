"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { gioiThieuKhoaAction } from "../_actions";
import { GOI_Y_O, NHAN_O, NUT_CHINH, O_NHAP, O_NHAP_VAN_BAN } from "../../_components/ui/dieu-khien";
import { TOI_DA_DONG_GIOI_THIEU, TOI_DA_KY_TU_DONG_GIOI_THIEU } from "@/lib/elearning-online/khoa-hoc";

const tachDong = (s: string): string[] =>
  s
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);

/**
 * Giới thiệu khoá HIỆN TRÊN ỨNG DỤNG: «Kết quả đầu ra», «Chuẩn bị học», trailer. Mỗi dòng của ô là một mục.
 * Server là nơi kiểm cuối (quyền `onl:course:manage`, giới hạn dòng, vùng khoá video, không dùng video bài trả phí làm trailer).
 */
export function GioiThieuAppForm({ courseId, ketQuaDauRa, canChuanBi, trailerKey }: { courseId: string; ketQuaDauRa: string[]; canChuanBi: string[]; trailerKey: string | null }) {
  const router = useRouter();
  const [dangChay, chuyen] = useTransition();
  const [loi, setLoi] = useState<string | null>(null);
  const [ketQua, setKetQua] = useState(ketQuaDauRa.join("\n"));
  const [chuanBi, setChuanBi] = useState(canChuanBi.join("\n"));
  const [trailer, setTrailer] = useState(trailerKey ?? "");

  const gui = (e: React.FormEvent) => {
    e.preventDefault();
    setLoi(null);
    chuyen(async () => {
      const r = await gioiThieuKhoaAction({ courseId, ketQuaDauRa: tachDong(ketQua), canChuanBi: tachDong(chuanBi), trailerKey: trailer.trim() || null });
      if (!r.ok) return void setLoi(r.error.message);
      toast.success("Đã lưu giới thiệu khoá");
      router.refresh();
    });
  };

  const gioiHan = `Mỗi dòng là một mục. Tối đa ${TOI_DA_DONG_GIOI_THIEU} mục, mỗi mục ${TOI_DA_KY_TU_DONG_GIOI_THIEU} ký tự. Để trống thì ứng dụng ẩn mục này.`;

  return (
    <form onSubmit={gui} className="flex flex-col gap-4" noValidate>
      {loi ? (
        <p role="alert" className="rounded-lg border border-state-danger/40 bg-state-danger-soft px-3 py-2 text-sm text-state-danger-ink">
          {loi}
        </p>
      ) : null}
      <div>
        <label className={NHAN_O} htmlFor="gt-ketqua">Kết quả đầu ra</label>
        <textarea id="gt-ketqua" className={O_NHAP_VAN_BAN} value={ketQua} onChange={(e) => setKetQua(e.target.value)} rows={5} />
        <p className={GOI_Y_O}>{gioiHan}</p>
      </div>
      <div>
        <label className={NHAN_O} htmlFor="gt-chuanbi">Chuẩn bị học</label>
        <textarea id="gt-chuanbi" className={O_NHAP_VAN_BAN} value={chuanBi} onChange={(e) => setChuanBi(e.target.value)} rows={4} />
        <p className={GOI_Y_O}>{gioiHan}</p>
      </div>
      <div>
        <label className={NHAN_O} htmlFor="gt-trailer">Khoá video trailer</label>
        <input id="gt-trailer" className={O_NHAP} value={trailer} onChange={(e) => setTrailer(e.target.value)} placeholder="online/video/<khoá>/<bài>/<mã>.mp4" maxLength={300} />
        <p className={GOI_Y_O}>Khoá của video đã có trong kho video (không phải đường dẫn web). Phụ huynh đã đăng nhập xem được dù chưa mua, nên không dùng video của bài trả phí. Để trống: không có trailer.</p>
      </div>
      <div>
        <button type="submit" className={NUT_CHINH} disabled={dangChay}>
          {dangChay ? "Đang lưu…" : "Lưu giới thiệu"}
        </button>
      </div>
    </form>
  );
}

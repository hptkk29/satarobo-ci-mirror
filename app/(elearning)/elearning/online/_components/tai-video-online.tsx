"use client";

import { useRef, useState } from "react";
import { Upload, X } from "lucide-react";
import { toast } from "sonner";
import { GOI_Y_O, NUT_PHU } from "../../_components/ui/dieu-khien";
import {
  CHAP_NHAN_VIDEO_ONLINE,
  VIDEO_ONLINE_CANH_DAI,
  VIDEO_ONLINE_CANH_NGAN,
  VIDEO_ONLINE_TOI_DA_BYTE,
  VIDEO_ONLINE_TOI_DA_GIAY,
  kiemTepVideoOnline,
} from "@/lib/elearning-online/video-tai-len";

/**
 * NÚT «TẢI VIDEO LÊN» cho bài VIDEO của khoá Online (Owner 13/12/2026).
 *
 * Chuỗi: mở lượt tải nhiều phần → PUT TUẦN TỰ từng phần thẳng lên R2 → hoàn tất → máy chủ đọc lại tệp (cỡ, thời lượng, khung, codec THẬT) →
 * trả khoá. Thành phần này CHỈ điền khoá (và thời lượng) vào form; người soạn bấm «Lưu bài» như cũ ⇒ lưu đi qua `suaBaiAction` (audit, kiểm vùng).
 *
 * Nút HUỶ bắt buộc: bỏ lượt tải giữa chừng mà không gọi `huy` để lại các phần đã tải trên R2 (tính tiền lưu trữ) — và KHÔNG có cron nào dọn
 * vùng `online/video/` (cron đêm `donTaiDo` chỉ dọn tiền tố `elearning/`). Lỗi giữa chừng cũng tự gọi `huy`.
 * Tiến độ đếm theo SỐ PHẦN (8 MB/phần), không theo byte.
 */

type KetQuaXacMinh = { khoa: string; durationSec: number | null };

const MB = 1024 * 1024;

function docSieuDuLieu(f: File): Promise<{ giay: number | null; rong: number | null; cao: number | null }> {
  return new Promise((ok) => {
    const v = document.createElement("video");
    v.preload = "metadata";
    v.muted = true;
    const url = URL.createObjectURL(f);
    const xong = (kq: { giay: number | null; rong: number | null; cao: number | null }) => {
      URL.revokeObjectURL(url);
      ok(kq);
    };
    v.onloadedmetadata = () => xong({ giay: Number.isFinite(v.duration) ? v.duration : null, rong: v.videoWidth || null, cao: v.videoHeight || null });
    // Trình duyệt không đọc được (vd MOV HEVC trên Chrome) ⇒ không chặn sớm; máy chủ vẫn kiểm sau khi tải.
    v.onerror = () => xong({ giay: null, rong: null, cao: null });
    v.src = url;
  });
}

export function TaiVideoOnline({ lessonId, disabled = false, onXong }: { lessonId: string; disabled?: boolean; onXong: (kq: KetQuaXacMinh) => void }) {
  const input = useRef<HTMLInputElement | null>(null);
  const luotRef = useRef<{ khoa: string; uploadId: string; ctrl: AbortController } | null>(null);
  const [buoc, setBuoc] = useState<"" | "doc" | "gui" | "xac-minh">("");
  const [xong, setXong] = useState(0);
  const [tong, setTong] = useState(0);
  const [tenTep, setTenTep] = useState("");

  const goi = async (than: Record<string, unknown>) => {
    const r = await fetch("/api/elearning/online/video", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lessonId, ...than }) });
    const j = (await r.json().catch(() => null)) as { ok: true; data: Record<string, unknown> } | { ok: false; error: { message: string } } | null;
    if (!j) throw new Error("Máy chủ không phản hồi — thử lại");
    if (!j.ok) throw new Error(j.error.message);
    return j.data;
  };

  const datLai = () => {
    luotRef.current = null;
    setBuoc("");
    setXong(0);
    setTong(0);
    setTenTep("");
  };

  const huy = async () => {
    const luot = luotRef.current;
    if (!luot) return;
    luot.ctrl.abort();
    try {
      await goi({ buoc: "huy", khoa: luot.khoa, uploadId: luot.uploadId });
      toast.success("Đã huỷ lượt tải");
    } catch {
      // Không có cron dọn vùng `online/video/` (cron đêm chỉ dọn `elearning/`) ⇒ không hứa "sẽ tự dọn".
      toast.message("Đã dừng tải, nhưng kho chưa xác nhận huỷ — phần đã tải có thể còn trên kho");
    }
    datLai();
  };

  const tai = async (f: File) => {
    setTenTep(f.name);
    setBuoc("doc");
    const tam = await docSieuDuLieu(f);
    // Chặn SỚM ở client (cùng hàm máy chủ dùng): đỡ tải 1 GB rồi mới biết sai.
    const kt = kiemTepVideoOnline({ filename: f.name, mime: f.type, sizeBytes: f.size, durationSec: tam.giay, rong: tam.rong, cao: tam.cao });
    if (!kt.ok) {
      toast.error(kt.thongBao);
      datLai();
      return;
    }
    const ctrl = new AbortController();
    try {
      setBuoc("gui");
      const mo = (await goi({ buoc: "tao", filename: f.name, mime: f.type, sizeBytes: f.size, durationSec: tam.giay, rong: tam.rong, cao: tam.cao })) as {
        khoa: string;
        uploadId: string;
        soPhan: number;
        partSize: number;
      };
      luotRef.current = { khoa: mo.khoa, uploadId: mo.uploadId, ctrl };
      setTong(mo.soPhan);
      const ky = (await goi({ buoc: "ky-phan", khoa: mo.khoa, uploadId: mo.uploadId, soPhan: mo.soPhan })) as { links: { partNumber: number; url: string }[] };

      // TUẦN TỰ: mạng văn phòng dùng chung, mở hàng chục kết nối cùng lúc làm chậm cả phòng.
      const parts: { partNumber: number; etag: string }[] = [];
      for (const l of ky.links) {
        const tu = (l.partNumber - 1) * mo.partSize;
        const res = await fetch(l.url, { method: "PUT", body: f.slice(tu, Math.min(tu + mo.partSize, f.size)), signal: ctrl.signal });
        if (!res.ok) throw new Error(`Tải phần ${l.partNumber} thất bại — kiểm tra mạng rồi thử lại`);
        const etag = res.headers.get("etag");
        if (!etag) throw new Error(`Phần ${l.partNumber} không nhận được mã xác nhận từ kho`);
        parts.push({ partNumber: l.partNumber, etag });
        setXong(l.partNumber);
      }
      await goi({ buoc: "hoan-tat", khoa: mo.khoa, uploadId: mo.uploadId, parts });
      luotRef.current = null;

      setBuoc("xac-minh");
      const xm = (await goi({ buoc: "xac-minh", khoa: mo.khoa })) as { khoa: string; durationSec: number | null };
      // WebM: máy chủ không đọc được thời lượng ⇒ dùng số trình duyệt đọc (nếu có).
      onXong({ khoa: xm.khoa, durationSec: xm.durationSec ?? tam.giay });
      toast.success("Đã tải video lên — bấm «Lưu bài» để gắn vào bài");
      datLai();
    } catch (e) {
      if (ctrl.signal.aborted) return; // người soạn bấm Huỷ: `huy` đã dọn và báo
      const luot = luotRef.current;
      if (luot) await goi({ buoc: "huy", khoa: luot.khoa, uploadId: luot.uploadId }).catch(() => undefined);
      toast.error(e instanceof Error ? e.message : "Tải video thất bại");
      datLai();
    }
  };

  const dangChay = buoc !== "";
  const nhan =
    buoc === "doc" ? "Đang đọc tệp…" : buoc === "gui" ? (tong > 0 ? `Đang tải ${xong}/${tong} phần` : "Đang mở lượt tải…") : buoc === "xac-minh" ? "Đang kiểm tra video…" : "";

  return (
    <div className="grid gap-2">
      <input
        ref={input}
        type="file"
        accept={CHAP_NHAN_VIDEO_ONLINE}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (input.current) input.current.value = "";
          if (f) void tai(f);
        }}
      />
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={NUT_PHU} disabled={disabled || dangChay} onClick={() => input.current?.click()}>
          <Upload className="size-4" aria-hidden />
          Tải video lên
        </button>
        {buoc === "gui" && luotRef.current ? (
          <button type="button" className={NUT_PHU} onClick={() => void huy()}>
            <X className="size-4" aria-hidden />
            Huỷ
          </button>
        ) : null}
      </div>
      {dangChay ? (
        <div role="status" aria-live="polite" className="grid gap-1 text-sm">
          <span className="truncate">
            {tenTep} — {nhan}
          </span>
          {buoc === "gui" && tong > 0 ? <progress className="h-2 w-full" max={tong} value={xong} aria-label="Tiến độ tải video" /> : null}
        </div>
      ) : null}
      <p className={GOI_Y_O}>
        MP4, MOV hoặc WebM · tối đa {VIDEO_ONLINE_TOI_DA_BYTE / MB / 1024} GB · {VIDEO_ONLINE_TOI_DA_GIAY / 60} phút · khung ≤ {VIDEO_ONLINE_CANH_DAI}×{VIDEO_ONLINE_CANH_NGAN}. MP4/MOV cần
        mã hoá H.264. Video lưu ở kho riêng (không công khai).
      </p>
    </div>
  );
}

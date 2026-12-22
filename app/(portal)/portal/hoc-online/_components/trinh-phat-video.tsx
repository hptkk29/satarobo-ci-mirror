"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ghiTienDoVideoAction } from "../actions";
import { buocXaNhat, phanTramDaPhat } from "./dem-da-phat";
import { hoiRouteVideo, quyetDinhLoiVideo } from "./loi-video";

/**
 * Trình phát video bài học Online (Owner 13/12/2026). `src` là route của hệ thống (`/api/portal/hoc-online/video`), KHÔNG phải URL kho: route hỏi lại cổng rồi
 * chuyển hướng sang URL ký ngắn hạn. URL ký hết hạn giữa chừng ⇒ thẻ `<video>` báo lỗi ⇒ xin lại route và quay về đúng giây đang xem.
 *
 * Tiến độ: chỉ đếm vị trí xa nhất tới được bằng PHÁT LIÊN TỤC (`buocXaNhat` — tua tới không tính); báo máy chủ mỗi 15 giây khi đang phát, và khi tạm dừng /
 * kết thúc. Máy chủ kẹp % theo thời gian thật (phiên xem) — giao diện chỉ tin con số máy chủ trả.
 *
 * Bài vừa đạt ngưỡng hoàn thành: KHÔNG làm mới trang ngay — khoá bật «không cho xem lại bài đã qua» sẽ chặn trang và gỡ trình phát khi con còn đang xem
 * đoạn cuối. Chỉ làm mới khi video KẾT THÚC.
 */
const BUOC_BAO_GIAY = 15;
const SO_LAN_NAP_LAI_TOI_DA = 5;

type Props = { courseId: string; lessonStableId: string; phienXem: string; daXong: boolean; phanTramDaGhi: number };

export function TrinhPhatVideo({ courseId, lessonStableId, phienXem, daXong, phanTramDaGhi }: Props) {
  const router = useRouter();
  const goc = `/api/portal/hoc-online/video?c=${encodeURIComponent(courseId)}&b=${encodeURIComponent(lessonStableId)}`;
  const [src, setSrc] = useState(goc);
  const [loi, setLoi] = useState<string | null>(null);
  const [xong, setXong] = useState(daXong);
  const [thongBao, setThongBao] = useState<string | null>(null);
  const ref = useRef<HTMLVideoElement>(null);
  const xaNhat = useRef<number | null>(null); // null = chưa biết thời lượng ⇒ chưa khởi tạo từ % đã ghi
  const daBao = useRef(phanTramDaGhi);
  const lanBaoCuoi = useRef(0);
  const dangGui = useRef(false);
  const dungGhi = useRef(daXong); // bài đã xong ⇒ không báo nữa
  const vuaXong = useRef(false);
  const soLanLoi = useRef(0);
  const viTriKhoiPhuc = useRef<{ giay: number; phat: boolean } | null>(null);
  const dangXetLoi = useRef(false);

  const bao = useCallback(async () => {
    const v = ref.current;
    if (!v || dungGhi.current || dangGui.current || xaNhat.current === null) return;
    const pt = phanTramDaPhat(xaNhat.current, v.duration);
    if (pt === null || pt <= daBao.current) return;
    dangGui.current = true;
    try {
      const r = await ghiTienDoVideoAction({ courseId, lessonStableId, percent: pt, phienXem });
      if (r.ok) {
        // Lấy số MÁY CHỦ đã ghi (có thể bị kẹp thấp hơn `pt`) ⇒ lần sau còn gửi lại phần bị kẹp.
        daBao.current = r.phanTramDaGhi;
        if (r.daXong) {
          dungGhi.current = true;
          vuaXong.current = r.vuaHoanThanhBai;
          setXong(true);
          setThongBao("Con đã hoàn thành bài này.");
        }
      } else {
        if (r.loai === "phien-cu" || r.loai === "chan") dungGhi.current = true;
        setThongBao(r.thongBao);
      }
    } catch {
      /* mạng chập chờn: lần báo sau gửi lại (`daBao` chưa tăng) */
    } finally {
      dangGui.current = false;
    }
  }, [courseId, lessonStableId, phienXem]);

  const capNhat = () => {
    const v = ref.current;
    if (!v || xaNhat.current === null) return;
    xaNhat.current = buocXaNhat(xaNhat.current, v.currentTime, v.seeking);
    if (!v.paused && Math.abs(v.currentTime - lanBaoCuoi.current) >= BUOC_BAO_GIAY) {
      lanBaoCuoi.current = v.currentTime;
      void bao();
    }
  };

  const khiLoi = async () => {
    const v = ref.current;
    if (!v || dangXetLoi.current) return;
    dangXetLoi.current = true;
    try {
      // 16/12/2026 — hỏi lại route TRƯỚC khi thử lại: kho chưa sẵn sàng (503) / hết quyền (404) thì dừng ngay với câu đúng nguyên nhân,
      // chỉ URL ký hết hạn (route vẫn chuyển hướng) mới xin lại. Trước đây mọi lỗi đều "kiểm tra mạng" và thử lại tới trần.
      const route = await hoiRouteVideo(`${goc}&n=${Date.now()}`);
      const qd = quyetDinhLoiVideo({ route, online: typeof navigator === "undefined" || navigator.onLine, soLanDaThu: soLanLoi.current, toiDa: SO_LAN_NAP_LAI_TOI_DA });
      if (!qd.thuLai) {
        setLoi(qd.thongBao);
        return;
      }
      soLanLoi.current += 1;
      // URL ký đã hết hạn: xin lại route — route hỏi lại cổng và cấp URL mới — rồi quay về đúng giây đang xem.
      viTriKhoiPhuc.current = { giay: v.currentTime, phat: !v.paused };
      setSrc(`${goc}&n=${Date.now()}`);
    } finally {
      dangXetLoi.current = false;
    }
  };

  const khiCoMetadata = () => {
    const v = ref.current;
    if (!v) return;
    if (xaNhat.current === null && Number.isFinite(v.duration) && v.duration > 0) {
      // Lần đầu: tiếp tục từ phần đã ghi — không bắt con xem lại từ đầu, và phát tiếp từ đây được cộng.
      xaNhat.current = (Math.min(100, Math.max(0, phanTramDaGhi)) / 100) * v.duration;
      if (!daXong && xaNhat.current > 0 && xaNhat.current < v.duration - 5) v.currentTime = xaNhat.current;
    }
    const k = viTriKhoiPhuc.current;
    if (k) {
      viTriKhoiPhuc.current = null;
      if (k.giay > 0) v.currentTime = k.giay;
      if (k.phat) void v.play().catch(() => undefined);
    }
  };

  const khiKetThuc = async () => {
    await bao();
    if (vuaXong.current) {
      vuaXong.current = false;
      router.refresh();
    }
  };

  return (
    <div className="flex flex-col gap-2" data-testid="bai-video">
      <video
        ref={ref}
        src={src}
        controls
        playsInline
        preload="metadata"
        controlsList="nodownload noplaybackrate"
        disablePictureInPicture
        onContextMenu={(e) => e.preventDefault()}
        onTimeUpdate={capNhat}
        onPlaying={() => {
          soLanLoi.current = 0;
        }}
        onPause={() => void bao()}
        onEnded={() => void khiKetThuc()}
        onError={() => void khiLoi()}
        onLoadedMetadata={khiCoMetadata}
        className="aspect-video w-full rounded-2xl bg-black"
      >
        Trình duyệt này không phát được video.
      </video>
      {loi ? (
        <p role="alert" className="m-0 text-[13px] font-semibold text-[var(--sr-danger,#b91c1c)]">
          {loi}
        </p>
      ) : null}
      {xong ? (
        <p role="status" className="m-0 text-[14px] font-semibold text-[var(--sr-success,#15803d)]" data-testid="bai-da-xong">
          {thongBao ?? "Con đã hoàn thành bài này."}
        </p>
      ) : thongBao ? (
        <p role="status" className="m-0 text-[13px] text-[var(--sr-ink-muted)]">
          {thongBao}
        </p>
      ) : (
        <p className="m-0 text-[13px] text-[var(--sr-ink-muted)]">Tiến độ được ghi khi con xem video; tua nhanh không được tính.</p>
      )}
    </div>
  );
}

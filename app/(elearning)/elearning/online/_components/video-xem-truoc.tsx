"use client";

import { useRef, useState } from "react";

/**
 * Trình phát XEM TRƯỚC cho nhân viên (Owner 22/12/2026). `src` là route hệ thống (`/api/elearning/online/video/xem-truoc`) — route kiểm quyền rồi chuyển
 * hướng sang URL ký ngắn hạn của kho riêng. KHÔNG báo tiến độ, KHÔNG phiên xem (khác `TrinhPhatVideo` của học viên).
 * URL ký hết hạn giữa chừng ⇒ thẻ báo lỗi ⇒ xin lại route và quay về đúng giây đang xem (tối đa vài lần, tránh vòng lặp khi lỗi thật).
 */
const SO_LAN_NAP_LAI_TOI_DA = 3;

export function VideoXemTruoc({ courseId, lessonId }: { courseId: string; lessonId: string }) {
  const goc = `/api/elearning/online/video/xem-truoc?c=${encodeURIComponent(courseId)}&l=${encodeURIComponent(lessonId)}`;
  const ref = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState(goc);
  const [lanNap, setLanNap] = useState(0);
  const [hong, setHong] = useState(false);
  const giayCho = useRef(0);

  const khiLoi = () => {
    if (lanNap >= SO_LAN_NAP_LAI_TOI_DA) return setHong(true);
    giayCho.current = ref.current?.currentTime ?? 0;
    setLanNap((n) => n + 1);
    setSrc(`${goc}&n=${lanNap + 1}`);
  };

  if (hong) {
    return (
      <div role="alert" className="rounded-xl border border-dashed border-border px-5 py-6 text-sm" data-testid="xem-truoc-video-loi">
        <p className="font-semibold">Không phát được video này.</p>
        <p className="mt-1 text-muted-foreground">Tệp có thể hỏng, sai định dạng hoặc kho video chưa sẵn sàng. Tải lại trang; nếu vẫn lỗi, tải lại video ở tab Chương &amp; bài.</p>
      </div>
    );
  }
  return (
    <video
      ref={ref}
      key={src}
      src={src}
      controls
      preload="metadata"
      playsInline
      className="aspect-video w-full rounded-xl bg-black"
      data-testid="xem-truoc-video"
      onLoadedMetadata={() => {
        if (giayCho.current > 0 && ref.current) ref.current.currentTime = giayCho.current;
      }}
      onError={khiLoi}
    />
  );
}

"use client";

// Danh sách thông báo khu học tập theo Figma 310:3548 (Tất cả) / 310:3915 (Chưa đọc).
//
// Cố ý KHÔNG dùng `components/notifications/notifications-page.tsx` (dùng chung admin + site GV, có cột lọc nhóm / thời gian / tìm
// kiếm mà thiết kế khu học tập không có). Hành vi GIỮ NGUYÊN so với bản dùng chung: mở mục ⇒ đánh dấu đã đọc (hoàn nguyên khi ghi hỏng,
// vì badge chuông đọc từ /summary), «đọc hết» gửi đúng bộ lọc đang áp, «Tải thêm» theo cursor. Liên kết `?group=&range=&q=` cũ vẫn được
// trang máy chủ tôn trọng khi lọc dữ liệu — chỉ là không còn điều khiển trên màn.

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Award, BookOpen, CalendarClock, Check, Clock, Info, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import type { NotificationItem } from "@/lib/notifications/service";
import { bieuTuongThongBao, gomTheoNgay, nhanGio, type LoaiBieuTuong, type MauBieuTuong } from "@/lib/elearning/thong-bao-hien-thi";
import { elearningHref } from "@/lib/elearning/notification-href";
import { NUT_PHU } from "../../_components/ui/dieu-khien";

const ICON: Record<LoaiBieuTuong, React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>> = {
  "dong-ho": Clock,
  sach: BookOpen,
  "dau-tich": Check,
  "tra-ve": RotateCcw,
  "chung-nhan": Award,
  lich: CalendarClock,
  chuong: Info,
};
const MAU: Record<MauBieuTuong, string> = {
  warning: "bg-state-warning-soft text-state-warning-ink",
  primary: "bg-primary-soft text-primary-ink",
  success: "bg-state-success-soft text-state-success-ink",
  info: "bg-state-info-soft text-state-info-ink",
};

export function DanhSachThongBao({
  initialItems,
  initialCursor,
  chiChuaDoc,
}: {
  initialItems: NotificationItem[];
  initialCursor: string | null;
  /** Tab «Chưa đọc» đang mở — chỉ để chọn câu khi danh sách rỗng. */
  chiChuaDoc: boolean;
}) {
  const router = useRouter();
  const sp = useSearchParams();
  const [items, setItems] = useState(initialItems);
  const [cursor, setCursor] = useState(initialCursor);
  const [dangTai, setDangTai] = useState(false);

  // Bộ lọc/tab đổi ⇒ URL đổi ⇒ RSC nạp lại ⇒ prop đổi. Đồng bộ state theo prop, KHÔNG fetch lại ở đây.
  useEffect(() => {
    setItems(initialItems);
    setCursor(initialCursor);
  }, [initialItems, initialCursor]);

  async function taiThem() {
    if (!cursor || dangTai) return;
    setDangTai(true);
    try {
      const qs = new URLSearchParams(sp.toString());
      qs.set("cursor", cursor);
      const res = await fetch(`/api/notifications?${qs}`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { items: NotificationItem[]; nextCursor: string | null };
      setItems((cur) => [...cur, ...data.items]);
      setCursor(data.nextCursor);
    } catch {
      toast.error("Không tải thêm được. Thử lại.");
    } finally {
      setDangTai(false);
    }
  }

  async function moMuc(item: NotificationItem) {
    setItems((cur) => cur.map((i) => (i.id === item.id ? { ...i, readAt: new Date().toISOString() } : i)));
    const res = await fetch("/api/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "read", id: item.id }),
    }).catch(() => null);
    // Hoàn nguyên khi ghi hỏng: nếu không, mục hết nổi bật trong khi badge chuông (đọc từ /summary) vẫn đếm nó.
    if (!res?.ok) {
      setItems((cur) => cur.map((i) => (i.id === item.id ? { ...i, readAt: item.readAt } : i)));
      toast.error("Không đánh dấu được. Thử lại.");
      return;
    }
    const dich = elearningHref(item.href);
    if (dich) router.push(dich);
  }

  const now = new Date();
  const nhom = gomTheoNgay(items, now);

  return (
    <div className="space-y-5">
      {nhom.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-16 text-center">
          <Check aria-hidden className="h-4 w-4 text-muted-foreground" />
          <p className="text-[13px] text-muted-foreground">{chiChuaDoc ? "Hết thông báo chưa đọc" : "Chưa có thông báo nào"}</p>
        </div>
      ) : (
        nhom.map((n) => (
          <section key={n.nhan} aria-label={n.nhan} className="overflow-hidden rounded-xl border border-border bg-card">
            <h2 className="bg-muted px-4 py-2.5 text-xs font-semibold text-muted-foreground">{n.nhan}</h2>
            <ul className="divide-y divide-border">
              {n.muc.map((i) => {
                const b = bieuTuongThongBao(i);
                const Icon = ICON[b.loai];
                const dich = elearningHref(i.href);
                return (
                  <li key={i.id}>
                    <button
                      type="button"
                      onClick={() => void moMuc(i)}
                      data-chua-doc={i.readAt ? undefined : "true"}
                      className={`flex w-full items-start gap-3 px-4 py-3.5 text-left outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
                        i.readAt ? "" : "bg-primary-soft"
                      }`}
                    >
                      <span aria-hidden className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${MAU[b.mau]}`}>
                        <Icon className="h-[18px] w-[18px]" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={`block text-sm text-foreground ${i.readAt ? "font-medium" : "font-semibold"}`}>
                          {i.priority === 1 ? "Khẩn · " : ""}
                          {i.title}
                        </span>
                        <span className="block text-xs text-muted-foreground">{i.body}</span>
                        {!dich && i.href ? <span className="mt-0.5 block text-[11px] italic text-muted-foreground">Xem chi tiết trên trang quản trị</span> : null}
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1.5 text-xs text-muted-foreground">
                        <time dateTime={i.createdAt}>{nhanGio(i.createdAt, now)}</time>
                        {i.readAt ? null : <span role="img" aria-label="Chưa đọc" className="h-1.5 w-1.5 rounded-full bg-primary" />}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
      {cursor ? (
        <div className="text-center">
          <button type="button" onClick={taiThem} disabled={dangTai} className={NUT_PHU}>
            {dangTai ? "Đang tải…" : "Tải thêm"}
          </button>
        </div>
      ) : null}
    </div>
  );
}

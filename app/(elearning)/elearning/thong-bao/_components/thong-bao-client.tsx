"use client";

// Trang Thông báo khu học tập (Figma 310:3548 / 310:3915): đầu trang + nút «Đánh dấu đã đọc hết» + tab + danh sách.
// `elearningHref` là hàm nên nằm trong lớp client này, không truyền từ Server Component được.
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import type { NotificationItem } from "@/lib/notifications/service";
import { NUT_PHU } from "../../_components/ui/dieu-khien";
import { TieuDeTrang } from "../../_components/ui/tieu-de-trang";
import { DanhSachThongBao } from "./danh-sach-thong-bao";

export function ThongBaoClient(props: {
  initialItems: NotificationItem[];
  initialCursor: string | null;
  chiChuaDoc: boolean;
  duoiTieuDe: React.ReactNode;
}) {
  const router = useRouter();
  const sp = useSearchParams();

  async function docHet() {
    // Gửi kèm ĐỦ bộ lọc đang áp trên URL (liên kết cũ vẫn mang group/range/q) — chỉ đọc đúng phần người dùng đang thấy.
    const nhom = sp.get("group");
    const khoang = sp.get("range");
    const q = sp.get("q")?.trim();
    const res = await fetch("/api/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "read-all", ...(nhom ? { group: nhom } : {}), ...(khoang ? { range: khoang } : {}), ...(q ? { q } : {}) }),
    }).catch(() => null);
    if (!res?.ok) {
      toast.error("Không đánh dấu được. Thử lại.");
      return;
    }
    const data = (await res.json().catch(() => null)) as { count?: number } | null;
    toast.success(`Đã đánh dấu đã đọc${data?.count ? ` ${data.count} mục` : ""}`);
    router.refresh();
  }

  return (
    <main className="mx-auto flex w-full max-w-[960px] flex-col gap-5 px-[clamp(16px,4vw,40px)] pb-16 pt-8 max-[720px]:pb-6 max-[720px]:pt-6">
      <p className="text-xs text-muted-foreground">Thông báo</p>
      <TieuDeTrang
        title="Thông báo"
        subtitle="Việc mới về khoá học của bạn"
        actions={
          <button type="button" onClick={() => void docHet()} className={NUT_PHU}>
            Đánh dấu đã đọc hết
          </button>
        }
      />
      {props.duoiTieuDe}
      <DanhSachThongBao initialItems={props.initialItems} initialCursor={props.initialCursor} chiChuaDoc={props.chiChuaDoc} />
    </main>
  );
}

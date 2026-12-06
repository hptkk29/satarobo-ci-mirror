"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SU_KIEN_DA_DOC_THONG_BAO } from "@/lib/portal/su-kien-thong-bao";
import {
  Home,
  CalendarDays,
  BookOpen,
  ClipboardList,
  FileText,
  Award,
  CreditCard,
  User,
  Bell,
  MessageSquarePlus,
  MessageSquare,
  Star,
  ImageIcon,
  MessageCircle,
  GraduationCap,
  ScrollText,
  Coins,
  Gift,
  Sparkles,
  HeartPulse,
  Library,
  MonitorPlay,
  Menu,
  X,
} from "lucide-react";
import { useChatUnread } from "@/components/chat/use-chat-unread";
import { locMucBaiTapBaiThi, locMucSataCoin } from "@/lib/portal/muc-tam-an-thuan";

const ITEMS = [
  { label: "Trang chủ", href: "/portal", icon: Home },
  { label: "Thông báo", href: "/portal/thong-bao", icon: Bell },
  { label: "Lịch học", href: "/portal/lich-hoc", icon: CalendarDays },
  { label: "Bài giảng", href: "/portal/bai-giang", icon: BookOpen },
  // W8 (03/12/2026) — trang tự 404 khi `ELEARNING_ONLINE_ENABLED` tắt, nên mục chỉ hiện theo cờ (`coHocOnline`).
  { label: "Học online", href: "/portal/hoc-online", icon: MonitorPlay, flag: "hoc-online" as const },
  { label: "Bài tập", href: "/portal/bai-tap", icon: ClipboardList },
  { label: "Bài thi", href: "/portal/bai-thi", icon: FileText },
  { label: "Kết quả", href: "/portal/ket-qua", icon: Award },
  { label: "Nhận xét", href: "/portal/nhan-xet", icon: MessageCircle },
  { label: "Tin nhắn", href: "/portal/tin-nhan", icon: MessageSquare },
  { label: "Hình ảnh", href: "/portal/hinh-anh", icon: ImageIcon },
  { label: "Gửi yêu cầu", href: "/portal/yeu-cau", icon: MessageSquarePlus },
  { label: "Học phí", href: "/portal/hoc-phi", icon: CreditCard },
  { label: "Đánh giá", href: "/portal/danh-gia", icon: Star },
  {
    label: "Đánh giá GV",
    href: "/portal/danh-gia-gv",
    icon: Star,
    flag: "eval" as const,
  },
  { label: "Khảo sát", href: "/portal/khao-sat", icon: ClipboardList },
  { label: "Học bạ", href: "/portal/hoc-ba", icon: ScrollText },
  { label: "SataCoin", href: "/portal/satacoin", icon: Coins },
  { label: "Hồ sơ con", href: "/portal/ho-so-con", icon: GraduationCap },
  { label: "Hồ sơ", href: "/portal/ho-so", icon: User },
  { label: "Hướng dẫn", href: "/portal/huong-dan", icon: BookOpen },
  // AFF-P3 — chỉ hiện khi tài khoản là đối tác Affiliate VÀ cờ bật (`coGioiThieu`): trang tự 404 ở mọi trường hợp khác, nên menu mà vẽ ra là link chết.
  { label: "Giới thiệu", href: "/portal/gioi-thieu", icon: Gift, flag: "gioi-thieu" as const },
  // DISC — chỉ khi cờ `DISC_ENABLED` bật (`coDisc`): trang tự 404 khi cờ tắt, nên menu mà vẽ ra là link chết.
  { label: "Kết quả DISC", href: "/portal/disc", icon: Sparkles, flag: "disc" as const },
  // Sức khỏe cả nhà + Tủ sách gia đình (08/11/2026) — gói miễn phí; mỗi trang tự 404 khi cờ của nó tắt, nên mục chỉ hiện theo cờ.
  { label: "Sức khỏe cả nhà", href: "/portal/suc-khoe", icon: HeartPulse, flag: "suc-khoe" as const },
  { label: "Tủ sách gia đình", href: "/portal/tu-sach", icon: Library, flag: "tu-sach" as const },
];

// Sidebar DỌC (commit 2): desktop hiển thị cố định bên trái; mobile thu gọn thành
// nút "Menu" mở/đóng. Mọi mục truy cập được, không scroll ngang.
export function PortalNav({
  userId,
  notifCount = 0,
  msgCount = 0,
  evalV2Enabled = false,
  coGioiThieu,
  coDisc,
  coTuSach,
  coSucKhoe,
  coBaiTap,
  coSataCoin,
  coHocOnline,
}: {
  /** `User.id` — topic realtime `user:{id}` để badge "Tin nhắn" tự nhảy. */
  userId: string;
  notifCount?: number;
  msgCount?: number;
  evalV2Enabled?: boolean;
  /** BẮT BUỘC, không mặc định (luật 11: cờ mặc định `false` mà không ai truyền = mục menu biến mất, không lỗi nào báo). `coGioiThieuChoNguoiDung` ở layout. */
  coGioiThieu: boolean;
  /** BẮT BUỘC, không mặc định (luật 11). `isDiscEnabled()` ở layout. */
  coDisc: boolean;
  /** BẮT BUỘC, không mặc định (luật 11). `isTuSachEnabled()` ∧ PARENT ở layout. */
  coTuSach: boolean;
  /** BẮT BUỘC, không mặc định (luật 11). `isSucKhoeEnabled()` ∧ PARENT ở layout. */
  coSucKhoe: boolean;
  /** BẮT BUỘC, không mặc định (luật 11). `mucBaiTapBaiThiDangHien()` ở layout — «Bài tập & bài thi» tạm ẩn 03/11/2026. */
  coBaiTap: boolean;
  /** BẮT BUỘC (luật 11) — «SataCoin» tạm ẩn 04/11/2026; tính ở layout bằng `mucSataCoinDangHien()`. */
  coSataCoin: boolean;
  /** BẮT BUỘC (luật 11) — «Học online»: `isElearningOnlineEnabled()` ở layout (cùng cờ với route). */
  coHocOnline: boolean;
}) {
  // Badge "Thông báo" đếm từ server, nhưng phải trừ được NGAY khi phụ huynh vừa đọc
  // xong — layout không tự dựng lại trong cùng một lượt xem (xem
  // `lib/portal/su-kien-thong-bao.ts`). Lượt tải sau server vẫn là nguồn đúng.
  const [soChuaDoc, setSoChuaDoc] = useState(notifCount);
  // Server đếm lại (điều hướng mới, có tin mới) thì nghe theo server.
  useEffect(() => setSoChuaDoc(notifCount), [notifCount]);
  useEffect(() => {
    const xong = () => setSoChuaDoc(0);
    window.addEventListener(SU_KIEN_DA_DOC_THONG_BAO, xong);
    return () => window.removeEventListener(SU_KIEN_DA_DOC_THONG_BAO, xong);
  }, []);
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // `msgCount` (server) là số ban đầu; hook chỉ cập nhật khi có tin mới ở hội thoại KHÁC
  // hội thoại đang mở. Badge chuông thông báo giữ nguyên đường cũ (chưa có kênh realtime).
  const liveMsgCount = useChatUnread(userId, msgCount);

  // Mục gắn flag "eval" chỉ hiện khi EVAL_V2_ENABLED (R7-16).
  const items = locMucSataCoin(locMucBaiTapBaiThi(ITEMS, coBaiTap), coSataCoin).filter(
    (it) => !("flag" in it) || (it.flag === "eval" && evalV2Enabled) || (it.flag === "gioi-thieu" && coGioiThieu) || (it.flag === "disc" && coDisc) || (it.flag === "suc-khoe" && coSucKhoe) || (it.flag === "tu-sach" && coTuSach) || (it.flag === "hoc-online" && coHocOnline),
  );

  function List({ onNavigate }: { onNavigate?: () => void }) {
    return (
      <nav className="flex flex-col gap-0.5">
        {items.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/portal"
              ? pathname === "/portal"
              : pathname.startsWith(item.href);
          const badge =
            item.href === "/portal/thong-bao" && soChuaDoc > 0
              ? soChuaDoc
              : item.href === "/portal/tin-nhan" && liveMsgCount > 0
                ? liveMsgCount
                : 0;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={`relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                active
                  ? // Mực TỐI, không phải trắng: cam #FF6900 là màu SÁNG — chữ trắng
                    // trên nó chỉ 2,89:1, mực neutral-900 được 6,21:1. Cùng cách
                    // xử lý mà globals.css đã dùng cho `[data-mode="student"]`.
                    "bg-orange-500 text-neutral-900"
                  : "text-neutral-600 hover:bg-neutral-100"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="flex-1">{item.label}</span>
              {badge > 0 && (
                <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                  {badge > 9 ? "9+" : badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <>
      {/* Mobile: nút Menu mở danh sách dọc */}
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="inline-flex w-full items-center justify-between rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-sm font-semibold text-neutral-700"
          aria-expanded={open}
        >
          <span className="inline-flex items-center gap-2">
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            Menu
          </span>
          {!open && soChuaDoc + liveMsgCount > 0 && (
            <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
              {soChuaDoc + liveMsgCount > 9 ? "9+" : soChuaDoc + liveMsgCount}
            </span>
          )}
        </button>
        {open && (
          <div className="mt-2 rounded-xl border border-neutral-200 bg-white p-2">
            <List onNavigate={() => setOpen(false)} />
          </div>
        )}
      </div>

      {/* Desktop: sidebar dọc cố định */}
      <aside className="hidden w-56 shrink-0 lg:block">
        <div className="sticky top-20 rounded-xl border border-neutral-200 bg-white p-2">
          <List />
        </div>
      </aside>
    </>
  );
}

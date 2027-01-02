"use client";

import { useEffect, useState } from "react";
import { SU_KIEN_DA_DOC_THONG_BAO } from "@/lib/portal/su-kien-thong-bao";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { logoutToGate } from "@/lib/auth/logout-client";
import { useSetActiveSite } from "@/components/portal/use-set-active-site";
import type { SwitcherChild } from "@/lib/portal/child-switcher-data";
import {
  Home,
  Users,
  CalendarDays,
  MessageSquareText,
  Image as ImageIcon,
  Award,
  Wallet,
  CalendarPlus,
  ClipboardList,
  Bell,
  MessagesSquare,
  Menu,
  Settings,
  BookOpen,
  Star,
  UserRound,
  ChevronDown,
  LogOut,
  Palette,
  KeyRound,
  Check,
  FileText,
  Trophy,
  Coins,
  Gift,
  Sparkles,
  ClipboardCheck,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PortalAppearanceProvider } from "@/components/portal/appearance-provider";
import { PortalThemeToggle } from "@/components/portal/theme-toggle";
import { useChatUnread } from "@/components/chat/use-chat-unread";
import { DaiLinkPhapLy } from "@/components/public/dai-link-phap-ly";
import { SrShell } from "@/components/portal/sr-shell";
import { locMucBaiTapBaiThi, locMucSataCoin } from "@/lib/portal/muc-tam-an-thuan";
import { laManBaMeTrongHocSinh } from "@/lib/portal/hv-dieu-huong";

// Portal v2 (merge SataUI) — shell Cổng phụ huynh: sidebar coral + topbar profile chip.
// Nav map sang route /portal/* của main. Bọc .portal-v2 để accent coral.

type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  shortLabel?: string;
};
// ⚠️ 06/09/2026 — SIDEBAR NÀY LÀ LỐI VÀO DUY NHẤT.
//
// Bản v1 (`app/(portal)/portal/_components/portal-nav.tsx`) có 22 mục; bản v2 — thứ prod
// đang chạy — chỉ có 12, và menu avatar chỉ thêm Hồ sơ / Hướng dẫn / Giao diện. Bảy
// trang vẫn chạy đúng nhưng KHÔNG CÒN ĐƯỜNG NÀO ĐỂ MỞ kể từ ngày bật cờ v2:
// bai-tap · bai-thi · ket-qua · bai-giang · danh-gia · danh-gia-gv · satacoin.
//
// Nặng hơn: tài liệu hướng dẫn trong chính portal vẫn dặn phụ huynh mở các trang đó
// (`app/(portal)/portal/huong-dan/_content/guides.generated.ts` — bài 13 trỏ
// `/portal/bai-giang`, bài 14 trỏ `/portal/bai-thi` và `/portal/ket-qua`). Phụ huynh
// đọc hướng dẫn rồi đi tìm trong menu và không thấy gì.
//
// Nav dài hơn thì xấu hơn một chút; trang không có lối vào thì coi như không tồn tại.
const parentNav: NavItem[] = [
  { label: "Tổng quan", href: "/portal", icon: Home },
  { label: "Các con", href: "/portal/ho-so-con", icon: Users },
  { label: "Lịch học", href: "/portal/lich", icon: CalendarDays },
  { label: "Nhận xét", href: "/portal/nhan-xet", icon: MessageSquareText },
  // 06/09 — BỔ SUNG. Sidebar v2 (bản prod đang chạy) không có mục này, nên phụ huynh
  // KHÔNG có đường nào vào `/portal/bai-tap` để xem bài giáo viên giao: trang tồn tại
  // và chạy đúng, chỉ là không ai tới được. Lối tắt duy nhất trên trang chủ lại đếm
  // bảng `HomeworkAssignment` (bài thi giao theo giáo án), không phải `Assignment`.
  { label: "Bài tập", href: "/portal/bai-tap", icon: ClipboardList },
  { label: "Hình ảnh lớp", href: "/portal/hinh-anh", icon: ImageIcon },
  { label: "Bài thi", href: "/portal/bai-thi", icon: FileText },
  { label: "Kết quả học tập", href: "/portal/ket-qua", icon: Trophy, shortLabel: "Kết quả" },
  { label: "Bài giảng", href: "/portal/bai-giang", icon: BookOpen },
  { label: "Học bạ", href: "/portal/hoc-ba", icon: Award },
  {
    label: "Học phí & công nợ",
    href: "/portal/hoc-phi",
    icon: Wallet,
    shortLabel: "Học phí",
  },
  { label: "Gửi yêu cầu đến trung tâm", href: "/portal/yeu-cau", icon: CalendarPlus },
  {
    label: "Khảo sát trung tâm",
    href: "/portal/khao-sat",
    icon: ClipboardList,
  },
  { label: "Đánh giá trung tâm", href: "/portal/danh-gia", icon: Star, shortLabel: "Đánh giá" },
  { label: "SataCoin", href: "/portal/satacoin", icon: Coins },
  { label: "Thông báo", href: "/portal/thong-bao", icon: Bell },
  { label: "Tin nhắn", href: "/portal/tin-nhan", icon: MessagesSquare },
  { label: "Hồ sơ", href: "/portal/ho-so", icon: Settings },
];

/**
 * Mục chỉ hiện khi bật cờ `EVAL_V2_ENABLED` — trang tự chặn khi cờ tắt
 * (app/(portal)/portal/danh-gia-gv/page.tsx:23), nên đưa vào nav mà không kiểm cờ là
 * dẫn phụ huynh tới một trang từ chối họ.
 */
const parentNavEval: NavItem = {
  label: "Đánh giá giáo viên",
  href: "/portal/danh-gia-gv",
  icon: Star,
  shortLabel: "Đánh giá GV",
};

/**
 * AFF-P3 — mục chỉ hiện khi tài khoản là ĐỐI TÁC Affiliate (vào được ít nhất một đối tác qua bảng nối `AffiliatePartyUser` — `partyIdsVaoDuoc`) VÀ cờ Affiliate bật. Trang `/portal/gioi-thieu` tự 404 ở mọi trường hợp khác, nên đưa vào nav mà không kiểm
 * là dẫn phụ huynh thường tới một trang không tồn tại. Href để LITERAL: lưới `v2-nav-day-du` quét chuỗi `href: "/portal/…"` trong tệp này.
 */
const parentNavGioiThieu: NavItem = {
  label: "Giới thiệu",
  href: "/portal/gioi-thieu",
  icon: Gift,
};

/**
 * DISC × SataRobo — mục chỉ hiện khi cờ `DISC_ENABLED` bật: trang `/portal/disc` tự 404 khi cờ tắt, nên đưa vào nav
 * mà không kiểm cờ là dẫn phụ huynh tới một trang không tồn tại. Href để LITERAL (lưới `v2-nav-day-du` quét chuỗi).
 */
const parentNavDisc: NavItem = {
  label: "Kết quả DISC",
  href: "/portal/disc",
  icon: Sparkles,
  shortLabel: "DISC",
};

/** Làm bài NGAY trong cổng (hồ sơ lấy từ tài khoản, không nhập lại). Cùng cờ với `parentNavDisc`. Href LITERAL. */
const parentNavDiscLamBai: NavItem = {
  label: "Kiểm tra DISC",
  href: "/portal/disc/lam-bai",
  icon: ClipboardCheck,
  shortLabel: "Kiểm tra",
};

// ⚠️ Nhánh học sinh của vỏ này là VỎ CŨ: từ 02/11/2026 cổng học sinh dùng `hv-shell.tsx` (chọn theo cookie chế độ học sinh ở layout gốc), nên nhánh này chỉ còn là đường lùi.
// Cổng học sinh (student-mode) — 5 mục, sidebar cam. Nav gọn quanh việc học của con.
const STUDENT_ROOT = "/portal/hoc-sinh";
const studentNav: NavItem[] = [
  { label: "Tổng quan", href: "/portal/hoc-sinh", icon: Home },
  { label: "Lịch học", href: "/portal/hoc-sinh/lich", icon: CalendarDays },
  { label: "Bài tập", href: "/portal/hoc-sinh/bai-tap", icon: ClipboardList },
  {
    label: "Đánh giá giáo viên",
    href: "/portal/hoc-sinh/danh-gia-gv",
    icon: Star,
    shortLabel: "Đánh giá",
  },
  { label: "Thông báo", href: "/portal/hoc-sinh/thong-bao", icon: Bell },
];

// Mobile (<lg): bottom nav = 4 mục hay dùng nhất; phần còn lại gom menu "Thêm".
const PARENT_BOTTOM = [
  "/portal",
  "/portal/lich",
  "/portal/hoc-phi",
  "/portal/thong-bao",
];
const STUDENT_BOTTOM = [
  "/portal/hoc-sinh",
  "/portal/hoc-sinh/lich",
  "/portal/hoc-sinh/bai-tap",
  "/portal/hoc-sinh/thong-bao",
];

function Logo({ href }: { href: string }) {
  return (
    <Link
      href={href}
      aria-label="Sata Robo — Trang chủ"
      className="flex items-center"
    >
      <Image
        src="/brand/logo-satarobo.png"
        alt="Sata Robo"
        width={484}
        height={280}
        priority
        className="h-10 w-auto object-contain"
      />
    </Link>
  );
}

function isActive(pathname: string, href: string): boolean {
  // Trên host hocvien.* middleware REWRITE "/" → /portal và "/x" → /portal/x nhưng
  // URL trình duyệt giữ nguyên → usePathname() trả "/" hoặc "/hoc-ba" (thiếu prefix
  // /portal) → chuẩn hoá trước khi so, nếu không không mục nav nào được tô sáng.
  const p =
    pathname === "/"
      ? "/portal"
      : pathname.startsWith("/portal")
        ? pathname
        : `/portal${pathname}`;
  // Mục "Tổng quan" (parent /portal, student /portal/hoc-sinh) khớp CHÍNH XÁC —
  // nếu không sẽ sáng ở mọi trang con.
  if (href === "/portal" || href === STUDENT_ROOT) return p === href;
  return p === href || p.startsWith(`${href}/`);
}

export function PortalV2Shell({
  userId,
  parentName,
  parentEmail,
  activeStudentName,
  notifCount,
  msgCount = 0,
  switcherChildren = [],
  evalV2Enabled = false,
  coGioiThieu,
  coDisc,
  coTuSach,
  coSucKhoe,
  coBaiTap,
  coSataCoin,
  coHocTap,
  coHoSo,
  coHocOnline,
  soKhuyenMaiMoi,
  quyDinhNgay,
  children,
}: {
  /** `User.id` — topic realtime `user:{id}` để badge "Tin nhắn" tự nhảy. */
  userId: string;
  parentName: string;
  parentEmail?: string | null;
  activeStudentName?: string | null;
  notifCount: number;
  msgCount?: number;
  switcherChildren?: SwitcherChild[];
  /** Cờ EVAL_V2_ENABLED — quyết định có hiện mục "Đánh giá giáo viên" hay không. */
  evalV2Enabled?: boolean;
  /** AFF-P3 — BẮT BUỘC, không mặc định (luật 11): quên truyền = mục «Giới thiệu» biến mất im lặng. Tính ở layout bằng `coGioiThieuChoNguoiDung`. */
  coGioiThieu: boolean;
  /** DISC — BẮT BUỘC, không mặc định (luật 11): quên truyền = mục «Kết quả DISC» biến mất im lặng. Tính ở layout bằng `isDiscEnabled()`. */
  coDisc: boolean;
  /** BẮT BUỘC (luật 11) — «Tủ sách gia đình»: quên truyền = mục biến mất im lặng. Tính ở layout bằng `isTuSachEnabled()` ∧ PARENT. */
  coTuSach: boolean;
  /** BẮT BUỘC (luật 11) — «Sức khỏe cả nhà»: quên truyền = mục biến mất im lặng. Tính ở layout bằng `isSucKhoeEnabled()` ∧ PARENT. */
  coSucKhoe: boolean;
  /** BẮT BUỘC (luật 11) — «Bài tập & bài thi» tạm ẩn 03/11/2026; tính ở layout bằng `mucBaiTapBaiThiDangHien()`. */
  coBaiTap: boolean;
  /** BẮT BUỘC (luật 11) — «SataCoin» tạm ẩn 04/11/2026; tính ở layout bằng `mucSataCoinDangHien()`. */
  coSataCoin: boolean;
  /** BẮT BUỘC (luật 11) — có ít nhất một bé gắn với tài khoản; `false` ⇒ vỏ phụ huynh chỉ giữ lối vào DISC (xem `SrShell`). Tính ở layout bằng `children_.length > 0`. */
  coHocTap: boolean;
  /** BẮT BUỘC (luật 11) — «Hồ sơ gia đình» khi chưa có bé: cùng điều kiện với đoạn `ho-so` ở layout (xem `SrShell`). */
  coHoSo: boolean;
  /** BẮT BUỘC (luật 11) — «Học online»: quên truyền = mục biến mất im lặng. Tính ở layout bằng `isElearningOnlineEnabled()` (cùng cờ với route `hoc-online`, cờ tắt ⇒ 404). */
  coHocOnline: boolean;
  /** BẮT BUỘC (luật 11) — số khuyến mãi MỚI cho nhãn «N MỚI» ở màn «Thêm» (xem `SrShell`). */
  soKhuyenMaiMoi: number;
  /** BẮT BUỘC (luật 11) — ngày dd/mm/yyyy đã đồng ý Quy định đào tạo, `null` = không vẽ dòng (xem `SrShell`). */
  quyDinhNgay: string | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const navPhuHuynh = [...locMucSataCoin(locMucBaiTapBaiThi(parentNav, coBaiTap), coSataCoin), ...(evalV2Enabled ? [parentNavEval] : []), ...(coGioiThieu ? [parentNavGioiThieu] : []), ...(coDisc ? [parentNavDisc] : []), ...(coDisc ? [parentNavDiscLamBai] : [])];
  // Badge "Thông báo" đếm từ server, nhưng phải trừ được NGAY khi phụ huynh vừa đọc
  // xong: ở bản v2 con số này còn nằm sau `unstable_cache` TTL 60s, nên chờ server
  // là phụ huynh nhìn badge cũ thêm cả phút. Lượt tải sau server vẫn là nguồn đúng.
  const [soChuaDoc, setSoChuaDoc] = useState(notifCount);
  useEffect(() => setSoChuaDoc(notifCount), [notifCount]);
  useEffect(() => {
    const xong = () => setSoChuaDoc(0);
    window.addEventListener(SU_KIEN_DA_DOC_THONG_BAO, xong);
    return () => window.removeEventListener(SU_KIEN_DA_DOC_THONG_BAO, xong);
  }, []);

  // MỘT hook cho cả shell: sidebar desktop, bottom-nav mobile, menu "Thêm" và chấm tổng
  // hợp đều đọc cùng con số qua `badgeFor` ⇒ không có chỗ nào lệch nhau.
  const liveMsgCount = useChatUnread(userId, msgCount);

  // Mode = phụ huynh (coral, nav đầy đủ) hoặc học sinh (cam, 6 mục quanh việc học).
  // Suy từ URL (/portal/hoc-sinh/*) — stateless, sống qua điều hướng.
  const norm =
    pathname === "/"
      ? "/portal"
      : pathname.startsWith("/portal")
        ? pathname
        : `/portal${pathname}`;
  // «Cho con vào» / «Mã thoát» nằm dưới /portal/hoc-sinh nhưng là màn của BA MẸ ⇒ vỏ phụ huynh (không phải vỏ học sinh cũ).
  const isStudent =
    (norm === STUDENT_ROOT || norm.startsWith(`${STUDENT_ROOT}/`)) && !laManBaMeTrongHocSinh(norm);
  const nav = isStudent ? locMucBaiTapBaiThi(studentNav, coBaiTap) : navPhuHuynh;
  const rootHref = isStudent ? STUDENT_ROOT : "/portal";
  const bottomHrefs = isStudent ? STUDENT_BOTTOM : PARENT_BOTTOM;
  const bottomNav = bottomHrefs.flatMap((href) => {
    const item = nav.find((i) => i.href === href);
    return item ? [item] : [];
  });
  const moreNav = nav.filter((i) => !bottomHrefs.includes(i.href));

  // Badge số chưa đọc theo mục nav (Thông báo = chuông, Tin nhắn = hội thoại).
  const badgeFor = (href: string): number =>
    href.endsWith("/thong-bao")
      ? soChuaDoc
      : href === "/portal/tin-nhan"
        ? liveMsgCount
        : 0;
  const nameWords = parentName
    .trim()
    .split(/\s+/)
    .filter((w) => /\p{L}/u.test(w[0] ?? ""));
  const initials = nameWords.slice(-1)[0]?.[0]?.toUpperCase() ?? "P";

  // Cổng PHỤ HUYNH dùng vỏ theo artifact thiết kế lại 02/11/2026 (menu bên ≥900px, thanh
  // tab dưới <900px) — `components/portal/sr-shell.tsx`. Cổng HỌC SINH chưa có thiết kế
  // mới nên giữ vỏ cũ ngay bên dưới.
  if (!isStudent) {
    return (
      <PortalAppearanceProvider
        role="parent"
        className="portal-v2 min-h-screen bg-background text-foreground"
      >
        <SrShell
          userId={userId}
          parentName={parentName}
          activeStudentName={activeStudentName}
          notifCount={notifCount}
          msgCount={msgCount}
          switcherChildren={switcherChildren}
          evalV2Enabled={evalV2Enabled}
          coGioiThieu={coGioiThieu}
          coDisc={coDisc}
          coTuSach={coTuSach}
          coSucKhoe={coSucKhoe}
          coBaiTap={coBaiTap}
          coHocTap={coHocTap}
          coHoSo={coHoSo}
          coHocOnline={coHocOnline}
          soKhuyenMaiMoi={soKhuyenMaiMoi}
          quyDinhNgay={quyDinhNgay}
        >
          {children}
        </SrShell>
      </PortalAppearanceProvider>
    );
  }

  return (
    // Giao diện (sáng/tối + màu nhấn theo vai trò) — scope trong .portal-v2,
    // không đụng admin/public. Provider tự render wrapper vì class `.dark` và
    // CSS variable màu nhấn phải nằm trên đúng phần tử này.
    <PortalAppearanceProvider
      role={isStudent ? "student" : "parent"}
      className="portal-v2 flex min-h-screen bg-muted/50"
    >
      {/* Sidebar (desktop) */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-border/60 bg-card lg:flex">
        <div className="flex h-16 shrink-0 items-center justify-center border-b border-border/40 px-5">
          <Logo href={rootHref} />
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {nav.map((item) => {
            const active = isActive(pathname, item.href);
            const Icon = item.icon;
            const badge = badgeFor(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all",
                  active
                    ? "bg-primary/10 font-bold text-primary"
                    : "font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="size-[18px] shrink-0" />
                <span className="flex-1 text-left">{item.label}</span>
                {badge > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">
                    {badge > 9 ? "9+" : badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
        <div className="m-4 shrink-0 rounded-xl border border-primary/20 bg-primary/5 p-3.5">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
            <UserRound className="size-3.5" />{" "}
            {isStudent ? "Cổng Học Sinh" : "Cổng Phụ Huynh"}
          </p>
        </div>
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-40 flex h-16 items-center gap-3 border-b border-border bg-card/75 px-4 backdrop-blur-md lg:px-6">
          {/* Switcher: Chế độ Phụ huynh / các con */}
          <ProfileSwitcher
            parentName={parentName}
            childrenList={switcherChildren}
            mode={isStudent ? "student" : "parent"}
            activeStudentName={activeStudentName ?? null}
          />

          <div className="ml-auto flex shrink-0 items-center gap-2">
            <PortalThemeToggle />

            <Link
              href="/portal/thong-bao"
              aria-label="Thông báo"
              className="relative grid size-10 place-items-center rounded-xl text-foreground transition-colors hover:bg-muted"
            >
              <Bell className="size-5" />
              {soChuaDoc > 0 && (
                <span className="absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-destructive text-[10px] font-bold text-white">
                  {soChuaDoc > 9 ? "9+" : soChuaDoc}
                </span>
              )}
            </Link>

            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-2 rounded-xl py-1 pl-1 pr-2 transition-colors hover:bg-muted focus:outline-none">
                <span className="grid size-9 place-items-center rounded-lg bg-foreground text-sm font-bold uppercase text-background">
                  {initials}
                </span>
                <span className="hidden text-left md:block">
                  <span className="block text-sm font-semibold leading-tight text-foreground">
                    {parentName}
                  </span>
                  <span className="block text-xs font-medium text-muted-foreground">
                    Phụ huynh
                  </span>
                </span>
                <ChevronDown className="size-3.5 text-muted-foreground" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60 rounded-2xl">
                <div className="flex flex-col gap-0.5 px-1.5 py-2">
                  <span className="text-sm font-bold text-foreground">
                    {parentName}
                  </span>
                  {parentEmail && (
                    <span className="truncate text-xs font-medium text-muted-foreground">
                      {parentEmail}
                    </span>
                  )}
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => router.push("/portal/ho-so")}
                  className="cursor-pointer gap-2.5"
                >
                  <Settings className="size-4 text-muted-foreground" /> Hồ sơ
                  liên lạc
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => router.push("/portal/huong-dan")}
                  className="cursor-pointer gap-2.5"
                >
                  <BookOpen className="size-4 text-muted-foreground" /> Hướng
                  dẫn sử dụng
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => router.push("/portal/giao-dien")}
                  className="cursor-pointer gap-2.5"
                >
                  <Palette className="size-4 text-muted-foreground" /> Giao diện
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => router.push("/portal/ho-so")}
                  className="cursor-pointer gap-2.5"
                >
                  <KeyRound className="size-4 text-muted-foreground" /> Đổi mật
                  khẩu
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => logoutToGate()}
                  className="cursor-pointer gap-2.5 text-destructive focus:text-destructive"
                >
                  <LogOut className="size-4" /> Đăng xuất
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="min-w-0 flex-1 overflow-x-clip p-4 sm:p-6">
          {children}
        </main>

        {/* Dải link pháp lý — hồ sơ BCT đòi chính sách phải tới được từ nơi người mua đang
            đứng, mà cổng phụ huynh trước 21/09/2026 có 0 liên kết pháp lý nào.
            Đặt SAU </main> và TRƯỚC bottom-nav sticky để nav không che nó trên điện thoại. */}
        <div className="border-t border-border px-4 py-3 lg:px-6">
          <DaiLinkPhapLy />
        </div>

        {/* Bottom nav (mobile): 4 mục đầu + menu "Thêm" chứa các mục còn lại */}
        <nav className="sticky bottom-0 z-40 flex items-center justify-around border-t border-border bg-card px-1 py-1.5 lg:hidden">
          {bottomNav.map((item) => {
            const active = isActive(pathname, item.href);
            const Icon = item.icon;
            const badge = badgeFor(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1 text-[10px] font-medium",
                  active ? "text-accent" : "text-muted-foreground",
                )}
              >
                <span className="relative">
                  <Icon className="size-5" />
                  {badge > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-bold text-white">
                      {badge > 9 ? "9+" : badge}
                    </span>
                  )}
                </span>
                <span className="truncate">
                  {item.shortLabel ?? item.label}
                </span>
              </Link>
            );
          })}
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label="Mở thêm mục"
              className={cn(
                "relative flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1 text-[10px] font-medium focus:outline-none",
                moreNav.some((item) => isActive(pathname, item.href))
                  ? "text-accent"
                  : "text-muted-foreground",
              )}
            >
              <Menu className="size-5" />
              <span className="truncate">Thêm</span>
              {moreNav.some((item) => badgeFor(item.href) > 0) && (
                <span className="absolute right-1/4 top-0.5 size-2 rounded-full bg-destructive" />
              )}
            </DropdownMenuTrigger>
            <DropdownMenuContent
              side="top"
              align="end"
              className="w-56 rounded-2xl"
            >
              {moreNav.map((item) => {
                const Icon = item.icon;
                const badge = badgeFor(item.href);
                return (
                  <DropdownMenuItem
                    key={item.href}
                    onClick={() => router.push(item.href)}
                    className={cn(
                      "cursor-pointer gap-2.5",
                      isActive(pathname, item.href) &&
                        "font-bold text-accent focus:text-accent",
                    )}
                  >
                    <Icon className="size-4 text-muted-foreground" />{" "}
                    {item.label}
                    {badge > 0 && (
                      <span className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">
                        {badge > 9 ? "9+" : badge}
                      </span>
                    )}
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        </nav>
      </div>
    </PortalAppearanceProvider>
  );
}

// Switcher topbar: "Chế độ Phụ huynh" (về Tổng quan) + đổi con đang xem (setActiveSite).
const SWITCH_COLORS = [
  "oklch(0.748 0.169 56.8)",
  "oklch(0.62 0.18 250)",
  "oklch(0.62 0.17 150)",
  "oklch(0.6 0.2 300)",
  "oklch(0.62 0.2 20)",
];

function ProfileSwitcher({
  parentName,
  childrenList,
  mode,
  activeStudentName,
}: {
  parentName: string;
  childrenList: SwitcherChild[];
  mode: "parent" | "student";
  activeStudentName: string | null;
}) {
  const router = useRouter();
  const { pending, switchTo } = useSetActiveSite();
  const isStudent = mode === "student";

  // Đổi con → vào Cổng học sinh của con đó (setActiveSite + điều hướng student mode).
  const enterStudent = (id: string) =>
    switchTo(id, {
      onSuccess: (r) => {
        r.push(STUDENT_ROOT);
        r.refresh();
      },
    });
  const goParent = () => router.push("/portal");

  // Chip: cam khi ở Cổng học sinh, coral khi Cổng phụ huynh.
  const chipCls = isStudent
    ? "border-primary/30 bg-primary/10 text-primary hover:bg-primary/15"
    : "border-accent/30 bg-accent-soft text-accent hover:bg-accent/15";
  const chipAvatar = isStudent ? "bg-primary" : "bg-accent";
  const chipOverline = isStudent ? "Học sinh" : "Phụ huynh";
  const chipName = isStudent
    ? (activeStudentName ?? "Học sinh").split(/\s+/).slice(-2).join(" ")
    : parentName;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={pending}
        className={cn(
          // L6/L7 (nghiệm thu bảo lưu vòng 2): `min-w-0` để chip CO LẠI và `truncate` của tên có tác dụng — thiếu nó, tên dài (21 ký tự) đẩy thanh trên
          // rộng hơn màn hình và MỌI trang cổng cuộn ngang ở 375px (đo 434/375).
          "flex min-w-0 items-center gap-2.5 rounded-xl border px-3 py-1.5 transition-colors focus:outline-none disabled:opacity-60",
          chipCls,
        )}
      >
        <span
          className={cn(
            "grid size-6 shrink-0 place-items-center rounded-md text-white",
            chipAvatar,
          )}
        >
          <UserRound className="size-3.5" />
        </span>
        <span className="flex min-w-0 flex-col items-start leading-tight">
          <span className="text-[10px] font-bold uppercase tracking-wider opacity-70">
            {chipOverline}
          </span>
          <span className="max-w-[12rem] truncate text-sm font-bold">
            {chipName}
          </span>
        </span>
        <ChevronDown className="size-3.5 shrink-0 opacity-70" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72 rounded-2xl">
        <DropdownMenuItem
          onClick={goParent}
          className="cursor-pointer gap-2.5 py-2"
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent">
            <UserRound className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span
              className={cn(
                "block text-sm font-bold",
                isStudent ? "text-foreground" : "text-accent",
              )}
            >
              Chế độ Phụ huynh
            </span>
            <span className="block truncate text-xs text-muted-foreground">
              {parentName}
            </span>
          </span>
          {!isStudent && <Check className="size-4 shrink-0 text-accent" />}
        </DropdownMenuItem>

        {childrenList.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <div className="px-1.5 py-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Các con
            </div>
            {childrenList.map((c, i) => (
              <DropdownMenuItem
                key={c.id}
                disabled={pending}
                onClick={() => enterStudent(c.id)}
                className="cursor-pointer gap-2.5 py-2"
              >
                <span
                  className="grid size-8 shrink-0 place-items-center rounded-lg text-xs font-bold text-white"
                  style={{
                    backgroundColor: SWITCH_COLORS[i % SWITCH_COLORS.length],
                  }}
                >
                  {c.initials}
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      "block truncate text-sm font-bold",
                      isStudent && c.active
                        ? "text-primary"
                        : "text-foreground",
                    )}
                  >
                    {c.name.split(/\s+/).slice(-2).join(" ")}
                  </span>
                  {c.courseName && (
                    <span className="block truncate text-xs text-muted-foreground">
                      {c.courseName}
                    </span>
                  )}
                </span>
                {isStudent && c.active && (
                  <Check className="size-4 shrink-0 text-primary" />
                )}
              </DropdownMenuItem>
            ))}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

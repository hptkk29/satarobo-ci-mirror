import { CalendarClock, CircleHelp, Inbox, Lock, RefreshCw, ShieldCheck, ToggleLeft } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Trạng thái đặc biệt của khu e-learning (thiết kế `NvTrangThai` / `QtTrangThai`): những màn người dùng gặp khi có gì đó chặn.
 * Nguyên tắc của thiết kế: MỖI MÀN NÓI RÕ BƯỚC TIẾP THEO — nên mỗi kiểu có câu giải thích mặc định, và hành động do CHỖ GỌI
 * truyền vào (liên kết/nút thật). Component KHÔNG tự bịa đường dẫn: một nút trỏ tới trang chưa tồn tại là lời hứa suông (luật 12).
 *
 * Màu không đứng một mình: biểu tượng luôn đi kèm tiêu đề chữ. `loi-tai` là `role="alert"`, còn lại `role="status"`.
 */
export type KieuTrangThai =
  | "chan-cua-vao"
  | "can-xac-nhan"
  | "chua-duoc-giao"
  | "loi-tai"
  | "chua-san-sang"
  | "qua-han"
  | "thieu-quyen"
  | "chua-co-du-lieu"
  | "dang-tat";

type Sac = "danger" | "info" | "primary" | "warning" | "muted";
type Khuon = { icon: typeof Lock; tieuDe: string; moTa: string; nhan: string; sac: Sac };

/** Màu ô biểu tượng (Figma 311:4661) — chữ tiêu đề + nhãn loại luôn đi kèm nên màu không đứng một mình. */
const SAC_O: Record<Sac, string> = {
  danger: "bg-state-danger-soft text-state-danger-ink",
  info: "bg-state-info-soft text-state-info-ink",
  primary: "bg-primary-soft text-primary-ink",
  warning: "bg-state-warning-soft text-state-warning-ink",
  muted: "bg-muted text-muted-foreground",
};

/** Câu chữ mặc định — lấy từ bản thiết kế. Chỗ gọi nên truyền `moTa` cụ thể hơn khi biết (vd tên mục thiếu quyền). */
export const KHUON_TRANG_THAI: Record<KieuTrangThai, Khuon> = {
  "chan-cua-vao": {
    icon: Lock,
    nhan: "Chặn ở cửa vào",
    sac: "danger",
    tieuDe: "Chưa mở được khu đào tạo",
    moTa: "Tài khoản chưa có hồ sơ nhân sự, hoặc khu đào tạo đang tạm tắt. Báo phòng Nhân sự để được thêm hồ sơ.",
  },
  "can-xac-nhan": {
    icon: ShieldCheck,
    nhan: "Trước bài đầu tiên",
    sac: "info",
    tieuDe: "Cần xác nhận trước khi bắt đầu",
    moTa: "Đọc và xác nhận chính sách theo dõi học tập trước khi học bài đầu tiên.",
  },
  "chua-duoc-giao": {
    icon: Inbox,
    nhan: "Chưa được giao",
    sac: "primary",
    tieuDe: "Bạn chưa được giao khoá nào",
    moTa: "Khi phòng Đào tạo hoặc quản lý giao khoá, khoá sẽ hiện ở đây kèm hạn hoàn thành.",
  },
  "loi-tai": {
    icon: RefreshCw,
    nhan: "Lỗi tải",
    sac: "warning",
    tieuDe: "Không tải được trang này",
    moTa: "Có thể do mạng chập chờn. Tiến độ của bạn đã được lưu.",
  },
  "chua-san-sang": {
    icon: CircleHelp,
    nhan: "Bài chưa sẵn sàng",
    sac: "warning",
    tieuDe: "Bài kiểm tra chưa có đề",
    moTa: "Người soạn chưa gắn đề cho bài này. Báo với Đào tạo để họ hoàn thiện.",
  },
  "qua-han": {
    icon: CalendarClock,
    nhan: "Khoá quá hạn",
    sac: "danger",
    tieuDe: "Khoá đã quá hạn",
    moTa: "Liên hệ phòng Đào tạo nếu cần gia hạn.",
  },
  "thieu-quyen": {
    icon: Lock,
    nhan: "Không có quyền",
    sac: "muted",
    tieuDe: "Bạn không có quyền vào mục này",
    moTa: "Mục này cần quyền mà tài khoản của bạn chưa có. Báo quản trị hệ thống nếu bạn cho rằng đây là nhầm lẫn.",
  },
  "chua-co-du-lieu": {
    icon: Inbox,
    nhan: "Chưa có dữ liệu",
    sac: "muted",
    tieuDe: "Chưa có dữ liệu",
    moTa: "Khi có dữ liệu mới, danh sách sẽ hiện ở đây.",
  },
  "dang-tat": {
    icon: ToggleLeft,
    nhan: "Đang tắt",
    sac: "muted",
    tieuDe: "Tính năng đang tắt",
    moTa: "Tính năng này đang được tắt ở cấu hình hệ thống.",
  },
};

export function TrangThaiDacBiet({
  kieu,
  tieuDe,
  moTa,
  hanhDong,
  cap = 2,
  className,
}: {
  kieu: KieuTrangThai;
  /** Ghi đè tiêu đề mặc định. */
  tieuDe?: string;
  /** Ghi đè mô tả mặc định bằng câu cụ thể hơn (bắt buộc nói rõ bước tiếp theo). */
  moTa?: React.ReactNode;
  /** Liên kết/nút THẬT. Không truyền thì không vẽ — không có nút trỏ vào hư không. */
  hanhDong?: React.ReactNode;
  /** Cấp tiêu đề: 1 khi đây là nội dung duy nhất của trang (không còn h1 nào khác), mặc định 2. */
  cap?: 1 | 2;
  className?: string;
}) {
  const k = KHUON_TRANG_THAI[kieu];
  const Icon = k.icon;
  const Tieu = cap === 1 ? "h1" : "h2";
  return (
    <section
      role={kieu === "loi-tai" ? "alert" : "status"}
      data-kieu={kieu}
      className={cn(
        "mx-auto flex w-full max-w-md flex-col items-center gap-2 rounded-2xl border border-border bg-card px-6 py-9 text-center",
        className,
      )}
    >
      <span aria-hidden className={cn("mb-1 inline-flex size-10 items-center justify-center rounded-xl", SAC_O[k.sac])}>
        <Icon className="size-5" />
      </span>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{k.nhan}</p>
      <Tieu className="text-base font-semibold text-foreground">{tieuDe ?? k.tieuDe}</Tieu>
      <p className="text-[13px] leading-5 text-muted-foreground">{moTa ?? k.moTa}</p>
      {hanhDong ? <div className="mt-3 flex flex-wrap items-center justify-center gap-2">{hanhDong}</div> : null}
    </section>
  );
}

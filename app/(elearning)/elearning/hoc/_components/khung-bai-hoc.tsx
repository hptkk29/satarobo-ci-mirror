import {
  ArrowLeft,
  Circle,
  CircleCheck,
  CircleDot,
  CircleHelp,
  FileText,
  Package,
  Radio,
  SquareCheck,
  Video,
  ChevronDown,
  Lock,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { TienDo } from "../../_components/ui/tien-do";
import {
  langGieng,
  type BaiTrongCay,
  type CayBaiHoc,
} from "@/lib/elearning/lesson-tree";
import { ChuyenBaiNav } from "./chuyen-bai";

/**
 * KHUNG TRÌNH HỌC — cột trái cây chương/bài, thân là bài đang học, dưới là Bài trước / Bài sau.
 *
 * ⚠️ Khung này CHỈ BỌC. Nó đứng SAU toàn bộ chuỗi cổng của trang bài (sở hữu → cổng nội dung → chính sách → cờ VIDEO) và KHÔNG
 * đọc hay quyết điều kiện hoàn thành: trình phát video, bộ đo đọc, bài kiểm tra, nộp bài giữ nguyên là phần tử con. Màn từ chối
 * (`TuChoi`) cố ý KHÔNG đi qua khung — một lời từ chối không cần cây bài bên cạnh.
 *
 * ⚠️ MỌI liên kết rời trang bài ở đây là `<a href>` THƯỜNG, KHÔNG phải `<Link>`. Lý do đo được (24/10/2026): bộ đo đọc/xem chỉ ghi nhịp mỗi 15 giây
 * và nhịp CUỐI chỉ gửi ở `pagehide` (`sendBeacon`). Điều hướng phía client của `<Link>` KHÔNG bắn `pagehide`, nên đọc ~12 giây rồi bấm
 * "Bài sau" = server KHÔNG nhận dòng tiến độ nào. Tải trang đầy đủ thì `pagehide` chạy đúng như thiết kế — mà không phải sửa mã đo.
 * Đừng "tối ưu" lại thành `<Link>`; ca e2e `[EL-UX] rời bài…` canh đúng chỗ này.
 */
const ICON_LOAI: Record<string, LucideIcon> = {
  READ: FileText,
  VIDEO: Video,
  QUIZ: CircleHelp,
  TASK: SquareCheck,
  LIVE_SESSION: Radio,
  SCORM: Package,
};

function TrangThaiBai({ b }: { b: BaiTrongCay }) {
  if (b.trangThai === "XONG")
    return (
      <>
        <CircleCheck
          className="size-5 shrink-0 text-state-success-ink"
          aria-hidden
        />
        <span className="sr-only">Đã xong. </span>
      </>
    );
  if (b.trangThai === "DANG_HOC")
    return (
      <>
        <CircleDot className="size-5 shrink-0 text-primary-ink" aria-hidden />
        <span className="sr-only">Đang học. </span>
      </>
    );
  return (
    <>
      {b.moDuoc ? (
        <Circle className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      ) : (
        <Lock className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      )}
      <span className="sr-only">Chưa học. </span>
    </>
  );
}

/** «Chương 2 · Tên» — bỏ tiền tố «Chương N» đã có trong tên; tên chỉ là «Chương N» thì không để dấu · treo. */
function nhanChuong(i: number, ten: string) {
  const goc = ten.replace(/^\s*chương\s*\d+\s*[·:.\-–]?\s*/i, "").trim();
  return goc ? `Chương ${i + 1} · ${goc}` : `Chương ${i + 1}`;
}

function CayChuong({
  enrollmentId,
  cay,
  lessonId,
}: {
  enrollmentId: string;
  cay: CayBaiHoc;
  lessonId: string;
}) {
  return (
    <ol className="m-0 flex list-none flex-col gap-4 p-0">
      {cay.chuong.map((c, i) => (
        <li key={c.moduleId}>
          <h3 className="px-3 pb-1 text-[13px] font-medium leading-[18px] text-[color:var(--el-text2)]">
            {nhanChuong(i, c.title)}
          </h3>
          {c.bai.length === 0 ? (
            <p className="px-3 text-xs text-muted-foreground">
              Chương này chưa có bài.
            </p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
              {c.bai.map((b) => {
                const Icon = ICON_LOAI[b.kind] ?? FileText;
                const hienTai = b.lessonId === lessonId;
                const noiDung = (
                  <>
                    <TrangThaiBai b={b} />
                    <Icon
                      className="size-[18px] shrink-0 text-muted-foreground"
                      aria-hidden
                    />
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block truncate text-sm",
                          b.moDuoc
                            ? "text-foreground"
                            : "text-muted-foreground",
                          hienTai && "font-medium",
                        )}
                      >
                        {b.title}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {b.nhanLoai}
                      </span>
                    </span>
                  </>
                );
                return (
                  <li key={b.lessonId}>
                    {b.moDuoc ? (
                      <a
                        href={`/elearning/hoc/${enrollmentId}/${b.lessonId}`}
                        aria-current={hienTai ? "page" : undefined}
                        title={`${b.title} — ${b.nhanLoai}`}
                        className={cn(
                          "flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                          hienTai ? "bg-primary-soft" : "hover:bg-muted",
                        )}
                      >
                        {noiDung}
                      </a>
                    ) : (
                      // Không có màn người học (buổi trực tiếp): hiện để thấy đủ lộ trình, KHÔNG dựng link chết.
                      <span
                        className="flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-muted-foreground"
                        title={`${b.title} — ${b.nhanLoai} (giảng viên điểm danh)`}
                      >
                        {noiDung}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );
}

export function KhungBaiHoc({
  enrollmentId,
  tenKhoa,
  tenChuong,
  tieuDe,
  nhanLoai,
  loai,
  lessonId,
  cay,
  han = null,
  anChuyenBai = false,
  children,
}: {
  enrollmentId: string;
  tenKhoa: string;
  tenChuong: string;
  tieuDe: string;
  nhanLoai: string;
  /** `TrnLessonKind` của bài — Figma bỏ cột đề cương ở bài đọc (đọc một cột, chữ ở giữa). */
  loai: string;
  lessonId: string;
  cay: CayBaiHoc;
  /** Hạn của lượt giao, đã định dạng "dd/mm" — `null` = không có hạn để nói. */
  han?: string | null;
  /** `true` = không vẽ Bài trước/Bài sau (đang có lượt thi dở trong bài này). */
  anChuyenBai?: boolean;
  children: React.ReactNode;
}) {
  const { truoc, sau, viTri, tong } = langGieng(cay.phang, lessonId);
  const tomTat = `${cay.soXong}/${cay.soBai} bài đã xong`;
  const chuongSo =
    Math.max(
      0,
      cay.chuong.findIndex((c) => c.bai.some((b) => b.lessonId === lessonId)),
    ) + 1;
  const phanTram =
    cay.soBai > 0 ? Math.round((cay.soXong / cay.soBai) * 100) : 0;
  const viTriTrongKhoa =
    cay.phang.findIndex((b) => b.lessonId === lessonId) + 1;
  const docMotCot = loai === "READ";
  // Figma 283:106584: bài VIDEO đặt trình phát LÊN ĐẦU, tiêu đề nằm ngay dưới; các loại khác giữ tiêu đề trên.
  const tieuDeDuoi = loai === "VIDEO";
  const chuyenBai = { enrollmentId, truoc, sau, viTri };
  const tieuDeBai = (
    <header className={tieuDeDuoi ? "mt-5 mb-5" : "mb-5"}>
      <p className="text-xs font-medium leading-4 text-muted-foreground">
        Chương {chuongSo}
        {tong > 0 && viTri > 0 ? ` · bài ${viTri}` : ""} ·{" "}
        {nhanLoai.toLowerCase()}
      </p>
      <h1 className="mt-1.5 text-[28px] font-semibold leading-[34px] tracking-[-0.01em] text-foreground max-[720px]:text-[23px] max-[720px]:leading-[30px]">
        {tieuDe}
      </h1>
      <span className="sr-only">{tenChuong}</span>
    </header>
  );
  return (
    <main className="w-full">
      {/* Thanh ngữ cảnh bài (Figma 283:106584): quay về đề cương · tên khoá + «Bài k trên n · hạn» · «x trên n bài» + thanh tiến độ. */}
      <div className="border-b border-border bg-card">
        <div className="mx-auto flex w-full max-w-[1280px] min-w-0 flex-wrap items-center gap-x-5 gap-y-2 px-[clamp(16px,4vw,40px)] py-3">
          <a
            href={`/elearning/hoc/${enrollmentId}`}
            aria-label={`Về đề cương: ${tenKhoa}`}
            className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg text-sm font-medium text-foreground outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="size-[18px] shrink-0" aria-hidden />
            Đề cương
          </a>
          <div className="min-w-0 flex-1 basis-48">
            <p className="truncate text-[13px] font-medium leading-[18px] text-foreground">
              {tenKhoa}
            </p>
            <p className="truncate text-xs leading-4 text-muted-foreground">
              {viTriTrongKhoa > 0
                ? `Bài ${viTriTrongKhoa} trên ${cay.soBai}`
                : tomTat}
              {han ? ` · hạn ${han}` : ""}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3 max-[560px]:w-full">
            <span className="text-xs font-medium leading-4 text-foreground">
              {cay.soXong} trên {cay.soBai} bài
            </span>
            <div className="w-40 max-[560px]:flex-1">
              <TienDo phanTram={phanTram} nhan={tenKhoa} className="h-1.5" />
            </div>
          </div>
        </div>
      </div>

      <div
        className={cn(
          "mx-auto w-full px-[clamp(16px,4vw,40px)] py-8 max-[720px]:py-5",
          docMotCot
            ? "max-w-[760px]"
            : "grid max-w-[1280px] items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px]",
        )}
      >
        <div className="min-w-0">
          {tieuDeDuoi ? null : tieuDeBai}

          {children}

          {tieuDeDuoi ? tieuDeBai : null}

          {/* Component CLIENT: tự biến mất ngay khi người học bấm "Bắt đầu làm bài" (xem `chuyen-bai.tsx`). */}
          {!anChuyenBai ? <ChuyenBaiNav {...chuyenBai} /> : null}
        </div>

        {docMotCot ? null : (
          <aside aria-label="Nội dung khoá học" className="min-w-0">
            {/* Điện thoại: gập sẵn, mở bằng một nút. */}
            <details className="group rounded-2xl border border-border bg-card lg:hidden">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <span>
                  Đề cương · {cay.soXong}/{cay.soBai}
                </span>
                <ChevronDown
                  className="size-4 transition-transform group-open:rotate-180"
                  aria-hidden
                />
              </summary>
              <div className="border-t border-border p-2">
                <CayChuong
                  enrollmentId={enrollmentId}
                  cay={cay}
                  lessonId={lessonId}
                />
              </div>
            </details>
            {/* Desktop: luôn mở, dính khi cuộn. */}
            <div className="sticky top-20 hidden max-h-[calc(100vh-6rem)] overflow-y-auto rounded-2xl border border-border bg-card p-4 lg:block">
              <div className="flex items-baseline justify-between gap-3 px-3 pb-3 pt-1">
                <p className="text-base font-medium text-foreground">
                  Đề cương
                </p>
                <p className="text-[13px] text-muted-foreground">
                  {cay.soXong}/{cay.soBai}
                </p>
              </div>
              <CayChuong
                enrollmentId={enrollmentId}
                cay={cay}
                lessonId={lessonId}
              />
            </div>
          </aside>
        )}
      </div>
    </main>
  );
}

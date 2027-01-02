import Link from "next/link";
import { Gift, Tag } from "lucide-react";

/**
 * Lời chào cho tài khoản phụ huynh CHƯA liên kết học viên nào (05/11/2026) — thay câu «Tài khoản chưa được liên kết với học viên
 * nào…» (một ngõ cụt chữ). Khách làm DISC xong rồi vào cổng thường rơi vào đây: chưa có lịch học / học phí / nhận xét nào để xem, nên
 * trang nói thẳng điều đó và đưa ra việc làm được ngay: xem DISC (nếu khu DISC đang mở).
 *
 * KHÔNG có nút «Đăng ký học thử» (chủ dự án 05/11/2026): thông tin khách khai ở bài DISC đã về phiếu khách (lead) và đang được chia
 * cho cơ sở, nên bảo họ đăng ký lần nữa chỉ sinh phiếu trùng. Đừng thêm lại khi chưa hỏi.
 *
 * Thuần trình bày, KHÔNG tự tính gì: `coDisc` (cờ bật ∧ vai PARENT — cùng nguồn với `choPhepDisc` ở layout, nên nút chỉ hiện khi
 * `/portal/disc` thật sự mở được — luật 12) do layout truyền. Có bé gắn vào tài khoản thì layout không dựng thành phần này nữa.
 */
export function LoiChaoChuaCoCon({
  ten,
  coQuaTang,
  hotline,
  duongXacMinh = null,
  duongThemSo = null,
}: {
  ten: string;
  /** Hộp quà có mở không (≥ 1 tính năng miễn phí bật ∧ vai PARENT — cùng nguồn `coQuaTangNao` với menu và route `/portal/qua-tang`). */
  coQuaTang: boolean;
  hotline: string;
  /** Vào bằng Google và chưa xác minh số ⇒ đường tới màn xác minh; không thì `null` (không vẽ lời mời). */
  duongXacMinh?: string | null;
  /** Vào bằng Google và chưa có số liên hệ ⇒ đường tới màn thêm số (tự nguyện); không thì `null`. */
  duongThemSo?: string | null;
}) {
  return (
    <section
      aria-labelledby="loi-chao-chua-co-con"
      className="mx-auto flex w-full max-w-xl flex-col items-center gap-5 rounded-2xl border border-border bg-card px-6 py-10 text-center"
    >
      <h1 id="loi-chao-chua-co-con" className="text-xl font-bold text-foreground sm:text-2xl">
        Chào {ten}!
      </h1>
      <p className="text-sm leading-6 text-muted-foreground">
        Cảm ơn bạn đã đồng hành cùng Sata Robo. Tài khoản này chưa liên kết với bé nào đang học, nên chưa có lịch học, học phí hay nhận
        xét để xem. Khi bé đăng ký học, các mục đó sẽ tự mở ra ở đây.
      </p>
      {/* 12/11/2026 — hai ô NỔI BẬT thay nút DISC: «Quà tặng» (hộp quà các công cụ miễn phí) và «Khuyến mãi». */}
      {duongXacMinh && (
        <p className="w-full rounded-xl bg-[var(--sr-tint-purple,#f3ecf8)] px-4 py-3 text-sm leading-6 text-foreground">
          Con đang học tại Sata Robo?{" "}
          <Link href={duongXacMinh} className="font-semibold underline">
            Xác minh số điện thoại
          </Link>{" "}
          để thấy lịch học và học phí của con.
        </p>
      )}
      {duongThemSo && (
        <p className="w-full rounded-xl bg-[var(--sr-tint-purple,#f3ecf8)] px-4 py-3 text-sm leading-6 text-foreground">
          Con đang học tại Sata Robo?{" "}
          <Link href={duongThemSo} className="font-semibold underline">
            Thêm số điện thoại
          </Link>{" "}
          để nối với hồ sơ của con. Dùng Tủ sách và Sức khỏe thì không cần.
        </p>
      )}
      {coQuaTang && (
        <div className="grid w-full grid-cols-1 gap-3 min-[420px]:grid-cols-2">
          <Link
            href="/portal/qua-tang"
            className="flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-[#620c8b] to-[#8a2d9e] px-4 py-5 text-white no-underline"
          >
            <Gift className="size-8" aria-hidden="true" />
            <b className="text-base">Quà tặng</b>
            <span className="text-xs text-white/85">DISC · Sức khoẻ · Tủ sách</span>
          </Link>
          <Link
            href="/portal/khuyen-mai"
            className="flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-2xl bg-[var(--sr-orange,#fe8f2d)] px-4 py-5 text-[var(--sr-on-orange,#241133)] no-underline"
          >
            <Tag className="size-8" aria-hidden="true" />
            <b className="text-base">Khuyến mãi</b>
            <span className="text-xs opacity-85">Ưu đãi đang áp dụng</span>
          </Link>
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        Cần hỗ trợ? Gọi{" "}
        <a href={`tel:${hotline.replace(/\D/g, "")}`} className="font-semibold text-foreground">
          {hotline}
        </a>
      </p>
    </section>
  );
}

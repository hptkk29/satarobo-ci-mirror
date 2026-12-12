/**
 * KHO QUÀ trong `/portal/qua-tang` (HF6 W5, §2). Server component, chỉ hiển thị: dữ liệu + quyền đã tính ở máy chủ (`lib/portal/kho-qua`).
 * Bộ ĐÃ được cấp ⇒ mỗi món là link tới trang chi tiết. Bộ CHƯA được cấp ⇒ món chỉ liệt kê (không link tới màn không có quà) + hướng dẫn nhận quà:
 * nút tới phiếu nhận khi lời mời đang mở; SĐT tài khoản chưa xác minh ⇒ nói rõ quà theo SĐT chỉ hiện sau khi xác minh (link chỉ khi route W4 đã có),
 * KHÔNG hứa «quà tự hiện» (trên PROD cổng là host riêng: thẻ quà của Public Site không sang được).
 */
import Link from "next/link";
import { ChevronRight, Eye, FileText, Image as AnhIcon, Lock, Play } from "lucide-react";
import type { LoaiMonQua } from "@/lib/goc-gia-dinh/hop-dong";
import type { BoTrongKho } from "@/lib/portal/kho-qua/hop-dong";

const BIEU_TUONG: Record<LoaiMonQua, typeof Eye> = { xem: Eye, in: FileText, anh: AnhIcon, choi: Play };
const CACH_DUNG_CONG: Record<LoaiMonQua, string> = { xem: "Đọc trên web", in: "Xem và in", anh: "Xem ảnh", choi: "Chơi trên web" };

export function HuongDanNhanQua({ duongNhan, daXacMinhSdt, duongXacMinh = null }: { duongNhan: string | null; daXacMinhSdt: boolean; duongXacMinh?: string | null }) {
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-dashed border-border bg-[var(--sr-tint-purple,#f7f0fb)] px-4 py-3 text-sm leading-[22px]" data-testid="kho-qua-huong-dan">
      {daXacMinhSdt ? null : (
        <span data-testid="kho-qua-chua-xac-minh">
          Tài khoản chưa xác minh số điện thoại. Quà ba mẹ nhận bằng số điện thoại sẽ hiện trong kho sau khi tài khoản xác minh đúng số đó.{" "}
          {duongXacMinh ? (
            <Link href={duongXacMinh} className="font-bold text-[var(--sr-purple-text)] underline" data-testid="kho-qua-xac-minh">
              Xác minh số điện thoại
            </Link>
          ) : null}
        </span>
      )}
      {duongNhan ? (
        <>
          <span>
            {daXacMinhSdt
              ? "Gia đình chưa nhận bộ quà này. Ba mẹ nhận miễn phí bằng số điện thoại đăng nhập tài khoản này; nhận xong, quà tự hiện trong kho."
              : "Gia đình chưa nhận bộ quà này. Ba mẹ nhận miễn phí bằng số điện thoại của mình."}
          </span>
          <a
            href={duongNhan}
            className="flex h-11 w-fit items-center rounded-xl bg-[var(--sr-purple,#620c8b)] px-4 font-bold text-white no-underline"
            data-testid="kho-qua-nhan"
          >
            Nhận bộ quà này
          </a>
        </>
      ) : (
        <span>Bộ quà này đang tạm dừng nhận mới. Gia đình đã nhận trước đó vẫn mở được trong kho.</span>
      )}
    </div>
  );
}

export function KhoQua({ bo, daXacMinhSdt, duongXacMinh = null }: { bo: readonly BoTrongKho[]; daXacMinhSdt: boolean; duongXacMinh?: string | null }) {
  if (bo.length === 0) return null;
  return (
    <section aria-labelledby="kho-qua-tieu-de" className="flex flex-col gap-4" data-testid="kho-qua">
      <div className="flex flex-col gap-1">
        <h2 id="kho-qua-tieu-de" className="font-display text-xl font-extrabold">
          Kho quà của gia đình
        </h2>
        <p className="text-sm text-[var(--sr-ink-muted)]">Tài liệu, thẻ và trò chơi Sata Robo tặng ba mẹ — xem, in và tải ngay trong cổng.</p>
      </div>
      {bo.map((b) => (
        <section
          key={b.nguon}
          aria-label={b.ten}
          className="flex flex-col gap-3 rounded-[22px] border border-border bg-card p-4 sm:p-5"
          data-testid={`kho-qua-bo-${b.nguon}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 flex-col gap-0.5">
              <b className="text-lg leading-6">{b.ten}</b>
              <span className="text-[13px] leading-5 text-[var(--sr-ink-muted)]">{b.moTa}</span>
            </div>
            <span className="rounded-full bg-[var(--sr-tint-purple,#f3eaf8)] px-2.5 py-1 text-[13px] font-bold text-[var(--sr-purple-text)]">
              {b.duocCap ? `Đã nhận · ${b.mon.length} món` : `${b.mon.length} món`}
            </span>
          </div>
          {b.duocCap ? null : <HuongDanNhanQua duongNhan={b.duongNhan} daXacMinhSdt={daXacMinhSdt} duongXacMinh={duongXacMinh} />}
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(260px,100%),1fr))] gap-2.5">
            {b.mon.map((m) => {
              const Hinh = BIEU_TUONG[m.loai];
              const ruot = (
                <>
                  <span aria-hidden="true" className="flex size-10 flex-none items-center justify-center rounded-xl bg-[var(--sr-tint-purple,#f3eaf8)] text-[var(--sr-purple-text)]">
                    <Hinh className="size-5" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <b className="text-[15px] leading-5">{m.ten}</b>
                    <span className="text-[13px] leading-5 text-[var(--sr-ink-muted)]">
                      {CACH_DUNG_CONG[m.loai]} · {m.quyMo}
                    </span>
                  </span>
                  {b.duocCap ? (
                    <ChevronRight className="size-5 flex-none text-[var(--sr-purple-text)]" aria-hidden="true" />
                  ) : (
                    <Lock className="size-4 flex-none text-[var(--sr-ink-muted)]" aria-label="Chưa nhận" />
                  )}
                </>
              );
              return (
                <li key={m.id}>
                  {b.duocCap ? (
                    <Link
                      href={m.href}
                      className="flex min-h-14 items-center gap-3 rounded-2xl border border-border px-3 py-2.5 text-foreground no-underline transition-colors hover:bg-[var(--sr-tint-purple)]"
                      data-testid={`kho-qua-mon-${b.nguon}-${m.id}`}
                    >
                      {ruot}
                    </Link>
                  ) : (
                    <div className="flex min-h-14 items-center gap-3 rounded-2xl border border-border px-3 py-2.5 opacity-80" data-testid={`kho-qua-mon-${b.nguon}-${m.id}`}>
                      {ruot}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </section>
  );
}

/**
 * KHO QUÀ trong `/portal/qua-tang` (HF6 W5, §2). Server component, chỉ hiển thị: dữ liệu + quyền đã tính ở máy chủ (`lib/portal/kho-qua`).
 * Bộ ĐÃ được cấp ⇒ mỗi món là link tới trang chi tiết. Bộ CHƯA được cấp ⇒ món chỉ liệt kê (không link tới màn không có quà) + hướng dẫn nhận quà:
 * nút nhận thẳng vào tài khoản khi lời mời đang mở (`NutNhanVaoKho`); SĐT tài khoản chưa xác minh ⇒ nói rõ quà nhận bằng SĐT chỉ hiện sau khi xác minh.
 * Tiến độ chỉ có hai trạng thái ĐO ĐƯỢC: đã nhận / chưa nhận, mẫu số = số bộ đang mở. Không có «đang trải nghiệm»: hệ thống không ghi ai đang dùng món nào.
 */
import Link from "next/link";
import { ChevronRight, Eye, FileText, Image as AnhIcon, Lock, Play } from "lucide-react";
import type { LoaiMonQua, NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import type { BoTrongKho } from "@/lib/portal/kho-qua/hop-dong";
import { NutNhanVaoKho } from "./nut-nhan-vao-kho";

const BIEU_TUONG: Record<LoaiMonQua, typeof Eye> = { xem: Eye, in: FileText, anh: AnhIcon, choi: Play };
const CACH_DUNG_CONG: Record<LoaiMonQua, string> = { xem: "Đọc trên web", in: "Xem và in", anh: "Xem ảnh", choi: "Chơi trên web" };

export function HuongDanNhanQua({ nguon, duongNhan, daXacMinhSdt, duongXacMinh = null }: { nguon: NguonQua; duongNhan: string | null; daXacMinhSdt: boolean; duongXacMinh?: string | null }) {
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
          <span>Gia đình chưa nhận bộ quà này. Ba mẹ bấm một lần, quà mở ngay trong kho, không phải nhập gì thêm.</span>
          <NutNhanVaoKho nguon={nguon} duongPhieu={duongNhan} />
        </>
      ) : (
        <span>Bộ quà này đang tạm dừng nhận mới. Gia đình đã nhận trước đó vẫn mở được trong kho.</span>
      )}
    </div>
  );
}

/** Đã nhận x/tổng bộ đang mở; còn bộ chưa nhận ⇒ gợi ý tên bộ; đủ ⇒ màn tổng kết. */
function TienDo({ bo }: { bo: readonly BoTrongKho[] }) {
  const daNhan = bo.filter((b) => b.duocCap);
  const conLai = bo.filter((b) => !b.duocCap);
  const nhanDuoc = conLai.filter((b) => b.duongNhan !== null);
  const soMon = daNhan.reduce((t, b) => t + b.mon.length, 0);
  const du = conLai.length === 0;
  return (
    <div className="flex flex-col gap-2 rounded-[22px] bg-[var(--sr-tint-purple,#f3eaf8)] p-4 sm:p-5" data-testid={du ? "kho-qua-tong-ket" : "kho-qua-tien-do"}>
      <b className="text-lg leading-6">{du ? `Gia đình đã nhận đủ ${daNhan.length}/${bo.length} bộ quà` : `Đã nhận ${daNhan.length}/${bo.length} bộ quà`}</b>
      <span aria-hidden="true" className="flex gap-1.5">
        {bo.map((b) => (
          <span key={b.nguon} className={`h-2 flex-1 rounded-full ${b.duocCap ? "bg-[var(--sr-purple,#620c8b)]" : "bg-white"}`} />
        ))}
      </span>
      <span className="text-sm leading-[22px]">
        {du
          ? `Cả ${soMon} món đang mở trong kho. Ba mẹ mở từng món ngay bên dưới.`
          : nhanDuoc.length > 0
            ? `Bộ quà ba mẹ nhận thêm được: ${nhanDuoc.map((b) => b.ten).join(", ")}.`
            : "Các bộ còn lại đang tạm dừng nhận mới."}
      </span>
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
      <TienDo bo={bo} />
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
              {b.duocCap ? `Đã nhận · ${b.mon.length} món` : `Chưa nhận · ${b.mon.length} món`}
            </span>
          </div>
          {b.duocCap ? null : <HuongDanNhanQua nguon={b.nguon} duongNhan={b.duongNhan} daXacMinhSdt={daXacMinhSdt} duongXacMinh={duongXacMinh} />}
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

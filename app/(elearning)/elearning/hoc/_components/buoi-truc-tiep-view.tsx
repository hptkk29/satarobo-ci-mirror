import { CalendarDays, Check, Users } from "lucide-react";
import { dinhDangGioVN, moTaBuoiTrucTiep, type BuoiTrucTiep } from "@/lib/elearning/buoi-truc-tiep";

/**
 * Màn BUỔI TRỰC TIẾP (Figma 309:5418 chưa điểm danh / 309:5772 đã điểm danh) — CHỈ ĐỌC, không nút nào.
 *
 * ⚠️ Chỉ vẽ thứ DỮ LIỆU CÓ (xem `lib/elearning/buoi-truc-tiep.ts`): không có cột «địa điểm/phòng» nên KHÔNG có hàng «Địa điểm» như khung Figma;
 * KHÔNG hứa «bài tiếp theo tự mở» như khung Figma (chưa xác minh được quy tắc khoá bài ở backend); không có «ai phụ trách buổi» nên câu «Hỏi quản lý cơ sở hoặc phòng Đào tạo» là hướng dẫn chung, không tên người.
 */
export function BuoiTrucTiepView({ buoi }: { buoi: BuoiTrucTiep }) {
  const mt = moTaBuoiTrucTiep(buoi);

  if (buoi.daDiemDanh) {
    const hang: [string, string][] = [["Trạng thái", "Có mặt"]];
    if (buoi.nguoiGhi) hang.push(["Người ghi", buoi.nguoiGhi]);
    if (buoi.luc) hang.push(["Thời điểm", dinhDangGioVN(buoi.luc)]);
    if (buoi.ngayBuoi) hang.push(["Buổi học ngày", new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric" }).format(buoi.ngayBuoi)]);
    return (
      <section aria-label="Buổi trực tiếp — đã điểm danh" className="space-y-5">
        <div className="flex items-start gap-3 rounded-xl bg-state-success-soft px-4 py-3.5 text-state-success-ink">
          <Check aria-hidden className="mt-0.5 h-[18px] w-[18px] shrink-0" />
          <div>
            <h2 className="text-sm font-semibold">{mt.tieuDe}</h2>
            {mt.chiTiet[0] ? <p className="text-[13px] leading-5">{mt.chiTiet[0]}</p> : null}
          </div>
        </div>
        <dl className="divide-y divide-border border-b border-border text-sm">
          {hang.map(([k, v]) => (
            <div key={k} className="flex items-center justify-between gap-4 py-3">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="text-right font-semibold text-foreground">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm text-muted-foreground">{mt.huongDan}</p>
      </section>
    );
  }

  return (
    <section aria-label="Buổi trực tiếp — chưa điểm danh" className="space-y-5">
      <div className="flex items-start gap-3 rounded-xl bg-state-info-soft px-4 py-3.5 text-state-info-ink">
        <CalendarDays aria-hidden className="mt-0.5 h-[18px] w-[18px] shrink-0" />
        <div>
          <p className="text-sm font-semibold">Hoàn thành khi người phụ trách ghi bạn có mặt</p>
          <p className="text-[13px] leading-5">{mt.huongDan}</p>
        </div>
      </div>
      <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-4">
        <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary-ink">
          <Users className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">Điểm danh</p>
          <p className="text-xs text-muted-foreground">{mt.chiTiet[0] ?? "Trạng thái điểm danh của bạn ở buổi này."}</p>
        </div>
        <h2 className="m-0 inline-flex shrink-0 items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-foreground">
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-muted-foreground" />
          {mt.tieuDe}
        </h2>
      </div>
    </section>
  );
}

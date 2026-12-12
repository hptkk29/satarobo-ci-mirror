"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { nhapBaiTapAction, nopBaiTapAction } from "../_actions";
import type { NenNopBai } from "@/lib/elearning/task-view";
import { buocTienTrinh, diemTieuChiGon, tomTatKetQua } from "@/lib/elearning/task-view-pure";
import { Clock, FileText, Info, RotateCcw, Upload } from "lucide-react";
import { gioVN } from "@/lib/format/thoi-gian-vn";
import { NUT_CHINH, NUT_PHU } from "../../_components/ui/dieu-khien";

/**
 * EL-15c — NỘP MỘT BÀI TẬP.
 *
 * ⚠️ Khung chấm hiện ĐẦY ĐỦ trước khi làm. Giấu tiêu chí là bắt người học đoán mình
 * bị đo bằng gì — khác hẳn đề thi, nơi giấu đáp án là điều kiện của phép đo. Ở bài
 * thực hành, biết trước tiêu chí chính là một phần của việc học.
 *
 * ⚠️ Nộp KHÔNG phải là xong. Bài lên "hoàn thành" khi người chấm cho đủ điểm đạt,
 * và màn này nói thẳng điều đó để không ai đóng máy tưởng đã xong.
 */

const NHAN_TRANG_THAI: Record<string, string> = {
  SUBMITTED: "đang chờ chấm",
  GRADED: "đã chấm",
  NEEDS_REVISION: "người chấm trả về để sửa",
  DRAFT: "nháp",
};

export function TaskSubmitter(props: {
  enrollmentId: string;
  lessonId: string;
  nen: NenNopBai;
}) {
  const router = useRouter();
  const [dangChay, batDau] = useTransition();
  const [chu, setChu] = useState("");
  const [dangTai, setDangTai] = useState(false);
  // Tên tệp đang tải lên (chỉ để hiển thị thẻ «đang tải»; trình duyệt không báo % cho fetch PUT nên thanh chạy không phần trăm).
  const [tenDangTai, setTenDangTai] = useState<string | null>(null);
  const oTep = useRef<HTMLInputElement>(null);
  const oTepNop = useRef<HTMLInputElement>(null);
  const { nen } = props;
  const g = nen.ganNhat;

  const nop = () =>
    batDau(async () => {
      const r = await nopBaiTapAction({
        enrollmentId: props.enrollmentId,
        lessonId: props.lessonId,
        contentText: chu.trim(),
      });
      if (!r.ok) {
        toast.error(r.error.message);
        return;
      }
      toast.success("Đã nộp — bài của bạn vào hàng chờ chấm");
      setChu("");
      router.refresh();
    });

  /**
   * Tải MỘT tệp: ký URL → PUT thẳng lên kho → báo xong để máy chủ xác minh.
   *
   * ⚠️ Bước "xong" là bắt buộc, không phải để cho đẹp: nếu bỏ, cột tệp ghi lời khai
   * của trình duyệt chứ không ghi sự thật — máy chủ chưa hề nhìn tệp đó.
   */
  const taiTep = async (f: File, duocChoSubmissionId?: string) => {
    setDangTai(true);
    setTenDangTai(f.name);
    try {
      // Đính tệp TRƯỚC khi nộp: chưa có lượt nào thì mở lượt NHÁP (không phải bài nộp) để tệp có chỗ gắn vào.
      // ⚠️ KHÔNG rơi về `g` (lượt đã nộp/đã chấm): route tải tệp chỉ nhận SUBMITTED/DRAFT, nên nộp lại phải đi vào NHÁP MỚI.
      let submissionId = duocChoSubmissionId ?? nen.nhap?.submissionId;
      if (!submissionId) {
        const m = await nhapBaiTapAction({ enrollmentId: props.enrollmentId, lessonId: props.lessonId });
        if (!m.ok) {
          toast.error(m.error.message);
          return;
        }
        submissionId = m.data.submissionId;
      }
      const ky = await fetch("/api/elearning/bai-nop/tep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          buoc: "ky",
          submissionId,
          tenTep: f.name,
          mime: f.type,
          size: f.size,
        }),
      }).then((r) => r.json());
      if (!ky.ok) {
        toast.error(ky.error?.message ?? "Không ký được đường tải");
        return;
      }

      const put = await fetch(ky.data.url, {
        method: "PUT",
        headers: { "Content-Type": f.type },
        body: f,
      });
      if (!put.ok) {
        toast.error("Tải tệp lên không thành công — thử lại");
        return;
      }

      const xong = await fetch("/api/elearning/bai-nop/tep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          buoc: "xong",
          submissionId,
          khoa: ky.data.khoa,
          tenTep: f.name,
          mime: f.type,
        }),
      }).then((r) => r.json());
      if (!xong.ok) {
        toast.error(xong.error?.message ?? "Tệp không qua được bước kiểm");
        return;
      }
      toast.success("Đã đính kèm tệp");
      router.refresh();
    } finally {
      setDangTai(false);
      setTenDangTai(null);
      if (oTep.current) oTep.current.value = "";
    }
  };

  const tieuDe = (t: string) => <h2 className="text-base font-semibold text-foreground">{t}</h2>;
  const mb = (size: number) => Math.max(1, Math.round(size / 1024 / 1024));
  const ngayNop = (d: Date | null) => {
    if (!d) return null;
    const t = gioVN(new Date(d));
    return `${t.slice(8, 10)}/${t.slice(5, 7)} ${t.slice(11, 16)}`;
  };
  const toiDaTieuChi = (levels: { points: number }[]) => (levels.length > 0 ? Math.max(...levels.map((m) => m.points)) : null);
  const hop = "rounded-xl border border-border bg-card text-sm";
  // Vùng chọn tệp (Figma «Chọn video hoặc ảnh»): CHỈ nói điều backend nhận thật — MP4 / MP3 / M4A / PDF, ≤ 300 MB, tối đa 5 tệp.
  // «Quay ngay» (quay trực tiếp) và ảnh KHÔNG có trong Figma-thành-thật vì chưa có đường tải tương ứng — không vẽ nút hứa suông.
  const vungChon = (o: { nhan: string; input: React.RefObject<HTMLInputElement | null>; dis: boolean; onFile: (f: File) => void }) => (
    <div className="flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-input bg-muted px-4 py-8 text-center">
      <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-soft text-primary-ink">
        <Upload className="h-5 w-5" />
      </span>
      <p className="text-[15px] font-semibold text-foreground">Chọn tệp để nộp</p>
      <p className="max-w-sm text-xs leading-[18px] text-muted-foreground">Video MP4, ghi âm MP3/M4A hoặc PDF · tối đa 300 MB mỗi tệp, 5 tệp</p>
      <input
        ref={o.input}
        type="file"
        accept="video/mp4,audio/mpeg,audio/mp4,application/pdf"
        disabled={o.dis}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) o.onFile(f);
          e.target.value = "";
        }}
        aria-label={o.nhan}
        className="sr-only"
      />
      <button type="button" disabled={o.dis} onClick={() => o.input.current?.click()} className={`${NUT_PHU} h-10 max-[720px]:w-full`}>
        Chọn từ máy
      </button>
    </div>
  );
  const theDangTai = dangTai ? (
    <div role="status" className={`${hop} space-y-2 p-3`}>
      <p className="truncate font-mono text-xs text-foreground">{tenDangTai}</p>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full w-1/3 animate-pulse rounded-full bg-primary" />
      </div>
      <p className="text-xs text-muted-foreground">Đang tải tệp lên — đừng đóng trang</p>
    </div>
  ) : null;
  const luuYAnDanh = (
    <p className="flex items-start gap-2 rounded-lg border border-state-warning/40 bg-state-warning-soft px-3 py-2 text-xs leading-[18px] text-foreground">
      <Info aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0 text-state-warning-ink" />
      Không nộp tệp có mặt hoặc tên học sinh. Dùng nhân viên đóng vai, hoặc góc quay không nhận diện. Ghi âm tư vấn phải ẩn danh trước khi nộp.
    </p>
  );
  const nhanNut = dangChay ? "Đang nộp…" : g ? `Nộp lại · lần ${g.attemptNo + 1}` : "Nộp bài";

  return (
    <div className="space-y-6">
      {/* ── Banner trạng thái lượt gần nhất (Figma 309:3932 / 4377 / 4990) ───────────────────────────── */}
      {g?.status === "SUBMITTED" ? (
        <div className="flex items-start gap-3 rounded-xl bg-state-info-soft px-4 py-3.5 text-state-info-ink">
          <Clock aria-hidden className="mt-0.5 h-[18px] w-[18px] shrink-0" />
          <div>
            <p className="text-sm font-semibold">Đã nộp — đang chờ chấm</p>
            <p className="text-[13px] leading-5">Người chấm có 3 ngày làm việc kể từ lúc bạn nộp.</p>
          </div>
        </div>
      ) : null}
      {g?.status === "NEEDS_REVISION" ? (
        <div className="flex items-start gap-3 rounded-xl bg-state-warning-soft px-4 py-3.5 text-state-warning-ink">
          <RotateCcw aria-hidden className="mt-0.5 h-[18px] w-[18px] shrink-0" />
          <div>
            <p className="text-sm font-semibold">Người chấm trả bài về để sửa</p>
            <p className="text-[13px] leading-5">Sửa theo nhận xét bên dưới rồi nộp lại.</p>
          </div>
        </div>
      ) : null}
      {g && tomTatKetQua(g, nen.totalPoints) ? (
        <p
          className={`rounded-xl px-4 py-3.5 text-sm font-semibold ${
            g.passed ? "bg-state-success-soft text-state-success-ink" : "bg-state-warning-soft text-state-warning-ink"
          }`}
        >
          {tomTatKetQua(g, nen.totalPoints)}
        </p>
      ) : null}

      {/* ── Cách chấm — hiện ĐẦY ĐỦ trước khi làm (xem chú thích đầu tệp) ──────────────────────────── */}
      {/* Trả về sửa mà ĐÃ có điểm từng tiêu chí ⇒ khối «Nhận xét của người chấm» thay cho «Cách chấm» (Figma 309:4377). Chưa có điểm tiêu chí nào thì vẫn phải cho người học thấy thước đo. */}
      {!g || (g.status === "NEEDS_REVISION" && g.diemTieuChi.length === 0) || (g.status === "GRADED" && !g.passed) ? (
        <section aria-label="Cách chấm" className="space-y-2.5">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            {tieuDe("Cách chấm")}
            <p className="ml-auto text-xs text-muted-foreground">
              đạt từ {nen.passPoints}/{nen.totalPoints} · có điểm trong 3 ngày làm việc
            </p>
          </div>
          <p className="text-xs text-muted-foreground">Khung chấm: {nen.tenKhung}</p>
          <ol className={`${hop} divide-y divide-border`}>
            {nen.tieuChi.map((tc, i) => (
              <li key={i} className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="min-w-0 flex-1 text-[13px] font-semibold text-foreground">
                    {i + 1}. {tc.label}
                    {tc.description ? <span className="font-normal text-muted-foreground"> — {tc.description}</span> : null}
                  </span>
                  {toiDaTieuChi(tc.levels) != null ? <span className="shrink-0 text-lg font-bold text-foreground">tối đa {toiDaTieuChi(tc.levels)}</span> : null}
                </div>
                <details className="mt-1.5 text-xs text-muted-foreground">
                  <summary className="cursor-pointer select-none text-primary-ink">Xem các mức điểm</summary>
                  <ul className="mt-1 space-y-0.5">
                    {tc.levels.map((m, j) => (
                      <li key={j}>
                        {m.points} — {m.label}
                        {m.desc ? ` · ${m.desc}` : ""}
                      </li>
                    ))}
                  </ul>
                </details>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {/* ── Lượt gần nhất ──────────────────────────────────────────────── */}
      {g ? (
        <section aria-label={`Lượt ${g.attemptNo}`} className="space-y-5">
          <p className="text-sm font-medium text-foreground">
            Lượt {g.attemptNo} — {NHAN_TRANG_THAI[g.status] ?? g.status}
            {g.score != null ? (
              <>
                {" · "}
                <strong>
                  {g.score}/{nen.totalPoints}
                </strong>{" "}
                — {g.passed ? "đạt" : "chưa đạt"}
              </>
            ) : null}
          </p>

          {g.tep.length > 0 ? (
            <ul aria-label="Tệp đã nộp" className="space-y-2">
              {g.tep.map((t) => (
                <li key={t.key} className={`${hop} flex items-center gap-3 p-3`}>
                  <span aria-hidden className="flex h-10 w-[60px] shrink-0 items-center justify-center rounded-md bg-foreground text-background">
                    <FileText className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-xs text-foreground">{t.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {mb(t.size)} MB{ngayNop(g.submittedAt) ? ` · nộp ${ngayNop(g.submittedAt)}` : ""} · lần {g.attemptNo}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : null}

          {/* Tiến trình 3 bước — chỉ vẽ thứ dữ liệu có (không có bước "đã có người mở chấm", không tên người chấm trước khi chấm). */}
          <ol aria-label="Tiến trình bài nộp" className="space-y-0">
            {buocTienTrinh(g).map((b, k, ds) => (
              <li key={b.id} className="relative flex gap-3 pb-5 last:pb-0">
                {k < ds.length - 1 ? <span aria-hidden className="absolute left-[7px] top-4 h-full w-0.5 bg-border" /> : null}
                <span
                  aria-hidden
                  className={`relative z-10 mt-0.5 h-4 w-4 shrink-0 rounded-full border-2 ${
                    b.xong ? "border-state-success-ink bg-state-success-ink" : b.hienTai ? "border-primary bg-primary" : "border-input bg-card"
                  }`}
                />
                <span className="min-w-0">
                  <span className={`block text-[13px] ${b.xong || b.hienTai ? "font-semibold text-foreground" : "text-muted-foreground"}`}>{b.nhan}</span>
                  {b.chiTiet ? <span className="block text-xs text-muted-foreground">{b.chiTiet}</span> : null}
                </span>
              </li>
            ))}
          </ol>

          {g.status === "SUBMITTED" ? (
            // Nói rõ đang chờ AI, và rằng hạn của họ được bảo vệ. Không nói thì một
            // tuần im lặng trông y hệt hệ thống nuốt mất bài.
            <p className="text-sm text-muted-foreground">
              Bài đã tới hàng chờ chấm. Nếu người chấm trễ hạn, hệ thống tự nới hạn
              của bạn đúng số ngày đã chờ — bạn không bị tính trễ vì việc đó.
            </p>
          ) : null}

          {g.diemTieuChi.length > 0 ? (
            <div className="space-y-2.5">
              {tieuDe(g.status === "NEEDS_REVISION" ? "Nhận xét của người chấm" : "Điểm theo tiêu chí")}
              <ul aria-label="Điểm từng tiêu chí" className={`${hop} divide-y divide-border`}>
                {g.diemTieuChi.map((d, i) => (
                  <li key={i} className="px-4 py-3">
                    <span className="flex items-center justify-between gap-3">
                      <span className="text-[13px] font-semibold text-foreground">{d.label}</span>
                      <span className="shrink-0 text-lg font-bold tabular-nums text-foreground">{diemTieuChiGon(d.points, d.toiDa)}</span>
                    </span>
                    <span className="block text-xs text-muted-foreground">{d.muc}</span>
                    {d.note ? <span className="mt-1 block text-[13px] text-foreground">{d.note}</span> : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {g.feedback ? (
            <p className="whitespace-pre-wrap rounded-xl bg-muted px-4 py-3 text-sm text-foreground">
              {g.feedback}
              {g.nguoiCham ? <span className="mt-1 block text-xs text-muted-foreground">— {g.nguoiCham}</span> : null}
            </p>
          ) : null}

          {/* Đính thêm tệp — chỉ khi lượt còn mở (đang chờ chấm). */}
          {g.status === "SUBMITTED" ? (
            <div className="space-y-2.5">
              {vungChon({ nhan: "Đính kèm tệp cho bài nộp", input: oTep, dis: dangTai || g.tep.length >= 5, onFile: (f) => void taiTep(f, g.submissionId) })}
              {theDangTai}
              <p className="text-xs text-muted-foreground">{`Còn ${5 - g.tep.length} tệp có thể đính thêm`}</p>
              {/* ⚠️ Ràng buộc §13.3 về dữ liệu của người KHÁC. Hệ thống không kiểm được điều này bằng mã, nên nó phải nằm ở nơi người nộp đọc trước khi chọn tệp. */}
              {luuYAnDanh}
            </div>
          ) : null}
        </section>
      ) : null}

      {/* ── Ô nộp ──────────────────────────────────────────────────────── */}
      {nen.nopDuoc ? (
        <section aria-label={g ? "Nộp lại" : "Bài làm của bạn"} className="space-y-3.5">
          {tieuDe(g ? "Nộp lại" : "Bài làm của bạn")}
          <textarea
            value={chu}
            onChange={(e) => setChu(e.target.value)}
            rows={4}
            maxLength={20_000}
            placeholder="Bài làm của bạn — hoặc ghi chú cho người chấm nếu bạn nộp bằng tệp…"
            aria-label="Bài làm của bạn"
            className="w-full rounded-lg border border-input bg-card px-3.5 py-2.5 text-sm outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-ring"
          />
          {/* Nộp bằng TỆP: đính tệp trước, phần chữ trở thành ghi chú cho người chấm (không bắt buộc). */}
          {vungChon({ nhan: "Đính tệp để nộp bằng tệp", input: oTepNop, dis: dangTai || (nen.nhap?.tep.length ?? 0) >= 5, onFile: (f) => void taiTep(f) })}
          {theDangTai}
          {(nen.nhap?.tep.length ?? 0) > 0 ? (
            <ul aria-label="Tệp sẽ nộp" className="space-y-2">
              {nen.nhap?.tep.map((t) => (
                <li key={t.key} className={`${hop} flex items-center gap-3 p-3`}>
                  <span aria-hidden className="flex h-10 w-[60px] shrink-0 items-center justify-center rounded-md bg-foreground text-background">
                    <FileText className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-xs text-foreground">📎 {t.name}</span>
                    <span className="block text-xs text-muted-foreground">({mb(t.size)}MB)</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          <p className="text-xs text-muted-foreground">Có thể nộp chỉ bằng tệp — khi đó phần chữ là ghi chú cho người chấm, không bắt buộc.</p>
          {luuYAnDanh}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={dangChay || dangTai || (chu.trim().length === 0 && (nen.nhap?.tep.length ?? 0) === 0)}
              onClick={nop}
              className={`${NUT_CHINH} h-12 px-6 max-[720px]:w-full`}
            >
              {nhanNut}
            </button>
            {/* Nói thẳng: nộp KHÔNG phải là xong. */}
            <p className="text-xs text-muted-foreground">Bài chỉ tính là hoàn thành khi người chấm cho đủ {nen.passPoints} điểm.</p>
          </div>
        </section>
      ) : g?.status === "SUBMITTED" ? (
        <p className="rounded-xl border border-border bg-muted px-4 py-3 text-sm">
          Bài đang chờ chấm — chưa nộp lại được.
        </p>
      ) : (
        <p className="rounded-xl border border-border bg-muted px-4 py-3 text-sm">
          Bài đã đạt. Không cần nộp lại.
        </p>
      )}
    </div>
  );
}

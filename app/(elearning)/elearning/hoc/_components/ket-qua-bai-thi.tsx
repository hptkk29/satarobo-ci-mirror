import type { ReactNode } from "react";
import { dongKetLuanLuot, lyDoChuaCoDapAn } from "@/lib/elearning/exam-result-pure";
import type { KetQuaThi } from "@/lib/elearning/exam-result-view";
import { gioVN } from "@/lib/format/thoi-gian-vn";

/**
 * XEM LẠI BÀI LÀM — phần HIỂN THỊ (Figma 308:7894). Chỉ vẽ cái `napKetQuaThi` trả về; KHÔNG tự ẩn/hiện đáp án
 * (chính sách xem đáp án đã quyết ở tầng dữ liệu — `choPhepXemDapAn` / `dung` / `dapAnDung` bị bỏ HẲN khi không được xem).
 *
 * ⚠️ Ba ô «Đúng / Sai / Chờ chấm» chỉ vẽ khi ĐƯỢC xem đáp án: khi không được xem thì cờ đúng/sai của từng câu đã bị bỏ, đếm lại từ
 * `cacCau` chỉ ra «0 đúng · 0 sai · N chờ chấm» — một con số nói dối. Hai ô «Điểm» và «Cần đạt» thì luôn có.
 */
function Nhan({ loai, children }: { loai: "dat" | "chua-dat" | "cho"; children: ReactNode }) {
  const mau =
    loai === "dat"
      ? "bg-state-success-soft text-state-success-ink"
      : loai === "chua-dat"
        ? "bg-state-danger-soft text-state-danger-ink"
        : "bg-state-warning-soft text-state-warning-ink";
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-[3px] text-xs font-semibold leading-4 ${mau}`}>
      <span aria-hidden className="h-1.5 w-1.5 rounded-[3px] bg-current" />
      {children}
    </span>
  );
}

function O({ nhan, gia, mau }: { nhan: string; gia: ReactNode; mau?: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-muted p-3.5">
      <dt className="text-xs leading-[18px] text-muted-foreground">{nhan}</dt>
      <dd className={`text-base font-semibold leading-6 ${mau ?? "text-foreground"}`}>{gia}</dd>
    </div>
  );
}

/** "Nộp 16/11 lúc 20:12" theo giờ Việt Nam. */
export function nopLucChu(d: Date | null): string | null {
  if (!d) return null;
  const t = gioVN(d);
  return `Nộp ${t.slice(8, 10)}/${t.slice(5, 7)} lúc ${t.slice(11, 16)}`;
}

export function KetQuaBaiThi({ kq }: { kq: KetQuaThi }) {
  const { luot } = kq;
  const choCham = luot.choChamTay;
  const nhan = choCham ? (
    <Nhan loai="cho">Chờ chấm</Nhan>
  ) : luot.passed == null ? null : luot.passed ? (
    <Nhan loai="dat">Đạt</Nhan>
  ) : (
    <Nhan loai="chua-dat">Chưa đạt</Nhan>
  );
  const dem = kq.choPhepXemDapAn
    ? {
        dung: kq.cacCau.filter((c) => c.dung === true).length,
        sai: kq.cacCau.filter((c) => c.dung === false).length,
        cho: kq.cacCau.filter((c) => c.dung === null).length,
      }
    : null;
  const nop = nopLucChu(luot.submittedAt);

  return (
    <div className="space-y-4">
      <header className="space-y-3.5 rounded-2xl border border-border bg-card p-5 sm:p-7">
        <div className="flex items-center gap-2.5">
          <h1 className="min-w-0 flex-1 text-lg font-semibold leading-[26px] text-foreground">Xem lại bài làm · lượt {luot.attemptNo}</h1>
          {nhan}
        </div>
        <p className="text-[13px] leading-5 text-muted-foreground">
          {kq.tenDe}
          {nop ? ` · ${nop}` : ""} · {dongKetLuanLuot(luot, kq.maxScore)}
        </p>
        <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          <O
            nhan="Điểm"
            gia={luot.totalScore == null ? "—" : `${luot.totalScore}/${kq.maxScore}`}
            mau={luot.passed === false ? "text-state-danger-ink" : luot.passed ? "text-state-success-ink" : undefined}
          />
          <O nhan="Cần đạt" gia={`${kq.passScore}/${kq.maxScore}`} />
          {dem ? (
            <>
              <O nhan="Đúng" gia={dem.dung} mau="text-state-success-ink" />
              <O nhan="Sai" gia={dem.sai} mau="text-state-danger-ink" />
              <O nhan="Chờ chấm" gia={dem.cho} />
            </>
          ) : null}
        </dl>
        {luot.feedback ? <p className="whitespace-pre-wrap rounded-[10px] bg-muted px-3 py-2 text-sm">{luot.feedback}</p> : null}
      </header>

      {kq.choPhepXemDapAn ? null : (
        <p role="note" className="rounded-xl border border-border bg-muted px-4 py-3 text-sm">
          {lyDoChuaCoDapAn(kq.chinhSachXemDapAn, kq.soLuotDaDung, kq.soLuotChoPhep)}
        </p>
      )}

      <ol aria-label="Các câu của bài" className="space-y-3">
        {kq.cacCau.map((c) => (
          <li key={c.thuTu} className="space-y-2 rounded-xl border border-border bg-card p-4">
            <div className="flex items-center gap-2">
              <p className="min-w-0 flex-1 text-xs font-semibold leading-4 text-muted-foreground">
                Câu {c.thuTu} · {c.points} điểm
              </p>
              {c.dung === true ? <Nhan loai="dat">Đúng</Nhan> : c.dung === false ? <Nhan loai="chua-dat">Sai</Nhan> : null}
            </div>
            <p className="text-sm font-semibold leading-[22px] text-foreground">{c.stem}</p>
            <p className="text-[13px] leading-5 text-muted-foreground">
              Em chọn:{" "}
              <span className="text-foreground">
                {c.daChon.length > 0 ? c.daChon.join(", ") : c.textAnswer ? c.textAnswer : "chưa trả lời"}
              </span>
            </p>
            {c.dapAnDung ? (
              <p className="text-[13px] leading-5 text-muted-foreground">
                Đáp án đúng: <span className="font-medium text-foreground">{c.dapAnDung.join(", ")}</span>
              </p>
            ) : null}
            {c.goiY ? (
              <p className="rounded-lg bg-muted px-3 py-2 text-[13px] leading-5 text-foreground">
                <span className="font-medium">Gợi ý: </span>
                {c.goiY}
              </p>
            ) : null}
            {c.giaiThich ? <p className="rounded-lg bg-muted px-3 py-2 text-[13px] leading-5 text-foreground">{c.giaiThich}</p> : null}
          </li>
        ))}
      </ol>
    </div>
  );
}

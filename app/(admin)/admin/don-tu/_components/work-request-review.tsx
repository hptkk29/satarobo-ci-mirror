"use client";

// app/(admin)/admin/don-tu/_components/work-request-review.tsx — cụm quyết định của MỘT đơn.
//
// Duyệt = áp hệ quả trong CÙNG quyết định (T-05): đổi ca / nghỉ / chỉnh công ghi trong một
// transaction; huỷ buổi / dạy thay áp thất bại thì đơn trả về Chờ duyệt kèm lý do — không bao giờ
// có đơn "đã duyệt" mà lịch chưa đổi.
//
// VÌ SAO HAI Ô CHỮ RIÊNG. Bản cũ dùng CHUNG một ô cho "ghi chú duyệt" và "lý do từ chối": gõ lý do
// từ chối xong lỡ tay bấm Duyệt thì đúng câu đó thành ghi chú duyệt, đi thẳng vào `writeAudit`
// (`reason`) và vào thông báo gửi người nộp. Nay mỗi nhánh có state riêng và chỉ hiện đúng một ô
// tại một thời điểm, nên không có đường nào để chữ của nhánh này rơi sang nhánh kia.
//
// Điều dễ vỡ: chặn "từ chối thiếu lý do" ở đây CHỈ là lớp thứ hai cho êm tay — server vẫn chặn
// (`decideRequestAction` trả "Nhập lý do từ chối"). Đừng bỏ lớp server để đỡ một lần gọi.
//
// TÊN TRỢ NĂNG CỦA HAI Ô CHỮ: `FieldLabel` dựng `<span>` (nó thay chỗ 40 nhãn cũ trong repo), KHÔNG
// phải `<label htmlFor>` — nên nó vẽ được chữ nhưng KHÔNG đặt tên cho ô. Thiếu tên thì trình đọc màn
// hình đọc "vùng nhập văn bản, trống" ngay tại thao tác nặng nhất của màn, mà ô "Lý do từ chối" lại
// là ô bắt buộc. Vì vậy mỗi textarea tự mang `id` + `aria-label`; `id` phải kèm `requestId` vì Sheet
// có thể dựng lại cho đơn khác.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { decideRequestAction } from "@/lib/cham-cong/request-actions";
import { FieldLabel } from "@/components/admin/ui/help-hint";
import { BTN_DANGER, BTN_OUTLINE, BTN_PRIMARY, FIELD } from "@/components/admin/cham-cong/classes";
import { cn } from "@/lib/utils";
import { BUOC_CONG, MUC_TRU_CONG, chuCong, laSoTruTienHopLe } from "@/lib/cham-cong/tru-cong";

type Mode = "idle" | "approve" | "reject";

const TEXTAREA = cn(FIELD, "h-20 w-full resize-y py-2 leading-snug");

export function WorkRequestReview({
  requestId,
  effectHint,
  effectCode,
  effectBlocked,
  subject,
  khungXinOt,
  gvThayChon,
  chonTru,
  onDone,
}: {
  requestId: string;
  /**
   * Câu "Khi duyệt sẽ: …". Tên prop GIỮ (hợp đồng §3.14); từ 06/10/2026 nội dung là `khiDuyetSe`
   * (`lib/cham-cong/tom-tat-don.ts`) — nói bằng dữ liệu của chính đơn, mọi loại đơn đều có câu.
   */
  effectHint: string | null;
  /** Mã sẽ ghi lên lưới nếu duyệt (CG, P…). Không phải đơn nào cũng ghi một mã. */
  effectCode?: string | null;
  /** Lý do `decide()` sẽ ném lỗi (đơn khuyết trường bắt buộc). Xem `EffectSummary.blocked`. */
  effectBlocked?: string | null;
  /** "Nguyễn A ngày 09/09" — ai, ngày nào, in trong khối xác nhận. */
  subject?: string | null;
  /** Đơn tăng ca: khung XIN — quản lý có thể THU HẸP trước khi duyệt (đợt 4). null = không phải OT. */
  khungXinOt?: { tu: string; den: string } | null;
  /**
   * Đơn NGHỈ BUỔI DẠY còn chờ: giáo viên có thể chọn dạy thay. Có (kể cả rỗng) ⇒ hiện ô "Giữ buổi học"; null/bỏ ⇒ không
   * phải đơn loại này. Chọn ⇒ duyệt nghỉ cho GV nhưng KHÔNG huỷ buổi (không sinh buổi bù).
   */
  gvThayChon?: { id: string; name: string }[] | null;
  /**
   * Đơn ĐI MUỘN / VỀ SỚM: quản lý BẮT BUỘC chọn trước khi xác nhận duyệt. "CONG" = trừ công (bước 0,25); "TIEN" = GV parttime, nhập
   * số tiền trực bị trừ. null = loại đơn khác.
   */
  chonTru: "CONG" | "TIEN" | null;
  onDone?: () => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [mode, setMode] = useState<Mode>("idle");
  const [approveNote, setApproveNote] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [rejectInvalid, setRejectInvalid] = useState(false);
  const [otTu, setOtTu] = useState(khungXinOt?.tu ?? "");
  const [otDen, setOtDen] = useState(khungXinOt?.den ?? "");
  const [gvThayId, setGvThayId] = useState("");
  // Không chọn sẵn: "" = chưa quyết.
  const [kieuCong, setKieuCong] = useState<"" | "GIU" | "TRU">("");
  const [mucTru, setMucTru] = useState(BUOC_CONG);
  const [tienTru, setTienTru] = useState("");
  const soTienTru = Number(tienTru || 0);
  const tienHopLe = soTienTru > 0 && laSoTruTienHopLe(soTienTru);
  const chuaChonCong = chonTru !== null && (kieuCong === "" || (chonTru === "TIEN" && kieuCong === "TRU" && !tienHopLe));

  function decide(decision: "APPROVED" | "REJECTED") {
    const note = (decision === "APPROVED" ? approveNote : rejectReason).trim() || null;
    if (decision === "REJECTED" && !note) {
      setRejectInvalid(true);
      toast.error("Nhập lý do từ chối");
      return;
    }
    start(async () => {
      // Khung OT chỉ gửi khi DUYỆT và quản lý ĐÃ SỬA — không sửa thì server duyệt đúng khung xin.
      const daSuaOt = khungXinOt && (otTu !== khungXinOt.tu || otDen !== khungXinOt.den);
      const res = await decideRequestAction({
        id: requestId,
        decision,
        note,
        ...(decision === "APPROVED" && daSuaOt ? { otTu, otDen } : {}),
        // Chỉ gửi khi DUYỆT và quản lý ĐÃ chọn người — không chọn ⇒ server huỷ buổi như cũ.
        ...(decision === "APPROVED" && gvThayChon && gvThayId ? { gvDayThayId: gvThayId } : {}),
        ...(decision === "APPROVED" && chonTru === "CONG" ? { truCong: kieuCong === "TRU" ? mucTru : 0 } : {}),
        ...(decision === "APPROVED" && chonTru === "TIEN" ? { truTienTruc: kieuCong === "TRU" ? soTienTru : 0 } : {}),
      });
      if (res.ok) {
        toast.success(
          decision === "APPROVED"
            ? res.note
              ? `Đã duyệt — ${res.note}`
              : "Đã duyệt đơn"
            : "Đã từ chối đơn",
        );
        setMode("idle");
        setApproveNote("");
        setRejectReason("");
        setRejectInvalid(false);
        router.refresh();
        onDone?.();
      } else {
        // Vẫn refresh khi lỗi: `applyError` mới vừa được ghi lên đơn, phải hiện ra ngay.
        toast.error(res.error);
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-3 border-t border-border pt-4">
      {/* Đơn KHUYẾT thì nói thẳng, đừng in cả hai câu. Bản trước hiện "duyệt sẽ báo lỗi" ở cột
          Thay đổi rồi ngay dưới vẫn hứa "Duyệt đơn này sẽ: ghi mốc giờ chỉnh tay…" — người duyệt
          đọc được lời hứa, bấm, rồi ăn hộp lỗi đỏ. */}
      {effectBlocked ? (
        <p className="rounded-lg bg-state-danger-soft p-3 text-sm text-state-danger-ink">
          Duyệt đơn này sẽ BÁO LỖI: {effectBlocked}. Từ chối và nhờ người nộp bổ sung rồi nộp lại.
        </p>
      ) : (
        effectHint && (
          <p className="rounded-lg bg-state-info-soft p-3 text-sm text-state-info-ink">
            <b>Khi duyệt sẽ:</b> {effectHint}.
          </p>
        )
      )}

      {mode === "idle" && (
        <div className="flex flex-wrap gap-2">
          {/* Nút Duyệt KHÔNG bị khoá kể cả khi biết sẽ hỏng: server mới là nơi quyết, và dữ liệu
              có thể đã được sửa ở tab khác kể từ lúc trang này dựng. Chỉ hạ nó xuống viền để
              "Từ chối" thành đường dễ đi hơn. */}
          <button
            type="button"
            onClick={() => setMode("approve")}
            disabled={pending}
            className={effectBlocked ? BTN_OUTLINE : BTN_PRIMARY}
          >
            Duyệt
          </button>
          <button
            type="button"
            onClick={() => {
              setRejectInvalid(false);
              setMode("reject");
            }}
            disabled={pending}
            className={BTN_OUTLINE}
          >
            Từ chối
          </button>
        </div>
      )}

      {mode === "approve" && (
        <div className="space-y-3 rounded-lg border border-border bg-muted/40 p-3">
          <p className="text-sm font-semibold text-foreground">
            Ghi {effectCode ?? "thay đổi"} cho {subject ?? "đơn này"}
          </p>
          {khungXinOt && (
            <div>
              <FieldLabel label="Khung tăng ca được duyệt" />
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="time"
                  aria-label="Duyệt từ giờ"
                  value={otTu}
                  onChange={(e) => setOtTu(e.target.value)}
                  className={cn(FIELD, "w-32")}
                />
                <span className="text-sm text-muted-foreground">đến</span>
                <input
                  type="time"
                  aria-label="Duyệt đến giờ"
                  value={otDen}
                  onChange={(e) => setOtDen(e.target.value)}
                  className={cn(FIELD, "w-32")}
                />
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Xin {khungXinOt.tu}–{khungXinOt.den}. Chỉ được thu hẹp; phút được trả là phần làm thật trong khung này, ngoài giờ ca.
              </p>
            </div>
          )}
          {chonTru && (
            <fieldset>
              <FieldLabel label={chonTru === "TIEN" ? "Tiền trực của ngày" : "Công của ngày"} required />
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-foreground">
                <label className="flex min-h-9 items-center gap-2">
                  <input type="radio" name={`cong-${requestId}`} checked={kieuCong === "GIU"} onChange={() => setKieuCong("GIU")} />
                  {chonTru === "TIEN" ? "Không trừ" : "Giữ nguyên công"}
                </label>
                <label className="flex min-h-9 items-center gap-2">
                  <input type="radio" name={`cong-${requestId}`} checked={kieuCong === "TRU"} onChange={() => setKieuCong("TRU")} />
                  {chonTru === "TIEN" ? "Trừ tiền" : "Trừ công"}
                </label>
                {kieuCong === "TRU" && chonTru === "TIEN" && (
                  <span className="flex items-center gap-2">
                    <input
                      autoFocus
                      inputMode="numeric"
                      aria-label="Số tiền trừ (đồng)"
                      placeholder="45.000"
                      value={tienTru ? Number(tienTru).toLocaleString("vi-VN") : ""}
                      onChange={(e) => setTienTru(e.target.value.replace(/\D/g, "").slice(0, 7))}
                      className={cn(FIELD, "w-36 tabular-nums")}
                    />
                    đ
                  </span>
                )}
                {kieuCong === "TRU" && chonTru === "CONG" && (
                  <select aria-label="Số công trừ" value={mucTru} onChange={(e) => setMucTru(Number(e.target.value))} className={cn(FIELD, "w-36")}>
                    {MUC_TRU_CONG.map((m) => (
                      <option key={m} value={m}>
                        {chuCong(m)} công
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {chonTru === "TIEN"
                  ? kieuCong === "TRU"
                    ? tienHopLe
                      ? "Trừ vào tiền trực của ngày đó, không âm. Tiền dạy giữ nguyên; ngày không có tiền trực thì không trừ được."
                      : "Nhập số tiền trừ (tối đa 1.000.000đ) để xác nhận duyệt."
                    : chuaChonCong
                      ? "Chọn một trong hai để xác nhận duyệt."
                      : "Tiền trực của ngày tính đủ như bình thường."
                  : chuaChonCong
                  ? "Chọn một trong hai để xác nhận duyệt."
                  : kieuCong === "TRU"
                    ? `Công ngày đó = công ca trừ ${chuCong(mucTru)} (không âm). Ngày đã ghi đè công thì số ghi đè được giữ.`
                    : "Công ngày đó tính đủ như bình thường."}
              </p>
            </fieldset>
          )}
          {gvThayChon && (
            <div>
              <FieldLabel label="Giữ buổi học — chọn giáo viên dạy thay" />
              <select
                id={`gv-thay-${requestId}`}
                aria-label="Giáo viên dạy thay (giữ buổi học)"
                value={gvThayId}
                onChange={(e) => setGvThayId(e.target.value)}
                className={cn(FIELD, "w-full")}
              >
                <option value="">Không — huỷ buổi như cũ</option>
                {gvThayChon.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
              <p className={cn("mt-1 text-xs", gvThayId ? "text-state-info-ink" : "text-state-warning-ink")}>
                {gvThayId
                  ? "Duyệt nghỉ cho giáo viên, buổi học VẪN diễn ra do người này dạy thay — không huỷ buổi, không thêm buổi bù."
                  : "Không chọn ⇒ buổi bị huỷ và sinh buổi bù cuối lịch."}
              </p>
            </div>
          )}
          <div>
            <FieldLabel label="Ghi chú duyệt (tuỳ chọn)" />
            <textarea
              id={`approve-note-${requestId}`}
              aria-label="Ghi chú duyệt (tuỳ chọn)"
              value={approveNote}
              onChange={(e) => setApproveNote(e.target.value)}
              maxLength={1000}
              placeholder="Người nộp đọc được ghi chú này."
              className={TEXTAREA}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => decide("APPROVED")} disabled={pending || chuaChonCong} className={BTN_PRIMARY}>
              {pending ? "Đang xử lý…" : "Xác nhận duyệt"}
            </button>
            <button type="button" onClick={() => setMode("idle")} disabled={pending} className={BTN_OUTLINE}>
              Huỷ
            </button>
          </div>
        </div>
      )}

      {mode === "reject" && (
        <div className="space-y-3 rounded-lg border border-state-danger-soft bg-card p-3">
          <div>
            <FieldLabel label="Lý do từ chối" required />
            <textarea
              id={`reject-reason-${requestId}`}
              aria-label="Lý do từ chối (bắt buộc)"
              aria-required
              value={rejectReason}
              onChange={(e) => {
                setRejectReason(e.target.value);
                if (rejectInvalid) setRejectInvalid(false);
              }}
              maxLength={1000}
              aria-invalid={rejectInvalid}
              aria-describedby={rejectInvalid ? `reject-err-${requestId}` : undefined}
              placeholder="Vì sao không duyệt — người nộp đọc nguyên văn câu này."
              className={TEXTAREA}
            />
            {rejectInvalid && (
              <p id={`reject-err-${requestId}`} className="mt-1 text-xs text-state-danger-ink">
                Nhập lý do từ chối.
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => decide("REJECTED")} disabled={pending} className={BTN_DANGER}>
              {pending ? "Đang xử lý…" : "Xác nhận từ chối"}
            </button>
            <button type="button" onClick={() => setMode("idle")} disabled={pending} className={BTN_OUTLINE}>
              Huỷ
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

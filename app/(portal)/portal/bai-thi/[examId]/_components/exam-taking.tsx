"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Clock, Loader2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { taoBoTuLuu, type CauTheoDoi } from "@/lib/portal/tu-luu-bai-thi";
import { saveAnswer, submitAttempt } from "../../actions";

type Choice = { id: string; text: string };
type Question = {
  eqId: string;
  type: string;
  text: string;
  points: number;
  choices: Choice[];
  /** MOBILE-25: câu một đáp án (nút tròn) hay nhiều đáp án (ô vuông) — máy chủ quyết bằng cùng phép chuẩn hoá của ứng dụng. BẮT BUỘC khai (luật 11). */
  chonMot: boolean;
  initialSelected: string[];
  initialText: string;
  /** MOBILE-17: revision của câu đang lưu lúc tải trang (`null` = chưa lưu). BẮT BUỘC khai (luật 11): quên truyền = mọi lần sửa đều thành xung đột. */
  revision: string | null;
  /** MOBILE-17: câu đã trả lời trên ứng dụng bằng dạng web không hiển thị được ⇒ khoá ô, giữ nguyên câu trả lời. */
  chiSuaTrenUngDung: boolean;
};

type AnswerState = { selected: string[]; text: string };
type ChuaLuu = { eqId: string; maLoi: string | null };

/** Câu không còn đường nào lưu thêm được ⇒ chỉ còn cách nộp phần đã lưu (người dùng phải chọn). */
const khongTheLuuThem = (c: ChuaLuu) => c.maLoi === "HET_GIO" || c.maLoi === "LUOT_DA_NOP";

export function ExamTaking({
  attemptId,
  title,
  deadlineMs,
  totalPoints,
  questions,
  diSauKhiNop = "/portal/ket-qua",
}: {
  attemptId: string;
  title: string;
  deadlineMs: number;
  totalPoints: number;
  questions: Question[];
  /** Nơi đi tới sau khi nộp — cổng học sinh truyền trang riêng của nó. */
  diSauKhiNop?: string;
}) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, AnswerState>>(() => {
    const init: Record<string, AnswerState> = {};
    for (const q of questions) {
      init[q.eqId] = { selected: q.initialSelected, text: q.initialText };
    }
    return init;
  });
  // Bản MỚI NHẤT trên màn — đọc được ngay trong hàm bất đồng bộ (state của lượt render cũ thì không).
  const answersRef = useRef(answers);
  const datCau = useCallback((eqId: string, next: AnswerState) => {
    answersRef.current = { ...answersRef.current, [eqId]: next };
    setAnswers(answersRef.current);
  }, []);
  const [, setNhip] = useState(0);
  // MOBILE-17: bản màn hình «đã thấy» của từng câu nằm trong bộ tự lưu, lấy lúc tải trang; làm mới dữ liệu trang KHÔNG đổi nó.
  const [boLuu] = useState(() =>
    taoBoTuLuu({
      luu: (eqId, cau, baseRevision) => saveAnswer({ attemptId, examQuestionId: eqId, selectedChoiceIds: cau.selected, textAnswer: cau.text, baseRevision }),
      revisionBanDau: Object.fromEntries(questions.map((q) => [q.eqId, q.revision])),
      khiDoi: () => setNhip((n) => n + 1),
    }),
  );
  const [khoaThem, setKhoaThem] = useState<ReadonlySet<string>>(new Set());
  const [chanNop, setChanNop] = useState<ChuaLuu[] | null>(null);
  const [loiNop, setLoiNop] = useState<string | null>(null);
  /** Đã nộp mà còn phần chưa lưu: GIỮ trang (chữ còn trên màn) và nêu tên câu không nằm trong bài. */
  const [daNopThieu, setDaNopThieu] = useState<string | null>(null);
  // Số thứ tự câu lấy một lần: `doSubmit` không được đổi theo props, nếu không đồng hồ đếm ngược dựng lại và tự nộp thêm lần nữa.
  const thuTuRef = useRef(questions.map((q) => q.eqId));
  const [remaining, setRemaining] = useState(() =>
    Math.max(0, Math.floor((deadlineMs - Date.now()) / 1000)),
  );
  const [submitting, setSubmitting] = useState(false);
  const submittedRef = useRef(false);
  // Hết giờ theo đồng hồ MÀN HÌNH mà máy chủ chưa chịu chốt (đồng hồ máy chạy nhanh) ⇒ thử lại cho tới khi máy chủ chốt, tối đa vài phút.
  const thuLaiRef = useRef<{ hen: ReturnType<typeof setTimeout> | null; lan: number }>({ hen: null, lan: 0 });
  const [thuLaiNhip, setThuLaiNhip] = useState(0);

  const doSubmit = useCallback(
    async (auto: boolean, boPhanChuaLuu = false) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      setSubmitting(true);
      setLoiNop(null);
      setChanNop(null);
      const mo = () => {
        submittedRef.current = false;
        setSubmitting(false);
      };
      // MOBILE-17: đẩy hết phần đang chờ và ĐỢI phần đang bay. Còn câu chưa lưu ⇒ bấm tay thì không nộp (trừ khi chính người dùng chọn nộp phần đã lưu vì không lưu thêm được nữa).
      const chuaLuu = await boLuu.xaHet();
      // MOBILE-25 — ĐỒNG HỒ HẾT GIỜ ⇒ luôn xin máy chủ chốt bản đang lưu (kể cả khi còn xung đột / lỗi mạng): sau hạn không câu nào lưu thêm được, chặn chỉ làm lượt đứng «đang làm».
      // Còn câu có thể cứu được thì kèm `chiKhiHetGio`: máy chủ chưa hết giờ là KHÔNG nộp.
      const khongCuuDuoc = chuaLuu.every(khongTheLuuThem);
      const nopPhanDaLuu = chuaLuu.length > 0 && (auto || (boPhanChuaLuu && khongCuuDuoc));
      if (chuaLuu.length > 0 && !nopPhanDaLuu) {
        mo();
        setChanNop(chuaLuu);
        toast.error(`Còn ${chuaLuu.length} câu chưa lưu được — bài CHƯA được nộp.`);
        return;
      }
      const hoiLaiSau = () => {
        if (!auto || thuLaiRef.current.lan >= 30) return;
        thuLaiRef.current.lan += 1;
        thuLaiRef.current.hen = setTimeout(() => setThuLaiNhip((n) => n + 1), 10_000);
      };
      let res: Awaited<ReturnType<typeof submitAttempt>>;
      try {
        // `giuTrang`: máy chủ không làm mới trang, để phần chữ chưa lưu còn nguyên trên màn sau khi nộp.
        res = nopPhanDaLuu
          ? await submitAttempt(attemptId, boLuu.daThay(), { giuTrang: true, ...(khongCuuDuoc ? {} : { chiKhiHetGio: true }) })
          : await submitAttempt(attemptId, boLuu.daThay());
      } catch {
        mo();
        const m = "Chưa xác nhận được là bài đã nộp — kiểm tra mạng rồi bấm «Nộp bài» lại.";
        setLoiNop(m);
        toast.error(m);
        hoiLaiSau();
        return;
      }
      if (res.ok) {
        const ten = (ids: string[]) => ids.map((id) => `Câu ${thuTuRef.current.indexOf(id) + 1}`).join(", ");
        const thieu = nopPhanDaLuu ? chuaLuu.map((c) => c.eqId) : [];
        const khacChot = (res.cauKhacBanDaChot ?? []).filter((id) => !thieu.includes(id));
        if (thieu.length > 0 || khacChot.length > 0) {
          const m = [
            `${auto ? "Hết giờ — đã nộp" : "Đã nộp"} các câu đã lưu.`,
            thieu.length > 0 ? `Phần chưa lưu của ${ten(thieu)} KHÔNG nằm trong bài.` : "",
            khacChot.length > 0 ? `${ten(khacChot)} trên màn này KHÁC bản được chấm (bản máy chủ đang giữ).` : "",
          ].filter(Boolean).join(" ");
          setDaNopThieu(m);
          toast.warning(m, { duration: 20_000 });
          return; // không mở lại nút Nộp, không rời trang
        }
        toast.success(auto ? "Hết giờ — đã nộp bài tự động" : "Đã nộp bài");
        router.push(diSauKhiNop);
        router.refresh();
        return;
      }
      if (res.ma === "CHUA_HET_GIO") {
        mo();
        setChanNop(chuaLuu);
        setLoiNop(res.error);
        hoiLaiSau();
        return;
      }
      if (res.cauKhac) hoiLaiSau();
      mo();
      if (res.cauKhac) {
        boLuu.nhanXungDotKhiNop(res.cauKhac, (eqId) => answersRef.current[eqId] ?? null);
        // Câu khác mà màn không có (đề vừa đổi) thì chỉ tải lại trang mới thấy được.
        if (res.cauKhac.some((c) => !answersRef.current[c.examQuestionId])) setLoiNop(`${res.error} Hãy tải lại trang để xem đủ câu.`);
        else setLoiNop(res.error);
      } else setLoiNop(res.error);
      toast.error(res.error ?? "Nộp bài thất bại");
    },
    [attemptId, router, diSauKhiNop, boLuu],
  );

  // Countdown.
  useEffect(() => {
    const t = setInterval(() => {
      const rem = Math.max(0, Math.floor((deadlineMs - Date.now()) / 1000));
      setRemaining(rem);
      if (rem <= 0) {
        clearInterval(t);
        void doSubmit(true);
      }
    }, 1000);
    return () => clearInterval(t);
  }, [deadlineMs, doSubmit]);

  useEffect(() => {
    if (thuLaiNhip > 0) void doSubmit(true);
  }, [thuLaiNhip, doSubmit]);
  useEffect(() => () => {
    if (thuLaiRef.current.hen) clearTimeout(thuLaiRef.current.hen);
  }, []);

  // Rời trang trong lúc còn hẹn lưu ⇒ đẩy đi luôn.
  useEffect(() => () => void boLuu.xaHet(), [boLuu]);

  function update(eqId: string, patch: Partial<AnswerState>) {
    const next = { ...answersRef.current[eqId]!, ...patch };
    datCau(eqId, next);
    boLuu.sua(eqId, next);
  }

  function toggleChoice(eqId: string, choiceId: string, single: boolean) {
    const cur = answersRef.current[eqId]!.selected;
    const selected = single
      ? [choiceId]
      : cur.includes(choiceId)
        ? cur.filter((c) => c !== choiceId)
        : [...cur, choiceId];
    update(eqId, { selected });
  }

  function dungBanDangLuu(eqId: string, khoa: boolean) {
    const ban = boLuu.dungBanMayChu(eqId);
    if (!ban) return;
    datCau(eqId, { selected: ban.selectedChoiceIds, text: ban.textAnswer });
    if (khoa) setKhoaThem((s) => new Set([...s, eqId]));
    setChanNop(null);
  }

  const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
  const ss = String(remaining % 60).padStart(2, "0");
  const low = remaining <= 60;
  const tong = boLuu.tongQuat();
  const soCau = (eqId: string) => questions.findIndex((q) => q.eqId === eqId) + 1;

  return (
    <div className="space-y-5">
      <div className="sticky top-[112px] z-10 -mx-4 flex items-center justify-between gap-2 border-b border-neutral-200 bg-neutral-50/95 px-4 py-2 backdrop-blur">
        <div className="min-w-0">
          <h1 className="truncate text-base font-bold text-neutral-900">
            {title}
          </h1>
          <p className="text-xs text-neutral-600">
            {questions.length} câu · {totalPoints} điểm
          </p>
        </div>
        <div
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-sm font-bold ${
            low ? "bg-red-100 text-red-700" : "bg-neutral-200 text-neutral-800"
          }`}
        >
          <Clock className="h-4 w-4" />
          {mm}:{ss}
        </div>
      </div>

      <ol className="space-y-4">
        {questions.map((q, i) => {
          const a = answers[q.eqId]!;
          const isChoice =
            q.type === "MULTIPLE_CHOICE" || q.type === "TRUE_FALSE";
          // Đang LƯU nhiều lựa chọn ở câu một đáp án (lưu từ bản web cũ): vẽ ô vuông để thấy đúng thứ đang lưu, bấm một ô là còn một.
          const dangNhieuODapAn = q.chonMot && a.selected.length > 1;
          const khoa = q.chiSuaTrenUngDung || khoaThem.has(q.eqId);
          const theoDoi = boLuu.trangThai(q.eqId);
          return (
            <li
              key={q.eqId}
              className="rounded-xl border border-neutral-200 bg-white p-4"
            >
              <div className="mb-3 flex items-start gap-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-orange-100 text-xs font-bold text-orange-700">
                  {i + 1}
                </span>
                <p className="min-w-0 whitespace-pre-wrap break-words text-sm font-medium text-neutral-900">
                  {q.text}
                  <span className="ml-2 text-xs font-normal text-neutral-500">
                    ({q.points} điểm)
                  </span>
                </p>
              </div>

              {khoa ? (
                <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                  Câu này đã được trả lời trên ứng dụng bằng dạng mà trang web không hiển thị được. Hãy xem và sửa trên ứng dụng — câu trả lời đó được giữ nguyên.
                </p>
              ) : isChoice ? (
                <div className="space-y-2 pl-8">
                  {dangNhieuODapAn && (
                    <p className="rounded-lg border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900">Câu này chỉ chọn MỘT đáp án. Đang lưu nhiều lựa chọn — hãy bấm lại đúng một đáp án.</p>
                  )}
                  {q.choices.map((c) => {
                    const checked = a.selected.includes(c.id);
                    return (
                      <label
                        key={c.id}
                        className={`flex cursor-pointer items-center gap-2 rounded-lg border p-2.5 text-sm ${
                          checked
                            ? "border-orange-400 bg-orange-50"
                            : "border-neutral-200 hover:bg-neutral-50"
                        }`}
                      >
                        <input
                          type={q.chonMot && !dangNhieuODapAn ? "radio" : "checkbox"}
                          name={q.eqId}
                          checked={checked}
                          onChange={() => toggleChoice(q.eqId, c.id, q.chonMot)}
                          disabled={submitting}
                          className="h-4 w-4"
                        />
                        <span>{c.text}</span>
                      </label>
                    );
                  })}
                </div>
              ) : q.type === "SHORT_ANSWER" ? (
                <input
                  value={a.text}
                  onChange={(e) => update(q.eqId, { text: e.target.value })}
                  disabled={submitting}
                  className="ml-8 w-[calc(100%-2rem)] rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-orange-400 focus:outline-none"
                  placeholder="Nhập câu trả lời…"
                />
              ) : (
                <textarea
                  value={a.text}
                  onChange={(e) => update(q.eqId, { text: e.target.value })}
                  disabled={submitting}
                  rows={5}
                  className="ml-8 w-[calc(100%-2rem)] rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-orange-400 focus:outline-none"
                  placeholder="Nhập bài làm… (giáo viên sẽ chấm)"
                />
              )}

              <TrangThaiCau
                theoDoi={theoDoi}
                daNop={daNopThieu !== null}
                choices={q.choices}
                laTracNghiem={isChoice}
                onThuLai={() => boLuu.thuLai(q.eqId)}
                onGiu={() => {
                  setChanNop(null);
                  boLuu.giuBanTrenMan(q.eqId, answersRef.current[q.eqId]!);
                }}
                onDung={() => dungBanDangLuu(q.eqId, theoDoi.maLoi === "CHI_SUA_TREN_UNG_DUNG")}
              />
            </li>
          );
        })}
      </ol>

      {daNopThieu && (
        <div role="alert" className="space-y-2 rounded-xl border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900">
          <p className="font-semibold">{daNopThieu}</p>
          <p>Chữ vẫn còn trên màn — chép lại nếu cần rồi xem kết quả.</p>
          <button
            type="button"
            onClick={() => {
              router.push(diSauKhiNop);
              router.refresh();
            }}
            className="min-h-11 rounded-lg bg-orange-700 px-4 py-2 text-sm font-semibold text-white"
          >
            Xem kết quả
          </button>
        </div>
      )}

      {(loiNop || chanNop) && (
        <div role="alert" className="space-y-2 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-800">
          {loiNop && <p>{loiNop}</p>}
          {chanNop && (
            <>
              <p className="font-semibold">
                Bài CHƯA được nộp. Câu trả lời của {chanNop.map((c) => `Câu ${soCau(c.eqId)}`).join(", ")} CHƯA được lưu (chữ vẫn còn trên màn — chép lại nếu cần).
              </p>
              {chanNop.every(khongTheLuuThem) && (
                <button
                  type="button"
                  onClick={() => doSubmit(false, true)}
                  disabled={submitting}
                  className="min-h-11 rounded-lg border border-red-400 bg-white px-4 py-2 text-sm font-semibold text-red-800 disabled:opacity-60"
                >
                  Nộp các câu đã lưu (không gồm phần chưa lưu)
                </button>
              )}
            </>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-4">
        <span role="status" className="flex items-center gap-1.5 text-xs text-neutral-600">
          {daNopThieu ? (
            <span className="font-semibold text-amber-800">Đã nộp phần đã lưu</span>
          ) : tong.chuaLuu > 0 ? (
            <span className="flex items-center gap-1.5 font-semibold text-red-700">
              <AlertTriangle className="h-3.5 w-3.5" /> {tong.chuaLuu} câu CHƯA lưu được
            </span>
          ) : tong.dangLuu > 0 ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Đang lưu…
            </>
          ) : (
            <>
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Đã lưu
              tự động
            </>
          )}
        </span>
        <button
          type="button"
          onClick={() => doSubmit(false)}
          disabled={submitting}
          className="min-h-11 rounded-lg bg-orange-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-800 disabled:opacity-60"
        >
          {daNopThieu ? "Đã nộp" : submitting ? "Đang nộp…" : "Nộp bài"}
        </button>
      </div>
    </div>
  );
}

/** Lỗi / xung đột của MỘT câu — luôn nói rõ câu trên màn chưa được lưu, và chỉ đè khi người dùng chọn. */
function TrangThaiCau({
  theoDoi,
  daNop,
  choices,
  laTracNghiem,
  onThuLai,
  onGiu,
  onDung,
}: {
  theoDoi: CauTheoDoi;
  /** Bài đã chốt mà màn còn ở lại: không còn đường lưu nào nên không hiện nút nào (nút phải nói thật). */
  daNop: boolean;
  choices: Choice[];
  laTracNghiem: boolean;
  onThuLai: () => void;
  onGiu: () => void;
  onDung: () => void;
}) {
  if (theoDoi.trangThai === "loi") {
    return (
      <div role="alert" className="mt-3 space-y-2 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">
        <p>
          <b>Chưa lưu được câu này.</b> {theoDoi.loi}
        </p>
        {!daNop && theoDoi.maLoi !== "HET_GIO" && theoDoi.maLoi !== "LUOT_DA_NOP" && (
          <button type="button" onClick={onThuLai} className="min-h-11 rounded-lg border border-red-400 bg-white px-4 py-2 text-sm font-semibold">
            Thử lưu lại
          </button>
        )}
      </div>
    );
  }
  if (theoDoi.trangThai !== "xung_dot" || !theoDoi.banMayChu) return null;
  const ban = theoDoi.banMayChu;
  const chiTrenApp = theoDoi.maLoi === "CHI_SUA_TREN_UNG_DUNG";
  const noiDung = laTracNghiem
    ? choices.filter((c) => ban.selectedChoiceIds.includes(c.id)).map((c) => c.text).join("; ")
    : ban.textAnswer;
  return (
    <div role="alert" className="mt-3 space-y-2 rounded-lg border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900">
      <p className="font-semibold">{theoDoi.loi}</p>
      <p>Bản đang lưu:</p>
      <p className="whitespace-pre-wrap break-words rounded-md bg-white p-2 text-neutral-800">
        {chiTrenApp ? "(trả lời trên ứng dụng — trang web không hiển thị được)" : noiDung || "(bỏ trống)"}
      </p>
      {daNop ? (
        <p className="font-semibold">Bài đã nộp — chữ trên ô này không nằm trong bài.</p>
      ) : (
      <div className="flex flex-wrap gap-2">
        {!chiTrenApp && (
          <button type="button" onClick={onGiu} className="min-h-11 rounded-lg bg-orange-700 px-4 py-2 text-sm font-semibold text-white">
            Giữ bản em đang viết
          </button>
        )}
        <button type="button" onClick={onDung} className="min-h-11 rounded-lg border border-amber-500 bg-white px-4 py-2 text-sm font-semibold">
          Dùng bản đang lưu
        </button>
      </div>
      )}
    </div>
  );
}

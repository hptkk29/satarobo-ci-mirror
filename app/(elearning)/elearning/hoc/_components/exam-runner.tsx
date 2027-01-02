"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Bell, Check, Clock, Info, X } from "lucide-react";
import { batDauThiAction, luuCauTraLoiAction, nopBaiAction } from "../_actions";
import { OSo } from "./o-nhap-so";
import { HopXacNhanNop } from "./hop-xac-nhan-nop";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { dauDungSai, laDungSai } from "@/lib/elearning/cau-thi-pure";
import { cauChuaLam as tinhCauChuaLam, dongDemChu, nhanGioMoLai } from "@/lib/elearning/nop-bai-thi-pure";
import { datDangMoLuotThi } from "./chuyen-bai";
import { nhanLoaiCau } from "@/lib/elearning/nhan-loai-cau";
import { gioVN } from "@/lib/format/thoi-gian-vn";
import { NUT_CHINH, NUT_PHU } from "../../_components/ui/dieu-khien";

/**
 * EL-14d — LÀM MỘT BÀI THI.
 *
 * ⚠️ Câu trả lời LƯU DẦN từng câu ngay khi bấm. Gom lại tới lúc nộp là để mất mạng
 * mười giây trở thành mất cả bài — và người học không làm gì sai.
 *
 * ⚠️ Đồng hồ trên màn hình chỉ để NHÌN. Hết giờ là server phán (`startedAt` +
 * `durationMin` + ân hạn); đồng hồ trình duyệt sửa được bằng một dòng trong bảng
 * điều khiển, và người sửa được thêm bao nhiêu thời gian tuỳ thích.
 *
 * ⚠️ Đáp án đúng KHÔNG có trong dữ liệu trang này. Server chỉ gửi xuống nhãn và mã
 * lựa chọn — bơm cả câu hỏi xuống là gửi kèm đáp án trong thân phản hồi.
 */

export type CauDeThi = {
  examQuestionId: string;
  stem: string;
  type: string;
  points: number;
  luaChon: { ma: string; nhan: string }[];
  /** Lựa chọn đã lưu từ lần trước (tải lại trang thì còn nguyên). */
  daChon: string[];
  textAnswer: string | null;
  /** Câu NHẬP SỐ: đơn vị cạnh ô nhập (đáp án/sai số KHÔNG có ở đây). */
  donVi?: string | null;
};

/**
 * Dấu đo "bấm Bắt đầu → màn thi hiện" bằng Performance API (đọc được ở DevTools / Playwright: `performance.getEntriesByType("measure")`).
 *
 * Vì sao có: đo 25–26/10/2026 trên TEST thấy MỘT lần mở bài thi mất ~9 giây (action 127 ms, không long task phía client) rồi KHÔNG tái
 * hiện ở hai lượt đo kế tiếp (277 ms / 257 ms). Không có dấu đo thì lần sau vẫn không biết thời gian mất ở máy chủ, ở mạng hay ở
 * trình duyệt. Ba đoạn: `el-thi:action` (bấm → server action trả), `el-thi:sau-action` (action trả → màn thi hiện, gồm
 * `router.refresh()`), `el-thi:tong`. Không gửi đi đâu, không ghi log: chỉ nằm trong bộ nhớ trình duyệt.
 * Nhờ chính các dấu này mới thấy: sau hotfix #994, 11/14 mẫu trên TEST có `sau-action` ≈ 3,9 s (action chỉ ~95 ms) — màn thi chờ bản cập nhật RSC.
 * Đã sửa bằng cầu nối `luotCauNoi` (mở từ kết quả của action); giữ nguyên các dấu đo để đo lại sau mỗi lần deploy.
 */
/** Sau khi action xong, chờ RSC mới mang lượt về tối đa chừng này rồi trả nút (mạng/máy chủ nghẽn). */
const HAN_CHO_RSC_MS = 20_000;

const DAU_DO = ["el-thi:bam", "el-thi:action-xong", "el-thi:man-thi-hien"] as const;
function danhDau(ten: "bam" | "action-xong" | "man-thi-hien"): void {
  try {
    const t = `el-thi:${ten}`;
    if (ten === "bam") for (const d of DAU_DO) performance.clearMarks(d);
    performance.mark(t);
    if (ten !== "bam" && performance.getEntriesByName("el-thi:bam", "mark").length === 0) return;
    if (ten === "action-xong") performance.measure("el-thi:action", "el-thi:bam", t);
    if (ten === "man-thi-hien") {
      performance.measure("el-thi:tong", "el-thi:bam", t);
      if (performance.getEntriesByName("el-thi:action-xong", "mark").length > 0) {
        performance.measure("el-thi:sau-action", "el-thi:action-xong", t);
      }
    }
  } catch {
    /* môi trường không có Performance API: bỏ qua, không ảnh hưởng làm bài */
  }
}

const chonNhieu = (t: string) => t === "MULTIPLE";
const caTuLuan = (t: string) => t === "SHORT_ANSWER" || t === "ESSAY";
const caNhapSo = (t: string) => t === "NUMERIC";

/** Nhãn loại câu cho dòng trên tiêu đề câu (khung «Làm bài» — Figma). Loại ngoài bảng ⇒ rơi về cách đoán theo dữ liệu thật của câu. */
function nhanDangCau(c: CauDeThi): string {
  if (caNhapSo(c.type)) return "NHẬP SỐ";
  if (c.type === "ESSAY") return "TỰ LUẬN";
  if (c.type === "SHORT_ANSWER") return "TRẢ LỜI NGẮN";
  if (laDungSai(c.type, c.luaChon.length)) return "ĐÚNG HAY SAI";
  return chonNhieu(c.type) ? "CHỌN NHIỀU ĐÁP ÁN" : "CHỌN MỘT ĐÁP ÁN";
}

/** Dòng gợi ý dưới các lựa chọn — chỉ nói điều CÓ THẬT: câu chọn lưu ngay khi bấm; ô chữ/ô số lưu khi rời ô. */
function goiYCau(c: CauDeThi): string {
  if (caTuLuan(c.type) || caNhapSo(c.type)) return "Câu trả lời được lưu khi bạn chuyển khỏi ô nhập.";
  return chonNhieu(c.type)
    ? "Chọn tất cả đáp án đúng. Câu trả lời được lưu ngay khi bạn chọn."
    : "Chọn một đáp án. Câu trả lời được lưu ngay khi bạn chọn.";
}

const chuCai = (i: number) => String.fromCharCode(65 + (i % 26));

function gioPhut(d: Date): string {
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function dinhDang(giay: number): string {
  const m = Math.max(0, Math.floor(giay / 60));
  const s = Math.max(0, giay % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function ExamRunner(props: {
  enrollmentId: string;
  lessonId: string;
  tenDe: string;
  durationMin: number;
  passScore: number;
  maxScore: number;
  soLuotConLai: number;
  /** Có = đang làm dở; không có = chưa bắt đầu. */
  luotDangLam: {
    attemptId: string;
    conLaiGiay: number;
    cacCau: CauDeThi[];
  } | null;
  /** Kết quả lượt gần nhất, nếu đã nộp. */
  /** ISO — còn phải chờ giãn cách tới lúc này mới thi lại được; `null` = không chờ. Chỉ để NÓI cho người học; server vẫn là bên từ chối. */
  moLaiLuc: string | null;
  /** Số hiệu chứng nhận của lượt học (nếu đã được cấp). */
  chungNhanCode: string | null;
  /** Màn «Bắt đầu» (Figma): số câu · tổng lượt · loại câu có trong đề. Tuỳ chọn — thiếu thì ô tương ứng không vẽ. */
  soCau?: number;
  tongLuot?: number;
  dangCau?: string[];
  ketQuaGanNhat: {
    status: string;
    totalScore: number | null;
    passed: boolean | null;
    nopLuc?: string | null;
    choCham?: { thuTu: number; loai: string }[];
    /** Lượt do hệ thống đóng vì hết giờ (màn «Hết giờ làm bài»). */
    hetGio?: boolean;
    soCauDaTraLoi?: number;
  } | null;
}) {
  const router = useRouter();
  // ⚠️ KHÔNG dùng `useTransition` cho "đang mở / đang nộp". React 19 GỘP các async transition chồng nhau thành MỘT lô: `isPending`
  // của nút này không về false (và bản cập nhật RSC của `router.refresh()` không được commit) chừng nào còn một async transition
  // KHÁC, không liên quan, chưa xong. Đo trên TEST 25–26/10/2026: server action 127 ms, không long task phía client, mà giao diện
  // đứng ở bản cũ ("Đang mở…" + Bài trước/Bài sau) tới ~9 s. Ca `[ER-12]` tái hiện đúng cơ chế đó. Trạng thái cục bộ rõ ràng thì
  // chỉ phụ thuộc vào lời gọi của CHÍNH nút này.
  const [dangMo, setDangMo] = useState(false);
  const [dangNop, setDangNop] = useState(false);
  const [hopNop, setHopNop] = useState(false);
  const [choLau, setChoLau] = useState(false);
  // Hết giãn cách giữa hai lượt: chỉ đổi SAU mount (không dùng đồng hồ trình duyệt lúc render — SSR/hydrate sẽ lệch). Server vẫn là
  // bên từ chối nếu đồng hồ máy người dùng sai.
  const [hetCho, setHetCho] = useState(false);
  useEffect(() => {
    // `moLaiLuc` đổi (vừa nộp thêm một lượt, giãn cách mới) ⇒ đồng hồ chờ mới: không để cờ của lần trước che.
    setHetCho(false);
    if (!props.moLaiLuc) return;
    const conLaiMs = new Date(props.moLaiLuc).getTime() - Date.now();
    if (conLaiMs <= 0) {
      setHetCho(true);
      return;
    }
    const t = setTimeout(() => setHetCho(true), Math.min(conLaiMs, 2_000_000_000));
    return () => clearTimeout(t);
  }, [props.moLaiLuc]);
  const cho = props.moLaiLuc && !hetCho ? nhanGioMoLai(props.moLaiLuc) : null;
  // Đã gọi `router.refresh()` mà RSC mới chưa mang lượt về — có hạn chờ (xem `HAN_CHO_RSC_MS`).
  const [choRsc, setChoRsc] = useState(false);
  // ⚠️ CẦU NỐI: lượt do CHÍNH action `batDauThi` trả về (server dựng, đã lọc đáp án đúng). Màn thi mở NGAY khi action xong, KHÔNG chờ
  // bản cập nhật RSC của `router.refresh()` commit. Đo TEST 26/10/2026 (14 mẫu): action ~95 ms nhưng commit RSC bị giữ ~3,9 s (median
  // `el-thi:tong` 4016 ms) — đổi bộ đếm 4000→9000 ms thì màn thi hiện lúc 9 s, tức commit chỉ tới khi có một lần render khác. Props
  // của server vẫn là NGUỒN SỰ THẬT: có props thì dùng props, cầu nối chỉ lấp khoảng chờ rồi bị xoá khi props xác nhận.
  const [luotCauNoi, setLuotCauNoi] = useState<NonNullable<typeof props.luotDangLam> | null>(null);
  const luot = props.luotDangLam ?? luotCauNoi;

  // Quá 4 giây vẫn "Đang mở…" ⇒ nói thật là đang lâu hơn thường, để người học không bấm lại / tải lại trang mà không hiểu vì sao.
  useEffect(() => {
    if (!dangMo) {
      setChoLau(false);
      return;
    }
    const t = setTimeout(() => setChoLau(true), 4000);
    return () => clearTimeout(t);
  }, [dangMo]);

  // Lối thoát: action đã xong (lượt ĐÃ tạo) mà RSC mới không về sau `HAN_CHO_RSC_MS` ⇒ trả nút bấm lại. Bấm lại AN TOÀN: server trả
  // đúng lượt đang dở thay vì tạo lượt mới (`batDauThi` → nhánh `dangMo`), nên không đốt thêm lượt nào.
  useEffect(() => {
    if (!choRsc) return;
    const t = setTimeout(() => {
      if (luotCauNoi) {
        // Đang thi bằng bản cầu nối (bài thi ĐÃ hiện) mà RSC chưa về: KHÔNG làm phiền người đang thi, KHÔNG trả nút "Bắt đầu".
        // Nút nối trang vẫn ẩn (lượt đang tính giờ). Thử đồng bộ nền lại một lần, im lặng.
        setChoRsc(false);
        router.refresh();
        return;
      }
      setChoRsc(false);
      setDangMo(false);
      datDangMoLuotThi(false);
      toast.message("Chưa tải được bài thi. Bấm “Bắt đầu làm bài” để thử lại — lượt của bạn vẫn được giữ, không bị tính thêm.");
    }, HAN_CHO_RSC_MS);
    return () => clearTimeout(t);
    // `router` cố ý KHÔNG nằm trong deps: bộ đếm chỉ được khởi động lại khi `choRsc`/cầu nối ĐỔI, không phải mỗi lần render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [choRsc, luotCauNoi]);

  // Gỡ khỏi trang (rời bài, lỗi dựng lại) ⇒ trả kho "đang mở lượt" về false, kẻo nút nối trang biến mất mãi ở bài khác.
  useEffect(() => () => datDangMoLuotThi(false), []);

  const [conLai, setConLai] = useState(luot?.conLaiGiay ?? 0);
  const [traLoi, setTraLoi] = useState<Record<string, string[]>>(
    Object.fromEntries((luot?.cacCau ?? []).map((c) => [c.examQuestionId, c.daChon])),
  );
  const [chuText, setChuText] = useState<Record<string, string>>(
    Object.fromEntries(
      (luot?.cacCau ?? []).map((c) => [c.examQuestionId, c.textAnswer ?? ""]),
    ),
  );
  const dangLuu = useRef(new Set<string>());
  // Khung «Làm bài» (Figma): mỗi lần MỘT câu + giờ lưu gần nhất. Hai thứ này chỉ là trạng thái HIỂN THỊ — không đổi dữ liệu nào.
  const [cauHienTai, setCauHienTai] = useState(0);
  const [luuLuc, setLuuLuc] = useState<string | null>(null);
  // Di động (< 720px): «Danh sách câu» mở thành sheet (Figma 308:3021). Chỉ là trạng thái hiển thị.
  const [moDanhSach, setMoDanhSach] = useState(false);

  /**
   * ⚠️ ĐỒNG BỘ LẠI CẢ BA state khi lượt thi đổi.
   *
   * `useState` chỉ đọc giá trị khởi tạo ở lượt kết xuất ĐẦU TIÊN — mà lượt đầu tiên
   * là lúc chưa bấm "Bắt đầu", khi `luot` còn `null`. Sau khi bấm,
   * `router.refresh()` đưa props mới xuống nhưng state vẫn giữ giá trị cũ. Hậu quả:
   *
   *  · đồng hồ đứng 0:00 và banner "Hết giờ" hiện ngay giây đầu của bài thi;
   *  · câu ĐÃ LƯU không hiện lại là đã chọn — người học tưởng mình mất bài và làm
   *    lại từ đầu.
   *
   * Cùng một lớp lỗi với `dangHuy` ở trình tải video: state không đổi trong lượt
   * gọi đã đóng gói nó.
   */
  const attemptId = luot?.attemptId ?? null;
  useEffect(() => {
    if (!luot) {
      setDangNop(false); // nộp xong: trang về bản không có lượt dở
      return;
    }
    // Màn thi đã hiện. Nếu là bản của SERVER (props) thì trang tự ẩn nút nối (`anChuyenBai`) và kho phía client hết việc. Nếu mới là
    // bản CẦU NỐI thì trang vẫn là bản cũ ⇒ GIỮ kho "đang mở lượt" (nút nối tiếp tục ẩn) và GIỮ `choRsc` (đang chờ server xác nhận).
    if (props.luotDangLam) {
      datDangMoLuotThi(false);
      setChoRsc(false);
    }
    setDangMo(false);
    danhDau("man-thi-hien");
    setCauHienTai(0);
    setLuuLuc(null);
    setConLai(luot.conLaiGiay);
    setTraLoi(
      Object.fromEntries(luot.cacCau.map((c) => [c.examQuestionId, c.daChon])),
    );
    setChuText(
      Object.fromEntries(
        luot.cacCau.map((c) => [c.examQuestionId, c.textAnswer ?? ""]),
      ),
    );
    // Chỉ chạy khi ĐỔI LƯỢT, không chạy mỗi lần props về: chạy mỗi lần là ghi đè
    // lựa chọn người học vừa bấm bằng bản trên máy chủ, và ô họ vừa tích nhảy về.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attemptId]);

  // Server đã xác nhận lượt (bản cập nhật RSC về, kể cả chậm): bỏ cầu nối, trả kho "đang mở lượt", hết chờ. Props cùng `attemptId` với
  // cầu nối nên effect ở trên KHÔNG chạy lại ⇒ lựa chọn người học vừa bấm không bị ghi đè.
  const daXacNhan = props.luotDangLam?.attemptId ?? null;
  useEffect(() => {
    if (!daXacNhan) return;
    datDangMoLuotThi(false);
    setChoRsc(false);
    setLuotCauNoi(null);
  }, [daXacNhan]);

  // ── Đồng hồ đếm ngược ─────────────────────────────────────────────────────
  useEffect(() => {
    if (!luot) return;
    const t = setInterval(() => setConLai((x) => Math.max(0, x - 1)), 1000);
    return () => clearInterval(t);
  }, [luot]);

  const luuCau = (examQuestionId: string, chon: string[], text: string | null) => {
    // Chặn chồng lệnh cho CÙNG một câu: bấm nhanh hai lần thì lệnh sau có thể về
    // trước, và lựa chọn cũ ghi đè lựa chọn mới.
    if (dangLuu.current.has(examQuestionId)) return;
    dangLuu.current.add(examQuestionId);
    void luuCauTraLoiAction({
      attemptId: luot!.attemptId,
      examQuestionId,
      chon: chon.map(Number).filter(Number.isInteger),
      textAnswer: text,
    })
      .then((r) => {
        // ⚠️ Lỗi lưu một câu KHÔNG được làm hỏng cả bài. Báo nhẹ rồi thôi — người
        // học vẫn làm tiếp được, và nút Nộp vẫn còn đó.
        if (!r.ok) toast.error(r.error.message);
        else setLuuLuc(gioPhut(new Date()));
      })
      .finally(() => dangLuu.current.delete(examQuestionId));
  };

  const chon = (c: CauDeThi, ma: string) => {
    const cu = traLoi[c.examQuestionId] ?? [];
    const moi = chonNhieu(c.type)
      ? cu.includes(ma)
        ? cu.filter((x) => x !== ma)
        : [...cu, ma].sort()
      : [ma];
    setTraLoi((s) => ({ ...s, [c.examQuestionId]: moi }));
    luuCau(c.examQuestionId, moi, chuText[c.examQuestionId] ?? null);
  };

  const batDauThi = async () => {
    if (dangMo) return; // chặn bấm đúp trong lúc đang mở
    // ⚠️ Ẩn nút "Bài trước/Bài sau" NGAY, trước khi gọi server: lượt thi sắp được tạo và tính giờ, mà trang còn là bản cũ
    // (chưa có lượt) cho tới khi RSC mới về — bấm nối trang lúc đó là rời một lượt người học chưa hề thấy đề.
    setDangMo(true);
    datDangMoLuotThi(true);
    danhDau("bam");
    try {
      const r = await batDauThiAction({
        enrollmentId: props.enrollmentId,
        lessonId: props.lessonId,
      });
      danhDau("action-xong");
      if (!r.ok) {
        toast.error(r.error.message);
        setDangMo(false);
        datDangMoLuotThi(false);
        return;
      }
      // Có `luot` từ server ⇒ mở màn thi NGAY (effect trên `attemptId` đặt lại `dangMo`); `router.refresh()` chỉ đồng bộ nền.
      // Không có (server cũ) ⇒ đường cũ: giữ `dangMo` = true cho tới khi lượt xuất hiện trong props, không trả sớm: trả sớm là
      // nút "Bắt đầu làm bài" bật lại trong lúc lượt đã tạo — bấm lần nữa là gọi action thừa.
      if (r.data.luot) setLuotCauNoi(r.data.luot);
      setChoRsc(true);
      router.refresh();
    } catch {
      // Mất mạng / máy chủ trả lỗi hệ thống: trả nút về và nói rõ, thay vì để "Đang mở…" rồi lặng lẽ không có gì.
      toast.error("Không mở được bài thi — kiểm tra kết nối rồi thử lại");
      setDangMo(false);
      datDangMoLuotThi(false);
    }
  };

  const nop = async () => {
    if (dangNop) return;
    setDangNop(true);
    try {
      // ⚠️ Chốt lưu câu NHẬP SỐ còn dở TRƯỚC khi nộp: bấm "Nộp" ngay sau khi gõ thì lệnh lưu ở `onBlur` có thể bị chồng/bỏ (`dangLuu`) hoặc chưa về — máy chủ chấm
      // theo bản đã LƯU, không theo ô đang hiện. Chờ từng lệnh xong rồi mới nộp; lỗi lưu thì dừng, không nộp bản cũ.
      for (const c of luot!.cacCau) {
        if (!caNhapSo(c.type)) continue;
        const hienTai = chuText[c.examQuestionId] ?? "";
        if (hienTai === (c.textAnswer ?? "") && !dangLuu.current.has(c.examQuestionId)) continue;
        const kq = await luuCauTraLoiAction({ attemptId: luot!.attemptId, examQuestionId: c.examQuestionId, chon: [], textAnswer: hienTai });
        if (!kq.ok) {
          toast.error(kq.error.message);
          setDangNop(false);
          return;
        }
      }
      const r = await nopBaiAction({ attemptId: luot!.attemptId });
      if (!r.ok) {
        toast.error(r.error.message);
        setDangNop(false);
        return;
      }
      toast.success(
        r.data.choChamTay
          ? "Đã nộp — bài có câu tự luận, chờ người chấm"
          : r.data.passed
            ? `Đã nộp — đạt ${r.data.totalScore}/${props.maxScore}`
            : `Đã nộp — chưa đạt (${r.data.totalScore}/${props.maxScore})`,
      );
      // `dangNop` giữ true tới khi lượt dở biến khỏi props (effect trên `attemptId`).
      // Cầu nối (nếu còn) hết nghĩa: lượt đã nộp. Nếu server CHƯA kịp xác nhận lượt (props vẫn không có) thì phải tự gỡ, kẻo màn
      // thi ở lại mãi; kho "đang mở lượt" cũng trả về để nút nối trang hiện lại.
      if (!props.luotDangLam) {
        setLuotCauNoi(null);
        setChoRsc(false);
        datDangMoLuotThi(false);
      }
      router.refresh();
    } catch {
      toast.error("Không nộp được bài — kiểm tra kết nối rồi bấm Nộp bài lại");
      setDangNop(false);
    }
  };

  // ── Chưa bắt đầu ──────────────────────────────────────────────────────────
  if (!luot) {
    const oVuong = "rounded-xl bg-muted p-3.5";
    const canNguoiCham = (props.dangCau ?? []).some((t) => t === "ESSAY" || t === "SHORT_ANSWER");
    const hetGio = props.ketQuaGanNhat?.hetGio === true ? props.ketQuaGanNhat : null;
    // «Đã nộp» chỉ vẽ khi KHÔNG phải lượt hết giờ (lượt hết giờ có màn riêng ngay dưới, cùng một thông tin chờ chấm).
    const choCham = props.ketQuaGanNhat?.status === "PENDING_GRADE" && !hetGio ? props.ketQuaGanNhat : null;
    // "20:12 · 16/11" theo giờ Việt Nam (không phụ thuộc múi giờ máy ⇒ không lệch giữa SSR và trình duyệt).
    const nopLucChu = (() => {
      const iso = (choCham ?? hetGio)?.nopLuc;
      if (!iso) return null;
      const t = gioVN(new Date(iso));
      return `${t.slice(11, 16)} · ${t.slice(8, 10)}/${t.slice(5, 7)}`;
    })();
    return (
      <div className="space-y-4" data-trang-thai-thi={dangMo ? "dang-mo" : "chua-bat-dau"}>
        {hetGio ? (
          <section aria-label="Hết giờ làm bài" className="flex flex-col items-center gap-4 rounded-2xl border border-border bg-card p-6 text-center sm:p-12">
            <span className="flex h-14 w-14 items-center justify-center rounded-[10px] bg-state-warning-soft text-state-warning-ink">
              <Clock aria-hidden className="h-7 w-7" />
            </span>
            <h2 className="text-2xl font-bold leading-8 text-foreground">Hết giờ làm bài</h2>
            <p className="text-sm leading-[22px] text-muted-foreground">
              Bài đã được nộp tự động{nopLucChu ? ` lúc ${nopLucChu.split(" · ")[0]}` : ""}
              {hetGio.soCauDaTraLoi != null && props.soCau != null
                ? ` với ${hetGio.soCauDaTraLoi}/${props.soCau} câu đã trả lời`
                : ""}
              .
            </p>
            <dl className="w-full max-w-[460px] text-left text-[13px] leading-5">
              <div className="flex gap-3 border-b border-border py-2.5">
                <dt className="min-w-0 flex-1 text-muted-foreground">Phần máy chấm</dt>
                <dd className="shrink-0 font-semibold text-foreground">Đã có điểm</dd>
              </div>
              {hetGio.status === "PENDING_GRADE" ? (
                <div className="flex gap-3 border-b border-border py-2.5">
                  <dt className="min-w-0 flex-1 text-muted-foreground">Câu cần người chấm</dt>
                  <dd className="shrink-0 font-semibold text-foreground">Chờ chấm</dd>
                </div>
              ) : null}
              {props.tongLuot != null ? (
                <div className="flex gap-3 border-b border-border py-2.5">
                  <dt className="min-w-0 flex-1 text-muted-foreground">Lượt đã dùng</dt>
                  <dd className="shrink-0 font-semibold text-foreground">
                    {Math.max(0, props.tongLuot - props.soLuotConLai)} / {props.tongLuot}
                  </dd>
                </div>
              ) : null}
            </dl>
            <Link href={`/elearning/hoc/${props.enrollmentId}/${props.lessonId}/ket-qua`} className={NUT_CHINH + " h-12"}>
              Xem kết quả
            </Link>
          </section>
        ) : null}
        {choCham ? (
          <section aria-label="Bài đã nộp" className="flex flex-col items-center gap-4 rounded-2xl border border-border bg-card p-6 text-center sm:p-12">
            <span className="flex h-14 w-14 items-center justify-center rounded-[10px] bg-state-success-soft text-state-success-ink">
              <Check aria-hidden className="h-7 w-7" />
            </span>
            <h2 className="text-2xl font-bold leading-8 text-foreground">Đã nộp bài</h2>
            <p className="text-sm leading-[22px] text-muted-foreground">
              {nopLucChu ? `Nộp lúc ${nopLucChu}. ` : ""}Phần máy chấm có điểm ngay. Câu cần người chấm sẽ có điểm sau khi được chấm.
            </p>
            {choCham.choCham && choCham.choCham.length > 0 ? (
              <ul aria-label="Câu chờ chấm" className="w-full max-w-[460px] text-left text-[13px] leading-5">
                {choCham.choCham.map((c) => (
                  <li key={c.thuTu} className="flex gap-3 border-b border-border py-2.5">
                    <span className="min-w-0 flex-1 text-muted-foreground">
                      Câu {c.thuTu} · {nhanLoaiCau(c.loai)}
                    </span>
                    <span className="shrink-0 font-semibold text-foreground">Chờ chấm</span>
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="flex w-full items-start gap-2.5 rounded-[10px] bg-state-info-soft px-4 py-3 text-left text-[13px] leading-5 text-foreground">
              <Bell aria-hidden className="mt-0.5 h-[18px] w-[18px] shrink-0 text-state-info-ink" />
              Bạn sẽ nhận thông báo khi có kết quả cuối cùng.
            </p>
            <div className="flex flex-wrap justify-center gap-2.5">
              <Link href={`/elearning/hoc/${props.enrollmentId}`} className={NUT_PHU + " h-12"}>
                Về khoá học
              </Link>
              <Link href={`/elearning/hoc/${props.enrollmentId}/${props.lessonId}/ket-qua`} className={NUT_CHINH + " h-12"}>
                Xem bài đã nộp
              </Link>
            </div>
          </section>
        ) : null}
        <section aria-label="Thông tin bài kiểm tra" className="space-y-4 rounded-2xl border border-border bg-card p-5 text-sm sm:p-8">
          <p className="text-[11px] font-semibold leading-4 tracking-[0.06em] text-primary-ink">BÀI KIỂM TRA</p>
          <h2 className="text-2xl font-bold leading-8 text-foreground">{props.tenDe}</h2>
          <dl className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            {props.soCau != null ? (
              <div className={oVuong}>
                <dt className="text-xs text-muted-foreground">Số câu</dt>
                <dd className="text-base font-semibold text-foreground">{props.soCau}</dd>
              </div>
            ) : null}
            <div className={oVuong}>
              <dt className="text-xs text-muted-foreground">Thời gian</dt>
              <dd className="text-base font-semibold text-foreground">{props.durationMin} phút</dd>
            </div>
            <div className={oVuong}>
              <dt className="text-xs text-muted-foreground">Điều kiện đạt</dt>
              <dd className="text-base font-semibold text-foreground">
                Từ {props.passScore}/{props.maxScore} điểm
              </dd>
            </div>
            <div className={oVuong}>
              <dt className="text-xs text-muted-foreground">Lượt còn lại</dt>
              <dd className="text-base font-semibold text-foreground">
                {props.tongLuot != null ? `${props.soLuotConLai} / ${props.tongLuot}` : props.soLuotConLai}
              </dd>
            </div>
          </dl>

          {props.dangCau && props.dangCau.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground">Dạng câu trong bài</p>
              <ul className="flex flex-wrap gap-2">
                {props.dangCau.map((t) => (
                  <li key={t} className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-foreground">
                    <span aria-hidden className="h-1.5 w-1.5 rounded-sm bg-muted-foreground" />
                    {nhanLoaiCau(t)}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {canNguoiCham ? (
            <p className="flex items-start gap-2.5 rounded-[10px] bg-state-info-soft px-4 py-3 text-[13px] leading-5 text-foreground">
              <Info aria-hidden className="mt-0.5 h-[18px] w-[18px] shrink-0 text-state-info-ink" />
              Bài có câu cần người chấm — phần máy chấm có điểm ngay, phần còn lại chờ người chấm.
            </p>
          ) : null}

          {/* Ba lời hứa dưới đây đều ĐÚNG với hệ thống: lưu dần từng câu; hết giờ KHÔNG tự nộp (người học bấm Nộp); nộp rồi không sửa. */}
          <ul className="space-y-1.5 text-[13px] leading-5 text-foreground">
            {[
              "Câu trả lời được lưu ngay khi bạn chọn hoặc rời khỏi ô nhập.",
              "Hết giờ chỉ còn nộp bài — phần đã làm vẫn được chấm.",
              "Đã nộp thì không sửa được.",
            ].map((d) => (
              <li key={d} className="flex items-start gap-2">
                <Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-state-success-ink" />
                {d}
              </li>
            ))}
          </ul>

          {props.ketQuaGanNhat ? (
            <div className="rounded-xl border border-border bg-background p-4">
              {props.ketQuaGanNhat.status === "PENDING_GRADE" ? (
                // Nói rõ vì sao chưa có điểm — không để họ tưởng bị chấm 0. (Thẻ «Đã nộp bài» phía trên đã nói chi tiết; dòng này giữ cho ai bỏ qua thẻ.)
                <p>Lượt gần nhất đã nộp, đang chờ người chấm phần tự luận.</p>
              ) : (
                <p>
                  Lượt gần nhất:{" "}
                  <strong>
                    {props.ketQuaGanNhat.totalScore}/{props.maxScore}
                  </strong>{" "}
                  — {props.ketQuaGanNhat.passed ? "đạt" : "chưa đạt"}
                </p>
              )}
            </div>
          ) : null}

          {props.ketQuaGanNhat?.passed && props.chungNhanCode ? (
            <p className="text-sm">
              <Link
                href={`/elearning/chung-nhan-cua-toi/${encodeURIComponent(props.chungNhanCode)}`}
                className="rounded font-medium text-primary-ink underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring"
              >
                Xem chứng nhận của bạn
              </Link>
            </p>
          ) : null}

          {props.soLuotConLai > 0 && cho ? (
            <p role="status" data-cho-thi-lai className="rounded-xl border border-border bg-muted px-4 py-3 text-sm">
              Bạn còn {props.soLuotConLai} lượt, nhưng đề này giãn cách giữa hai lượt — được thi lại từ{" "}
              <strong>{cho}</strong>.
            </p>
          ) : props.soLuotConLai > 0 ? (
            <button
              type="button"
              disabled={dangMo}
              onClick={batDauThi}
              className="inline-flex h-12 items-center justify-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground outline-none transition-colors hover:bg-primary-dark focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-60"
            >
              {dangMo ? "Đang mở…" : "Bắt đầu làm bài"}
            </button>
          ) : (
            <p className="rounded-xl border border-border bg-muted px-4 py-3 text-sm">
              Đã dùng hết lượt thi. Liên hệ Đào tạo nếu cần mở thêm lượt.
            </p>
          )}
          {dangMo && choLau ? (
            <p role="status" className="text-sm text-muted-foreground">
              Đang mở bài thi, lâu hơn bình thường. Bạn không cần bấm lại hay tải lại trang.
            </p>
          ) : null}
        </section>
      </div>
    );
  }

  // ── Đang làm bài ──────────────────────────────────────────────────────────
  const soDaLam = luot.cacCau.filter(
    (c) =>
      (traLoi[c.examQuestionId]?.length ?? 0) > 0 ||
      (chuText[c.examQuestionId]?.trim().length ?? 0) > 0,
  ).length;
  const cauChuaLam = tinhCauChuaLam(luot.cacCau, traLoi, chuText);
  // Đưa người thi tới câu N: đóng hộp rồi chuyển câu (mỗi lần chỉ vẽ một câu). Không đổi dữ liệu nào.
  const moCau = (n: number) => {
    setHopNop(false);
    setCauHienTai(Math.min(Math.max(n - 1, 0), luot.cacCau.length - 1));
  };

  const c = luot.cacCau[Math.min(cauHienTai, luot.cacCau.length - 1)]!;
  const i = Math.min(cauHienTai, luot.cacCau.length - 1);
  const tong = luot.cacCau.length;
  const daLam = (x: CauDeThi) => (traLoi[x.examQuestionId]?.length ?? 0) > 0 || (chuText[x.examQuestionId]?.trim().length ?? 0) > 0;
  const nutPhu =
    "inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-input bg-card px-4 text-sm font-semibold text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <div
      className="fixed inset-0 z-[45] flex flex-col bg-background"
      data-trang-thai-thi="dang-lam"
    >
      {/* Thanh làm bài (Figma «Thanh làm bài»). `top-16` = dưới thanh trên (cao 64px) của khu. */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-border bg-card px-4 py-3 sm:px-10 max-[720px]:flex-nowrap max-[720px]:gap-x-3">
        <Link
          href={`/elearning/hoc/${props.enrollmentId}`}
          className="inline-flex items-center gap-2 rounded text-[13px] text-foreground outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X aria-hidden className="h-[18px] w-[18px]" />
          <span className="max-[720px]:sr-only">Thoát</span>
        </Link>
        <span aria-hidden className="hidden h-6 w-px bg-input sm:block" />
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold leading-5 text-foreground">{props.tenDe}</p>
          <p className="text-xs leading-[18px] text-muted-foreground max-[720px]:hidden">
            {tong} câu · {props.durationMin} phút · đạt từ {props.passScore}/{props.maxScore} điểm
          </p>
          <p className="hidden text-xs leading-[18px] text-muted-foreground max-[720px]:block">
            Câu {i + 1} trên {tong} · {nhanDangCau(c)}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-4">
          {luuLuc ? (
            <span role="status" className="inline-flex items-center gap-1.5 text-xs text-state-success-ink max-[720px]:hidden">
              <Check aria-hidden className="h-3.5 w-3.5" />
              Đã lưu {luuLuc}
            </span>
          ) : null}
          <span
            role="timer"
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-xs font-medium tabular-nums ${
              conLai <= 60 ? "bg-state-danger-soft text-state-danger-ink" : "bg-muted text-foreground"
            }`}
          >
            <Clock aria-hidden className="h-4 w-4" />
            còn {dinhDang(conLai)}
            {conLai <= 60 ? " — sắp hết giờ" : ""}
          </span>
        </div>
      </div>

      {/* Di động: thanh tiến độ theo VỊ TRÍ câu hiện tại (Figma 308:3021) — chỉ hiển thị. */}
      <div aria-hidden className="hidden h-1 bg-muted max-[720px]:block">
        <div className="h-full bg-primary" style={{ width: `${((i + 1) / tong) * 100}%` }} />
      </div>

      {conLai === 0 ? (
        // Đồng hồ về 0 KHÔNG tự nộp: tự nộp là cướp mất giây cuối của người đang
        // gõ dở. Nói rõ và để họ bấm.
        <p role="alert" className="rounded-xl border border-state-warning/40 bg-state-warning-soft px-4 py-3 text-sm font-medium mx-4 mt-3 sm:mx-10 sm:mt-4">
          Hết giờ — bấm “Nộp bài” để được chấm phần đã làm.
        </p>
      ) : null}

      <div className="flex-1 overflow-y-auto px-4 pb-10 pt-5 sm:px-10 sm:pt-8 max-[720px]:pb-44">
      <div className="mx-auto grid max-w-[1200px] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px] max-[720px]:gap-0">
        <section
          id={`cau-thi-${i + 1}`}
          key={c.examQuestionId}
          aria-label={`Câu ${i + 1} trên ${tong}`}
          className="space-y-6 rounded-2xl border border-border bg-card p-5 text-sm sm:p-8 max-[720px]:space-y-5 max-[720px]:rounded-none max-[720px]:border-0 max-[720px]:bg-transparent max-[720px]:p-0"
        >
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold leading-4 tracking-[0.06em] text-primary-ink">
              CÂU {i + 1} TRÊN {tong} · {nhanDangCau(c)}
            </p>
            <p className="text-lg font-semibold leading-[26px] text-foreground">{c.stem}</p>
            <p className="text-xs text-muted-foreground">{c.points} điểm</p>
          </div>

          {caNhapSo(c.type) ? (
            <OSo
              giaTri={chuText[c.examQuestionId] ?? ""}
              donVi={c.donVi}
              nhan={`Trả lời câu ${i + 1}`}
              onDoi={(v) => setChuText((s) => ({ ...s, [c.examQuestionId]: v }))}
              onChot={(v) => luuCau(c.examQuestionId, [], v)}
            />
          ) : caTuLuan(c.type) ? (
            <div>
              <textarea
                value={chuText[c.examQuestionId] ?? ""}
                onChange={(e) => setChuText((s) => ({ ...s, [c.examQuestionId]: e.target.value }))}
                onBlur={() => luuCau(c.examQuestionId, traLoi[c.examQuestionId] ?? [], chuText[c.examQuestionId] ?? "")}
                rows={5}
                placeholder="Trả lời…"
                aria-label={`Trả lời câu ${i + 1}`}
                className="min-h-28 w-full rounded-xl border border-input bg-background px-4 py-3 text-sm outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-ring"
              />
              <p
                data-testid={`dem-chu-${i + 1}`}
                className={`mt-1 text-xs ${dongDemChu(chuText[c.examQuestionId] ?? "").quaTran ? "font-medium text-state-danger-ink" : "text-muted-foreground"}`}
              >
                {dongDemChu(chuText[c.examQuestionId] ?? "").chu}
                {dongDemChu(chuText[c.examQuestionId] ?? "").quaTran ? " — quá dài, hãy rút gọn" : ""}
              </p>
            </div>
          ) : (
            <div
              role="group"
              aria-label={`Lựa chọn của câu ${i + 1}`}
              className={laDungSai(c.type, c.luaChon.length) ? "grid grid-cols-2 gap-3" : "space-y-2.5"}
            >
              {c.luaChon.map((lc, k) => {
                const dangBat = (traLoi[c.examQuestionId] ?? []).includes(lc.ma);
                const dungSai = laDungSai(c.type, c.luaChon.length);
                return (
                  <button
                    key={lc.ma}
                    type="button"
                    aria-pressed={dangBat}
                    onClick={() => chon(c, lc.ma)}
                    className={`flex w-full gap-3.5 rounded-xl p-4 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring ${
                      dungSai ? "min-h-16 items-center justify-center text-lg font-semibold" : "items-center text-left"
                    } ${
                      dangBat
                        ? "border-2 border-primary bg-primary-soft text-foreground"
                        : "border border-input bg-card hover:bg-muted"
                    }`}
                  >
                    {/* Chữ cái A/B/C… + nền đặc khi chọn: màu không đứng một mình. */}
                    {dungSai ? null : (
                      <span
                        aria-hidden
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                          dangBat ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {chuCai(k)}
                      </span>
                    )}
                    <span className="min-w-0 text-sm leading-[22px]">
                      {dungSai && dauDungSai(lc.nhan) ? (
                        <span aria-hidden className="mr-1.5">
                          {dauDungSai(lc.nhan)}
                        </span>
                      ) : null}
                      {lc.nhan}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <p className="flex items-center gap-2 text-xs leading-[18px] text-muted-foreground">
            <Info aria-hidden className="h-3.5 w-3.5 shrink-0" />
            {goiYCau(c)}
          </p>

          <div className="flex items-center gap-2.5 border-t border-border pt-4 max-[720px]:fixed max-[720px]:inset-x-0 max-[720px]:bottom-0 max-[720px]:z-10 max-[720px]:flex-wrap max-[720px]:gap-3 max-[720px]:bg-card max-[720px]:px-4 max-[720px]:pb-[calc(12px+env(safe-area-inset-bottom))] max-[720px]:pt-3">
            <div className="hidden w-full items-center justify-between text-xs max-[720px]:flex">
              <span className="text-muted-foreground">
                {soDaLam}/{tong} đã trả lời
              </span>
              <button
                type="button"
                onClick={() => setMoDanhSach(true)}
                className="rounded text-[13px] font-semibold text-primary-ink outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Danh sách câu
              </button>
            </div>
            <button type="button" disabled={i === 0} onClick={() => setCauHienTai(i - 1)} className={`${nutPhu} max-[720px]:h-12 max-[720px]:flex-1`}>
              <ArrowLeft aria-hidden className="h-4 w-4" />
              Câu trước
            </button>
            <span className="flex-1 max-[720px]:hidden" />
            <button
              type="button"
              disabled={i >= tong - 1}
              onClick={() => setCauHienTai(i + 1)}
              className="inline-flex h-10 items-center max-[720px]:h-12 max-[720px]:flex-1 justify-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground outline-none transition-colors hover:bg-primary-dark focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            >
              Câu tiếp
              <ArrowRight aria-hidden className="h-4 w-4" />
            </button>
          </div>
        </section>

        <aside aria-label="Danh sách câu" className="space-y-3.5 rounded-2xl border border-border bg-card p-5 text-sm max-[720px]:hidden lg:sticky lg:top-0">
          <div className="flex items-center">
            <h2 className="flex-1 text-base font-semibold text-foreground">Danh sách câu</h2>
            <span className="text-xs text-muted-foreground">
              {soDaLam}/{tong}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {luot.cacCau.map((x, k) => {
              const hienTai = k === i;
              const da = daLam(x);
              return (
                <button
                  key={x.examQuestionId}
                  type="button"
                  aria-label={`Câu ${k + 1}${da ? ", đã trả lời" : ", còn trống"}`}
                  aria-current={hienTai ? "step" : undefined}
                  onClick={() => setCauHienTai(k)}
                  className={`flex h-10 w-10 items-center justify-center rounded-[10px] text-[13px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    hienTai
                      ? "border-2 border-primary bg-card text-primary-ink"
                      : da
                        ? "border border-primary-soft bg-primary-soft text-primary-ink"
                        : "border border-input bg-card text-muted-foreground"
                  }`}
                >
                  {k + 1}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-x-3.5 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden className="h-3 w-3 rounded-[3px] border border-input bg-primary-soft" />
              Đã trả lời
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden className="h-3 w-3 rounded-[3px] border border-input bg-card" />
              Còn trống
            </span>
          </div>
          <hr className="border-border" />
          <button type="button" disabled={dangNop} onClick={() => setHopNop(true)} className={`${nutPhu} w-full`}>
            {dangNop ? "Đang nộp…" : "Nộp bài"}
          </button>
          <p className="text-xs leading-[18px] text-muted-foreground">
            {soDaLam < tong
              ? // Cảnh báo, không CHẶN: bỏ trống một câu là quyền của người thi.
                `Còn ${tong - soDaLam} câu chưa làm — nộp bây giờ thì những câu đó tính 0 điểm.`
              : "Câu trả lời được lưu ngay khi bạn chọn."}
          </p>
        </aside>
      </div>
      </div>

      <Dialog open={moDanhSach} onOpenChange={setMoDanhSach}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Danh sách câu</DialogTitle>
          </DialogHeader>
          <p className="text-xs text-muted-foreground">
            {soDaLam}/{tong} câu đã trả lời
          </p>
          <div className="flex flex-wrap gap-2">
            {luot.cacCau.map((x, k) => (
              <button
                key={x.examQuestionId}
                type="button"
                aria-label={`Đi tới câu ${k + 1}${daLam(x) ? ", đã trả lời" : ", còn trống"}`}
                aria-current={k === i ? "step" : undefined}
                onClick={() => {
                  setCauHienTai(k);
                  setMoDanhSach(false);
                }}
                className={`flex h-10 w-10 items-center justify-center rounded-[10px] text-[13px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  k === i
                    ? "border-2 border-primary bg-card text-primary-ink"
                    : daLam(x)
                      ? "border border-primary-soft bg-primary-soft text-primary-ink"
                      : "border border-input bg-card text-muted-foreground"
                }`}
              >
                {k + 1}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={dangNop}
            onClick={() => {
              setMoDanhSach(false);
              setHopNop(true);
            }}
            className={`${NUT_CHINH} h-12 w-full`}
          >
            {dangNop ? "Đang nộp…" : "Nộp bài"}
          </button>
        </DialogContent>
      </Dialog>

      <HopXacNhanNop
        mo={hopNop}
        doiMo={setHopNop}
        soDaLam={soDaLam}
        tong={tong}
        cauChuaLam={cauChuaLam}
        conLaiChu={dinhDang(conLai)}
        dangNop={dangNop}
        hetGio={conLai === 0}
        moCau={moCau}
        nop={async () => {
          await nop();
          setHopNop(false);
        }}
      />
    </div>
  );
}

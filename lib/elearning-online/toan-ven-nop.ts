import { cungNoiDung, dauNoiDung, jsonChuan, nhuTapHop } from "@/lib/toan-ven/noi-dung";
import type { CauHoiSnapshot, SnapshotDe } from "./cham-diem";
import { kiemDapAnNhap } from "./nhap-dap-an";

/**
 * MOBILE-11 (P0) — TOÀN VẸN BÀI NỘP khoá Online: phép SO NỘI DUNG của nháp từng câu và của bài nộp cả lượt. HÀM THUẦN (lưới chạy trong `test:unit`).
 * So trên dạng CHUẨN theo bản chụp đề của lượt, để một lần gửi lại hợp lệ không bị coi là «nội dung khác» chỉ vì thứ tự khoá, thứ tự lựa chọn, 5 ↔ "5" hay ô để trống.
 */

/** Ô «để trống»: không gửi, `null`, chuỗi rỗng, mảng toàn ô trống, đối tượng rỗng. `false` và `0` là câu trả lời THẬT. */
export function laDapAnRong(v: unknown): boolean {
  if (v === undefined || v === null || v === "") return true;
  if (Array.isArray(v)) return v.every(laDapAnRong);
  return typeof v === "object" && Object.keys(v as object).length === 0;
}

export function chuanDapAn(cau: CauHoiSnapshot | undefined, v: unknown): unknown {
  if (!cau) return v;
  const k = kiemDapAnNhap(cau, v); // cùng phép chuẩn hoá mà nháp đã lưu đi qua (khối lệnh/điểm chạm được parse)
  const x = k.ok ? k.value : v;
  if (cau.type === "MULTIPLE_CHOICE" && Array.isArray(x)) return nhuTapHop(x);
  if (cau.type === "NUMERIC" && typeof x === "number") return String(x);
  return x;
}

/** Bài làm ở dạng chuẩn: bỏ ô trống, mỗi câu một giá trị chuẩn. Khoá không thuộc đề giữ nguyên (vẫn là thứ đã được lưu). */
export function chuanBaiLam(de: SnapshotDe, traLoi: Record<string, unknown>): Record<string, unknown> {
  const theoId = new Map(de.cau.map((c) => [c.id, c]));
  return Object.fromEntries(
    Object.entries(traLoi)
      .map(([id, v]) => [id, chuanDapAn(theoId.get(id), v)] as const)
      .filter(([, v]) => !laDapAnRong(v)),
  );
}

export const cungBaiLam = (de: SnapshotDe, a: Record<string, unknown>, b: Record<string, unknown>): boolean => cungNoiDung(chuanBaiLam(de, a), chuanBaiLam(de, b));

/** Chuỗi CHUẨN của một bài làm: hai bài `cungBaiLam` ⇔ cùng chuỗi. Lớp HTTP băm CÓ KHOÁ chuỗi này thành «dấu bài làm» trả cho app. */
export const chuoiBaiLam = (de: SnapshotDe, traLoi: Record<string, unknown>): string => jsonChuan(chuanBaiLam(de, traLoi));

/** Câu mà bài nộp sẽ ĐÈ (hoặc BỎ) một đáp án nháp máy chủ đã ACK. Câu chưa có nháp không tính — thêm mới thì không đè ai. */
export function cauNopDeNhap(de: SnapshotDe, traLoi: Record<string, unknown>, nhap: readonly { questionId: string; answerJson: unknown }[]): string[] {
  const theoId = new Map(de.cau.map((c) => [c.id, c]));
  const chuan = (id: string, v: unknown) => {
    const x = chuanDapAn(theoId.get(id), v);
    return laDapAnRong(x) ? null : x;
  };
  return nhap.filter((d) => !cungNoiDung(chuan(d.questionId, traLoi[d.questionId]), chuan(d.questionId, d.answerJson))).map((d) => d.questionId);
}

/** Khai báo của một lần đăng ký sản phẩm. Cỡ không tính: đó là số máy chủ đo từ đối tượng, không phải lời khai. */
export const cungKhaiBaoTep = (luu: { fileName: string; mimeType: string; durationSec: number | null }, gui: { name: string; mime: string; durationSec?: number | null }): boolean =>
  luu.fileName === gui.name && luu.mimeType === gui.mime && luu.durationSec === (gui.durationSec ?? null);

export type MucNhapGui = { questionId: string; answer: unknown; baseRevision: number };

/** Dấu của MỘT yêu cầu lưu nháp (phần app gửi và quyết định việc ghi): tập (câu, đáp án chuẩn, baseRevision). `deviceId` không phải nội dung. */
export function dauYeuCauNhap(de: SnapshotDe, items: readonly MucNhapGui[]): string {
  const theoId = new Map(de.cau.map((c) => [c.id, c]));
  return dauNoiDung(nhuTapHop(items.map((i) => ({ cau: i.questionId, dapAn: chuanDapAn(theoId.get(i.questionId), i.answer) ?? null, base: i.baseRevision }))));
}

export type MucNhapDaGhi = { questionId: string; ketQua: string; revision?: number };

/**
 * Sổ thao tác ghi TRƯỚC MOBILE-11 chưa có dấu. Chỉ nhận là «cùng yêu cầu» khi còn ĐỐI CHIẾU ĐƯỢC: cùng tập câu, và mọi câu đã `SAVED` vẫn còn đúng revision đó
 * với đúng đáp án đang gửi. Không đối chiếu được (đã bị bản mới thay) ⇒ coi là khác — đóng: app đọc lại nháp rồi gửi bằng requestId mới.
 */
export function cungYeuCauNhapCu(de: SnapshotDe, items: readonly MucNhapGui[], daGhi: readonly MucNhapDaGhi[], nhap: readonly { questionId: string; revision: number; answerJson: unknown }[]): boolean {
  if (items.length !== daGhi.length) return false;
  const theoId = new Map(de.cau.map((c) => [c.id, c]));
  return items.every((i) => {
    const g = daGhi.find((x) => x.questionId === i.questionId);
    if (!g) return false;
    if (g.ketQua !== "SAVED") return true; // câu bị xung đột lúc đó không ghi gì
    const d = nhap.find((x) => x.questionId === i.questionId);
    return !!d && d.revision === g.revision && cungNoiDung(chuanDapAn(theoId.get(i.questionId), i.answer), chuanDapAn(theoId.get(i.questionId), d.answerJson));
  });
}

import { VUNG_VIDEO_ONLINE, laKhoaVideoOnlineHopLe } from "./video-khoa";

/**
 * E-LEARNING ONLINE — LUẬT TẢI VIDEO BÀI HỌC LÊN KHO (Owner 13/12/2026). HÀM THUẦN, dùng được ở cả client lẫn server.
 *
 * Quyết định Owner 13/12/2026:
 *  - KHO: bucket R2 RIÊNG của e-learning (`R2_ELEARNING_BUCKET_NAME`, không gắn domain công khai). Thay Q4 «dùng chung bucket hiện có» cho VIDEO Online,
 *    vì bucket chung (`R2_BUCKET_NAME`) phát CÔNG KHAI qua `R2_PUBLIC_URL` — video trả phí ở đó tải được vô danh khi lộ khoá. Vùng khoá giữ nguyên
 *    `online/video/<khoá>/<bài>/<mã>.<đuôi>` (`video-khoa.ts`).
 *  - TRẦN: 1 GB · 30 phút · khung ≤ 1920×1080 (cạnh dài ≤ 1920, cạnh ngắn ≤ 1080).
 *  - ĐỊNH DẠNG: MP4, MOV, WebM. MP4/MOV xác minh ở máy chủ bằng header (thời lượng + khung + codec H.264 THẬT); WebM chỉ kiểm chữ ký tệp —
 *    thời lượng/codec của WebM KHÔNG xác minh được ở máy chủ (Owner chấp nhận khi chọn).
 *
 * Con số trình duyệt khai lúc mở lượt tải chỉ để CHẶN SỚM (đỡ tải 1 GB rồi mới biết sai); con số quyết định là con số đọc từ tệp sau khi tải.
 */

export const VIDEO_ONLINE_TOI_DA_BYTE = 1024 * 1024 * 1024;
export const VIDEO_ONLINE_TOI_DA_GIAY = 30 * 60;
export const VIDEO_ONLINE_CANH_DAI = 1920;
export const VIDEO_ONLINE_CANH_NGAN = 1080;
/** Cỡ mỗi phần khi tải nhiều phần (≥ 5 MB theo S3). 1 GB / 8 MB = 128 phần. */
export const VIDEO_ONLINE_CO_PHAN = 8 * 1024 * 1024;
export const VIDEO_ONLINE_TOI_DA_PHAN = Math.ceil(VIDEO_ONLINE_TOI_DA_BYTE / VIDEO_ONLINE_CO_PHAN);

export const DINH_DANG_VIDEO_ONLINE = { mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm" } as const;
export type DuoiVideoOnline = keyof typeof DINH_DANG_VIDEO_ONLINE;
/** Thuộc tính `accept` của ô chọn tệp. */
export const CHAP_NHAN_VIDEO_ONLINE = ".mp4,.mov,.webm,video/mp4,video/quicktime,video/webm";

export type LoiVideoOnline = { ok: false; ma: "SAI_DINH_DANG" | "QUA_LON" | "QUA_DAI" | "KHUNG_QUA_LON" | "TEP_RONG"; thongBao: string };

const MB = 1024 * 1024;

export function duoiVideoOnline(filename: string): DuoiVideoOnline | null {
  const m = /\.([A-Za-z0-9]+)$/.exec(filename.trim());
  const d = m?.[1]?.toLowerCase();
  return d === "mp4" || d === "mov" || d === "webm" ? d : null;
}

/** Kiểm các con số (khai hoặc đọc từ tệp). `null` = không biết — bỏ qua phép đó (bước sau tệp quyết định). */
export function kiemSoDoVideoOnline(t: { sizeBytes: number; durationSec?: number | null; rong?: number | null; cao?: number | null }): { ok: true } | LoiVideoOnline {
  if (!Number.isFinite(t.sizeBytes) || t.sizeBytes <= 0) return { ok: false, ma: "TEP_RONG", thongBao: "Tệp rỗng" };
  if (t.sizeBytes > VIDEO_ONLINE_TOI_DA_BYTE) {
    return { ok: false, ma: "QUA_LON", thongBao: `Video tối đa ${VIDEO_ONLINE_TOI_DA_BYTE / MB / 1024} GB. Tệp này ${Math.round(t.sizeBytes / MB)} MB.` };
  }
  if (t.durationSec != null && t.durationSec > VIDEO_ONLINE_TOI_DA_GIAY) {
    return { ok: false, ma: "QUA_DAI", thongBao: `Video tối đa ${VIDEO_ONLINE_TOI_DA_GIAY / 60} phút. Tệp này ${Math.ceil(t.durationSec / 60)} phút.` };
  }
  if (t.rong != null && t.cao != null) {
    const dai = Math.max(t.rong, t.cao);
    const ngan = Math.min(t.rong, t.cao);
    if (dai > VIDEO_ONLINE_CANH_DAI || ngan > VIDEO_ONLINE_CANH_NGAN) {
      return { ok: false, ma: "KHUNG_QUA_LON", thongBao: `Khung hình tối đa ${VIDEO_ONLINE_CANH_DAI}×${VIDEO_ONLINE_CANH_NGAN} (1080p). Tệp này ${t.rong}×${t.cao}.` };
    }
  }
  return { ok: true };
}

/** Chặn SỚM lúc mở lượt tải: đuôi + MIME khai + các con số trình duyệt đọc được. */
export function kiemTepVideoOnline(t: { filename: string; mime: string; sizeBytes: number; durationSec?: number | null; rong?: number | null; cao?: number | null }): { ok: true; duoi: DuoiVideoOnline } | LoiVideoOnline {
  const duoi = duoiVideoOnline(t.filename);
  // MIME rỗng là bình thường (Windows không biết `.mov`); MIME có mà không phải video thì từ chối.
  if (!duoi || (t.mime !== "" && !t.mime.startsWith("video/"))) {
    return { ok: false, ma: "SAI_DINH_DANG", thongBao: "Chỉ nhận video MP4, MOV hoặc WebM" };
  }
  const so = kiemSoDoVideoOnline(t);
  return so.ok ? { ok: true, duoi } : so;
}

/**
 * Khoá này có đúng là khoá của BÀI đang tải (đúng khoá học, đúng bài) và nằm trong vùng hợp lệ không. Các bước ký phần / hoàn tất / huỷ / xác minh
 * nhận khoá từ client nên PHẢI kiểm lại — không thì người có quyền soạn một khoá ghi/đọc/xoá được đối tượng của khoá khác trong cùng bucket.
 */
export function khoaThuocBai(khoa: string, courseId: string, lessonStableId: string): boolean {
  return laKhoaVideoOnlineHopLe(khoa) && khoa.startsWith(`${VUNG_VIDEO_ONLINE}${courseId}/${lessonStableId}/`) && khoa.split("/").length === 5;
}

/** Chữ ký tệp WebM/Matroska (EBML): 1A 45 DF A3. */
export function laDauWebm(b: Uint8Array): boolean {
  return b.length >= 4 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3;
}

import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { r2DaCauHinh } from "@/lib/storage/r2-client";
import { UPLOAD_CONFIG } from "@/lib/storage/upload-config";

import type { MaHocVienDaKiem } from "../so-huu";
import { LoiApiMobile, type NguoiGoi } from "../xac-thuc/dich-vu";
import { batNeuTat, lopCuaHocVien } from "./hoc-tap";

/**
 * M8 (Owner 28/11/2026) — «Student Mode: tài liệu bài tập». `GET /students/:id/learning/assignments/:assignmentId/files/:fileId/link` — cấp URL KÝ ngắn hạn
 * cho MỘT tệp tài liệu của MỘT bài tập, để app mở trong trình xem của mình. CHỈ ĐỌC.
 *
 * Thứ tự cổng (từ chối trước khi chạm kho):
 *  1. cờ LMS · quyền học: bài `PUBLISHED`/`CLOSED` của LỚP học viên đang ghi danh (sở hữu học viên đã kiểm ở cổng chung);
 *  2. `fileId` CHỈ được tra QUA bài đó (tài liệu ngân hàng đã đính vào bài, hoặc tệp giáo viên tải thẳng) — không bao giờ tra thẳng bảng tài liệu;
 *     tệp của bài khác / không tồn tại ⇒ cùng một 404;
 *  3. tệp phải là đối tượng trong kho của hệ thống. Địa chỉ ngoài ⇒ 409 `LIEN_KET_NGOAI`, KHÔNG trả địa chỉ (app không tự mở, không bỏ cổng phụ huynh);
 *     khoá phải nằm trong DANH SÁCH CHO PHÉP = các thư mục tải học liệu của hệ thống (`UPLOAD_CONFIG`); mọi vùng khác (video/bài nộp/chứng nhận Online,
 *     SCORM, bài nộp của học viên, khoá đời lạ) ⇒ 404;
 *  4. URL ký xong phải thuộc danh sách origin SUY TỪ CẤU HÌNH kho; lệch ⇒ 503, không trả URL (fail-closed). Không có nhánh redirect, không URL công khai.
 */

export const TTL_TAI_LIEU_BAI_TAP_GIAY = 300;
export const GIOI_HAN_TAI_LIEU_BAI_TAP = { max: 120, windowMs: 10 * 60_000 } as const;

/**
 * Thư mục được ký = nơi đường tải lên của quản trị/giáo viên (`/api/admin/upload-url`, khoá `<folder>/…`) đặt HỌC LIỆU. Suy từ MỘT cấu hình `UPLOAD_CONFIG`;
 * `archive` (gói SCORM) không nằm trong danh sách. `uploads/submissions/` (bài NỘP của học viên, cùng gốc `uploads/`) không thuộc thư mục nào ở đây.
 */
export const THU_MUC_TAI_LIEU: readonly string[] = (["document", "image", "video", "audio"] as const).map((c) => `${UPLOAD_CONFIG[c].folder}/`);

export type PhanLoaiTep = { loai: "KHOA"; khoa: string } | { loai: "NGOAI" } | { loai: "CAM" };

/** HÀM THUẦN — `fileUrl` lưu trong DB là gì: khoá trong kho của mình, liên kết ngoài, hay thứ không được ký. `gocCongKhai` = `R2_PUBLIC_URL` đã chuẩn hoá. */
export function phanLoaiTepBaiTap(fileUrl: string, gocCongKhai: string): PhanLoaiTep {
  const goc = gocCongKhai.replace(/\/+$/, "");
  let khoa: string;
  if (goc && fileUrl.startsWith(`${goc}/`)) khoa = fileUrl.slice(goc.length + 1);
  else if (/^https?:\/\//i.test(fileUrl) || fileUrl.startsWith("//")) return { loai: "NGOAI" };
  else if (/^[a-z][a-z0-9+.-]*:/i.test(fileUrl)) return { loai: "CAM" }; // `private:`, `data:`, `javascript:` …
  else khoa = fileUrl.replace(/^\//, "");
  // eslint-disable-next-line no-control-regex
  if (!khoa || khoa.length > 512 || /[\u0000-\u001f\\?#]/.test(khoa) || khoa.startsWith("/") || khoa.split("/").some((p) => p === ".." || p === ".")) return { loai: "CAM" };
  return THU_MUC_TAI_LIEU.some((v) => khoa.startsWith(v)) ? { loai: "KHOA", khoa } : { loai: "CAM" };
}

const originCua = (u: string): string | null => {
  try {
    const x = new URL(u);
    return x.protocol === "https:" || x.protocol === "http:" ? x.origin : null;
  } catch {
    return null;
  }
};

/**
 * Origin mà app PHẢI cho phép khi tải tài liệu bài tập — SUY TỪ CẤU HÌNH kho, không gõ cứng. Cùng cách dựng client ở `lib/storage/r2-client.ts`:
 * có `R2_ENDPOINT_URL` (S3 giả khi dev/test, kiểu path) ⇒ đúng origin đó; không có ⇒ origin R2 của tài khoản (kiểu host ảo theo bucket + kiểu path).
 */
export function originTaiLieuChoPhep(env: Record<string, string | undefined> = process.env): string[] {
  const ghiDe = env.R2_ENDPOINT_URL?.trim();
  if (ghiDe) {
    const o = originCua(ghiDe);
    return o ? [o] : [];
  }
  const tk = env.R2_ACCOUNT_ID?.trim();
  const bucket = env.R2_BUCKET_NAME?.trim();
  if (!tk || !bucket) return [];
  return [`https://${bucket}.${tk}.r2.cloudflarestorage.com`, `https://${tk}.r2.cloudflarestorage.com`].map((u) => new URL(u).origin);
}

export type KyKhoaTaiLieu = (khoa: string, ttlGiay: number) => Promise<string>;
const kyMacDinh: KyKhoaTaiLieu = async (khoa, ttl) => (await import("@/lib/storage/signed-url")).signedMediaUrl(khoa, ttl);

export type LienKetTaiLieuDto = {
  tepId: string;
  tenTep: string;
  loaiMime: string | null;
  kichThuoc: number | null;
  url: string;
  hetHanSauGiay: number;
  hetHanLuc: string;
  /** App chỉ tải khi origin của `url` nằm trong danh sách này, và KHÔNG theo chuyển hướng sang origin khác. */
  originChoPhep: string[];
};

const khongThay = () => new LoiApiMobile("NOT_FOUND", 404, "Không tìm thấy dữ liệu.");
const khoChuaSanSang = () => new LoiApiMobile("SERVER", 503, "Chưa mở được tài liệu lúc này. Vui lòng thử lại sau.", 30);
const ID_HOP_LE = /^[A-Za-z0-9_-]{1,64}$/;

export async function lienKetTaiLieuBaiTap(
  hs: MaHocVienDaKiem,
  nguoi: NguoiGoi,
  assignmentId: string,
  fileId: string,
  phu: { ky?: KyKhoaTaiLieu; now?: Date; env?: Record<string, string | undefined> } = {},
): Promise<LienKetTaiLieuDto> {
  batNeuTat();
  if (!ID_HOP_LE.test(assignmentId) || !ID_HOP_LE.test(fileId)) throw khongThay();
  const lop = await lopCuaHocVien(hs);
  if (lop.length === 0) throw khongThay();
  const bai = await db.assignment.findFirst({
    where: { id: assignmentId, classId: { in: lop }, status: { in: ["PUBLISHED", "CLOSED"] } },
    select: {
      documents: { where: { documentId: fileId }, select: { document: { select: { id: true, title: true, fileName: true, mimeType: true, fileSize: true, fileUrl: true } } }, take: 1 },
      attachments: { where: { id: fileId }, select: { id: true, fileName: true, mimeType: true, fileSize: true, fileUrl: true }, take: 1 },
    },
  });
  if (!bai) throw khongThay();
  const doc = bai.documents[0]?.document;
  const dinhKem = bai.attachments[0];
  const tep = doc
    ? { id: doc.id, tenTep: doc.fileName || doc.title, loaiMime: doc.mimeType, kichThuoc: doc.fileSize, fileUrl: doc.fileUrl }
    : dinhKem
      ? { id: dinhKem.id, tenTep: dinhKem.fileName, loaiMime: dinhKem.mimeType, kichThuoc: dinhKem.fileSize, fileUrl: dinhKem.fileUrl }
      : null;
  if (!tep) throw khongThay();

  const rl = await rateLimit({ key: `mobile-tai-lieu-bai-tap:${nguoi.userId}`, ...GIOI_HAN_TAI_LIEU_BAI_TAP });
  if (!rl.success) throw new LoiApiMobile("RATE_LIMITED", 429, "Mở tài liệu hơi nhanh rồi. Chờ ít phút rồi thử lại.", Math.max(1, Math.ceil((rl.resetAt - Date.now()) / 1000)));

  const env = phu.env ?? process.env;
  const gocCongKhai = (env.R2_PUBLIC_URL ?? "").trim();
  const loai = phanLoaiTepBaiTap(tep.fileUrl, gocCongKhai && !/^https?:\/\//i.test(gocCongKhai) ? `https://${gocCongKhai}` : gocCongKhai);
  if (loai.loai === "NGOAI") {
    throw new LoiApiMobile("LIEN_KET_NGOAI" as never, 409, "Tài liệu này là liên kết ngoài nên không mở trong ứng dụng. Ba mẹ hoặc thầy cô mở giúp.");
  }
  if (loai.loai === "CAM") throw khongThay();

  const choPhep = originTaiLieuChoPhep(env);
  if (choPhep.length === 0 || (!phu.ky && !r2DaCauHinh())) throw khoChuaSanSang();
  let url: string;
  try {
    url = await (phu.ky ?? kyMacDinh)(loai.khoa, TTL_TAI_LIEU_BAI_TAP_GIAY);
  } catch {
    throw khoChuaSanSang();
  }
  const origin = originCua(url);
  if (!origin || !choPhep.includes(origin)) throw khoChuaSanSang();

  const now = phu.now ?? new Date();
  return {
    tepId: tep.id,
    tenTep: tep.tenTep,
    loaiMime: tep.loaiMime,
    kichThuoc: tep.kichThuoc ?? null,
    url,
    hetHanSauGiay: TTL_TAI_LIEU_BAI_TAP_GIAY,
    hetHanLuc: new Date(now.getTime() + TTL_TAI_LIEU_BAI_TAP_GIAY * 1000).toISOString(),
    originChoPhep: choPhep,
  };
}

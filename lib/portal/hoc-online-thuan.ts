/**
 * «Học online» của cổng phụ huynh — PHẦN THUẦN (không DB, không `server-only`): nhãn hạn khoá, bài «học tiếp», câu chữ khi cổng chặn.
 * Quyết định ở đây để test và cấy lỗi được mà không cần dựng trang. Mọi quyền thật nằm ở hàm lõi `lib/elearning-online/*` — tệp này CHỈ trình bày.
 */
import type { BaiTrongKhoaHocVien, KhoaCuaHocVien } from "@/lib/elearning-online/hoc-tap";
import { httpTheoMaLoi } from "@/lib/elearning-online/hoc-vien-dto";
import { ngayVN } from "@/lib/format/thoi-gian-vn";

/** `2026-12-03` (giờ VN) → `03/12/2026`. */
export const ngayHienThi = (d: Date): string => ngayVN(d).split("-").reverse().join("/");

export type NhanHan = { nhan: string; muc: "tot" | "sap" | "het" | "vo-han" };

/** Nhãn hạn của một khoá. Hết hạn ⇒ nói rõ «chỉ xem tiến độ/kết quả» (D23): không bao giờ để ba mẹ tưởng vào học tiếp được. */
export function nhanHanKhoa(k: Pick<KhoaCuaHocVien, "trangThai" | "hetHan" | "conLaiNgay">): NhanHan {
  if (!k.hetHan) return { nhan: "Không giới hạn thời gian", muc: "vo-han" };
  const ngay = ngayHienThi(k.hetHan);
  if (k.trangThai === "HET_HAN") return { nhan: `Đã hết hạn ngày ${ngay} — chỉ xem tiến độ và kết quả`, muc: "het" };
  if (k.trangThai === "SAP_HET_HAN") return { nhan: `Còn ${k.conLaiNgay ?? 0} ngày (đến ${ngay})`, muc: "sap" };
  return { nhan: `Còn hạn đến ${ngay}`, muc: "tot" };
}

export type KhoaView = {
  courseId: string;
  code: string;
  name: string;
  han: NhanHan;
  hetHan: boolean;
  /** `null` khi khoá chưa phát hành (chưa có bản chạy) — không vẽ thanh tiến độ giả. */
  tienDo: { phanTram: number; daXong: number; tong: number; hoanThanh: boolean } | null;
  choPhepGiaHan: boolean;
};

/** Chỉ những gì màn danh sách cần — KHÔNG mang `coverImageKey` (khoá R2) sang tầng vẽ. */
export function dungKhoaView(k: KhoaCuaHocVien): KhoaView {
  return {
    courseId: k.courseId,
    code: k.code,
    name: k.name,
    han: nhanHanKhoa(k),
    hetHan: k.trangThai === "HET_HAN",
    tienDo: k.tienDo ? { phanTram: k.tienDo.phanTram, daXong: k.tienDo.daXongBatBuoc, tong: k.tienDo.tongBaiBatBuoc, hoanThanh: k.tienDo.hoanThanh } : null,
    choPhepGiaHan: k.choPhepGiaHan,
  };
}

/**
 * Bài để «Tiếp tục học»: bài đang học dở và MỞ ĐƯỢC trước; không có thì bài chưa xong đầu tiên mà mở được; hết bài ⇒ `null`.
 * Bài đã khoá/hết hạn KHÔNG bao giờ được chọn (nút «Tiếp tục» mà bấm vào gặp màn chặn là link chết).
 */
export function chonBaiTiepTuc<T extends Pick<BaiTrongKhoaHocVien, "stableId" | "trangThai" | "mo">>(bai: readonly T[]): T | null {
  const dangHoc = bai.find((b) => b.trangThai === "IN_PROGRESS" && b.mo.mo);
  if (dangHoc) return dangHoc;
  return bai.find((b) => b.trangThai !== "COMPLETED" && b.mo.mo) ?? null;
}

/** Gom bài theo chương, GIỮ thứ tự xuất hiện (lõi đã sắp theo chương → bài). */
export function nhomTheoChuong<T extends Pick<BaiTrongKhoaHocVien, "chapterTitle">>(bai: readonly T[]): { tieuDe: string; bai: T[] }[] {
  const ra: { tieuDe: string; bai: T[] }[] = [];
  for (const b of bai) {
    const cuoi = ra[ra.length - 1];
    if (cuoi && cuoi.tieuDe === b.chapterTitle) cuoi.bai.push(b);
    else ra.push({ tieuDe: b.chapterTitle, bai: [b] });
  }
  return ra;
}

/** Bài MỞ ĐƯỢC ngay sau bài hiện tại (để nút «Bài tiếp theo»). Bài sau đang khoá ⇒ `null` — không dẫn tới màn chặn. */
export function baiKeTiep<T extends Pick<BaiTrongKhoaHocVien, "stableId" | "mo">>(bai: readonly T[], stableId: string): T | null {
  const i = bai.findIndex((b) => b.stableId === stableId);
  const ke = i >= 0 ? bai[i + 1] : undefined;
  return ke && ke.mo.mo ? ke : null;
}

/** Bài liền TRƯỚC bài hiện tại nếu MỞ ĐƯỢC (nút «Bài trước»). Bài đầu khoá, hoặc bài trước đang khoá ⇒ `null`. */
export function baiTruoc<T extends Pick<BaiTrongKhoaHocVien, "stableId" | "mo">>(bai: readonly T[], stableId: string): T | null {
  const i = bai.findIndex((b) => b.stableId === stableId);
  const truoc = i > 0 ? bai[i - 1] : undefined;
  return truoc && truoc.mo.mo ? truoc : null;
}

export type KeTiepDieuHuong<T> = { bai: T; mo: true } | { bai: T; mo: false; lyDo: string };

/**
 * Bài liền SAU bài hiện tại, KỂ CẢ khi nó đang khoá — để màn bài nói rõ vì sao chưa sang được thay vì im lặng không có nút (ba mẹ tưởng hỏng).
 * `null` ⇔ đây là bài cuối của khoá (hoặc không tìm thấy bài). Phần «mở được hay không» vẫn do cổng lõi quyết; hàm này chỉ đọc lại kết quả đó.
 */
export function keTiepDieuHuong<T extends Pick<BaiTrongKhoaHocVien, "stableId" | "mo">>(bai: readonly T[], stableId: string): KeTiepDieuHuong<T> | null {
  const i = bai.findIndex((b) => b.stableId === stableId);
  const ke = i >= 0 ? bai[i + 1] : undefined;
  if (!ke) return null;
  return ke.mo.mo ? { bai: ke, mo: true } : { bai: ke, mo: false, lyDo: ke.mo.lyDo };
}

/**
 * Câu nói vì sao bài kế tiếp chưa mở, đứng từ góc nhìn của bài ĐANG XEM. «Hoàn thành bài trước» (nhãn của mục lục) đọc sai ở đây vì bài trước CHÍNH LÀ
 * bài này: bài này chưa xong ⇒ «Hoàn thành bài này để mở bài tiếp theo». Bài này xong rồi mà bài sau vẫn khoá ⇒ lý do khác, dùng nhãn chung.
 */
export function nhanKhoaBaiKeTiep(lyDo: string, baiNayDaXong: boolean): string {
  if (!baiNayDaXong && lyDo === "BAI_TRUOC_CHUA_XONG") return "Hoàn thành bài này để mở bài tiếp theo";
  if (!baiNayDaXong && lyDo === "CHUONG_TRUOC_CHUA_XONG") return "Hoàn thành các bài bắt buộc của chương này để mở chương tiếp theo";
  return nhanBaiKhongMo(lyDo);
}

const LY_DO_KHONG_MO: Record<string, string> = {
  BAI_TRUOC_CHUA_XONG: "Hoàn thành bài trước để mở bài này",
  CHUONG_TRUOC_CHUA_XONG: "Hoàn thành chương trước để mở chương này",
  CHUA_DU_DIEU_KIEN_THI_CUOI: "Chưa đủ điều kiện làm bài thi cuối khoá",
  HET_HAN: "Khoá đã hết hạn",
  BAI_KHONG_TON_TAI: "Bài không còn trong khoá",
};
export const nhanBaiKhongMo = (lyDo: string): string => LY_DO_KHONG_MO[lyDo] ?? "Bài chưa mở";

export const NHAN_LOAI_BAI: Record<string, string> = {
  READ: "Bài đọc",
  VIDEO: "Video",
  QUIZ: "Câu hỏi nhanh",
  ASSIGNMENT: "Bài tập",
  FINAL_EXAM: "Thi cuối khoá",
};

/** Bài có đề (làm bài kiểm tra): nội dung đề KHÔNG hiện ở phần đọc — chỉ xem kết quả. */
export const laBaiDanhGia = (kind: string): boolean => kind === "QUIZ" || kind === "ASSIGNMENT" || kind === "FINAL_EXAM";

const THONG_BAO_CHAN: Record<string, string> = {
  KHONG_CO_QUYEN: "Con chưa được cấp quyền học khoá này. Ba mẹ liên hệ trung tâm để được hỗ trợ.",
  DA_THU_HOI: "Quyền học khoá này đã được thu hồi. Ba mẹ liên hệ trung tâm để biết thêm.",
  HET_HAN: "Khoá đã hết hạn nên chưa mở được nội dung bài. Ba mẹ vẫn xem được tiến độ và kết quả.",
  BAI_CHUA_MO: "Bài này chưa mở. Con cần hoàn thành bài trước đó.",
  DA_HOAN_THANH_KHONG_XEM_LAI: "Bài này con đã hoàn thành và khoá xem lại. Ba mẹ xem điểm ở mục Kết quả.",
  LOAI_BAI_KHONG_GHI_TRUC_TIEP: "Loại bài này không ghi tiến độ trực tiếp.",
  THIEU_DU_LIEU: "Thiếu thông tin để ghi tiến độ.",
};

export type XuLyMaLoi = { loai: "khong-thay" } | { loai: "chan"; thongBao: string } | { loai: "loi-he-thong"; thongBao: string };

/**
 * Mã lỗi của hàm lõi → cách trình bày. Theo bảng HTTP đã chốt (`HTTP_THEO_MA_LOI`): 404 (kể cả `SAI_PHU_HUYNH`) ⇒ «không thấy» (trang gọi `notFound()`,
 * không phân biệt «không có» với «không phải của bạn»); 5xx ⇒ lỗi hệ thống (cổng đóng, KHÔNG mở nội dung); còn lại ⇒ màn chặn có lý do.
 * Mã lạ (chưa khai ⇒ 500) rơi vào lỗi hệ thống — đóng, không đoán.
 */
export function xuLyMaLoi(ma: string): XuLyMaLoi {
  const http = httpTheoMaLoi(ma);
  if (http === 404) return { loai: "khong-thay" };
  if (http >= 500) return { loai: "loi-he-thong", thongBao: "Hệ thống đang gặp sự cố khi mở nội dung này. Ba mẹ thử lại sau hoặc liên hệ trung tâm." };
  return { loai: "chan", thongBao: THONG_BAO_CHAN[ma] ?? "Chưa mở được nội dung này." };
}

// ───────── W8-3: kết quả các lượt + chứng nhận ─────────

type LuotTho = {
  soLuot: number;
  trangThai: string;
  nopLuc: Date | null;
  ketQua: { scorePercent: number | null; passed: boolean | null; daChamXong: boolean; chiTiet?: readonly { dung: boolean | null }[] } | null;
};
type KetQuaLuotTho = { ok: true; luot: readonly LuotTho[] } | { ok: false; ma: string };

export type LuotView = {
  soLuot: number;
  nhan: string;
  nopLuc: string | null;
  /** `null` khi chưa có điểm (chờ chấm tay / lượt không tính). */
  diem: number | null;
  dat: boolean | null;
  /** Chỉ có khi lõi cho xem đúng/sai từng câu. `chiDiem` (bài khoá xem lại) ⇒ `null` — màn KHÔNG tự dựng thêm. */
  dungSai: { dung: number; tong: number } | null;
};

export type KetQuaBaiView = {
  stableId: string;
  title: string;
  chapterTitle: string;
  kind: string;
  /** `co-luot`: có ít nhất một lượt · `chua-lam`: chưa có lượt nào (hoặc bài chưa mở) · `khong-xem-duoc`: cổng từ chối/lỗi — kèm `thongBao`. */
  trangThai: "co-luot" | "chua-lam" | "khong-xem-duoc";
  thongBao: string | null;
  luot: LuotView[];
};

export function nhanLuot(trangThai: string, daChamXong: boolean | null): string {
  if (trangThai === "EXPIRED") return "Hết giờ — không tính điểm";
  if (trangThai === "INTERRUPTED") return "Bị gián đoạn — không tính điểm";
  if (trangThai === "SUBMITTED" && daChamXong === false) return "Chờ giáo viên chấm";
  return "Đã chấm";
}

/**
 * Một bài đánh giá + kết quả các lượt (từ `docKetQuaCacLuot`) → dữ liệu để vẽ. Quyết định «được thấy gì» là của LÕI (`chiDiem`, hết hạn D23, chính sách đáp án):
 * ở đây chỉ chuyển đúng những gì lõi đã trả — có `chiTiet` mới đếm đúng/sai, không có thì không vẽ (không suy ra, không dựng lại).
 * Lượt `IN_PROGRESS` không bao giờ tới đây (lõi loại); mã lỗi theo `xuLyMaLoi` (404 ⇒ coi như chưa có gì, bài khoá/chưa mở ⇒ «chưa làm»).
 */
export function dungKetQuaBai(bai: Pick<BaiTrongKhoaHocVien, "stableId" | "title" | "chapterTitle" | "kind">, r: KetQuaLuotTho): KetQuaBaiView {
  const co = { stableId: bai.stableId, title: bai.title, chapterTitle: bai.chapterTitle, kind: bai.kind };
  if (!r.ok) {
    if (r.ma === "BAI_CHUA_MO") return { ...co, trangThai: "chua-lam", thongBao: null, luot: [] };
    const x = xuLyMaLoi(r.ma);
    if (x.loai === "khong-thay") return { ...co, trangThai: "chua-lam", thongBao: null, luot: [] };
    return { ...co, trangThai: "khong-xem-duoc", thongBao: x.thongBao, luot: [] };
  }
  if (r.luot.length === 0) return { ...co, trangThai: "chua-lam", thongBao: null, luot: [] };
  return {
    ...co,
    trangThai: "co-luot",
    thongBao: null,
    luot: r.luot.map((l) => ({
      soLuot: l.soLuot,
      nhan: nhanLuot(l.trangThai, l.ketQua?.daChamXong ?? null),
      nopLuc: l.nopLuc ? ngayHienThi(l.nopLuc) : null,
      diem: l.ketQua?.daChamXong ? l.ketQua.scorePercent : null,
      dat: l.ketQua?.daChamXong ? l.ketQua.passed : null,
      dungSai: l.ketQua?.chiTiet ? { dung: l.ketQua.chiTiet.filter((c) => c.dung === true).length, tong: l.ketQua.chiTiet.length } : null,
    })),
  };
}

export type ChungNhanView = {
  code: string;
  maHienThi: string;
  tenKhoa: string;
  maKhoa: string;
  diem: number | null;
  capLuc: string;
  thuHoi: boolean;
  /** Chỉ chứng nhận CÒN HIỆU LỰC có đường tải (route PDF từ chối bản đã thu hồi với phụ huynh). */
  duongTai: string | null;
};

export function dungChungNhanView(c: { code: string; maHienThi: string; status: string; courseName: string; courseCode: string; finalScore: number | null; issuedAt: Date }): ChungNhanView {
  const thuHoi = c.status === "REVOKED";
  return {
    code: c.code,
    maHienThi: c.maHienThi,
    tenKhoa: c.courseName,
    maKhoa: c.courseCode,
    diem: c.finalScore,
    capLuc: ngayHienThi(c.issuedAt),
    thuHoi,
    duongTai: thuHoi ? null : `/api/elearning/online/chung-nhan/${encodeURIComponent(c.code)}/pdf`,
  };
}

import { kiemNoiDungBai, type LoaiBai } from "./noi-dung";
import { laKhoaVideoOnlineHopLe } from "./video-khoa";

/**
 * E-LEARNING ONLINE — XEM TRƯỚC NHƯ HỌC VIÊN (Owner 22/12/2026: «đào tạo up bài xong có cách nào xem và kiểm tra lại không»). HÀM THUẦN.
 *
 * Dựng từ CÂY của MỘT bản (nháp nếu có, không thì bản đang chạy) đúng những gì trang bài của học viên vẽ
 * (`app/(portal)/portal/hoc-online/[courseId]/bai/[baiId]/page.tsx` + `noi-dung-hoc-vien.ts`), cộng phần CHỈ NHÂN VIÊN thấy:
 * đề đã gắn (tên · trạng thái · số câu) và các GHI CHÚ kiểm tra từng bài.
 *
 * Bất biến:
 *  1. Chương ẩn / bài ẩn KHÔNG vào danh sách (học viên không thấy) — chỉ đếm `soAn` để màn nói rõ.
 *  2. Phần «học viên thấy» theo ĐÚNG luật của `docNoiDungBaiChoHocVien`: READ ⇒ thân bài; VIDEO ⇒ chỉ `coVideo` (KHÔNG khoá media);
 *     QUIZ/ASSIGNMENT/FINAL_EXAM ⇒ `coDe` + điểm đạt, KHÔNG đề/đáp án. `contentJson` hỏng ⇒ coi như rỗng (như học viên).
 *  3. Không ghi gì, không đọc DB — trang đọc cây + đề rồi gọi hàm này.
 *  4. Ghi chú KHÔNG thay cổng phát hành (`kiemChatLuong` ở `phien-ban.ts`): đây là danh sách để người soạn tự soát từng bài.
 */

export type BaiTrongCay = {
  id: string;
  stableId: string;
  kind: string;
  title: string;
  description: string | null;
  required: boolean;
  hidden: boolean;
  freePreview: boolean;
  durationSec: number | null;
  passPercent: number | null;
  contentJson: unknown;
};
export type ChuongTrongCay = { id: string; title: string; hidden: boolean; lessons: BaiTrongCay[] };
export type DeCuaKhoa = { id: string; title: string; status: string; soCau: number };

export type GhiChuBai = { muc: "CAN_SUA" | "LUU_Y"; thongBao: string };

export type HocVienThay =
  | { kind: "READ"; body: string }
  | { kind: "VIDEO"; coVideo: boolean }
  | { kind: "QUIZ" | "ASSIGNMENT" | "FINAL_EXAM"; coDe: boolean; passPercent: number | null };

export type BaiXemTruoc = {
  id: string;
  stableId: string;
  title: string;
  description: string | null;
  durationSec: number | null;
  required: boolean;
  freePreview: boolean;
  chuong: string;
  hocVien: HocVienThay;
  /** CHỈ NHÂN VIÊN: đề đang gắn (null nếu không phải bài đánh giá hoặc chưa gắn / không tìm thấy). */
  de: { title: string; status: string; soCau: number } | null;
  ghiChu: GhiChuBai[];
};

export type XemTruoc = {
  chuong: { id: string; title: string; bai: BaiXemTruoc[] }[];
  bai: BaiXemTruoc[];
  /** Số chương + bài đang ẩn (không vào danh sách). */
  soAn: number;
  soCanSua: number;
};

const LOAI: readonly LoaiBai[] = ["VIDEO", "READ", "ASSIGNMENT", "QUIZ", "FINAL_EXAM"];
const laLoai = (k: string): k is LoaiBai => (LOAI as readonly string[]).includes(k);

export function dungXemTruoc(chuong: ChuongTrongCay[], deThi: DeCuaKhoa[]): XemTruoc {
  const deTheoId = new Map(deThi.map((d) => [d.id, d]));
  let soAn = 0;
  const ra: XemTruoc["chuong"] = [];
  for (const c of chuong) {
    if (c.hidden) {
      soAn += 1;
      continue;
    }
    const bai: BaiXemTruoc[] = [];
    for (const b of c.lessons) {
      if (b.hidden) {
        soAn += 1;
        continue;
      }
      bai.push(dungBai(b, c.title, deTheoId));
    }
    ra.push({ id: c.id, title: c.title, bai });
  }
  const tatCa = ra.flatMap((c) => c.bai);
  return { chuong: ra, bai: tatCa, soAn, soCanSua: tatCa.filter((b) => b.ghiChu.some((g) => g.muc === "CAN_SUA")).length };
}

function dungBai(b: BaiTrongCay, tenChuong: string, deTheoId: Map<string, DeCuaKhoa>): BaiXemTruoc {
  const ghiChu: GhiChuBai[] = [];
  const chung = { id: b.id, stableId: b.stableId, title: b.title, description: b.description, durationSec: b.durationSec, required: b.required, freePreview: b.freePreview, chuong: tenChuong };
  if (!laLoai(b.kind)) {
    ghiChu.push({ muc: "CAN_SUA", thongBao: `Loại bài lạ (${b.kind}) — học viên không mở được` });
    return { ...chung, hocVien: { kind: "READ", body: "" }, de: null, ghiChu };
  }
  const nd = kiemNoiDungBai(b.kind, b.contentJson);
  if (!nd.ok) ghiChu.push({ muc: "CAN_SUA", thongBao: `Nội dung bài không hợp lệ (${nd.thongBao}) — học viên thấy bài trống` });
  const v: Record<string, unknown> = nd.ok ? nd.value : {};

  if (b.kind === "READ") {
    const body = typeof v.body === "string" ? v.body : "";
    if (nd.ok && !body.trim()) ghiChu.push({ muc: "CAN_SUA", thongBao: "Bài đọc chưa có nội dung" });
    return { ...chung, hocVien: { kind: "READ", body }, de: null, ghiChu };
  }

  if (b.kind === "VIDEO") {
    const ref = typeof v.mediaRef === "string" && v.mediaRef.length > 0 ? v.mediaRef : null;
    if (!ref) {
      if (nd.ok) ghiChu.push({ muc: "CAN_SUA", thongBao: "Chưa có video" });
    } else if (!laKhoaVideoOnlineHopLe(ref)) {
      ghiChu.push({ muc: "CAN_SUA", thongBao: "Khoá video nằm ngoài vùng video Online — học viên sẽ không phát được" });
    }
    if (ref && !(b.durationSec && b.durationSec > 0)) ghiChu.push({ muc: "LUU_Y", thongBao: "Thiếu thời lượng — tiến độ video của học viên sẽ tính theo trần 30 phút" });
    return { ...chung, hocVien: { kind: "VIDEO", coVideo: !!ref }, de: null, ghiChu };
  }

  const assessmentId = typeof v.assessmentId === "string" && v.assessmentId.length > 0 ? v.assessmentId : null;
  const de = assessmentId ? deTheoId.get(assessmentId) ?? null : null;
  if (!assessmentId) {
    if (nd.ok) ghiChu.push({ muc: "CAN_SUA", thongBao: "Chưa gắn đề" });
  } else if (!de) {
    ghiChu.push({ muc: "CAN_SUA", thongBao: "Đề đã gắn không còn trong khoá" });
  } else {
    if (de.status !== "ACTIVE") ghiChu.push({ muc: "CAN_SUA", thongBao: `Đề đang ở trạng thái ${de.status === "DRAFT" ? "Nháp" : de.status === "ARCHIVED" ? "Lưu trữ" : de.status} — học viên chưa làm được` });
    if (de.soCau === 0) ghiChu.push({ muc: "CAN_SUA", thongBao: "Đề chưa có câu hỏi nào" });
  }
  return {
    ...chung,
    hocVien: { kind: b.kind, coDe: !!assessmentId, passPercent: b.passPercent },
    de: de ? { title: de.title, status: de.status, soCau: de.soCau } : null,
    ghiChu,
  };
}

/** Bài kế trước / kế sau trong danh sách học viên thấy (để nút chuyển bài). */
export function baiLienKe(ds: BaiXemTruoc[], id: string): { truoc: BaiXemTruoc | null; sau: BaiXemTruoc | null } {
  const i = ds.findIndex((b) => b.id === id);
  if (i < 0) return { truoc: null, sau: null };
  return { truoc: ds[i - 1] ?? null, sau: ds[i + 1] ?? null };
}

import "server-only";
import { z } from "zod";
import type { KetQuaNguoiDisc } from "./engine";
import { namHienTaiVN } from "./ho-so";
import { dienGiaiMotNguoi, ghepDoiTu, ketQuaGioiHanCongKhai, luaTuLop, nhomHienThi, type CanCuLua } from "./ket-qua-cong-khai/cham";
import type { KetQuaCongKhai, MaNhom } from "./ket-qua-cong-khai/kieu";
import { docKetQuaDaLuu } from "./ket-qua-da-luu";
import type { BanTai } from "./tai-bao-cao";

/**
 * DỰNG LẠI hồ sơ hiển thị (`KetQuaCongKhai`, cùng kiểu màn kết quả V2) từ điểm ĐÃ LƯU của một bài — để trang `/disc/xem/<token>` dùng đúng `KetQuaV2`.
 * CHỈ ĐỌC: dùng nguyên `dienGiaiMotNguoi`/`ghepDoiTu` của `cham.ts` (chữ diễn giải chỉ đến từ cấu hình engine; tệp này không viết nhận định nào về trẻ).
 *
 * Giới hạn nói thật (đo từ `ketQuaNguoiSchema`: kho giữ `{diem, maBoDe, phienBanBoDe}` + (từ W2) `canhBao` tuỳ chọn):
 *  - `xepHang` suy từ điểm theo đúng quy ước của engine (giảm dần, bằng điểm giữ thứ tự D-I-S-C);
 *  - `canhBao` (MOT_COT/MAU_THUAN/BAM_BUA) chỉ có khi bài được lưu SAU khi W2 lưu nó; bài cũ không có ⇒ KHÔNG bịa, dải cảnh báo trống;
 *  - LỨA chữ của bài con (bộ QS trải qua cả tiểu học lẫn THCS): CĂN CỨ TƯỜNG MINH như `chamCongKhai` của W2 — tuổi THẬT khi bài có `birthYear` (tính tại NĂM LÀM BÀI),
 *    ngược lại lứa suy từ LỚP (`luaTuLop(grade)`, không dựng tuổi giả). Không có cả hai (lớp hỏng/thiếu) ⇒ `null`: KHÔNG rơi ngầm về lứa TH.
 * Trả `null` khi một trong hai người thiếu/hỏng kết quả — nơi gọi nói thật «chưa dựng được», không vẽ trang trắng.
 */
export function dungKetQuaCongKhaiTuBai(b: Pick<BanTai, "createdAt" | "subjects">): KetQuaCongKhai | null {
  const sPh = b.subjects.find((s) => s.role === "PARENT");
  const sHs = b.subjects.find((s) => s.role === "STUDENT");
  if (!sPh || !sHs) return null;
  const ph = docKetQuaDaLuu(sPh.result);
  const hs = docKetQuaDaLuu(sHs.result);
  if (!ph || !hs) return null;
  const maDienGiaiCon = hs.ketQua.maBoDe === "MN" ? "MN" : "QS";
  const canCu = canCuLuaChoCon(sHs.birthYear, sHs.grade, b.createdAt);
  // Bộ MN: lứa theo BỘ ĐỀ (`dienGiaiMotNguoi` bỏ qua căn cứ lớp/tuổi); còn lại cần căn cứ — thiếu ⇒ null (không rơi ngầm về TH).
  if (!canCu && maDienGiaiCon !== "MN" && hs.loai === "DAY_DU") return null;
  try {
    // Người ở tầng GIỚI HẠN (trả lời phẳng): dựng lại báo cáo giới hạn từ MÁY CHỦ — không điểm, không ghép đôi ba/mẹ–con.
    const kqPh = ph.loai === "DAY_DU" ? thanhKetQua(ph.ketQua, canhBaoDaLuu(sPh.result)) : null;
    const kqHs = hs.loai === "DAY_DU" ? thanhKetQua(hs.ketQua, canhBaoDaLuu(sHs.result)) : null;
    return {
      nhom: kqPh || kqHs ? MA_NHOM.map(nhomHienThi) : [], // cả hai phía GIỚI HẠN ⇒ không danh mục Robot trong dữ liệu
      phuHuynh: kqPh ? dienGiaiMotNguoi("PH", kqPh, "PH", null) : ketQuaGioiHanCongKhai("PH", "PH"),
      hocSinh: kqHs ? dienGiaiMotNguoi("HS", kqHs, maDienGiaiCon, canCu ?? { lua: "MN" }) : ketQuaGioiHanCongKhai("HS", maDienGiaiCon),
      ghepDoi: kqPh && kqHs ? ghepDoiTu(kqPh, kqHs) : null,
    };
  } catch {
    return null;
  }
}

/** Căn cứ lứa chữ của bài con: tuổi thật (có `birthYear`) > lứa theo lớp > không xác định (`null`). Giống đường chấm công khai của W2. */
function canCuLuaChoCon(birthYear: number | null, grade: string | null, taoLuc: Date): CanCuLua | null {
  if (birthYear != null) return { tuoi: namHienTaiVN(taoLuc) - birthYear };
  const lua = grade ? luaTuLop(grade) : null;
  return lua ? { lua } : null;
}

const canhBaoLuuSchema = z.object({ canhBao: z.array(z.enum(["MOT_COT", "MAU_THUAN", "BAM_BUA"])).max(3) });
/** Cảnh báo độ tin cậy do W2 lưu trong `result` (chỉ mã). Thiếu/hỏng ⇒ rỗng — không bịa. */
export function canhBaoDaLuu(result: unknown): ("MOT_COT" | "MAU_THUAN" | "BAM_BUA")[] {
  const p = canhBaoLuuSchema.safeParse(result);
  return p.success ? p.data.canhBao : [];
}

/** Bốn nhóm theo thứ tự D-I-S-C (cùng thứ tự `MA_TRUC` của engine; không import engine-goc vì lưới [ENG-P09] chỉ cho ba tệp máy chủ được phép). */
const MA_NHOM: readonly MaNhom[] = ["D", "I", "S", "C"];

/** Thứ tự engine: điểm giảm dần; bằng điểm giữ thứ tự D-I-S-C. */
export function xepHangTuDiem(diem: Readonly<Record<"D" | "I" | "S" | "C", number>>): ("D" | "I" | "S" | "C")[] {
  const goc = ["D", "I", "S", "C"] as const;
  return [...goc].sort((a, b) => diem[b] - diem[a] || goc.indexOf(a) - goc.indexOf(b));
}

function thanhKetQua(k: { diem: { D: number; I: number; S: number; C: number }; maBoDe: string; phienBanBoDe: string }, canhBao: readonly ("MOT_COT" | "MAU_THUAN" | "BAM_BUA")[]): KetQuaNguoiDisc {
  return { diem: k.diem, maBoDe: k.maBoDe, phienBanBoDe: k.phienBanBoDe, xepHang: xepHangTuDiem(k.diem), ...(canhBao.length ? { canhBao } : {}) };
}

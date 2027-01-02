/**
 * DISC V2 — thứ giữ TRÊN MÁY (sessionStorage của tab; đóng tab là hết). Thuần, bọc try/catch.
 *
 * Cùng luật riêng tư với `ban-nhap.ts` ([DISC-RT-03]): KHÔNG tên, KHÔNG SĐT, KHÔNG email.
 *  · NHÁP làm bài: năm sinh + lớp của con (để chọn bộ đề), câu trả lời thô, vị trí. Hạn 2 giờ.
 *  · KẾT QUẢ: bản tóm tắt + bản ĐẦY ĐỦ máy chủ trả về (Owner 29/12/2026: xem toàn bộ ngay). Không URL, không máy chủ giữ. Có nút xoá.
 *    Hai bản nằm CÙNG một khoá ⇒ mọi nơi xoá kết quả đều xoá cả hai; bản ghi cũ chỉ có tóm tắt vẫn đọc được.
 *    Khoá đổi sang v2: bản ĐẦY ĐỦ cũ (khoá v1) còn trong tab bị BỎ QUA, không đọc (không xoá tự động; nút «Xoá trên máy» vẫn xoá).
 */
import { z } from "zod";
import type { KetQuaCongKhai, KetQuaTomTat } from "@/lib/disc/ket-qua-cong-khai/kieu";
import { HAN_BAN_NHAP_GIO, type KhoLuuTru } from "./ban-nhap";

export const KHOA_NHAP_V2 = "satarobo:disc:lam-bai:v3";
export const KHOA_KET_QUA_V2 = "satarobo:disc:ket-qua:v2";
/** Khoá cũ (bản đầy đủ trước HF4): chỉ để nút «Xoá trên máy» dọn, KHÔNG đọc. */
export const KHOA_KET_QUA_V2_CU = "satarobo:disc:ket-qua:v1";

const traLoi = z.record(z.string().max(64), z.number().finite());

const nhapSchema = z.object({
  v: z.literal(3),
  luuLuc: z.number(),
  con: z.object({ namSinh: z.number().int(), bacHoc: z.string().max(4) }),
  maBoDe: z.object({ PH: z.string().max(40), HS: z.string().max(40) }),
  phan: z.enum(["PH", "HS"]),
  traLoi: z.object({ PH: traLoi, HS: traLoi }),
  cau: z.object({ PH: z.number().int().min(0), HS: z.number().int().min(0) }),
  idempotencyKey: z.string().min(16).max(128).optional(),
});
export type NhapV2 = z.infer<typeof nhapSchema>;

function doc(kho: KhoLuuTru | null, khoa: string): unknown {
  if (!kho) return null;
  try {
    const tho = kho.getItem(khoa);
    return tho ? JSON.parse(tho) : null;
  } catch {
    return null;
  }
}
function ghi(kho: KhoLuuTru | null, khoa: string, v: unknown): boolean {
  if (!kho) return false;
  try {
    kho.setItem(khoa, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}
export function xoaKhoaMay(kho: KhoLuuTru | null, khoa: string): void {
  try {
    kho?.removeItem(khoa);
  } catch {
    /* bỏ qua */
  }
}

export function docNhapV2(kho: KhoLuuTru | null, now: number): NhapV2 | null {
  const p = nhapSchema.safeParse(doc(kho, KHOA_NHAP_V2));
  return p.success && now - p.data.luuLuc <= HAN_BAN_NHAP_GIO * 3_600_000 ? p.data : null;
}
/** Dựng lại từng khoá: đối tượng truyền vào có mang thêm trường lạ cũng không rơi xuống kho. */
export function ghiNhapV2(kho: KhoLuuTru | null, n: Omit<NhapV2, "v" | "luuLuc">, now: number): boolean {
  return ghi(kho, KHOA_NHAP_V2, {
    v: 3,
    luuLuc: now,
    con: { namSinh: n.con.namSinh, bacHoc: n.con.bacHoc },
    maBoDe: { PH: n.maBoDe.PH, HS: n.maBoDe.HS },
    phan: n.phan,
    traLoi: n.traLoi,
    cau: { PH: n.cau.PH, HS: n.cau.HS },
    ...(n.idempotencyKey ? { idempotencyKey: n.idempotencyKey } : {}),
  } satisfies NhapV2);
}

function laKetQua(x: unknown): x is KetQuaTomTat {
  const o = x as KetQuaTomTat | null;
  if (!o || !Array.isArray(o.nhom) || typeof o.phuHuynh?.ok !== "boolean" || typeof o.hocSinh?.ok !== "boolean") return false;
  // Bản tóm tắt có điểm ⇒ phải mang đủ quyết định hiển thị của máy chủ; thiếu ⇒ hỏng/cũ, không đoán.
  for (const k of [o.phuHuynh, o.hocSinh]) if (k.ok && (typeof k.tieuDe !== "string" || !Array.isArray(k.neuTen) || !Array.isArray(k.baY) || !Array.isArray(k.cauHoi))) return false;
  if (o.nhom.length === 4) return true;
  // Cả HAI phía ở báo cáo GIỚI HẠN ⇒ máy chủ trả `nhom: []` (không gán Robot, cả ở JSON). Chỉ nhận đúng ca đó; mọi `nhom` khác 4 phần tử mà còn một phía có điểm là dữ liệu hỏng.
  return o.nhom.length === 0 && !o.phuHuynh.ok && !o.hocSinh.ok;
}

export function docKetQuaMay(kho: KhoLuuTru | null): KetQuaTomTat | null {
  const o = doc(kho, KHOA_KET_QUA_V2) as { v?: number; ketQua?: unknown } | null;
  return o?.v === 2 && laKetQua(o.ketQua) ? o.ketQua : null;
}
/** Bản ĐẦY ĐỦ của đúng lượt đó; `null` = bản ghi cũ (chỉ có tóm tắt) hoặc hỏng ⇒ màn kết quả rơi về tóm tắt. */
export function docKetQuaDayDuMay(kho: KhoLuuTru | null): KetQuaCongKhai | null {
  if (!docKetQuaMay(kho)) return null;
  const k = (doc(kho, KHOA_KET_QUA_V2) as { dayDu?: KetQuaCongKhai }).dayDu;
  if (!k || !Array.isArray(k.nhom)) return null;
  for (const n of [k.phuHuynh, k.hocSinh]) {
    if (typeof n?.ok !== "boolean" || (n.ok ? !n.diem || !Array.isArray(n.bonNhom) || !Array.isArray(n.noiBat) || k.nhom.length !== 4 : !n.gioiHan)) return null;
  }
  return k;
}
export function ghiKetQuaMay(kho: KhoLuuTru | null, ketQua: KetQuaTomTat, dayDu?: KetQuaCongKhai | null): boolean {
  return ghi(kho, KHOA_KET_QUA_V2, { v: 2, ketQua, ...(dayDu ? { dayDu } : {}) });
}

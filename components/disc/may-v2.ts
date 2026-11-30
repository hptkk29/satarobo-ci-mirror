/**
 * DISC V2 — thứ giữ TRÊN MÁY (sessionStorage của tab; đóng tab là hết). Thuần, bọc try/catch.
 *
 * Cùng luật riêng tư với `ban-nhap.ts` ([DISC-RT-03]): KHÔNG tên, KHÔNG SĐT, KHÔNG email.
 *  · NHÁP làm bài: năm sinh + lớp của con (để chọn bộ đề), câu trả lời thô, vị trí. Hạn 2 giờ.
 *  · KẾT QUẢ: điểm + chữ diễn giải máy chủ trả về. Không URL, không máy chủ giữ. Có nút xoá.
 */
import { z } from "zod";
import type { KetQuaCongKhai } from "@/lib/disc/ket-qua-cong-khai/kieu";
import { HAN_BAN_NHAP_GIO, type KhoLuuTru } from "./ban-nhap";

export const KHOA_NHAP_V2 = "satarobo:disc:lam-bai:v3";
export const KHOA_KET_QUA_V2 = "satarobo:disc:ket-qua:v1";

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

function laKetQua(x: unknown): x is KetQuaCongKhai {
  const o = x as KetQuaCongKhai | null;
  return !!o && Array.isArray(o.nhom) && o.nhom.length === 4 && typeof o.phuHuynh?.ok === "boolean" && typeof o.hocSinh?.ok === "boolean";
}

export function docKetQuaMay(kho: KhoLuuTru | null): KetQuaCongKhai | null {
  const o = doc(kho, KHOA_KET_QUA_V2) as { v?: number; ketQua?: unknown } | null;
  return o?.v === 1 && laKetQua(o.ketQua) ? o.ketQua : null;
}
export function ghiKetQuaMay(kho: KhoLuuTru | null, ketQua: KetQuaCongKhai): boolean {
  return ghi(kho, KHOA_KET_QUA_V2, { v: 1, ketQua });
}

/**
 * Thứ giữ TRÊN MÁY của luồng DISC 5 bước (sessionStorage của tab). KHÔNG SĐT, KHÔNG email, KHÔNG năm sinh/tên con ([DISC-RT-03]).
 *  · HÀNH TRÌNH (`meta`): đã có lead chưa (chỉ cờ), vai trò, vai trò đã lưu lên máy chủ chưa, hồ sơ đã gửi email chưa. Sống suốt tab.
 *  · NHÁP làm bài (v4): lớp, câu trả lời thô, vị trí. Hạn `HAN_BAN_NHAP_GIO`. Thay v3 của `components/disc/may-v2.ts` (v3 còn năm sinh).
 */
import { z } from "zod";
import { BAC_HOC } from "@/lib/disc/ho-so";
import { HAN_BAN_NHAP_GIO, type KhoLuuTru } from "@/components/disc/ban-nhap";
import type { VaiPP } from "./cong-pp";

export const KHOA_HANH_TRINH_PP = "satarobo:disc:hanh-trinh:v1";
export const KHOA_NHAP_PP = "satarobo:disc:lam-bai:v4";

const metaSchema = z.object({
  v: z.literal(1),
  lead: z.enum(["DA_TAO", "KHAO_SAT"]),
  vai: z.enum(["BO", "ME", "ONG", "BA", "KHAC"]).optional(),
  vaiDaLuu: z.boolean().optional(),
  emailDaGui: z.boolean().optional(),
  /** `/api/disc/luu` đã trả ok cho lượt này (cờ THẬT, không suy từ chữ) ⇒ màn kết quả/hồ sơ nói «đã lưu». Đổi lượt làm bài thì xoá. */
  baiDaLuu: z.boolean().optional(),
  /** `/api/disc/vao-so` đã trả ok cho lượt này ⇒ kết quả nằm trong Sổ gia đình. Đổi lượt làm bài thì xoá. */
  daVaoSo: z.boolean().optional(),
});
export type MetaPP = { lead: "DA_TAO" | "KHAO_SAT"; vai?: VaiPP; vaiDaLuu?: boolean; emailDaGui?: boolean; baiDaLuu?: boolean; daVaoSo?: boolean };

const traLoi = z.record(z.string().max(64), z.number().finite());
const nhapSchema = z.object({
  v: z.literal(4),
  luuLuc: z.number(),
  bacHoc: z.enum(BAC_HOC),
  /** CHỈ lớp 3: «con đã đủ 8 tuổi chưa» (một câu có/không, không năm sinh). Phải giữ để làm tiếp chọn lại ĐÚNG bộ đề. */
  duDu8: z.boolean().optional(),
  maBoDe: z.object({ PH: z.string().max(40), HS: z.string().max(40) }),
  phan: z.enum(["PH", "HS"]),
  traLoi: z.object({ PH: traLoi, HS: traLoi }),
  cau: z.object({ PH: z.number().int().min(0), HS: z.number().int().min(0) }),
  idempotencyKey: z.string().min(16).max(128).optional(),
});
export type NhapPP = z.infer<typeof nhapSchema>;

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

export function docMetaPP(kho: KhoLuuTru | null): MetaPP | null {
  const p = metaSchema.safeParse(doc(kho, KHOA_HANH_TRINH_PP));
  if (!p.success) return null;
  const { lead, vai, vaiDaLuu, emailDaGui, baiDaLuu, daVaoSo } = p.data;
  return { lead, ...(vai ? { vai } : {}), ...(vaiDaLuu ? { vaiDaLuu } : {}), ...(emailDaGui ? { emailDaGui } : {}), ...(baiDaLuu ? { baiDaLuu } : {}), ...(daVaoSo ? { daVaoSo } : {}) };
}
export function ghiMetaPP(kho: KhoLuuTru | null, m: MetaPP): boolean {
  return ghi(kho, KHOA_HANH_TRINH_PP, {
    v: 1,
    lead: m.lead,
    ...(m.vai ? { vai: m.vai } : {}),
    ...(m.vaiDaLuu ? { vaiDaLuu: true } : {}),
    ...(m.emailDaGui ? { emailDaGui: true } : {}),
    ...(m.baiDaLuu ? { baiDaLuu: true } : {}),
    ...(m.daVaoSo ? { daVaoSo: true } : {}),
  });
}

export function docNhapPP(kho: KhoLuuTru | null, now: number): NhapPP | null {
  const p = nhapSchema.safeParse(doc(kho, KHOA_NHAP_PP));
  return p.success && now - p.data.luuLuc <= HAN_BAN_NHAP_GIO * 3_600_000 ? p.data : null;
}
/** Dựng lại từng khoá: đối tượng truyền vào có mang thêm trường lạ cũng không rơi xuống kho. */
export function ghiNhapPP(kho: KhoLuuTru | null, n: Omit<NhapPP, "v" | "luuLuc">, now: number): boolean {
  return ghi(kho, KHOA_NHAP_PP, {
    v: 4,
    luuLuc: now,
    bacHoc: n.bacHoc,
    ...(n.bacHoc === "3" && n.duDu8 !== undefined ? { duDu8: n.duDu8 } : {}),
    maBoDe: { PH: n.maBoDe.PH, HS: n.maBoDe.HS },
    phan: n.phan,
    traLoi: n.traLoi,
    cau: { PH: n.cau.PH, HS: n.cau.HS },
    ...(n.idempotencyKey ? { idempotencyKey: n.idempotencyKey } : {}),
  } satisfies NhapPP);
}

/**
 * Thứ giữ TRONG TAB của DISC V3 (sessionStorage): đề đang làm, câu trả lời, mã các câu đã gặp. Không tên, không SĐT, không email, không năm sinh.
 * Giữ nguyên cả ĐỀ (không chỉ mã) để nghỉ rồi làm tiếp không bị đổi câu, kể cả khi ngân hàng câu hỏi vừa thay.
 */
import { z } from "zod";
import { BAC_HOC } from "@/lib/disc/ho-so";
import { HAN_BAN_NHAP_GIO, type KhoLuuTru } from "@/components/disc/ban-nhap";
import type { BaiGui, VaiLon } from "@/lib/disc/hieu-nhau/kieu";

export const KHOA_NHA = "satarobo:disc:hieu-nhau:v1";
/** Bằng trần của máy chủ (`TRAN_MA_TRANH`): sáu đề gần nhất. */
const TRAN_GAP = 96;

const deSchema = z.object({
  ma: z.string().max(8),
  cauDan: z.string().max(300),
  thang: z.array(z.object({ gia: z.number(), nhan: z.string().max(80) })).min(2).max(7),
  cau: z.array(z.object({ id: z.string().max(40), noiDung: z.string().max(400) })).length(16),
});
const baiSchema = z.object({ de: deSchema, tl: z.record(z.string().max(40), z.number().int().min(1).max(7)), cau: z.number().int().min(0).max(15), xong: z.boolean(), daLuu: z.boolean() });
const maySchema = z.object({
  v: z.literal(1),
  luc: z.number(),
  khoa: z.string().min(22).max(64),
  lon: baiSchema.extend({ vai: z.enum(["me", "bo", "ba", "ong", "nguoi-than"]) }).nullable(),
  con: baiSchema.extend({ bacHoc: z.enum(BAC_HOC), duDu8: z.boolean().optional() }).nullable(),
  /** Đang làm phần nào; `null` ⇒ màn chọn hoặc kết quả. */
  dang: z.enum(["lon", "con"]).nullable(),
  /** Chọn sẵn ở trang giới thiệu. */
  chon: z.enum(["lon", "con"]).nullable(),
  gap: z.array(z.string().max(40)).max(TRAN_GAP),
  /** Vừa bấm nút Google ở màn kết quả ⇒ quay lại thì mở ngay phần lưu. */
  vuaGoogle: z.boolean(),
});
export type MayNha = z.infer<typeof maySchema>;
export type Bai = z.infer<typeof baiSchema>;
export type Phan = "lon" | "con";

/** 32 ký tự ngẫu nhiên: khoá chống ghi trùng của một lượt lưu. */
export const sinhKhoa = (): string => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
export const mayMoi = (now: number, chon: Phan | null = null, gap: string[] = []): MayNha => ({ v: 1, luc: now, khoa: sinhKhoa(), lon: null, con: null, dang: null, chon, gap, vuaGoogle: false });

/** Hai lối vào ở trang giới thiệu. Neo `#con` / `#ba-me` để lựa chọn không mất khi bấm trước lúc trang chạy xong JavaScript; neo không gửi lên máy chủ. */
export const NEO: Readonly<Record<Phan, string>> = { con: "#con", lon: "#ba-me" };
/** Mở phần đã chọn. Đang có bài trong tab thì giữ nguyên bài, chỉ đổi phần muốn mở. */
export const chonPhan = (cu: MayNha | null, p: Phan, now: number): MayNha => (cu ? { ...cu, chon: p, dang: cu[p] && !cu[p].xong ? p : cu.dang } : mayMoi(now, p));

export function docMay(kho: KhoLuuTru | null, now: number): MayNha | null {
  try {
    const tho = kho?.getItem(KHOA_NHA);
    const p = tho ? maySchema.safeParse(JSON.parse(tho)) : null;
    if (!p?.success || now - p.data.luc > HAN_BAN_NHAP_GIO * 3_600_000 || p.data.luc > now + 60_000) return null;
    return p.data;
  } catch {
    return null;
  }
}
export function ghiMay(kho: KhoLuuTru | null, m: MayNha, now: number): void {
  try {
    kho?.setItem(KHOA_NHA, JSON.stringify({ ...m, luc: now }));
  } catch {
    /* máy chặn lưu: vẫn làm hết bài được trong trang này */
  }
}

/** Thêm mã vừa gặp vào cuối, bỏ mã cũ nhất khi đầy. */
export const themGap = (gap: readonly string[], moi: readonly string[]): string[] => [...new Set([...gap.filter((g) => !moi.includes(g)), ...moi])].slice(-TRAN_GAP);
export const baiGui = (b: Bai): BaiGui => ({ maBoDe: b.de.ma, traLoi: b.tl });
export const TEN_VAI: Readonly<Record<VaiLon, string>> = { me: "Mẹ", bo: "Bố", ba: "Bà", ong: "Ông", "nguoi-than": "Người thân" };

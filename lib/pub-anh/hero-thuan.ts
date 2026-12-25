/**
 * HERO SLIDER TRANG CHỦ — cấu hình chữ / thứ tự / điểm lấy nét do admin sửa (Owner 10/12/2026 «Hoàn thiện Public Site V3», mục 2).
 * Luật THUẦN dùng chung cho server action, trình đọc trang công khai, trang admin và test (không DB, không React, không biến môi trường).
 *
 * Phân vai với D2 (ảnh theo vị trí, `vi-tri-thuan.ts`): TỆP ẢNH của mỗi slide vẫn đi qua D2 (`trang-chu/hero/anh-*`, có nháp / xuất bản /
 * khôi phục / kiểm nguồn ảnh riêng). Cấu hình ở đây CHỈ chọn slide nào hiện, thứ tự, alt, chú thích, điểm lấy nét và chữ / nút của hero —
 * KHÔNG mang URL ảnh ⇒ không thể đưa một ảnh chưa duyệt lên trang qua đường này ([PUB3-ANH-01] vẫn đúng).
 *
 * Cùng bảng `SitePageContent` (KHÔNG migration):
 *   - bản đang chạy : pageKey `pub-hero`       contentKey `trang-chu`  value = CauHinhHero (JSON)
 *   - bản nháp      : pageKey `pub-hero-nhap`  value = CauHinhHero | `{"macDinh":true}` (= «về cấu hình gốc trong mã»)
 *   - lịch sử       : pageKey `pub-hero-ls`    mảng ≤ LS_TOI_DA bản đã từng chạy (mới nhất trước), `macDinh` = cấu hình gốc
 * Không có dòng chạy / dòng hỏng ⇒ trang dùng cấu hình gốc trong mã (`trang-chu-hero.ts`) — y như trước khi có tính năng này.
 */
import { z } from "zod";

/**
 * Số bản lịch sử giữ lại — cùng số với ảnh (`LS_TOI_DA` ở nhap-thuan.ts, [HSL-01] canh bằng nhau). KHÔNG import từ đó:
 * nhap-thuan kéo `node:crypto` mà tệp này còn được form admin (client) dùng.
 */
export const LS_TOI_DA = 10;

export const PUB_HERO_PAGE_KEY = "pub-hero";
export const PUB_HERO_NHAP_PAGE_KEY = "pub-hero-nhap";
export const PUB_HERO_LS_PAGE_KEY = "pub-hero-ls";
export const HERO_TRANG_CHU = "trang-chu";

/** Ba ô ảnh hero đã đăng ký trong sổ vị trí D2 (`lib/pub-anh/vi-tri.ts`) — thêm ô mới phải đăng ký ở sổ trước ([HSL-07] canh). */
export const HERO_VT = ["trang-chu/hero/anh-chinh", "trang-chu/hero/anh-2", "trang-chu/hero/anh-3"] as const;
export type HeroVt = (typeof HERO_VT)[number];

/** «x% y%», 0–100 — cùng luật với khối hero (`dinh-nghia.ts`). */
const PHAN_TRAM = /^(100|[1-9]?\d)% (100|[1-9]?\d)%$/;
/**
 * Đích nút do ADMIN sửa: CHẶT hơn `duongDan` của khối V3 — chỉ đường nội bộ, neo, tel:, mailto: (KHÔNG https:// ra ngoài; chặn `javascript:`, `//host`).
 * Lý do: `site-content:edit` gồm cả quản lý cơ sở; nút chính trang chủ không trỏ ra site ngoài khi Owner chưa quyết (CLAUDE.md §1 «chưa chắc ⇒ chặt»).
 */
const DUONG_DAN = /^(\/(?![/\\])|#|tel:|mailto:)[^\s\\]*$/;

const chu = (min: number, max: number) => z.string().trim().min(min).max(max);
const hanhDong = z.strictObject({ nhan: chu(1, 40), href: z.string().max(500).regex(DUONG_DAN, "Đích liên kết không được phép") });

export const slideHeroSchema = z.strictObject({
  vt: z.enum(HERO_VT),
  alt: chu(1, 160),
  chuThich: chu(1, 80),
  tieuDiem: z.strictObject({ pc: z.string().regex(PHAN_TRAM), mb: z.string().regex(PHAN_TRAM) }),
});

export const cauHinhHeroSchema = z
  .strictObject({
    nhan: chu(1, 120),
    tieuDe: z.array(chu(1, 40)).min(1).max(4),
    moTa: chu(1, 300),
    hanhDongChinh: hanhDong,
    hanhDongPhu: hanhDong,
    /** Thứ tự = thứ tự hiển thị trên máy tính; slide đầu là ảnh LCP (tải ngay). */
    slides: z.array(slideHeroSchema).min(1).max(HERO_VT.length),
    /** Slide (đếm từ 1) đứng ĐẦU trên điện thoại ≤ 640px. 1 = giống máy tính. */
    dauDienThoai: z.number().int().min(1).max(HERO_VT.length),
  })
  .superRefine((c, ctx) => {
    if (new Set(c.slides.map((s) => s.vt)).size !== c.slides.length) ctx.addIssue({ code: "custom", path: ["slides"], message: "Một ô ảnh chỉ dùng cho một slide" });
    if (c.dauDienThoai > c.slides.length) ctx.addIssue({ code: "custom", path: ["dauDienThoai"], message: "Slide đầu trên điện thoại không tồn tại" });
  });

export type SlideHero = z.infer<typeof slideHeroSchema>;
export type CauHinhHero = z.infer<typeof cauHinhHeroSchema>;

/** Một phiên bản: cấu hình admin, hoặc cấu hình gốc trong mã (`mac-dinh`). */
export type BanHero = { loai: "cau-hinh"; cauHinh: CauHinhHero } | { loai: "mac-dinh" };
export type BanHeroLichSu = BanHero & { luc: string };

/** Lỗi đầu tiên dạng câu người đọc được (cho form admin). */
export function loiCauHinh(input: unknown): string | null {
  const kq = cauHinhHeroSchema.safeParse(input);
  if (kq.success) return null;
  const i = kq.error.issues[0];
  return i ? `${i.path.join(".") || "cấu hình"}: ${i.message}` : "Cấu hình không hợp lệ";
}

function banTuDoiTuong(o: unknown): BanHero | null {
  if (typeof o !== "object" || o === null) return null;
  if ((o as { macDinh?: unknown }).macDinh === true) return { loai: "mac-dinh" };
  const kq = cauHinhHeroSchema.safeParse(o);
  return kq.success ? { loai: "cau-hinh", cauHinh: kq.data } : null;
}

/** Dòng chạy / nháp: JSON hỏng hoặc sai luật ⇒ `null` (trang công khai dùng cấu hình gốc — không bao giờ để rác lọt ra). */
export function phanTichBanHero(raw: string | null | undefined): BanHero | null {
  if (!raw) return null;
  try {
    return banTuDoiTuong(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function dongGoiBanHero(b: BanHero): string {
  return b.loai === "mac-dinh" ? JSON.stringify({ macDinh: true }) : JSON.stringify(b.cauHinh);
}

export function phanTichLichSuHero(raw: string | null | undefined): BanHeroLichSu[] {
  if (!raw) return [];
  let mang: unknown;
  try {
    mang = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(mang)) return [];
  const ra: BanHeroLichSu[] = [];
  for (const m of mang) {
    if (typeof m !== "object" || m === null) continue;
    const { luc, ban } = m as { luc?: unknown; ban?: unknown };
    const b = banTuDoiTuong(ban);
    if (b && typeof luc === "string" && !Number.isNaN(Date.parse(luc))) ra.push({ ...b, luc });
    if (ra.length >= LS_TOI_DA) break;
  }
  return ra;
}

export function dongGoiLichSuHero(ds: readonly BanHeroLichSu[]): string {
  return JSON.stringify(ds.slice(0, LS_TOI_DA).map((b) => ({ luc: b.luc, ban: b.loai === "mac-dinh" ? { macDinh: true } : b.cauHinh })));
}

/** Bản đang chạy vào đầu lịch sử (bỏ trùng liền kề, cắt LS_TOI_DA). */
export function dayVaoLichSuHero(ds: readonly BanHeroLichSu[], dangChay: BanHero, luc: string): BanHeroLichSu[] {
  const dau = ds[0];
  if (dau && dongGoiBanHero(dau) === dongGoiBanHero(dangChay)) return ds.slice(0, LS_TOI_DA);
  return [{ ...dangChay, luc }, ...ds].slice(0, LS_TOI_DA);
}

/** Khôi phục bản thứ `i`: bản đó lên chạy, bản đang chạy vào đầu lịch sử (khôi phục luôn quay lại được). `null` nếu `i` ngoài khoảng. */
export function khoiPhucHero(ds: readonly BanHeroLichSu[], i: number, dangChay: BanHero, luc: string): { chay: BanHero; lichSu: BanHeroLichSu[] } | null {
  const chon = Number.isInteger(i) ? ds[i] : undefined;
  if (!chon) return null;
  const chay: BanHero = chon.loai === "mac-dinh" ? { loai: "mac-dinh" } : { loai: "cau-hinh", cauHinh: chon.cauHinh };
  return { chay, lichSu: [{ ...dangChay, luc }, ...ds.filter((_, j) => j !== i)].slice(0, LS_TOI_DA) };
}

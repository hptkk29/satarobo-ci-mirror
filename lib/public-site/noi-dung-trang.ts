import "server-only";

/**
 * PS-v3 B1 — NỘI DUNG CHÍNH THỨC của hai trang hợp tác `/nhuong-quyen` và `/nha-dau-tu`, cập nhật được từ Admin (Owner 01/12/2026).
 *
 * CƠ CHẾ: dùng đúng bảng sẵn có `SitePageContent (pageKey, contentKey, contentValue)` đã dùng cho nội dung trang công khai khác — KHÔNG CMS mới, KHÔNG migration.
 * Mỗi MỤC của trang là MỘT `contentKey`, `contentValue` là JSON (chuỗi) theo schema Zod ở đây. Admin sửa ở `/admin/site-content` (ô kiểu `json`); `saveSiteContentAction`
 * gọi `kiemNoiDungJson` TRƯỚC khi ghi — sai schema ⇒ TỪ CHỐI lưu. Phía đọc (`bindings/nhuong-quyen.ts`, `nha-dau-tu.ts`) kiểm lại bằng chính schema này:
 * thiếu / sai / JSON hỏng ⇒ mục đó `null` ⇒ khối ẩn hoặc hiện trạng thái rỗng trung tính. KHÔNG có chữ dự phòng, KHÔNG chữ mẫu của Figma.
 *
 * Chữ do quản trị gõ chỉ là CHỮ THƯỜNG (không HTML, không Markdown): khối vẽ bằng React (thoát ký tự tự động). Liên kết chỉ nhận đích an toàn (`duongDanAnToan`).
 */
import { z } from "zod";
import { banDoCauHinh } from "./ban-do";

/** Đích liên kết cho phép: đường nội bộ (đúng MỘT «/» đầu), neo `#`, `tel:`, `mailto:`, `https://`. Chặn `javascript:`, `data:`, `//host`, dấu cách, ký tự điều khiển. */
export const duongDanAnToan = z
  .string()
  .max(500)
  .regex(/^(\/(?![/\\])|#|tel:|mailto:|https:\/\/)[^\s\\]*$/, "Đích liên kết không được phép (chỉ / # tel: mailto: https://)");

const chu = (toiDa: number) => z.string().trim().min(1).max(toiDa);
const chuTuyChon = (toiDa: number) => z.string().trim().max(toiDa).optional();
const nutLienKet = z.strictObject({ nhan: chu(60), href: duongDanAnToan });

// ── NHƯỢNG QUYỀN ────────────────────────────────────────────────────────────
const nqHero = z.strictObject({ nhan: chuTuyChon(80), tieuDe: chu(200), moTa: chuTuyChon(500), nutChinh: nutLienKet.optional(), nutPhu: nutLienKet.optional() });
const nqThongKe = z.strictObject({ muc: z.array(z.strictObject({ giaTri: chu(40), nhan: chu(160) })).min(1).max(4), ghiChu: chuTuyChon(400) });
const nqCoHoi = z.strictObject({ nhan: chuTuyChon(80), tieuDe: chu(160), muc: z.array(z.strictObject({ tieuDe: chu(160), moTa: chu(400), nguon: chuTuyChon(240) })).min(1).max(6) });
const nqPhi = z
  .strictObject({
    nhan: chuTuyChon(120),
    tieuDe: chu(160),
    moTa: chuTuyChon(400),
    goi: z.array(z.strictObject({ ten: chu(60), nhan: chuTuyChon(60) })).min(1).max(4),
    dong: z.array(z.strictObject({ nhan: chu(160), giaTri: z.array(chu(120)).min(1).max(4) })).min(1).max(12),
    ghiChu: chuTuyChon(400),
    luuY: chuTuyChon(400),
  })
  .superRefine((p, ctx) => {
    p.dong.forEach((d, i) => {
      if (d.giaTri.length !== p.goi.length) ctx.addIssue({ code: "custom", path: ["dong", i, "giaTri"], message: `Dòng «${d.nhan}» phải có đúng ${p.goi.length} giá trị (bằng số gói)` });
    });
  });
const nqSoLieuTinh = z
  .strictObject({
    nhan: chuTuyChon(80),
    tieuDe: chu(160),
    moTa: chuTuyChon(400),
    cot: z.array(chu(80)).min(2).max(8),
    dong: z.array(z.array(chu(120)).min(2).max(8)).min(1).max(60),
    ghiChu: chuTuyChon(400),
    nguon: chuTuyChon(400),
  })
  .superRefine((p, ctx) => {
    p.dong.forEach((d, i) => {
      if (d.length !== p.cot.length) ctx.addIssue({ code: "custom", path: ["dong", i], message: `Dòng ${i + 1} phải có đúng ${p.cot.length} ô (bằng số cột)` });
    });
  });
/** Năm ảnh phối cảnh là ảnh CỐ ĐỊNH của trang (theo thứ tự ở `sections/nhuong-quyen/mo-hinh`); Admin chỉ nhập chữ từng ảnh ⇒ đúng 5 mục. */
const nqMoHinh = z.strictObject({ nhan: chuTuyChon(80), tieuDe: chu(160), moTa: chuTuyChon(400), muc: z.array(z.strictObject({ tieuDe: chu(80), moTa: chuTuyChon(160) })).length(5), ghiChu: chuTuyChon(300) });
const nqDanhSachViec = (toiDa: number) => z.strictObject({ nhan: chuTuyChon(80), tieuDe: chu(160), moTa: chuTuyChon(400), muc: z.array(z.strictObject({ tieuDe: chu(160), moTa: chuTuyChon(300) })).min(1).max(toiDa) });
const nqHoTro = nqDanhSachViec(8);
const nqQuanTri = nqDanhSachViec(8);
const nqHoiDap = z.strictObject({ tieuDe: chu(100), moTa: chuTuyChon(300), muc: z.array(z.strictObject({ hoi: chu(160), dap: chu(1200) })).min(1).max(12) });
const nqLoTrinh = z.strictObject({ nhan: chuTuyChon(80), tieuDe: chu(160), buoc: z.array(z.strictObject({ tieuDe: chu(160), moTa: chuTuyChon(300) })).min(1).max(8), ghiChu: chuTuyChon(300) });
const nqDangKy = z.strictObject({
  nhan: chuTuyChon(80),
  tieuDe: chu(160),
  moTa: chuTuyChon(500),
  ghiChu: chuTuyChon(400),
  thanhCongTieuDe: chuTuyChon(100),
  thanhCongMoTa: chuTuyChon(300),
});

// ── NHÀ ĐẦU TƯ ──────────────────────────────────────────────────────────────
const ndtHero = z.strictObject({ nhan: chuTuyChon(80), tieuDe: chu(200), moTa: chuTuyChon(500) });
const ndtHoSo = z.strictObject({ tieuDe: chu(160), dong: z.array(z.strictObject({ nhan: chu(120), giaTri: chu(400) })).min(1).max(20), lienKet: nutLienKet.optional() });
export const TRANG_THAI_CHI_SO = ["da-xac-minh", "dang-xac-minh", "chua-cong-bo"] as const;
const ndtChiSo = z.strictObject({
  tieuDe: chu(160),
  canhBao: z.strictObject({ tieuDe: chu(160), moTa: chu(500) }).optional(),
  dong: z
    .array(z.strictObject({ chiSo: chu(160), giaTri: chuTuyChon(120), nguon: chuTuyChon(240), trangThai: z.enum(TRANG_THAI_CHI_SO) }))
    .min(1)
    .max(20),
  /** Số dòng hiện sẵn; phần còn lại mở bằng «Mở bảng đầy đủ». Bỏ trống ⇒ 3. */
  soDongHienNgay: z.number().int().min(1).max(20).optional(),
});
const ndtTraoDoi = z.strictObject({ tieuDe: chu(160), moTa: chuTuyChon(600), ghiChu: chuTuyChon(300), nutChinh: nutLienKet.optional(), nutPhu: nutLienKet.optional() });

/** Mọi mục nội dung được phép, theo trang. Khoá ngoài bảng này ⇒ `saveSiteContentAction` từ chối (không cho rác vào `SitePageContent`). */
export const MUC_NOI_DUNG = {
  "nhuong-quyen": {
    hero: nqHero,
    "thong-ke": nqThongKe,
    "co-hoi": nqCoHoi,
    "mo-hinh": nqMoHinh,
    "ho-tro": nqHoTro,
    phi: nqPhi,
    "quan-tri": nqQuanTri,
    "so-lieu-tinh": nqSoLieuTinh,
    "lo-trinh": nqLoTrinh,
    "hoi-dap": nqHoiDap,
    "dang-ky": nqDangKy,
  },
  "nha-dau-tu": {
    hero: ndtHero,
    "ho-so-co-so": ndtHoSo,
    "chi-so": ndtChiSo,
    "trao-doi": ndtTraoDoi,
  },
  /** Cấu hình bản đồ nhúng `/lien-he` (Owner 04/12) — xem `ban-do.ts`. */
  "lien-he-ban-do": {
    "cau-hinh": banDoCauHinh,
  },
} as const;

export type KhoaTrangNoiDung = keyof typeof MUC_NOI_DUNG;
export const KHOA_TRANG_NOI_DUNG = Object.keys(MUC_NOI_DUNG) as KhoaTrangNoiDung[];

export const laTrangNoiDungJson = (pageKey: string): pageKey is KhoaTrangNoiDung => Object.prototype.hasOwnProperty.call(MUC_NOI_DUNG, pageKey);

/** Danh sách khoá mục của một trang (cho màn admin). */
export const khoaMucCuaTrang = (pageKey: KhoaTrangNoiDung): string[] => Object.keys(MUC_NOI_DUNG[pageKey]);

type KetQuaKiem = { ok: true; value: unknown } | { ok: false; error: string };

/** Kiểm MỘT mục: chuỗi JSON → đúng schema của `(pageKey, contentKey)`. Dùng ở admin (từ chối lưu) VÀ ở binding (đọc). Không ném. */
export function kiemNoiDungJson(pageKey: string, contentKey: string, text: string): KetQuaKiem {
  if (!laTrangNoiDungJson(pageKey)) return { ok: false, error: "Trang này không có nội dung dạng JSON" };
  const muc = MUC_NOI_DUNG[pageKey] as Record<string, z.ZodType>;
  const schema = Object.prototype.hasOwnProperty.call(muc, contentKey) ? muc[contentKey] : undefined;
  if (!schema) return { ok: false, error: `Mục «${contentKey}» không có trong trang «${pageKey}»` };
  let thu: unknown;
  try {
    thu = JSON.parse(text);
  } catch {
    return { ok: false, error: "JSON không hợp lệ (kiểm dấu ngoặc, dấu phẩy, dấu nháy kép)" };
  }
  const r = schema.safeParse(thu);
  if (r.success) return { ok: true, value: r.data };
  const loi = r.error.issues
    .slice(0, 3)
    .map((i) => `${i.path.length ? i.path.join(".") + ": " : ""}${i.message}`)
    .join("; ");
  return { ok: false, error: loi || "Nội dung sai định dạng" };
}

export type NoiDungNhuongQuyen = { [K in keyof (typeof MUC_NOI_DUNG)["nhuong-quyen"]]: z.infer<(typeof MUC_NOI_DUNG)["nhuong-quyen"][K]> | null };
export type NoiDungNhaDauTu = { [K in keyof (typeof MUC_NOI_DUNG)["nha-dau-tu"]]: z.infer<(typeof MUC_NOI_DUNG)["nha-dau-tu"][K]> | null };

type Ra<T> = T extends z.ZodType ? z.output<T> : never;

/**
 * Lấy MỘT mục từ dữ liệu binding (`{ <contentKey>: giá trị | null }`) và kiểm lại bằng schema của mục đó. Vắng/`null` ⇒ `null` (khối ẩn). Sai hình ⇒ ném
 * (binding đã lọc nội dung sai nên chỉ xảy ra khi có lỗi lập trình).
 */
export function docMuc<P extends KhoaTrangNoiDung, K extends keyof (typeof MUC_NOI_DUNG)[P] & string>(pageKey: P, khoa: K, data: unknown): Ra<(typeof MUC_NOI_DUNG)[P][K]> | null {
  const goc = (data as Record<string, unknown> | null | undefined)?.[khoa];
  if (goc === undefined || goc === null) return null;
  // Tra bằng bản đồ chuỗi→schema (ép kiểu một chỗ, qua `unknown`) để TS không phải suy luận chỉ số kép trên kiểu generic.
  const bang = MUC_NOI_DUNG as unknown as Record<string, Record<string, z.ZodType>>;
  return bang[pageKey]![khoa]!.parse(goc) as Ra<(typeof MUC_NOI_DUNG)[P][K]>;
}

/** Trang có ÍT NHẤT một mục hợp lệ không (không ⇒ trạng thái rỗng trung tính). */
export const coNoiDung = (muc: Record<string, unknown> | null | undefined): boolean => !!muc && Object.values(muc).some((v) => v !== null && v !== undefined);

import "server-only";

/**
 * PS-v3 — binding TRANG CHỦ (ADR-PS-02 §3.2 dòng 4). Đọc đúng những nguồn mà trang chủ V2 đang đọc (ROUTES.tsv, dòng `/`):
 *   giá khoá (`layGiaTrangChu` → `Course.price`, tôn trọng «ẩn học phí»), nội dung khoá (`NOI_DUNG_KHOA`), bộ robot (`BO_ROBOT`),
 *   cơ sở + giờ + SĐT (`lib/locations`), thời lượng học thử (`lib/uu-dai`).
 * Khối KHÔNG import `@/lib/db`: mọi dữ liệu thật đi qua đây. DTO chỉ chứa trường khối cần.
 *
 * NGUỒN V2 BỎ Ở V3 (ghi lý do — rủi ro R10):
 *  - `getTestimonials("home")` (phản hồi phụ huynh, `db.testimonial`): khung Figma «SRD · 01 · Trang chủ» KHÔNG có mục phản hồi ⇒ không dựng khối;
 *    giữ dữ liệu thì phải bịa chỗ đặt. Cần quyết định Owner nếu muốn đưa lại (xem thân PR).
 *  - `lib/seo/jsonld`: không phải dữ liệu khối — JSON-LD vẫn do `page.tsx` giữ nguyên.
 *  - cờ DISC / Tủ sách / Sức khoẻ: không phải dữ liệu khối trang chủ; cờ đọc ở layout (khung) và `page.tsx` (khối Góc gia đình), không ở cây khối (GGD-KC-05).
 * KHÔNG dữ liệu giả từ Figma: văn bản trong Figma chỉ là nội dung tĩnh của cấu hình trang; số, giá, địa chỉ, giờ, SĐT đều lấy từ repo.
 *
 * Lỗi nguồn: `layGiaTrangChu` tự bắt lỗi DB (giá null ⇒ khối ghi «Liên hệ trung tâm»). Binding không ném thêm.
 *
 * Ranh giới (lưới [PUB3-SITE-02b]): `lib/public-site` KHÔNG import `components/`. Tệp này chỉ giữ DTO + hàm DỰNG thuần (nhận nguồn qua đối số);
 * phần nối nguồn thật (home-loader, home-thuan, noi-dung-khoa, gio-lam-viec) nằm ở `components/public/v3/trang/nap-trang-chu.ts`.
 */
import { SATA_ROBO_PHONE, operationalLocations } from "@/lib/locations";
import { NHAN_HOC_PHI_LIEN_HE } from "@/lib/public/hoc-phi-an";

export const KHOA_BINDING_TRANG_CHU = {
  khoaTheoLop: "trang-chu.khoa-theo-lop",
  boRobot: "trang-chu.bo-robot",
  hoiDap: "trang-chu.hoi-dap",
  coSo: "trang-chu.co-so",
  /** Cấu hình hero admin đã xuất bản (`lib/pub-anh/hero-thuan.ts`) — `null` ⇒ cấu hình gốc trong mã. */
  heroCauHinh: "trang-chu.hero-cau-hinh",
} as const;

// ─── DTO ─────────────────────────────────────────────────────────────────────

export type KhoaTheoLopDto = {
  nhanTab: string;
  slug: string;
  kit: string;
  ten: string;
  moTa: string;
  diemNoi: string[];
  /** Giá đã định dạng; `null` ⇒ không có giá thật ⇒ khối ghi «Liên hệ trung tâm». */
  gia: { so: string; don: string } | null;
  nhanLienHe: string;
  anh: string;
  anhAlt: string;
};
export type MoHinhRobotDto = { ten: string; kyNang: string; anh: string };
export type BoRobotDto = { id: string; nhanTab: string; phu: string; moTa: string; moHinh: MoHinhRobotDto[] };
export type CauHoiDto = { hoi: string; dap: string };
export type CoSoDto = { ten: string; diaChi: string };
export type DuLieuLienHeDto = { coSo: CoSoDto[]; gio: string; sdtHien: string; sdtTho: string; zalo: string };

// ─── Cấu hình ghép tab ↔ khoá (nội dung, không phải dữ liệu) ─────────────────────

type CauHinhTab = { nhanTab: string; slug: string; kit: string; anh: string; anhAlt: string; gia: "thang" | "tron-khoa" };
/** Xuất cho sổ vị trí ảnh D2 (`lib/pub-anh/vi-tri.ts`) — một nguồn với thẻ khoá trang chủ. */
export const TAB_LOP: readonly CauHinhTab[] = [
  { nhanTab: "Lớp 1–2", slug: "sata3", kit: "Bộ robot ZMROBO Alpha", anh: "0905411cbc3f291c8a60dbbeab1ab8ea", anhAlt: "Bé lắp robot Alpha trong buổi học thử", gia: "thang" },
  { nhanTab: "Lớp 3–4", slug: "sata4", kit: "Bộ robot ZMROBO Beta", anh: "5a335391616fec91521ce26956359a45", anhAlt: "Học viên điều khiển robot Beta trên sa bàn", gia: "thang" },
  { nhanTab: "Lớp 5", slug: "sata5", kit: "Bộ robot ZMROBO Intel", anh: "8fc7aaf0088b11dee2ad657e3688f291", anhAlt: "Học viên cùng nhau lập trình", gia: "thang" },
  { nhanTab: "Lớp 6–7", slug: "sata6", kit: "Bộ robot ZMROBO Beta", anh: "115b2c0af08632a373b177181586bc33", anhAlt: "Học viên cầm robot chuẩn bị chạy thử", gia: "thang" },
  { nhanTab: "Lớp 8", slug: "sata7", kit: "Bộ robot ZMROBO Intel", anh: "85fbe2407f3b02e50e40d7e94d1c1bb3", anhAlt: "Giáo viên kèm học viên lập trình", gia: "thang" },
  { nhanTab: "Luyện thi", slug: "combo-sata1-sata2", kit: "RoboSim và bộ Beta", anh: "659c303937fe76b0d2be11b04c59889e", anhAlt: "Học viên luyện RoboSim", gia: "tron-khoa" },
];

// ─── Nguồn (do `nap-trang-chu.ts` đưa vào) ──────────────────────────────────────

/** Chuỗi giá đã định dạng trên thẻ khoá của trang chủ V2 (`chuoiGiaThe`); `null` = chưa có giá thật. */
export type ChuoiGiaNguon = { combo: string | null; sata3: string | null; sata4: string | null; sata5: string | null };
/** Phần của `KhoaNoiDung` (components/public/khoa-hoc) mà binding cần. */
export type NoiDungKhoaNguon = { loai: string; ma: string; ten: string; moTa: string; kyNang: readonly string[] };
export type BoRobotNguon = { id: string; ten: string; phu: string; moTa: string; moHinh: readonly { ma: string; ten: string; kyNang: string }[] };

/** Giá trên thẻ lấy đúng chuỗi mà trang chủ V2 in; Sata6/Sata7 chưa có giá trong loader trang chủ ⇒ không in số. */
function giaCuaTab(t: CauHinhTab, g: ChuoiGiaNguon): KhoaTheoLopDto["gia"] {
  const theoSlug: Record<string, string | null> = { sata3: g.sata3, sata4: g.sata4, sata5: g.sata5, "combo-sata1-sata2": g.combo };
  const so = theoSlug[t.slug] ?? null;
  return so ? { so, don: t.gia === "thang" ? "mỗi tháng · 4 buổi" : "trọn khoá" } : null;
}

export function dungKhoaTheoLop(chuoi: ChuoiGiaNguon, noiDung: Readonly<Record<string, NoiDungKhoaNguon>>): KhoaTheoLopDto[] {
  return TAB_LOP.map((t) => {
    const k = noiDung[t.slug];
    if (!k) throw new Error(`binding trang-chu: thiếu nội dung khoá «${t.slug}»`);
    return {
      nhanTab: t.nhanTab,
      slug: t.slug,
      kit: t.kit,
      ten: k.loai === "combo" ? `${k.ma} ${k.ten}` : `${k.ma} · ${k.ten}`,
      moTa: k.moTa,
      diemNoi: k.kyNang.slice(0, 3),
      gia: giaCuaTab(t, chuoi),
      nhanLienHe: NHAN_HOC_PHI_LIEN_HE,
      anh: t.anh,
      anhAlt: t.anhAlt,
    };
  });
}

export function dungBoRobot(nguon: readonly BoRobotNguon[]): BoRobotDto[] {
  return nguon.map((b) => ({
    id: b.id,
    nhanTab: b.ten,
    phu: b.phu,
    moTa: b.moTa,
    moHinh: b.moHinh.map((m) => ({ ten: m.ten, kyNang: m.kyNang, anh: m.ma })),
  }));
}

/** Năm câu của V2 + câu «Con học bằng bộ robot nào?» của khung Figma (đáp án ghép từ `BO_ROBOT`, không gõ tay số liệu); thứ tự theo Figma. */
export function dungHoiDap(cauHoiV2: readonly { q: string; a: string }[], boRobotNguon: readonly BoRobotNguon[]): CauHoiDto[] {
  const v2 = cauHoiV2.map((c) => ({ hoi: c.q, dap: c.a }));
  const boRobot: CauHoiDto = {
    hoi: "Con học bằng bộ robot nào?",
    dap: boRobotNguon.map((b) => `${b.ten}: ${b.phu}.`).join("\n"),
  };
  const i = v2.findIndex((c) => c.hoi === "Con nghỉ một buổi thì sao?");
  return i === -1 ? [...v2, boRobot] : [...v2.slice(0, i), boRobot, ...v2.slice(i)];
}

export function dungLienHe(gio: string): DuLieuLienHeDto {
  return {
    coSo: operationalLocations().map((c) => ({ ten: c.name.replace(" - ", " · "), diaChi: c.address })),
    gio,
    sdtHien: SATA_ROBO_PHONE.hien,
    sdtTho: SATA_ROBO_PHONE.tho,
    zalo: SATA_ROBO_PHONE.zalo,
  };
}

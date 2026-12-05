import "server-only";

/**
 * PS-v3 — binding miền KHOÁ HỌC TẠI TRUNG TÂM. Dữ liệu THẬT như V2: nội dung chữ từ `noi-dung-khoa.ts`, học phí qua `layGiaNiemYet`
 * (CoursePackage → Course.price → hằng, ĐÃ cổng cờ ẩn học phí `dangAnHocPhi`), ưu đãi / quà / giải / cam kết qua `lib/promotions`,
 * `lib/marketing-policy`, lời phụ huynh qua `lib/testimonials`. Giá CHỈ ĐỌC — không tự tính ngoài các hàm V2 (`nhanGia`, `ghiChuGia`).
 * Tự bắt lỗi nguồn (DungTrang ném cả trang nếu loader ném): lỗi ⇒ giá rỗng («Liên hệ trung tâm»), khối phụ rỗng / null.
 * Bảng đối chiếu ROUTES.tsv ↔ binding: layBangGia/layGiaNiemYet ✔ · getPromotions ✔ · getGifts/getInternalAwards ✔ · getTestimonials + testimonials tĩnh ✔ ·
 * dangAnHocPhi ✔ · SATA_ROBO_LOCATIONS ✔ · jsonLd (ở trang-v3) ✔. BỎ: `LoTrinhKhamPha` client (V3 dùng <details>), `LinhVat3D`/`fx.js`, ô bẫy bot của popup cũ (popup V3 giữ ô `website`).
 */
import { dinhDangTien } from "@/lib/gia-cong-khai";
import { layBangGia, layGiaNiemYet, layHocPhan } from "@/lib/khoa-hoc/khoa-hoc-loader";
import { CAM_KET_LAP_TRINH, CAU_HOI_LAP_TRINH, CAU_HOI_ONLINE, DAN_LAP_TRINH, DAN_ONLINE } from "@/lib/khoa-hoc/noi-dung-nhom";
import { ghiChuGia, giaThangTuNam, nhanGia, nhanThoiLuong, thongKeHocPhan, tongBuoiCuaKhoa } from "@/lib/khoa-hoc/khoa-hoc-thuan";
import { DANH_SACH_THE, NOI_DUNG_KHOA, THU_TU_KHOA_NAM, THU_TU_KHOA_THI } from "@/lib/khoa-hoc/noi-dung-khoa";
import courseOnline from "@/lib/khoa-hoc/du-lieu/luyenthirobosim-courses";
import { testimonials as testimonialsTinh } from "@/lib/khoa-hoc/du-lieu/testimonials";
import { getCommitments, getGifts, getInternalAwards } from "@/lib/marketing-policy";
import { getPromotions } from "@/lib/promotions";
import { GHI_CHU_HOC_PHI_LIEN_HE, NHAN_HOC_PHI_LIEN_HE } from "@/lib/public/hoc-phi-an";
import { getTestimonials } from "@/lib/testimonials";
import { KHOA_HOC_DANH_SACH, vtKhoaHoc } from "@/lib/pub-anh/vi-tri-khoa";
import { PROGRAM_END_LABEL, TOTAL_GIFT_VALUE } from "@/lib/uu-dai";
import type { KhoaNoiDung } from "@/lib/khoa-hoc/kieu";
import {
  CHANG_CUA_KHOA,
  CHANG_MUA_THI,
  CUOI_TRANG,
  PHONG_THI,
  KY_NANG_DOC_LAP,
  MUA_THI,
  SATA2_THIET_BI,
  SATA3_BA_VIEC,
  SATA3_MO_HINH,
  SATA4_MO_PHONG,
  SATA4_THI_DAU,
  SATA5_PORTFOLIO,
  SATA5_TU_DUY,
  SATA6_DAU_TRUONG,
  SATA6_KY_NANG,
  SATA6_QUOC_GIA,
  SATA7_AI,
  SATA7_CAPSTONE,
  SATA7_DU_AN,
  SATA8_DIEU_KIEN,
  TIEU_DE_KET_QUA,
} from "@/lib/khoa-hoc/noi-dung-khoa-rieng";
import {
  danhSachKhoaHocDto,
  khoiRiengDto,
  trangKhoaDto,
  type DanhSachKhoaHocDto,
  type GiaDto,
  type KhoiRiengDto,
  type TheKhoaDto,
  type TrangKhoaDto,
} from "./khoa-hoc-dto";

/** Tiêu đề thẻ: «SATA3 · ƯƠM MẦM TÀI NĂNG»; combo chỉ có tên «COMBO SATA1 + SATA2». */
const tieuDeThe = (nd: KhoaNoiDung) => (nd.loai === "combo" ? "COMBO SATA1 + SATA2" : `${nd.ma.toUpperCase()} · ${nd.ten.toUpperCase()}`);
const anh = (id: string) => ({ loai: "thiet-ke", id }) as const;

// ─── D2: khoá vị trí ảnh (Owner 04/12/2026 mục IV) ─────────────────────────────
// Gắn SAU khi DTO đã dựng ⇒ mọi nhánh dựng ảnh (hero, khối riêng từng khoá, thẻ gợi ý) có khoá mà không phải sửa từng chỗ `anh(...)`.
// Ô theo DANH TÍNH: slug thẻ / slug khoá đích, tên bước / mô hình (`ten`), tên trường (`anh`, `anh-ben`) — không theo chỉ số vòng lặp.
// Sổ `lib/pub-anh/vi-tri-khoa-hoc.ts` liệt kê đúng các khoá này; test [PAV-08] vẽ từng trang và đòi `data-vt` = sổ (lệch là đỏ).
type AnhCoVt = { loai: "thiet-ke"; id: string; vt?: string };
const laAnhThietKe = (x: unknown): x is AnhCoVt => !!x && typeof x === "object" && (x as { loai?: unknown }).loai === "thiet-ke";
const truongSangO = (k: string) => k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);

function ganVt(a: unknown, trangCon: string, khu: string, o: string): void {
  if (laAnhThietKe(a) && !a.vt) a.vt = vtKhoaHoc(trangCon, khu, o);
}

/** Ảnh trong một khối riêng: ảnh nằm trong mục có `ten` ⇒ ô = tên mục; ảnh ở cấp khối ⇒ ô = tên trường. Khu = `kieu` của khối. */
function ganTrongKhoi(x: unknown, trangCon: string, khu: string): void {
  if (Array.isArray(x)) {
    for (const y of x) ganTrongKhoi(y, trangCon, khu);
    return;
  }
  if (!x || typeof x !== "object") return;
  const o = x as Record<string, unknown>;
  for (const [k, v] of Object.entries(o)) {
    if (laAnhThietKe(v)) ganVt(v, trangCon, khu, k === "anh" && typeof o.ten === "string" ? o.ten : truongSangO(k));
    else ganTrongKhoi(v, trangCon, khu);
  }
}

function ganViTriTrangKhoa(d: TrangKhoaDto): TrangKhoaDto {
  ganVt(d.anhHero, d.slug, "dau", "anh-chinh");
  for (const k of d.khac) ganVt(k.anh, d.slug, "khac", k.href.split("/").pop() || "the");
  for (const b of [...d.rieng.truoc, ...d.rieng.sau]) ganTrongKhoi(b, d.slug, b.kieu);
  return d;
}

function ganViTriDanhSach(d: DanhSachKhoaHocDto): DanhSachKhoaHocDto {
  for (const n of d.nhom) for (const t of n.the) ganVt(t.anh, KHOA_HOC_DANH_SACH, "the", t.slug);
  ganVt(d.giai?.anh, KHOA_HOC_DANH_SACH, "thi-dau", "anh");
  return d;
}

const hopLeKhoiRieng = (k: KhoiRiengDto) => khoiRiengDto.safeParse(k).success;

/** Chạy một nguồn phụ; lỗi ⇒ giá trị dự phòng (binding không được ném). */
async function thu<T>(f: () => Promise<T>, duPhong: T): Promise<T> {
  try {
    return await f();
  } catch {
    return duPhong;
  }
}

const giaLienHe: GiaDto = { so: NHAN_HOC_PHI_LIEN_HE, donVi: "" };
export const giaOnlineThap = (): number | null => {
  const g = courseOnline.map((c) => Number(c.salePrice.replace(/[^\d]/g, ""))).filter((v) => v > 0);
  return g.length ? Math.min(...g) : null;
};

/** "37.200.000đ" → "37,2 triệu"; không đọc được số thì giữ nguyên chuỗi. */
export function rutGonTrieu(chuoi: string): string {
  const so = Number(chuoi.replace(/[^\d]/g, ""));
  if (!Number.isFinite(so) || so <= 0) return chuoi;
  return `${(so / 1_000_000).toFixed(1).replace(".", ",").replace(",0", "")} triệu`;
}

// ─── Danh sách /khoa-hoc ─────────────────────────────────────────────────────

/** Tab lọc theo lớp (Figma «Lọc Lớp 3–4»): chỉ số 0 = Tất cả, 1..5 = lớp, 6 = Luyện thi. */
const TAB_LOP: readonly { nhan: string; tu: number; den: number }[] = [
  { nhan: "Lớp 1–2", tu: 1, den: 2 },
  { nhan: "Lớp 3–4", tu: 3, den: 4 },
  { nhan: "Lớp 5", tu: 5, den: 5 },
  { nhan: "Lớp 6–7", tu: 6, den: 7 },
  { nhan: "Lớp 8", tu: 8, den: 8 },
];
const TAB_LUYEN_THI = 6;

/** Các tab mà một khoá thuộc về, theo CHỮ «Lớp a–b» của nội dung (không bịa lớp): không có số lớp ⇒ chỉ Tất cả (+ Luyện thi nếu là khoá thi). */
export function tabCuaKhoa(lop: string, laLuyenThi: boolean): number[] {
  const so = [...lop.matchAll(/\d+/g)].map((m) => Number(m[0]));
  const ra = new Set<number>([0]);
  if (so.length > 0) {
    const tu = Math.min(...so);
    const den = Math.max(...so);
    TAB_LOP.forEach((t, i) => {
      if (t.tu <= den && t.den >= tu) ra.add(i + 1);
    });
  }
  if (laLuyenThi) ra.add(TAB_LUYEN_THI);
  return [...ra].sort((a, b) => a - b);
}

function anhTheoKhoa(slug: string): string {
  const gop = DANH_SACH_THE.find((t) => t.slug === slug || (slug === "sata6" && t.slug === "sata4") || (slug === "sata7" && t.slug === "sata5"));
  return gop?.img ?? NOI_DUNG_KHOA[slug]!.anhBo;
}

function theTuKhoa(slug: string, gia: number | null, laLuyenThi: boolean): TheKhoaDto {
  const nd: KhoaNoiDung = NOI_DUNG_KHOA[slug]!;
  const tong = tongBuoiCuaKhoa(layHocPhan(nd));
  const nh = gia ? nhanGia(nd.loai, gia) : null;
  const giaPhu = nh ? (nd.loai === "nam" ? "/ tháng · 4 buổi" : `/ ${nh.donVi.replace("/", "")} · ${tong} buổi`) : "";
  return {
    slug,
    href: `/khoa-hoc/${slug}`,
    tieuDe: tieuDeThe(nd),
    moTa: nd.moTa,
    nhan: nd.lop,
    anh: anh(anhTheoKhoa(slug)),
    anhAlt: `Học viên khoá ${nd.ma}`,
    gia: nh ? { so: nh.so, donVi: "" } : giaLienHe,
    giaPhu,
    tabs: tabCuaKhoa(nd.lop, laLuyenThi),
  };
}

function theOnline(): TheKhoaDto {
  const the = DANH_SACH_THE.find((t) => t.slug === "luyenthirobosim")!;
  const g = giaOnlineThap();
  // Khoá online GIỮ giá khi ẩn học phí (SLUG_GIU_GIA_ONLINE) — cùng hành vi `giaTheDanhSach` của V2.
  return {
    slug: "luyenthirobosim",
    href: "/khoa-hoc/luyenthirobosim",
    tieuDe: "SATAWORLD · LUYỆN THI ROBOSIM R1 & R2",
    moTa: "18 buổi video kèm thực hành trên RoboSim, có giáo viên coaching. Không cần mua robot.",
    nhan: "Online · R1 lớp 3–5 · R2 lớp 6–9",
    anh: anh(the.img),
    anhAlt: "Học viên luyện thi RoboSim online",
    gia: g ? { so: dinhDangTien(g), donVi: "" } : giaLienHe,
    giaPhu: g ? "/ bảng · 18 buổi" : "",
    tabs: tabCuaKhoa(the.grade, true),
  };
}

export async function docDanhSachKhoaHoc(): Promise<DanhSachKhoaHocDto> {
  const [bangGia, khuyenMai, giaiNoiBo, qua, camKet, camNhanDb] = await Promise.all([
    thu(() => layBangGia(), {} as Record<string, number>),
    thu(() => getPromotions("laptrinhrobot"), { primary: [], secondary: [] }),
    thu(() => getInternalAwards(), null),
    thu(() => getGifts(), []),
    thu(() => getCommitments(), []),
    thu(() => getTestimonials("laptrinhrobot"), []),
  ]);

  const nam = THU_TU_KHOA_NAM.map((s) => theTuKhoa(s, bangGia[s] ?? null, false));
  const thi = [...THU_TU_KHOA_THI.map((s) => theTuKhoa(s, bangGia[s] ?? null, true)), theOnline()];
  const tabNam = new Set(nam.flatMap((t) => t.tabs));
  const tabThi = new Set(thi.flatMap((t) => t.tabs));
  // «11 khoá» của Figma tính cả khung «Lập trình Robot» (hiện ở mọi tab lớp 1–8): mỗi tab cộng thêm 1 nếu khung đó hiện ở tab ấy.
  const demTab = (i: number) => nam.filter((t) => t.tabs.includes(i)).length + thi.filter((t) => t.tabs.includes(i)).length + (tabNam.has(i) ? 1 : 0);
  const nhanTab = ["Tất cả", ...TAB_LOP.map((t) => t.nhan), "Luyện thi"];
  const sapXep = (s: Set<number>) => [...s].sort((a, b) => a - b);

  // Cảm nhận: ưu tiên anh Trường Sơn (một cảm nhận thật của repo) ở cả DB lẫn dữ liệu tĩnh; không bịa lời mới (như V2).
  const tuDb = camNhanDb.map((r) => ({ noiDung: r.content, ten: r.name, vaiTro: r.role }));
  const tinh = testimonialsTinh.map((r) => ({ noiDung: r.content, ten: r.name, vaiTro: r.role }));
  const cn = [...tuDb, ...tinh].find((x) => /Trường Sơn/.test(x.ten)) ?? tuDb[0] ?? tinh[0];
  const cauQuocGia = camKet.filter((c) => c.id === 3 || c.id === 5).map((c) => c.title);

  return ganViTriDanhSach(danhSachKhoaHocDto.parse({
    tab: nhanTab.map((nhan, i) => ({
      nhan,
      dem: i === 0 ? `${demTab(0)} khoá` : i === TAB_LUYEN_THI ? `${demTab(i)} khoá luyện thi` : `${demTab(i)} khoá cho ${nhan.toLowerCase()}`,
    })),
    nhom: [
      {
        ma: "chuyen-sau",
        tieuDe: "HỌC CHUYÊN SÂU THEO LỚP",
        phu: "48 buổi/năm · 90 phút/buổi",
        tabs: sapXep(tabNam),
        the: nam,
        boDo5Nam: {
          tabs: sapXep(tabNam),
          hang: THU_TU_KHOA_NAM.map((s) => ({ lop: NOI_DUNG_KHOA[s]!.lop, ma: NOI_DUNG_KHOA[s]!.ma.toUpperCase(), href: `/khoa-hoc/${s}` })),
        },
      },
      { ma: "luyen-thi", tieuDe: "LUYỆN THI ROBOTICS 2026", phu: "Cuộc thi Sáng tạo Robotics", tabs: sapXep(tabThi), the: thi, boDo5Nam: null },
    ],
    giai: giaiNoiBo
      ? {
          tongGiai: rutGonTrieu(giaiNoiBo.totalValue).toUpperCase(),
          moTaTong: `tổng giải Sata Robo Championship mỗi năm · ${giaiNoiBo.perYear} kỳ thi · ${giaiNoiBo.perEvent} giải thưởng mỗi kỳ`,
          hang: giaiNoiBo.prizes.map((g) => ({ hang: g.name, thuong: g.reward })),
          ghiChu: "Do Thành Đoàn tổ chức; Sata Robo phối hợp tổ chức cấp TP Đà Nẵng. Vòng loại thi trực tuyến trên RoboSim, sau đó là chung kết khu vực và cơ hội tiến tới WRC – World Robot Championship.",
          anh: anh("3baf3bfe1445c597a9ac1cf30f4ef9b3"),
          cauQuocGia,
        }
      : null,
    uuDai: [...khuyenMai.primary, ...khuyenMai.secondary].map((p) => ({ khoa: p.id, lon: p.highlight, tieuDe: p.title, moTa: p.description })),
    qua: { tong: TOTAL_GIFT_VALUE, muc: qua.map((q) => ({ ten: q.title, giaTri: q.value })) },
    hanUuDai: PROGRAM_END_LABEL,
    camNhan: cn ? { ...cn, noiDung: cn.noiDung.replace(/^["“]|["”]$/g, "") } : null,
  }));
}

// ─── Chi tiết /khoa-hoc/[slug] ───────────────────────────────────────────────

/** Khoá có trang chi tiết dùng chung (9 khoá, theo `noi-dung-khoa.ts`). */
export const laSlugKhoaChiTiet = (slug: string): boolean => Object.hasOwn(NOI_DUNG_KHOA, slug);

async function giaThapNhatNam(): Promise<string | null> {
  const gia = (await Promise.all(["sata3", "sata4", "sata5", "sata6", "sata7"].map((s) => thu(() => layGiaNiemYet(s), null)))).filter((g): g is number => !!g);
  return gia.length ? nhanGia("nam", Math.min(...gia)).ngan : null;
}

/** «3–7 triệu» / «3 triệu» trong tiêu đề cam kết; không thấy số ⇒ null. */
function soTrongChu(chu: string): string | null {
  const m = chu.match(/\d[\d.,]*(?:\s*[-–]\s*\d[\d.,]*)?\s*(?:triệu|đ)/i);
  return m ? m[0].replace(/\s*-\s*/, "–") : null;
}

const tenDuAn = (hp: { baiHoc: { ten: string; loai: string }[] } | undefined) =>
  (hp?.baiHoc ?? []).filter((b) => b.loai === "Dự án").map((b) => b.ten.toUpperCase());

/**
 * Khối riêng từng khoá (Figma SRD·02). Chữ thiết kế từ `noi-dung-khoa-rieng.ts`; tên bài/học phần từ giáo trình (`layHocPhan`),
 * kỹ năng từ `NOI_DUNG_KHOA`, giải thưởng + hỗ trợ từ marketing-policy (cùng nguồn `/khoa-hoc`). Nguồn phụ lỗi ⇒ bỏ khối đó, không bịa.
 */
/** Một mô hình của bộ robot (nguồn `BO_ROBOT` ở components — nơi gọi truyền vào, vì `lib/public-site` không import components [PUB3-SITE-02b]). */
export type MoHinhRobot = { readonly ma: string; readonly ten: string; readonly kyNang: string };

async function khoiRiengCuaKhoa(
  nd: KhoaNoiDung,
  hocPhan: ReturnType<typeof layHocPhan>,
  moHinhAlpha: readonly MoHinhRobot[],
): Promise<{ truoc: KhoiRiengDto[]; sau: KhoiRiengDto[] }> {
  const truoc: KhoiRiengDto[] = [];
  const sau: KhoiRiengDto[] = [];
  const kyNang = nd.trang.kyNangTrang;
  const chang = CHANG_CUA_KHOA[nd.slug];
  const muaThi = (): KhoiRiengDto | null =>
    chang
      ? {
          kieu: "mua-thi",
          tieuDe: MUA_THI.tieuDe,
          moTa: MUA_THI.moTa,
          chang: CHANG_MUA_THI.map((c, i) => ({
            ten: c.ten,
            moTa: c.moTa,
            trangThai: chang.includes(i) ? "dang-luyen" : i < Math.min(...chang) ? "truoc" : "sau",
          })),
        }
      : null;

  switch (nd.slug) {
    case "sata3": {
      truoc.push({
        kieu: "buoc",
        tieuDe: SATA3_BA_VIEC.tieuDe,
        moTa: SATA3_BA_VIEC.moTa,
        nen: "sang",
        muiTen: false,
        buoc: SATA3_BA_VIEC.buoc.map((b) => ({ nhan: null, ten: b.ten, moTa: b.moTa, anh: anh(b.anh), noiBat: false })),
        anhBen: null,
        kyNang: null,
      });
      // Chỉ mô hình có ảnh nằm trong thư viện đã duyệt của chính Sata3 (không mở rộng quyền dùng ảnh).
      const duocDung = new Set([...nd.thuVien, nd.anhBo]);
      const moHinh = moHinhAlpha.filter((m) => duocDung.has(m.ma));
      if (moHinh.length > 0) {
        truoc.push({ kieu: "mo-hinh", tieuDe: SATA3_MO_HINH.tieuDe, moTa: SATA3_MO_HINH.moTa, muc: moHinh.map((m) => ({ ten: m.ten, moTa: m.kyNang, anh: anh(m.ma) })) });
      }
      break;
    }
    case "sata2":
      truoc.push({
        kieu: "buoc",
        tieuDe: SATA2_THIET_BI.tieuDe,
        moTa: SATA2_THIET_BI.moTa,
        nen: "sang",
        muiTen: false,
        buoc: SATA2_THIET_BI.buoc.map((b) => ({ nhan: null, ten: b.ten, moTa: b.moTa, anh: null, noiBat: false })),
        anhBen: null,
        kyNang: null,
      });
      break;
    case "sata4": {
      truoc.push({
        kieu: "buoc",
        tieuDe: SATA4_MO_PHONG.tieuDe,
        moTa: null,
        nen: "toi",
        muiTen: true,
        buoc: SATA4_MO_PHONG.buoc.map((b) => ({ nhan: null, ten: b.ten, moTa: b.moTa, anh: anh(b.anh), noiBat: false })),
        anhBen: null,
        kyNang: kyNang.length > 0 ? { tieuDe: `${kyNang.length} KỸ NĂNG CỐT LÕI`, muc: kyNang } : null,
      });
      const [giai, camKet] = await Promise.all([thu(() => getInternalAwards(), null), thu(() => getCommitments(), [])]);
      if (giai) {
        sau.push({
          kieu: "giai",
          tieuDe: SATA4_THI_DAU.tieuDe,
          moTa: SATA4_THI_DAU.moTa,
          so: rutGonTrieu(giai.totalValue).toUpperCase(),
          soMoTa: `tổng giải Sata Robo Championship mỗi năm · ${giai.perYear} kỳ thi · ${giai.perEvent} giải thưởng mỗi kỳ`,
          hang: giai.prizes.map((g) => ({ hang: g.name, thuong: g.reward })),
          ghiChu: camKet.filter((c) => c.id === 3 || c.id === 5).map((c) => c.title),
          anh: anh(SATA4_THI_DAU.anh),
        });
      }
      break;
    }
    case "sata5": {
      const hp1 = hocPhan[0];
      const duAn = tenDuAn(hp1).slice(0, 8);
      if (hp1 && duAn.length > 0) {
        truoc.push({
          kieu: "luoi",
          tieuDe: SATA5_PORTFOLIO.tieuDe,
          moTa: `${SATA5_PORTFOLIO.moTaTruoc} · ${hp1.tieuDe}; ${SATA5_PORTFOLIO.moTaSau(hocPhan.length)}`,
          nhan: null,
          nen: "sang",
          dang: "tuong",
          muc: duAn,
          anh: null,
        });
      }
      const hp4 = hocPhan[3];
      if (hp4 && kyNang.length > 0) {
        truoc.push({
          kieu: "luoi",
          tieuDe: SATA5_TU_DUY.tieuDe,
          moTa: `Học phần 4 · ${hp4.tieuDe}: ${hp4.tomTat}`,
          nhan: SATA5_TU_DUY.nhanKyNang(kyNang.length),
          nen: "tim",
          dang: "luoi",
          muc: kyNang,
          anh: null,
        });
      }
      break;
    }
    case "sata6": {
      truoc.push({
        kieu: "buoc",
        tieuDe: SATA6_DAU_TRUONG.tieuDe,
        moTa: SATA6_DAU_TRUONG.moTa,
        nen: "sang",
        muiTen: false,
        buoc: SATA6_DAU_TRUONG.buoc.map((b) => ({ nhan: null, ten: b.ten, moTa: b.moTa, anh: null, noiBat: false })),
        anhBen: anh(SATA6_DAU_TRUONG.anh),
        kyNang: null,
      });
      if (kyNang.length > 0) {
        truoc.push({ kieu: "luoi", tieuDe: SATA6_KY_NANG.tieuDe(kyNang.length), moTa: SATA6_KY_NANG.moTa, nhan: null, nen: "toi", dang: "luoi", muc: kyNang, anh: null });
      }
      const [giai, camKet] = await Promise.all([thu(() => getInternalAwards(), null), thu(() => getCommitments(), [])]);
      // Chỉ cam kết có con số trong tiêu đề mới thành một ô số (tiêu đề admin đổi mất số ⇒ bỏ ô đó, không đưa cả câu vào ô số).
      const muc = camKet
        .filter((c) => c.id === 3 || c.id === 5)
        .flatMap((c) => {
          const so = soTrongChu(c.title);
          return so ? [{ so, tieuDe: c.title, moTa: c.description }] : [];
        });
      if (giai) muc.push({ so: rutGonTrieu(giai.totalValue), tieuDe: "Sata Robo Championship", moTa: `Tổng giải mỗi năm · ${giai.perYear} kỳ thi ngay tại trung tâm.` });
      if (muc.length > 0) truoc.push({ kieu: "con-so", tieuDe: SATA6_QUOC_GIA.tieuDe, moTa: SATA6_QUOC_GIA.moTa, muc, anh: anh(SATA6_QUOC_GIA.anh) });
      break;
    }
    case "sata7": {
      if (hocPhan.length >= 2) {
        truoc.push({
          kieu: "buoc",
          tieuDe: SATA7_CAPSTONE.tieuDe(Math.min(hocPhan.length, 4)),
          moTa: SATA7_CAPSTONE.moTa(Math.min(hocPhan.length, 4)),
          nen: "sang",
          muiTen: false,
          buoc: hocPhan.slice(0, 4).map((h, i, a) => ({
            nhan: i === a.length - 1 ? `${h.ma} · CAPSTONE` : h.ma,
            ten: h.tieuDe.toUpperCase(),
            moTa: h.tomTat,
            anh: null,
            noiBat: i === a.length - 1,
          })),
          anhBen: null,
          kyNang: null,
        });
      }
      const hp1 = hocPhan[0];
      const duAn = tenDuAn(hp1).slice(0, 8);
      if (hp1 && duAn.length > 0) {
        truoc.push({
          kieu: "luoi",
          tieuDe: SATA7_DU_AN.tieuDe(duAn.length),
          moTa: null,
          nhan: `HỌC PHẦN 1 · ${hp1.tieuDe.toUpperCase()}`,
          nen: "sang",
          dang: "danh-sach",
          muc: duAn.map((t) => t.charAt(0) + t.slice(1).toLowerCase()),
          anh: anh(SATA7_DU_AN.anh),
        });
      }
      if (kyNang.length > 0) truoc.push({ kieu: "luoi", tieuDe: SATA7_AI.tieuDe, moTa: SATA7_AI.moTa(kyNang.length), nhan: null, nen: "toi", dang: "luoi", muc: kyNang, anh: null });
      break;
    }
    case "sata8": {
      // Mức hoàn đọc từ câu kết quả của giáo trình Sata8 (nguồn đã công bố) — không có ⇒ không dựng khối hoàn tiền.
      const pt = nd.hocPhan[0]?.ketQua.match(/hoàn (\d+%) học phí/)?.[1];
      if (pt) {
        truoc.push({
          kieu: "dieu-kien",
          tieuDe: SATA8_DIEU_KIEN.tieuDe.replace("{PT}", pt),
          moTa: SATA8_DIEU_KIEN.moTa.replace("{PT}", pt),
          muc: [...SATA8_DIEU_KIEN.muc],
          ghiChu: SATA8_DIEU_KIEN.ghiChu,
        });
      }
      break;
    }
    default:
      break;
  }
  const mt = muaThi();
  if (mt) truoc.push(mt);
  // Giải / cam kết là dữ liệu admin sửa được (content.internalAwards / content.commitments, không giới hạn độ dài): khối nào không
  // qua DTO (vd danh sách giải rỗng, phần thưởng quá dài) thì BỎ RIÊNG khối đó — không để `trangKhoaDto.parse` làm sập cả trang.
  return { truoc: truoc.filter(hopLeKhoiRieng), sau: sau.filter(hopLeKhoiRieng) };
}

/** DTO trang chi tiết một khoá; `null` khi slug không có nội dung (page.tsx đã 404 trước đó). */
/** `moHinhAlpha` = các mô hình bộ Alpha (nơi gọi đọc từ `BO_ROBOT`); chỉ mô hình có ảnh trong thư viện đã duyệt của Sata3 được hiện. */
export async function docTrangKhoa(slug: string, moHinhAlpha: readonly MoHinhRobot[] = []): Promise<TrangKhoaDto | null> {
  const nd = NOI_DUNG_KHOA[slug];
  if (!nd) return null;
  const t = nd.trang;
  const gia = await thu(() => layGiaNiemYet(slug), null);
  const hocPhan = layHocPhan(nd);
  const tong = tongBuoiCuaKhoa(hocPhan);
  const nh = gia ? nhanGia(nd.loai, gia) : null;
  const thoiLuong = nhanThoiLuong(tong);
  const ten = nd.loai === "combo" ? "Combo Sata1 + Sata2" : nd.ma;
  const gTheoKhac = Object.fromEntries(
    await Promise.all(t.khac.map((k) => k.slug).filter((s) => s !== "laptrinhrobot" && s !== "luyenthirobosim").map(async (s) => [s, await thu(() => layGiaNiemYet(s), null)] as const)),
  );
  const giaTu = await giaThapNhatNam();
  const khac = t.khac.map((k) => {
    if (k.slug === "laptrinhrobot") return { href: `/khoa-hoc/${k.slug}`, nhan: k.tag, tieuDe: "LẬP TRÌNH ROBOT · LỘ TRÌNH 5 NĂM", moTa: giaTu ? `Lớp 1–8 · từ ${giaTu}` : "Lớp 1–8", anh: anh(k.img) };
    if (k.slug === "luyenthirobosim") return { href: `/khoa-hoc/${k.slug}`, nhan: k.tag, tieuDe: "LUYỆN THI ROBOSIM BẢNG R1 & R2", moTa: "R1: lớp 3–5 · R2: lớp 6–9", anh: anh(k.img) };
    const kh = NOI_DUNG_KHOA[k.slug];
    const g = gTheoKhac[k.slug];
    const gNgan = kh && g ? nhanGia(kh.loai, g).ngan : null;
    return {
      href: `/khoa-hoc/${k.slug}`,
      nhan: k.tag,
      tieuDe: kh ? tieuDeThe(kh) : k.slug,
      moTa: [kh?.lop, gNgan].filter(Boolean).join(" · "),
      anh: anh(k.img),
    };
  });
  const anhHero = t.hero.kieu === "bp" ? t.hero.anhBo : t.hero.kieu === "scoreb" ? t.hero.anh : nd.anhBo;
  // Hero «Phòng thi»: chỉ khi khoá có khung chữ VÀ giáo trình có bài «Thi thử N phút» (không có nguồn ⇒ hero ảnh như cũ).
  const khungPhongThi = PHONG_THI[slug];
  const phutThi = hocPhan.flatMap((hp) => hp.baiHoc).map((b) => b.ten.match(/^Thi thử (\d{1,3}) phút$/)?.[1]).find(Boolean);
  const phongThi = khungPhongThi && phutThi ? { nhan: khungPhongThi.nhan, phut: phutThi, moTa: khungPhongThi.moTa } : null;
  const theoNam = nd.loai === "nam";

  return ganViTriTrangKhoa(trangKhoaDto.parse({
    slug,
    tenKhoa: `${nd.ma} – ${nd.ten}`,
    duongDan: [
      { nhan: "Khoá học", href: "/khoa-hoc" },
      { nhan: ten, href: null },
    ],
    nhan: `${nd.lop} · ${t.nhan}`,
    tieuDe: `${ten.toUpperCase()}\n${nd.ten.toUpperCase()}`,
    moTa: t.dan,
    anhHero: phongThi ? null : anh(anhHero),
    anhHeroAlt: `Mô hình robot của khoá ${nd.ma}`,
    phongThi,
    thongSo: [t.chips[0], thoiLuong, "90 phút", nh?.ngan ?? NHAN_HOC_PHI_LIEN_HE].map((giaTri, i) => ({ nhan: t.facts[i]!.nhan, giaTri })),
    nhanDuoc: t.nhanDuoc.map((c) => ({ tieuDe: c.tieuDe, moTa: c.moTa })),
    // Figma: lưới kỹ năng đứng riêng chỉ ở Sata3; Sata4–7 lồng trong khối riêng; khoá luyện thi không có.
    kyNang: KY_NANG_DOC_LAP.has(slug) ? t.kyNangTrang : [],
    kyNangTruc: KY_NANG_DOC_LAP.has(slug),
    tieuDeKetQua: TIEU_DE_KET_QUA[slug] ?? null,
    tieuDeHoiDap: `CÂU HỎI VỀ ${nd.loai === "combo" ? "COMBO" : nd.ma.toUpperCase()}`,
    rieng: await khoiRiengCuaKhoa(nd, hocPhan, moHinhAlpha),
    cuoiTrang: CUOI_TRANG[slug] ?? null,
    thuVien: nd.thuVien.slice(0, 5).map(anh),
    loTrinh: {
      tieuDe: `LỘ TRÌNH ${tong} BUỔI`,
      moTa: "Bấm từng học phần để xem con học gì trong mỗi buổi.",
      hocPhan: hocPhan.map((hp) => {
        const tk = thongKeHocPhan(hp.baiHoc, theoNam);
        return {
          ma: hp.ma,
          tieuDe: hp.tieuDe,
          thongKe: `${tk.soBuoi} buổi · ${tk.gio} giờ${tk.soDuAn > 0 ? ` · ${tk.soDuAn} ${tk.nhanDuAn.toLowerCase()}` : ""}`,
          tomTat: hp.tomTat,
          ketQua: hp.ketQua,
          baiHoc: hp.baiHoc.map((b) => ({ ten: b.ten, loai: b.loai })),
        };
      }),
    },
    hocPhi: {
      tenKhoa: ten,
      gia: nh ? { so: nh.so, donVi: nh.donVi } : null,
      nhanGia: nh ? nh.ngan : NHAN_HOC_PHI_LIEN_HE,
      ghiChu: gia ? ghiChuGia(slug, nd.loai, gia) : GHI_CHU_HOC_PHI_LIEN_HE,
      diem: t.diemGia,
    },
    banDo: null,
    qua: null,
    bang: null,
    hoiDap: t.faqs.map(([hoi, dap]) => ({ hoi, dap })),
    khac,
  }));
}

// ─── Trang nhóm: /khoa-hoc/laptrinhrobot và /khoa-hoc/luyenthirobosim ────────

const so = (s: string) => Number(s.replace(/[^\d]/g, ""));
const RONG_NHOM = { nhanDuoc: [], kyNang: [], thuVien: [], loTrinh: null } as const;

/** Khoá gợi ý cuối trang nhóm — chữ + giá cùng nguồn với V2 (`trang-nhom.tsx`). */
async function khacNhom(muc: ("sata1" | "combo" | "sata8" | "online" | "ltr")[]): Promise<TrangKhoaDto["khac"]> {
  const g = async (s: string) => thu(() => layGiaNiemYet(s), null);
  const ra: TrangKhoaDto["khac"] = [];
  for (const m of muc) {
    if (m === "sata1") {
      const x = await g("sata1");
      ra.push({ href: "/khoa-hoc/sata1", nhan: "Gợi ý · Sata1", tieuDe: "SATA1 · ROBOSIM MASTER", moTa: `Lớp 3–8${x ? ` · ${nhanGia("luyen-thi", x).ngan}` : ""}`, anh: anh("bb38a24d4c4cbde40ee43774b5002179") });
    } else if (m === "combo") {
      const x = await g("combo-sata1-sata2");
      ra.push({ href: "/khoa-hoc/combo-sata1-sata2", nhan: "Gợi ý · Combo Sata1 + Sata2", tieuDe: "COMBO SATA1 + SATA2", moTa: `Lớp 3–8${x ? ` · ${nhanGia("combo", x).ngan}` : ""}`, anh: anh("3d425f2a2c063a1916225676ca19f4f4") });
    } else if (m === "sata8") {
      const x = await g("sata8");
      ra.push({ href: "/khoa-hoc/sata8", nhan: "Gợi ý · Sata8", tieuDe: "SATA8 · VÉ VÀNG CHUNG KẾT", moTa: `Đã có nền tảng RoboSim${x ? ` · ${nhanGia("ve-vang", x).ngan}` : ""}`, anh: anh("5b2733eebd8a2725fab2afb4c936fd4b") });
    } else if (m === "online") {
      const x = giaOnlineThap();
      ra.push({ href: "/khoa-hoc/luyenthirobosim", nhan: "Gợi ý · Online · SataWorld", tieuDe: "LUYỆN THI ROBOSIM BẢNG R1 & R2", moTa: `R1: lớp 3–5 · R2: lớp 6–9${x ? ` · ${dinhDangTien(x)}/bảng` : ""}`, anh: anh("b09f648ab11d0579d24805fe838e0900") });
    } else {
      ra.push({ href: "/khoa-hoc/laptrinhrobot", nhan: "Gợi ý · Lập trình Robot", tieuDe: "LẬP TRÌNH ROBOT · LỘ TRÌNH 5 NĂM", moTa: "Lớp 1–8", anh: anh("368d0fd5444dc86f2fdc53229baed55b") });
    }
  }
  return ra;
}

/** DTO trang «Lập trình Robot – Lộ trình 5 năm». Giá từng cấp = học phí THÁNG của khoá năm (qua `nhanGia`), đã cổng ẩn học phí. */
export async function docTrangLapTrinhRobot(): Promise<TrangKhoaDto> {
  const [gia, qua] = await Promise.all([
    Promise.all(THU_TU_KHOA_NAM.map(async (s) => [s, await thu(() => layGiaNiemYet(s), null)] as const)),
    thu(() => getGifts(), []),
  ]);
  const theo = Object.fromEntries(gia);
  const thang = gia.map(([, g]) => g).filter((g): g is number => !!g).map(giaThangTuNam);
  const thap = thang.length ? Math.min(...thang) : null;
  const cao = thang.length ? Math.max(...thang) : null;
  return ganViTriTrangKhoa(trangKhoaDto.parse({
    slug: "laptrinhrobot",
    tenKhoa: "Lập trình Robot – Lộ trình 5 năm",
    duongDan: [
      { nhan: "Khoá học", href: "/khoa-hoc" },
      { nhan: "Lập trình Robot", href: null },
    ],
    nhan: "Lớp 1–8 · Alpha · Beta · Storm · AI · học tại 2 cơ sở ở Đà Nẵng",
    tieuDe: "LẬP TRÌNH ROBOT\nLỘ TRÌNH 5 NĂM",
    moTa: DAN_LAP_TRINH,
    anhHero: anh("817119f3691f9cd172643974d8b5d84c"),
    anhHeroAlt: "Học viên Sata Robo",
    thongSo: [
      { nhan: "Đối tượng", giaTri: "Lớp 1–8" },
      { nhan: "Thời lượng", giaTri: "48 buổi/năm · 72 giờ/năm" },
      { nhan: "Mỗi buổi", giaTri: "90 phút" },
      { nhan: "Học phí", giaTri: thap ? `từ ${dinhDangTien(thap)}/tháng` : "Liên hệ tư vấn" },
    ],
    ...RONG_NHOM,
    banDo: {
      tieuDe: "5 NĂM, 5 CẤP ĐỘ",
      moTa: "Mỗi năm 48 buổi · 72 giờ. Giáo viên xếp cấp độ sau buổi đánh giá đầu vào; con vững kiến thức nền rồi mới lên cấp tiếp theo.",
      nam: THU_TU_KHOA_NAM.map((s, i) => {
        const nd = NOI_DUNG_KHOA[s]!;
        const g = theo[s];
        return {
          nam: `NĂM ${i + 1}`,
          lop: nd.lop.toUpperCase(),
          ma: nd.ma.toUpperCase(),
          ten: nd.ten,
          thietBi: nd.trang.nhan,
          giaThang: g ? nhanGia("nam", g).ngan : NHAN_HOC_PHI_LIEN_HE,
          giaNam: g ? `Trọn năm ${dinhDangTien(g)}` : "",
          href: `/khoa-hoc/${s}`,
        };
      }),
    },
    hocPhi: {
      tenKhoa: "Lập trình Robot",
      gia: thap ? { so: `từ ${dinhDangTien(thap)}`, donVi: "/tháng" } : null,
      nhanGia: thap ? `từ ${dinhDangTien(thap)}/tháng` : NHAN_HOC_PHI_LIEN_HE,
      ghiChu: thap && cao ? `Sata3 → Sata7: ${dinhDangTien(thap)} – ${dinhDangTien(cao)}/tháng · 4 buổi/tháng · đã gồm VAT · trả góp 0%` : GHI_CHU_HOC_PHI_LIEN_HE,
      diem: CAM_KET_LAP_TRINH,
    },
    qua: qua.length > 0 ? { tieuDe: `Quà tặng trị giá ${TOTAL_GIFT_VALUE}`, muc: qua.map((q) => ({ ten: q.title, giaTri: q.value })), han: `Ưu đãi áp dụng đến hết ${PROGRAM_END_LABEL}.` } : null,
    bang: null,
    hoiDap: CAU_HOI_LAP_TRINH.map(([hoi, dap]) => ({ hoi, dap })),
    khac: await khacNhom(["sata1", "combo", "online"]),
  }));
}

/** DTO trang «Online · SataWorld» — hai bảng R1/R2 đọc từ dữ liệu bảng của repo (giữ giá cả khi website ẩn học phí, như V2). */
export async function docTrangLuyenThiOnline(): Promise<TrangKhoaDto> {
  const thap = giaOnlineThap();
  const giamTheo = (goc: string, ban: string) => Math.round((1 - so(ban) / so(goc)) * 100);
  return ganViTriTrangKhoa(trangKhoaDto.parse({
    slug: "luyenthirobosim",
    tenKhoa: "Online · SataWorld – Luyện thi RoboSim Bảng R1 & R2",
    duongDan: [
      { nhan: "Khoá học", href: "/khoa-hoc" },
      { nhan: "SataWorld", href: null },
    ],
    nhan: "Học online cùng giáo viên · Laptop + RoboSim",
    tieuDe: "SATAWORLD\nLUYỆN THI ROBOSIM\nBẢNG R1 & R2",
    moTa: DAN_ONLINE,
    anhHero: null,
    anhHeroAlt: "",
    thongSo: [
      { nhan: "Đối tượng", giaTri: "R1: lớp 3–5 · R2: lớp 6–9" },
      { nhan: "Thời lượng", giaTri: "18 buổi · 9 giờ" },
      { nhan: "Mỗi buổi", giaTri: "30 phút" },
      { nhan: "Học phí", giaTri: thap ? `${dinhDangTien(thap)}/bảng` : "Liên hệ tư vấn" },
    ],
    ...RONG_NHOM,
    banDo: null,
    hocPhi: null,
    qua: null,
    bang: courseOnline.map((c) => ({
      ma: c.id,
      nhan: `Bảng ${c.level}`,
      tieuDe: `BẢNG ${c.level}`,
      doiTuong: c.level === "R1" ? "Tiểu học · lớp 3–5" : "THCS · lớp 6–9",
      giaBan: c.salePrice,
      giaGoc: c.originalPrice,
      giamGia: `Giảm ${giamTheo(c.originalPrice, c.salePrice)}%`,
      loiIch: ["18 buổi · 30 phút: 15 phút video + 15 phút thực hành", "Truy cập RoboSim không giới hạn", "Học theo lịch tự do, tua lại thoải mái", "Đổi bảng miễn phí trong 7 ngày"],
      ghiChu: "Lớp 5 chọn R1. Đổi bảng miễn phí trong 7 ngày đầu.",
      nut: `Nhận tư vấn bảng ${c.level}`,
    })),
    hoiDap: CAU_HOI_ONLINE.map(([hoi, dap]) => ({ hoi, dap })),
    khac: await khacNhom(["ltr", "combo", "sata8"]),
  }));
}

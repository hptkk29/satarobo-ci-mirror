import "server-only";

/**
 * PS-v3 — binding KHOÁ ONLINE (catalogue công khai, KHÔNG chạm tiền). Đọc đúng nguồn e-learning đã có:
 * `lib/elearning-online/danh-muc-cong-khai.ts` (`docKhoaCongKhai`, `docChiTietCongKhai`, `docBaiHocThu`) — chỉ khoá đã phát hành, đang bán hoặc hẹn giờ mở bán;
 * không bao giờ trả thân bài trả phí / khoá media (bất biến của nguồn). Trang gọi THẲNG các hàm này (không đi vòng qua HTTP `/api/public/elearning-online`).
 *
 * GIÁ: chỉ ĐỌC hai trường `listPrice` (niêm yết) và `salePrice` (giá bán) của khoá và định dạng; KHÔNG tự tính giảm / tiết kiệm.
 *   `salePrice > 0` ⇒ giá hiện = salePrice, giá gạch = listPrice khi listPrice > salePrice. Chỉ `listPrice > 0` ⇒ giá hiện = listPrice. Cả hai bằng 0 ⇒ KHÔNG in số
 *   (nhãn «Liên hệ trung tâm»). Mua / giỏ KHÔNG nằm ở đây: nút mua là «Nhờ tư vấn đặt khoá» → /lien-he (đường tiền thuộc Workstream A, ADR 0005).
 * ẢNH BÌA (Owner 22/12/2026): `coverImageKey` là khoá kho ảnh CÔNG KHAI dưới `onl/anh-bia/<courseId>/` (đào tạo tải ở trang khoá admin) ⇒ giải thành URL CDN
 *   tại đây (`urlAnhBiaCongKhai`); khoá sai dạng / kho chưa cấu hình ⇒ `null` ⇒ khung giữ chỗ «Ảnh đang cập nhật». Khoá thô KHÔNG bao giờ ra DTO.
 * Lỗi nguồn (DB) ⇒ `{ trangThai: "loi" }` để trang hiện trạng thái «Lỗi tải»; không ném, không bịa dữ liệu.
 */
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";
import { isElearningOnlineEnabled, isOnlVideoHocThuCongKhaiEnabled } from "@/lib/flags";
import { baiHocThuPhatDuoc } from "@/lib/elearning-online/phat-video-hoc-thu";
import { dinhDangTien } from "@/lib/gia-cong-khai";
import { docBaiHocThu, docChiTietCongKhai, docDanhMucCoKhoaCongKhai, docKhoaCongKhai, type BaiHocThu, type ChiTietCongKhai, type KhoaCongKhai } from "@/lib/elearning-online/danh-muc-cong-khai";
import { NHAN_HOC_PHI_LIEN_HE } from "@/lib/public/hoc-phi-an";
import { urlAnhBiaCongKhai } from "@/lib/elearning-online/anh-bia-url";

export const NHAN_CHUA_NIEM_YET = NHAN_HOC_PHI_LIEN_HE;

export type KetQua<T> = { trangThai: "ok"; du: T } | { trangThai: "khong-co" } | { trangThai: "loi" };

export type GiaDto = { hien: string; goc: string | null; so: number } | null;

export type TheKhoaOnlineDto = {
  slug: string;
  href: string;
  ten: string;
  moTa: string;
  danhMuc: { ten: string; slug: string } | null;
  lopTu: number | null;
  lopDen: number | null;
  /** «Lớp 2–4» / «Lớp 5»; null khi khoá không khai lớp. */
  lop: string | null;
  soBai: number;
  thoiLuong: string | null;
  hanThang: number | null;
  gia: GiaDto;
  /** Khoá hẹn giờ chưa tới giờ mở bán: «Mở bán 01/12» (giờ VN); null khi đang bán. */
  sapMo: string | null;
  /** URL CDN của ảnh bìa (đã giải từ khoá); null ⇒ khung giữ chỗ. */
  anhBia: string | null;
  thuTu: number;
};

export type BaiDto = { stableId: string; ten: string; loai: string; thoiLuong: string | null; hocThu: boolean };
export type ChiTietKhoaOnlineDto = TheKhoaOnlineDto & {
  moTaDai: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  tienQuyet: { slug: string; ten: string; bat: boolean } | null;
  chuong: { ten: string; bai: BaiDto[] }[];
  baiHocThuDau: BaiDto | null;
  soBaiHocThu: number;
  coGiaHanKhoa: boolean;
};

// ─── Hàm dựng thuần ───────────────────────────────────────────────────────────

export function dungGia(listPrice: number, salePrice: number): GiaDto {
  if (salePrice > 0) return { hien: dinhDangTien(salePrice), so: salePrice, goc: listPrice > salePrice ? dinhDangTien(listPrice) : null };
  if (listPrice > 0) return { hien: dinhDangTien(listPrice), so: listPrice, goc: null };
  return null;
}

export function dungLop(tu: number | null, den: number | null): string | null {
  if (tu === null && den === null) return null;
  const a = tu ?? den!;
  const b = den ?? tu!;
  return a === b ? `Lớp ${a}` : `Lớp ${a}–${b}`;
}

export function dungThoiLuong(giay: number): string | null {
  if (!Number.isFinite(giay) || giay <= 0) return null;
  const phut = Math.round(giay / 60);
  const gio = Math.floor(phut / 60);
  const du = phut % 60;
  return gio > 0 ? (du > 0 ? `${gio} giờ ${du} phút` : `${gio} giờ`) : `${phut} phút`;
}

/** «01/12» theo giờ Việt Nam từ một mốc ISO; null khi vắng / không hợp lệ. */
export function ngayThangVn(iso: string | null): string | null {
  if (!iso) return null;
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return null;
  const p = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit" }).format(t);
  return p;
}

export function dungThe(k: KhoaCongKhai, thuTu: number): TheKhoaOnlineDto {
  const sapMo = ngayThangVn(k.moBanLuc);
  return {
    slug: k.slug,
    href: `/khoa-online/${k.slug}`,
    ten: k.name,
    moTa: k.shortDescription ?? "",
    danhMuc: k.danhMuc ? { ten: k.danhMuc.name, slug: k.danhMuc.slug } : null,
    lopTu: k.gradeFrom,
    lopDen: k.gradeTo,
    lop: dungLop(k.gradeFrom, k.gradeTo),
    soBai: k.soBai,
    thoiLuong: dungThoiLuong(k.tongThoiLuongGiay),
    hanThang: k.validityMonths,
    gia: dungGia(k.listPrice, k.salePrice),
    sapMo: k.banTrangThai === "SCHEDULED" ? (sapMo ? `Mở bán ${sapMo}` : "Sắp mở bán") : null,
    anhBia: urlAnhBiaCongKhai(k.coverImageKey),
    thuTu,
  };
}

export function dungChiTiet(c: ChiTietCongKhai): ChiTietKhoaOnlineDto {
  const chuong = c.chuong.map((ch) => ({
    ten: ch.title,
    bai: ch.bai.map((b) => ({ stableId: b.stableId, ten: b.title, loai: b.kind, thoiLuong: dungThoiLuong(b.durationSec ?? 0), hocThu: b.hocThu })),
  }));
  const tatCa = chuong.flatMap((ch) => ch.bai);
  return {
    ...dungThe(c, 0),
    moTaDai: c.fullDescription,
    seoTitle: c.seoTitle,
    seoDescription: c.seoDescription,
    tienQuyet: c.tienQuyet ? { slug: c.tienQuyet.slug, ten: c.tienQuyet.name, bat: c.tienQuyet.cheDo === "REQUIRED" } : null,
    chuong,
    baiHocThuDau: tatCa.find((b) => b.hocThu) ?? null,
    soBaiHocThu: tatCa.filter((b) => b.hocThu).length,
    coGiaHanKhoa: c.renewalEnabled,
  };
}

// ─── Nạp (React cache: một lượt đọc cho trang + generateMetadata) ─────────────────

/** Danh sách ≤ 50 khoá (trần của nguồn), thứ tự `displayOrder` của admin. */
export const docDanhSachKhoaOnline = cache(async (): Promise<KetQua<TheKhoaOnlineDto[]>> => {
  try {
    const { khoa } = await docKhoaCongKhai(db, { coTrang: 50 }, new Date());
    return { trangThai: "ok", du: khoa.map((k, i) => dungThe(k, i)) };
  } catch {
    return { trangThai: "loi" };
  }
});

export const docChiTietKhoaOnline = cache(async (slug: string): Promise<KetQua<ChiTietKhoaOnlineDto>> => {
  try {
    const c = await docChiTietCongKhai(db, slug, new Date());
    return c ? { trangThai: "ok", du: dungChiTiet(c) } : { trangThai: "khong-co" };
  } catch {
    return { trangThai: "loi" };
  }
});

export type BaiHocThuDto =
  | { loai: "doc"; ten: string; thoiLuong: string | null; doan: string[] }
  /** `src` = route phát công khai (cờ bật + bài phát được); `null` ⇒ trang giữ trạng thái «chưa phát được». KHÔNG bao giờ là URL ký / khoá media. */
  | { loai: "video"; ten: string; thoiLuong: string | null; src: string | null }
  | { loai: "khac"; ten: string; thoiLuong: string | null };

export function dungBaiHocThu(b: BaiHocThu, srcVideo: string | null = null): BaiHocThuDto {
  const thoiLuong = dungThoiLuong(b.durationSec ?? 0);
  if (b.noiDung.loai === "READ") return { loai: "doc", ten: b.title, thoiLuong, doan: b.noiDung.body.split(/\n{2,}/).map((s) => s.trim()).filter(Boolean) };
  if (b.noiDung.loai === "VIDEO") return { loai: "video", ten: b.title, thoiLuong, src: srcVideo };
  return { loai: "khac", ten: b.title, thoiLuong };
}

export const docBaiHocThuKhoaOnline = cache(async (slug: string, bai: string): Promise<KetQua<BaiHocThuDto>> => {
  try {
    const b = await docBaiHocThu(db, slug, bai);
    if (!b) return { trangThai: "khong-co" };
    return { trangThai: "ok", du: dungBaiHocThu(b, b.noiDung.loai === "VIDEO" ? await srcVideoHocThu(slug, bai) : null) };
  } catch {
    return { trangThai: "loi" };
  }
});

/** Đường phát công khai của bài video học thử (route ổn định — HTML cache ISR không chứa vé hay URL ký). */
export const duongVideoHocThu = (slug: string, bai: string) => `/api/public/elearning-online/khoa/${encodeURIComponent(slug)}/hoc-thu/${encodeURIComponent(bai)}/video`;

/** CHỈ khi cờ bật VÀ bài phát được lúc này; lỗi kiểm ⇒ `null` (trang vẫn dựng, chỉ không có trình phát). */
async function srcVideoHocThu(slug: string, bai: string): Promise<string | null> {
  if (!isElearningOnlineEnabled() || !isOnlVideoHocThuCongKhaiEnabled()) return null;
  try {
    return (await baiHocThuPhatDuoc(db, { slug, lessonStableId: bai, now: new Date() })) ? duongVideoHocThu(slug, bai) : null;
  } catch {
    return null;
  }
}

export type DanhMucMenuDto = { slug: string; ten: string; soKhoa: number };

/** Đọc thô có bộ nhớ đệm 5 phút (header nằm ở MỌI trang công khai — không truy vấn mỗi lượt dựng trang). Lỗi KHÔNG được đệm (ném ra ngoài lớp đệm). */
const docDanhMucMenuDem = unstable_cache(async (): Promise<DanhMucMenuDto[]> => docDanhMucCoKhoaCongKhai(db), ["pub3-menu-danh-muc-khoa-online"], { revalidate: 300 });

/**
 * Danh mục cho bảng xổ «Khoá online» của header V3. FAIL-SOFT: header nằm trong layout công khai — mọi lỗi (DB, cache) ⇒ `[]`
 * (header hạ về liên kết thường tới `/khoa-online`), tuyệt đối không ném làm sập trang.
 */
export async function docDanhMucMenuKhoaOnline(): Promise<DanhMucMenuDto[]> {
  try {
    return await docDanhMucMenuDem();
  } catch {
    return [];
  }
}

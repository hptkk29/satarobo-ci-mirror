import "server-only";

/**
 * PS-v3 — binding miền PHÁP LÝ (ADR-PS-02 §3.2 đường nối 4). Dữ liệu THẬT như V2: chữ pháp lý đọc từ `content/legal/<slug>.md` (nguồn duy nhất),
 * tên trang từ `lib/legal-pages.ts`, thứ tự + mô tả từ `lib/legal/danh-sach-chinh-sach.ts`, pháp nhân từ `lib/locations.ts`.
 * KHÔNG đổi một chữ của văn bản (`tachVanBan` có phép thử vòng tròn). Khối không import DB/tệp: chỉ nhận DTO đã kiểm ở đây.
 *
 * ⚠️ Lỗi đọc nguồn KHÔNG được nuốt thành «đang cập nhật»: đọc `.md` lỗi ⇒ binding NÉM (ISR giữ trang cũ, lần tái tạo sau thử lại); chỉ slug NGOÀI danh sách mới ra DTO rỗng.
 * Chữ pháp lý KHÔNG bao giờ được thay bằng chữ dự phòng. Cách đọc GIỐNG HỆT V2 (`path.join(process.cwd(), "content", "legal", …)` ở `components/public/legal-page.tsx`,
 * `phap-ly-trang.tsx`, `app/(public)/chinh-sach/page.tsx`) nên cùng cơ chế vết tệp (nft) của `output: "standalone"`; `next.config.ts` không khai thêm cho V2.
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import { LEGAL_INDEX_SLUG } from "@/lib/legal-pages";
import { THU_TU_CHINH_SACH, danhSachChinhSach, MO_TA_CHINH_SACH } from "@/lib/legal/danh-sach-chinh-sach";
import { phanDauDeHienThi, tachVanBan } from "@/lib/legal/tach-van-ban";
import { SATA_ROBO_CONTACT, SATA_ROBO_PHONE } from "@/lib/locations";
import { mucLucPhapLyDto, vanBanPhapLyDto, type KhungPhapLy, type MucLucPhapLyDto, type VanBanPhapLyDto } from "./phap-ly-dto";

/** Slug hợp lệ của văn bản `.md` (10 chính sách + điều khoản + …): lấy từ danh sách chứ không nhận chuỗi tự do từ ngoài. */
export const SLUG_VAN_BAN: readonly string[] = THU_TU_CHINH_SACH.filter((s) => s !== LEGAL_INDEX_SLUG && s !== "quyen-rieng-tu");

function dungKhung(slug: string): KhungPhapLy {
  const ds = danhSachChinhSach();
  const i = ds.findIndex((m) => m.slug === slug);
  const ten = ds.find((m) => m.slug === slug)?.label ?? slug;
  const trangTruoc = i > 0 ? ds[i - 1]! : null;
  const trangSau = i >= 0 && i < ds.length - 1 ? ds[i + 1]! : null;
  return {
    tenTrang: ten,
    thanhBen: ds.map((m) => ({ nhan: m.label, href: m.href, dangChon: m.slug === slug })),
    truoc: trangTruoc ? { nhan: trangTruoc.label, href: trangTruoc.href } : null,
    sau: trangSau ? { nhan: trangSau.label, href: trangSau.href } : null,
    dienThoai: SATA_ROBO_PHONE.hien,
  };
}

/** Ngày cập nhật MỚI NHẤT trong các văn bản (cùng luật với trang mục lục V2). Chỉ đọc slug CÓ tệp `.md` (`SLUG_VAN_BAN`); lỗi đọc ⇒ ném. */
async function ngayCapNhatMoiNhat(): Promise<string | null> {
  const ngay: { chuoi: string; thoiDiem: number }[] = [];
  for (const slug of SLUG_VAN_BAN) {
    const vb = tachVanBan(await fs.readFile(path.join(process.cwd(), "content", "legal", `${slug}.md`), "utf-8"));
    const m = vb.ngayCapNhat?.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (vb.ngayCapNhat && m) ngay.push({ chuoi: vb.ngayCapNhat, thoiDiem: Date.UTC(+m[3]!, +m[2]! - 1, +m[1]!) });
  }
  ngay.sort((a, b) => b.thoiDiem - a.thoiDiem);
  return ngay[0]?.chuoi ?? null;
}

/** MỘT văn bản pháp lý. `moTa` do trang đưa vào (đúng phụ đề V2 của route); `slug` ngoài danh sách ⇒ DTO rỗng. */
export async function docVanBanPhapLy(slug: string, moTa: string): Promise<VanBanPhapLyDto> {
  const khung = dungKhung(slug);
  const rong: VanBanPhapLyDto = { khung, moTa, ngayCapNhat: null, coNoiDung: false, mucLuc: [], danNhap: "", muc: [] };
  if (!SLUG_VAN_BAN.includes(slug)) return vanBanPhapLyDto.parse(rong);
  // Không bọc try/catch: lỗi đọc/tách phải ném (xem chú thích đầu tệp).
  const vb = tachVanBan(await fs.readFile(path.join(process.cwd(), "content", "legal", `${slug}.md`), "utf-8"));
  return vanBanPhapLyDto.parse({
    khung,
    moTa,
    ngayCapNhat: vb.ngayCapNhat,
    coNoiDung: true,
    mucLuc: vb.muc.length > 1 ? vb.muc.map((m) => ({ neo: m.neo, nhan: m.tieu })) : [],
    danNhap: phanDauDeHienThi(vb),
    muc: vb.muc.map((m) => ({ so: m.so, neo: m.neo, tieu: m.tieu, markdown: m.thanBai })),
  });
}

/** Trang mục lục `/chinh-sach`: khối pháp nhân (hồ sơ BCT) + danh sách trang. */
export async function docMucLucPhapLy(moTa: string): Promise<MucLucPhapLyDto> {
  const c = SATA_ROBO_CONTACT;
  return mucLucPhapLyDto.parse({
    // Mục lục là trang đầu của khu: không có «trang trước/sau» (Figma 225:288699 không vẽ).
    khung: { ...dungKhung(LEGAL_INDEX_SLUG), truoc: null, sau: null },
    moTa,
    ngayCapNhat: await ngayCapNhatMoiNhat(),
    phapNhan: {
      ten: c.legalNameUpper,
      maSoDoanhNghiep: c.businessCode,
      coQuanCap: c.businessCodeIssuer,
      ngayCap: c.businessCodeIssuedAt,
      diaChi: c.address,
      dienThoai: SATA_ROBO_PHONE.hien,
      dienThoaiTho: SATA_ROBO_PHONE.tho,
      email: c.emails.general,
    },
    trang: danhSachChinhSach()
      .filter((m) => m.slug !== LEGAL_INDEX_SLUG)
      .map((m) => ({ nhan: m.label, moTa: MO_TA_CHINH_SACH[m.slug] ?? "", href: m.href })),
  });
}

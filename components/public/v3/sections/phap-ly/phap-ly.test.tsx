// PS-v3 B1/PHÁP-LÝ — khối `pub.phap-ly.*` + binding: chữ pháp lý NGUYÊN VĂN, khung đủ 13 trang, một h1, JSON thuần, không HTML thô.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { promises as fsp } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { THU_TU_CHINH_SACH } from "@/lib/legal/danh-sach-chinh-sach";
import { docMucLucPhapLy, docVanBanPhapLy, SLUG_VAN_BAN } from "@/lib/public-site/bindings/phap-ly";
import { mucLucPhapLyDto, vanBanPhapLyDto } from "@/lib/public-site/bindings/phap-ly-dto";
import { timLoiPropsJson } from "@/lib/public-site/kieu";
import { LEGAL_INDEX_SLUG } from "@/lib/legal-pages";
import { VI_TRI_DUNG_ANH } from "@/lib/pub-anh/vi-tri-dung";
import { tachVanBan } from "@/lib/legal/tach-van-ban";
import { trangChinhSach, trangVanBanPhapLy } from "../../trang/phap-ly";
import { ANH_HO_TRO_PHAP_LY } from "./khung";
import { MucLuc } from "./muc-luc";
import { VanBan } from "./van-ban";

const MO_TA = "Các hình thức thanh toán, bảo mật thông tin thanh toán và xử lý sự cố giao dịch";
const ve = (el: React.ReactElement) => renderToStaticMarkup(el);
const md = (slug: string) => readFileSync(resolve(process.cwd(), "content", "legal", `${slug}.md`), "utf8");

describe("[PUB3-PL-01] binding văn bản pháp lý", () => {
  it("[PUB3-PL-01a] 11 văn bản .md đều có binding; chính `quyen-rieng-tu` và mục lục không thuộc danh sách văn bản", () => {
    expect(SLUG_VAN_BAN).toHaveLength(11);
    expect(SLUG_VAN_BAN).not.toContain(LEGAL_INDEX_SLUG);
    expect(SLUG_VAN_BAN).not.toContain("quyen-rieng-tu");
    for (const s of SLUG_VAN_BAN) expect(() => md(s)).not.toThrow();
  });

  it.each([...SLUG_VAN_BAN])("[PUB3-PL-01b] %s: DTO hợp lệ và ghép lại ĐÚNG phần thân văn bản (không mất, không thêm chữ)", async (slug) => {
    const d = vanBanPhapLyDto.parse(await docVanBanPhapLy(slug, MO_TA));
    expect(d.coNoiDung).toBe(true);
    const goc = tachVanBan(md(slug));
    expect(d.muc.map((m) => m.markdown).join("")).toBe(goc.muc.map((m) => m.thanBai).join(""));
    expect(d.muc.map((m) => m.tieu)).toEqual(goc.muc.map((m) => m.tieu));
    expect(d.ngayCapNhat).toBe(goc.ngayCapNhat);
    expect(d.khung.thanhBen).toHaveLength(13);
    expect(d.khung.thanhBen.filter((m) => m.dangChon)).toHaveLength(1);
  });

  it("[PUB3-PL-01c] khung: thứ tự = THU_TU_CHINH_SACH; trước/sau là hàng xóm trong danh sách; đầu/cuối danh sách thiếu một phía", async () => {
    const d = await docVanBanPhapLy("chinh-sach-thanh-toan", MO_TA);
    const hang = THU_TU_CHINH_SACH.indexOf("chinh-sach-thanh-toan");
    expect(d.khung.truoc?.href).toBe(`/${THU_TU_CHINH_SACH[hang - 1]}`);
    expect(d.khung.sau?.href).toBe(`/${THU_TU_CHINH_SACH[hang + 1]}`);
    const dau = await docMucLucPhapLy("x");
    expect([dau.khung.truoc, dau.khung.sau]).toEqual([null, null]);
    const cuoi = await docVanBanPhapLy(THU_TU_CHINH_SACH.at(-1)!, MO_TA);
    expect(cuoi.khung.sau).toBeNull();
  });

  it("[PUB3-PL-01d] slug lạ / chuỗi tự do ⇒ DTO rỗng («đang cập nhật»), KHÔNG đọc tệp ngoài danh sách", async () => {
    for (const s of ["../package", "khong-co", "quyen-rieng-tu", "", "chinh-sach"]) {
      const d = await docVanBanPhapLy(s, MO_TA);
      expect(d.coNoiDung, s).toBe(false);
      expect(d.muc).toEqual([]);
    }
  });

  it("[PUB3-PL-01e] mục lục: pháp nhân đủ cơ quan cấp + ngày cấp, 12 trang, có ngày cập nhật mới nhất; địa chỉ KHÔNG mang nhãn «Trụ sở chính»", async () => {
    const d = mucLucPhapLyDto.parse(await docMucLucPhapLy("x"));
    expect(d.phapNhan.maSoDoanhNghiep).toMatch(/^\d{10}$/);
    expect(d.phapNhan.coQuanCap.length).toBeGreaterThan(5);
    expect(d.phapNhan.ngayCap).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
    expect(d.phapNhan.diaChi).not.toMatch(/Trụ sở chính/i);
    expect(d.trang).toHaveLength(12);
    expect(d.ngayCapNhat).toMatch(/^\d{1,2}\/\d{1,2}\/\d{4}$/);
  });
});

describe("[PUB3-PL-02] khối vẽ ra", () => {
  it("[PUB3-PL-02a] văn bản: đúng MỘT h1, đường dẫn đủ 3 cấp, thanh bên đánh dấu trang hiện tại, đầu mục có id + số, nút in, trang trước/sau", async () => {
    const dto = await docVanBanPhapLy("chinh-sach-thanh-toan", MO_TA);
    const html = ve(<VanBan props={{ tieuDe: "Chính sách thanh toán" }} data={{ "phap-ly.van-ban": dto }} />);
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toContain('aria-current="page"');
    expect(html).toMatch(/<h2 id="muc-1"[^>]*>/);
    expect(html).toContain("In / lưu PDF");
    expect(html).toContain("Trang trước");
    expect(html).toContain("Cập nhật lần cuối: 21/09/2026");
    for (const m of dto.muc) expect(html, m.tieu).toContain(m.tieu.replace(/&/g, "&amp;").replace(/"/g, "&quot;"));
    const lop = [...html.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1]!.split(/\s+/)).filter(Boolean);
    expect(lop.length).toBeGreaterThan(20);
    expect(lop.filter((l) => !l.startsWith("pub-") && !l.startsWith("lucide"))).toEqual([]); // mọi lớp đều mang tiền tố pub-
  });

  it("[PUB3-PL-02b] không có dữ liệu ⇒ «đang cập nhật», KHÔNG bịa chữ pháp lý", () => {
    const dto = vanBanPhapLyDto.parse({
      khung: { tenTrang: "X", thanhBen: [], truoc: null, sau: null, dienThoai: "0837.312.860" },
      moTa: "",
      ngayCapNhat: null,
      coNoiDung: false,
      mucLuc: [],
      danNhap: "",
      muc: [],
    });
    const html = ve(<VanBan props={{ tieuDe: "X" }} data={{ "phap-ly.van-ban": dto }} />);
    expect(html).toContain("đang được cập nhật");
    expect(html).not.toContain("<h2");
  });

  it("[PUB3-PL-02c] mục lục: có khối pháp nhân, huy hiệu BCT bấm được, mọi trang là liên kết; một h1", async () => {
    const dto = await docMucLucPhapLy("Toàn bộ chính sách");
    const html = ve(<MucLuc props={{ tieuDe: "Chính sách của website", tieuDeDanhSach: "Các trang chính sách" }} data={{ "phap-ly.muc-luc": dto }} />);
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toContain("Mã số doanh nghiệp");
    expect(html).toContain("online.gov.vn");
    for (const t of dto.trang) expect(html).toContain(`href="${t.href}"`);
  });

  it("[PUB3-PL-02d] data sai hình dạng ⇒ khối ném (không vẽ dữ liệu lạ)", () => {
    expect(() => ve(<VanBan props={{ tieuDe: "X" }} data={{ "phap-ly.van-ban": { lung: 1 } }} />)).toThrow();
  });
});

describe("[PUB3-PL-03] cấu hình trang", () => {
  it("[PUB3-PL-03a] mười một văn bản + mục lục: khoá trang = slug, props là JSON thuần, khối khoá (locked)", () => {
    for (const s of SLUG_VAN_BAN) {
      const t = trangVanBanPhapLy(s, "Tiêu đề");
      expect(t.key).toBe(s);
      expect(t.route).toBe(`/${s}`);
      expect(timLoiPropsJson(t.zones.main[0]!.props)).toBeNull();
      expect(t.zones.main[0]!.khoi.locked).toBe(true);
    }
    expect(trangChinhSach.key).toBe("chinh-sach");
    expect(trangChinhSach.zones.main[0]!.khoi.bindings).toEqual(["phap-ly.muc-luc"]);
  });

  it("[PUB3-PL-03b] mỗi route pháp lý: page.tsx gọi daChuyenV3 với ĐÚNG slug của route và truyền cùng slug cho PhapLyV3", () => {
    for (const s of [...SLUG_VAN_BAN, "chinh-sach"]) {
      const ma = readFileSync(resolve(process.cwd(), `app/(public)/${s}/page.tsx`), "utf8");
      expect(ma, s).toContain(`daChuyenV3("${s}", danhSachRouteV3())`);
      expect(ma, s).toMatch(/export const revalidate = 300;/);
      if (s !== "chinh-sach") expect(ma, s).toContain(`<PhapLyV3 slug="${s}"`);
    }
  });
});

describe("[PUB3-PL-04] khối hỗ trợ cuối văn bản + lỗi đọc nguồn (QA #1338)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("[PUB3-PL-04a] MỌI văn bản có khối «Còn thắc mắc về chính sách?» với liên kết /lien-he và số điện thoại; trang mục lục KHÔNG có (như V2 `hienLienHe={false}`)", async () => {
    for (const s of SLUG_VAN_BAN) {
      const dto = await docVanBanPhapLy(s, MO_TA);
      const html = ve(<VanBan props={{ tieuDe: "X" }} data={{ "phap-ly.van-ban": dto }} />);
      expect(html, s).toContain("Còn thắc mắc về chính sách?");
      expect(html, s).toContain('href="/lien-he"');
      expect(html, s).toContain(dto.khung.dienThoai);
    }
    const muc = ve(<MucLuc props={{ tieuDe: "X", tieuDeDanhSach: "Các trang chính sách" }} data={{ "phap-ly.muc-luc": await docMucLucPhapLy(MO_TA) }} />);
    expect(muc).not.toContain("Còn thắc mắc về chính sách?");
  });

  it("[PUB3-PL-04b] ảnh linh vật của khối hỗ trợ đã được ghi cho nhóm «Chính sách» (lib/pub-anh/vi-tri-dung.ts)", () => {
    expect(VI_TRI_DUNG_ANH[ANH_HO_TRO_PHAP_LY]).toContain("Chính sách");
  });

  it("[PUB3-PL-04c] đọc .md LỖI ⇒ binding NÉM (không nuốt thành «đang cập nhật»): cả văn bản lẫn ngày cập nhật của mục lục", async () => {
    const loi = Object.assign(new Error("EACCES"), { code: "EACCES" });
    const doc = vi.spyOn(fsp, "readFile").mockRejectedValue(loi);
    await expect(docVanBanPhapLy("chinh-sach-thanh-toan", MO_TA)).rejects.toThrow("EACCES");
    await expect(docMucLucPhapLy(MO_TA)).rejects.toThrow("EACCES");
    expect(doc).toHaveBeenCalled();
  });

  it("[PUB3-PL-04d] vùng chạm liên kết mục lục trong bài ≥ 24px (WCAG 2.5.8)", () => {
    const css = readFileSync(resolve(process.cwd(), "components/public/v3/sections/phap-ly/pub3-phap-ly.css"), "utf8");
    expect(css).toMatch(/\.pub-pl-muc-luc-ds a \{[^}]*min-height: 24px/);
  });
});

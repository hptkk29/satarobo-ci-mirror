// PS-v3 B1/TUYỂN-DỤNG — binding + khối + cấu hình trang: dữ liệu thật đi qua DTO, bộ lọc CSS khớp id, ảnh đúng vị trí, một h1, cờ ở page.tsx.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockDb = vi.hoisted(() => ({ jobPosting: { findMany: vi.fn() } }));
vi.mock("@/lib/db", () => ({ db: mockDb }));

import { VI_TRI_DUNG_ANH } from "@/lib/pub-anh/vi-tri-dung";
import { docDanhSachViecLam, dtoChiTietViecLam } from "@/lib/public-site/bindings/tuyen-dung";
import { SO_TAB_TOI_DA, danhSachViecLamDto } from "@/lib/public-site/bindings/tuyen-dung-dto";
import { timLoiPropsJson } from "@/lib/public-site/kieu";
import { trangChiTietTuyenDung, trangTuyenDung } from "../../trang/tuyen-dung";
import { ChiTiet } from "./chi-tiet";
import { DanhSach } from "./danh-sach";
import { Hero } from "./hero";

const ve = (el: React.ReactElement) => renderToStaticMarkup(el);
const job = (o: Record<string, unknown> = {}) => ({
  slug: "giao-vien-robotics",
  title: "Giáo viên Robotics",
  department: "Đào tạo",
  location: "Cơ sở 1",
  type: "Toàn thời gian",
  salary: null,
  salaryMin: 10000000,
  salaryMax: 15000000,
  salaryNote: null,
  description: "Dạy Robotics.\nHướng dẫn học viên.",
  closesAt: new Date("2026-12-31T00:00:00Z"),
  ...o,
});

beforeEach(() => {
  mockDb.jobPosting.findMany.mockReset();
});

describe("[PUB3-TD-01] binding danh sách", () => {
  it("[PUB3-TD-01a] chỉ hỏi tin OPEN, mới cập nhật trước; DTO đúng hình; lương ghép từ min–max; hạn nộp dd/mm/yyyy", async () => {
    mockDb.jobPosting.findMany.mockResolvedValue([job(), job({ slug: "tro-giang", title: "Trợ giảng", type: "Bán thời gian", location: "Cơ sở 2" })]);
    const d = danhSachViecLamDto.parse(await docDanhSachViecLam());
    expect(mockDb.jobPosting.findMany.mock.calls[0]![0]).toMatchObject({ where: { status: "OPEN" }, orderBy: [{ updatedAt: "desc" }] });
    expect(d.viTri).toHaveLength(2);
    expect(d.viTri[0]!.luong).toContain("10.000.000");
    expect(d.viTri[0]!.hanNop).toMatch(/^\d{1,2}\/\d{1,2}\/2026$/);
    expect(d.tabHinhThuc.map((t) => t.nhan)).toEqual(["Toàn thời gian", "Bán thời gian"]);
    expect(d.viTri.map((v) => [v.chiSoHinhThuc, v.chiSoDiaDiem])).toEqual([[0, 0], [1, 1]]);
  });

  it("[PUB3-TD-01b] lỗi DB ⇒ danh sách rỗng, không ném (DungTrang sẽ ném cả trang nếu binding ném)", async () => {
    mockDb.jobPosting.findMany.mockImplementation(() => {
      throw new Error("db down");
    });
    const d = await docDanhSachViecLam();
    expect(d.viTri).toEqual([]);
    expect(d.tabHinhThuc).toEqual([]);
  });

  it("[PUB3-TD-01c] chỉ một giá trị khác nhau ⇒ KHÔNG có bộ lọc thừa", async () => {
    mockDb.jobPosting.findMany.mockResolvedValue([job(), job({ slug: "b" })]);
    const d = await docDanhSachViecLam();
    expect(d.tabHinhThuc).toEqual([]);
    expect(d.viTri.every((v) => v.chiSoHinhThuc === -1)).toBe(true);
  });

  it("[PUB3-TD-01d] chi tiết: thông tin đủ, khối rỗng bị bỏ, email mặc định khi tin không đặt; thư ứng tuyển mã hoá", () => {
    const d = dtoChiTietViecLam(
      { ...job(), openings: 2, responsibilities: ["Dạy lớp"], requirements: [], benefits: ["Lương tháng 13"], workingHours: null, experienceLevel: "JUNIOR", contactEmail: null, contactPhone: null } as never,
      [{ slug: "x", title: "Vị trí X", department: null, location: null }],
    );
    expect(d.soLuong).toBe(2);
    expect(d.khoi.map((k) => k.tieuDe)).toEqual(["Mô tả công việc", "Quyền lợi"]);
    expect(d.thongTin.map((t) => t.nhan)).toEqual(["Địa điểm", "Hình thức", "Kinh nghiệm", "Mức lương", "Hạn nộp"]);
    expect(d.linkEmail).toMatch(/^mailto:[^?]+\?subject=/);
    expect(d.linkEmail).not.toContain(" ");
    expect(d.khac).toHaveLength(1);
  });
});

describe("[PUB3-TD-02] khối vẽ ra", () => {
  const nap = async () => ({ "tuyen-dung.danh-sach": await docDanhSachViecLam() });

  it("[PUB3-TD-02a] danh sách: radio và nhãn khớp id mà CSS lọc dùng; mỗi dòng mang data-ht/data-dd; thẻ liên kết tới trang chi tiết", async () => {
    mockDb.jobPosting.findMany.mockResolvedValue([job(), job({ slug: "tro-giang", type: "Bán thời gian", location: "Cơ sở 2" })]);
    const html = ve(<DanhSach props={{ tieuDe: "VỊ TRÍ ĐANG TUYỂN", cvChuDong: "Gửi CV" }} data={await nap()} />);
    for (const id of ["pub-td-ht-tat", "pub-td-ht-0", "pub-td-ht-1", "pub-td-dd-0", "pub-td-dd-1"]) {
      expect(html, id).toContain(`id="${id}"`);
      expect(html, id).toContain(`for="${id}"`);
    }
    expect(html).toContain('data-ht="1"');
    expect(html).toContain('href="/tuyen-dung/giao-vien-robotics"');
    expect(html).toContain("Đang mở: 2 vị trí.");
    const css = readFileSync(resolve(process.cwd(), "components/public/v3/sections/tuyen-dung/pub3-tuyen-dung.css"), "utf8");
    for (const n of [0, 5]) expect(css).toContain(`#pub-td-ht-${n}:checked`);
  });

  it("[PUB3-TD-02b] không có vị trí ⇒ nói rõ + vẫn có «Gửi CV chủ động»; hero không có số trong nút", async () => {
    mockDb.jobPosting.findMany.mockResolvedValue([]);
    const data = await nap();
    expect(ve(<DanhSach props={{ tieuDe: "X", cvChuDong: "Gửi CV" }} data={data} />)).toContain("Hiện chưa có vị trí đang mở");
    const hero = ve(<Hero props={{ tieuDe: "GIA NHẬP", moTa: "m", anh: [{ anh: { loai: "thiet-ke", id: "85fbe2407f3b02e50e40d7e94d1c1bb3" }, alt: "a" }] }} data={data} />);
    expect(hero.match(/<h1[ >]/g)).toHaveLength(1);
    expect(hero).toContain("Xem vị trí đang tuyển");
    expect(hero).toContain("mailto:");
  });

  it("[PUB3-TD-02c] chi tiết: một h1, thẻ ứng tuyển là mailto/tel (CHƯA có form hồ sơ), không input nào", () => {
    const dto = dtoChiTietViecLam({ ...job(), openings: 1, responsibilities: [], requirements: ["Sinh viên"], benefits: [], workingHours: null, experienceLevel: null, contactEmail: null, contactPhone: null } as never, []);
    const html = ve(<ChiTiet props={{ anh: { loai: "thiet-ke", id: "85fbe2407f3b02e50e40d7e94d1c1bb3" }, anhAlt: "a" }} data={{ "tuyen-dung.chi-tiet": dto }} />);
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toContain('href="mailto:');
    expect(html).toContain('href="tel:');
    expect(html).not.toMatch(/<(input|form|textarea)[ >]/);
    expect(html).toContain('id="ung-tuyen"');
  });

  it("[PUB3-TD-02d] data sai hình ⇒ khối ném", () => {
    expect(() => ve(<DanhSach props={{ tieuDe: "X", cvChuDong: "Y" }} data={{ "tuyen-dung.danh-sach": { lung: 1 } }} />)).toThrow();
  });
});

describe("[PUB3-TD-03] cấu hình trang + ảnh + cờ", () => {
  const anhTrong = (x: unknown, ra: string[] = []): string[] => {
    if (Array.isArray(x)) x.forEach((v) => anhTrong(v, ra));
    else if (x && typeof x === "object") {
      const o = x as Record<string, unknown>;
      if (o.loai === "thiet-ke" && typeof o.id === "string") ra.push(o.id);
      else Object.values(o).forEach((v) => anhTrong(v, ra));
    }
    return ra;
  };

  it("[PUB3-TD-03a] MỌI mã ảnh dùng ở trang tuyển dụng đã được ghi cho nhóm «Tuyển dụng» (lib/pub-anh/vi-tri-dung.ts) — không thêm vị trí mới cho ảnh có trẻ em", () => {
    const ids = [...trangTuyenDung.zones.main, ...trangChiTietTuyenDung.zones.main].flatMap((m) => anhTrong(m.props));
    expect(ids.length).toBeGreaterThanOrEqual(7);
    for (const id of ids) expect(VI_TRI_DUNG_ANH[id], id).toContain("Tuyển dụng");
  });

  it("[PUB3-TD-03b] props là JSON thuần; khoá trang đúng; hai route có đúng MỘT lời gọi theo cờ và giữ revalidate", () => {
    for (const t of [trangTuyenDung, trangChiTietTuyenDung]) for (const m of t.zones.main) expect(timLoiPropsJson(m.props)).toBeNull();
    const ds = readFileSync(resolve(process.cwd(), "app/(public)/tuyen-dung/page.tsx"), "utf8");
    const ct = readFileSync(resolve(process.cwd(), "app/(public)/tuyen-dung/[slug]/page.tsx"), "utf8");
    expect(ds).toContain('daChuyenV3("tuyen-dung", danhSachRouteV3())');
    expect(ds).toMatch(/export const revalidate = 60;/);
    expect(ct).toContain('daChuyenV3("tuyen-dung.chi-tiet", danhSachRouteV3())');
    expect(ct).toMatch(/export const revalidate = 300;/);
    // nhánh V3 của chi tiết đứng SAU kiểm 404
    const iNotFound = ct.indexOf("notFound();");
    const iCo = ct.indexOf('daChuyenV3("tuyen-dung.chi-tiet"');
    expect(iNotFound, "page.tsx phải có notFound();").toBeGreaterThanOrEqual(0);
    expect(iCo, "page.tsx phải có lời gọi theo cờ").toBeGreaterThanOrEqual(0);
    expect(iNotFound).toBeLessThan(iCo);
    expect(ct).toMatch(/if \(!job \|\| job\.status !== "OPEN"\) notFound\(\);/);
  });
});

describe("[PUB3-TD-05] bộ lọc đủ mọi cơ sở (QA #1339)", () => {
  it("[PUB3-TD-05a] 8 cơ sở khác nhau ⇒ đủ 8 tab (không cắt 6); mỗi dòng mang đúng chỉ số; CSS có luật cho chỉ số 7 và tới SO_TAB_TOI_DA-1", async () => {
    const jobs = Array.from({ length: 8 }, (_, i) => job({ slug: `v-${i}`, title: `Vị trí ${i}`, location: `Cơ sở ${i + 1}`, type: i % 2 ? "Bán thời gian" : "Toàn thời gian" }));
    mockDb.jobPosting.findMany.mockResolvedValue(jobs);
    const d = danhSachViecLamDto.parse(await docDanhSachViecLam());
    expect(d.tabDiaDiem).toHaveLength(8);
    expect(d.viTri.map((v) => v.chiSoDiaDiem)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    const html = ve(<DanhSach props={{ tieuDe: "X", cvChuDong: "Y" }} data={{ "tuyen-dung.danh-sach": d }} />);
    for (const i of [0, 5, 6, 7]) {
      expect(html).toContain(`id="pub-td-dd-${i}"`);
      expect(html).toContain(`for="pub-td-dd-${i}"`);
    }
    const css = readFileSync(resolve(process.cwd(), "components/public/v3/sections/tuyen-dung/pub3-tuyen-dung.css"), "utf8");
    for (const k of ["ht", "dd"]) for (const n of [7, SO_TAB_TOI_DA - 1]) expect(css, `${k}-${n}`).toContain(`#pub-td-${k}-${n}:checked`);
  });

  it("[PUB3-TD-05b] vùng chạm email ứng tuyển ≥ 24px (WCAG 2.5.8)", () => {
    const css = readFileSync(resolve(process.cwd(), "components/public/v3/sections/tuyen-dung/pub3-tuyen-dung.css"), "utf8");
    expect(css).toMatch(/\.pub-td-cv-lk \{[^}]*min-height: 24px/);
    expect(css).toMatch(/\.pub-td-ung-tuyen-lh a \{[^}]*min-height: 24px/);
  });
});

// PS-v3 B1/TIN-TỨC — binding + khối + cấu hình trang: dữ liệu thật đi qua DTO, bộ lọc CSS khớp id, ảnh đúng vị trí, một h1, mục lục khớp id h2, markdown đã lọc, cờ ở page.tsx, JSON-LD V2 giữ nguyên.
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockDb = vi.hoisted(() => ({ news: { findMany: vi.fn() } }));
vi.mock("@/lib/db", () => ({ db: mockDb }));

import { SATA_ROBO_CONTACT } from "@/lib/locations";
import { DIEU_KIEN_CONG_KHAI } from "@/lib/news/cong-khai";
import { VI_TRI_DUNG_ANH } from "@/lib/pub-anh/vi-tri-dung";
import { docLienHe } from "@/lib/public-site/bindings/lien-he";
import { docDanhSachTinTuc, dtoChiTietTinTuc } from "@/lib/public-site/bindings/tin-tuc";
import { SO_CHUYEN_MUC_TOI_DA } from "@/lib/public-site/bindings/tin-tuc-dto";
import { chiTietTinTucDto, danhSachTinTucDto } from "@/lib/public-site/bindings/tin-tuc-dto";
import { timLoiPropsJson } from "@/lib/public-site/kieu";
import { trangChiTietTinTuc, trangTinTuc } from "../../trang/tin-tuc";
import { Bai } from "./bai";
import { Dau } from "./dau";
import { LienQuan } from "./lien-quan";
import { Luoi } from "./luoi";
import { TheoDoi, hienLienKet } from "./theo-doi";

const ve = (el: React.ReactElement) => renderToStaticMarkup(el);
const doc = (f: string) => readFileSync(resolve(process.cwd(), f), "utf8");

const hang = (i: number, o: Record<string, unknown> = {}) => ({
  slug: `bai-${i}`,
  title: `Bài số ${i}`,
  excerpt: `Tóm tắt ${i}`,
  content: "Nội dung ngắn.",
  coverImage: null,
  category: i % 2 === 0 ? "Sự kiện" : "Góc phụ huynh",
  publishedAt: new Date("2026-11-20T03:00:00Z"),
  isFeatured: false,
  ...o,
});

beforeEach(() => {
  mockDb.news.findMany.mockReset();
});

describe("[PUB3-TT-01] binding", () => {
  it("[PUB3-TT-01a] danh sách: chỉ bài đã đăng, nổi bật + mới trước; DTO đúng hình; tab chuyên mục có chỉ số khớp bài", async () => {
    mockDb.news.findMany.mockResolvedValue([hang(1), hang(2), hang(3, { category: null })]);
    const d = danhSachTinTucDto.parse(await docDanhSachTinTuc());
    expect(mockDb.news.findMany.mock.calls[0]![0]).toMatchObject({ where: { ...DIEU_KIEN_CONG_KHAI }, orderBy: [{ isFeatured: "desc" }, { publishedAt: "desc" }, { displayOrder: "asc" }] });
    expect(mockDb.news.findMany.mock.calls[0]![0]).not.toHaveProperty("take"); // đọc TOÀN BỘ như V2
    expect(d.bai).toHaveLength(3);
    expect(d.chuyenMuc.map((c) => c.nhan).sort()).toEqual(["Góc phụ huynh", "Sự kiện"]);
    const tab = d.chuyenMuc.map((c) => c.nhan);
    expect(d.bai[0]!.chiSoChuyenMuc).toBe(tab.indexOf("Góc phụ huynh"));
    expect(d.bai[1]!.chiSoChuyenMuc).toBe(tab.indexOf("Sự kiện"));
    expect(d.bai[2]!.chiSoChuyenMuc).toBe(-1);
    expect(d.bai[0]!.ngay).toMatch(/^\d{2}\/\d{2}\/2026$/);
  });

  it("[PUB3-TT-01b] chỉ một chuyên mục ⇒ KHÔNG có tab thừa; lỗi DB ⇒ danh sách rỗng, không ném", async () => {
    mockDb.news.findMany.mockResolvedValue([hang(2), hang(4)]);
    const d = await docDanhSachTinTuc();
    expect(d.chuyenMuc).toEqual([]);
    expect(d.bai.every((b) => b.chiSoChuyenMuc === -1)).toBe(true);
    mockDb.news.findMany.mockImplementation(() => {
      throw new Error("db down");
    });
    expect((await docDanhSachTinTuc()).bai).toEqual([]);
  });

  it("[PUB3-TT-01e] KHÔNG cắt bài: 250 bài ⇒ đủ 250 (V2 đọc hết và cho xem đủ bằng «Xem thêm» lặp lại); tab chuyên mục tối đa 40, chuyên mục dư ⇒ bài vẫn có (ở «Tất cả»), chỉ số -1", async () => {
    mockDb.news.findMany.mockResolvedValue(Array.from({ length: 250 }, (_, i) => hang(i + 1)));
    expect((await docDanhSachTinTuc()).bai).toHaveLength(250);

    mockDb.news.findMany.mockResolvedValue(Array.from({ length: 8 }, (_, i) => hang(i + 1, { category: `Chuyên mục ${i + 1}` })));
    const a = await docDanhSachTinTuc();
    expect(a.chuyenMuc).toHaveLength(8); // trước đây cắt còn 6
    expect(a.bai.map((b) => b.chiSoChuyenMuc).sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);

    mockDb.news.findMany.mockResolvedValue(Array.from({ length: 45 }, (_, i) => hang(i + 1, { category: `Chuyên mục ${i + 1}` })));
    const b = await docDanhSachTinTuc();
    expect(b.bai).toHaveLength(45); // không mất bài nào
    expect(b.chuyenMuc).toHaveLength(SO_CHUYEN_MUC_TOI_DA);
    expect(b.bai.filter((x) => x.chiSoChuyenMuc === -1)).toHaveLength(45 - SO_CHUYEN_MUC_TOI_DA);
  });

  it("[PUB3-TT-01c] chi tiết: mục lục từ h2, thẻ mã hoá, bài trước/sau, nội dung là union `markdown`", () => {
    const d = chiTietTinTucDto.parse(
      dtoChiTietTinTuc(
        { ...hang(1, { content: "## Mục A\n\nchữ\n\n## Mục B\n\nchữ", tags: ["Đà Nẵng", "STEM"] }), updatedAt: new Date() } as never,
        { lienQuan: [hang(2) as never], truoc: { slug: "cu", title: "Bài cũ" }, sau: null },
      ),
    );
    expect(d.mucLuc.map((m) => m.text)).toEqual(["Mục A", "Mục B"]);
    expect(d.tag[0]).toEqual({ nhan: "Đà Nẵng", href: `/tin-tuc/tag/${encodeURIComponent("Đà Nẵng")}` });
    expect(d.truoc?.slug).toBe("cu");
    expect(d.sau).toBeNull();
    expect(d.noiDung.loai).toBe("markdown");
    expect(d.url).toBe("https://satarobo.vn/tin-tuc/bai-1");
    // chỗ nối cho blocks renderer (lane C): loại nội dung lạ chưa được chấp nhận ở DTO ⇒ phải thêm nhánh có chủ ý
    expect(() => chiTietTinTucDto.parse({ ...d, noiDung: { loai: "khoi", khoi: [] } })).toThrow();
  });
});

describe("[PUB3-TT-02] khối vẽ ra", () => {
  const nap = async (n: number) => {
    mockDb.news.findMany.mockResolvedValue(Array.from({ length: n }, (_, i) => hang(i + 1)));
    return { "tin-tuc.danh-sach": await docDanhSachTinTuc(), "lien-he": await docLienHe() };
  };

  it("[PUB3-TT-02a] đầu trang: MỘT h1; radio và nhãn khớp id mà CSS lọc dùng; không có hàng tab khi chỉ một chuyên mục", async () => {
    const dau = { tieuDe: "TIN TỨC", moTa: "m", nhanTatCa: "Tất cả", nhanNhom: "Lọc" };
    const html = ve(<Dau props={dau} data={await nap(4)} />);
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    const css = doc("components/public/v3/sections/tin-tuc/pub3-tin-tuc.css");
    for (const id of ["pub-tt-cm-tat", "pub-tt-cm-0", "pub-tt-cm-1"]) {
      expect(html, id).toContain(`id="${id}"`);
      expect(html, id).toContain(`for="${id}"`);
    }
    for (const n of [0, 1, 2, 3, 4, 5, 6, 7, SO_CHUYEN_MUC_TOI_DA - 1]) expect(css).toContain(`#pub-tt-cm-${n}:checked`);
    mockDb.news.findMany.mockResolvedValue([hang(2), hang(4)]);
    const mot = ve(<Dau props={dau} data={{ "tin-tuc.danh-sach": await docDanhSachTinTuc(), "lien-he": await docLienHe() }} />);
    expect(mot).not.toContain("pub-tt-cm-tat");
  });

  it("[PUB3-TT-02b] lưới: mỗi bài là liên kết tới /tin-tuc/<slug>; bài từ thứ 10 mang lớp ẩn + có nút «Xem thêm» khớp checkbox; thẻ mang data-cm", async () => {
    const html = ve(<Luoi props={{ tieuDe: "Bài viết", nhanXemThem: "Xem thêm bài viết", nhanThuGon: "Thu gọn", rong: "Trống" }} data={await nap(12)} />);
    expect(html).toContain('href="/tin-tuc/bai-1"');
    expect(html.match(/pub-tt-the--an/g)).toHaveLength(3);
    expect(html).toContain('id="pub-tt-them"');
    expect(html).toContain('for="pub-tt-them"');
    expect(html).toContain("data-cm=");
    expect(html).toContain("Tóm tắt 1");
    const it9 = ve(<Luoi props={{ tieuDe: "Bài viết", nhanXemThem: "Xem thêm bài viết", nhanThuGon: "Thu gọn", rong: "Trống" }} data={await nap(9)} />);
    expect(it9).not.toContain('for="pub-tt-them"');
  });

  it("[PUB3-TT-02f] ≤9 bài ⇒ KHÔNG có checkbox/nhãn «Xem thêm» (không để Tab dừng ở ô vô nghĩa); >9 bài ⇒ có cả hai, nhãn mang CẢ hai chữ (Xem thêm / Thu gọn) để đổi theo trạng thái", async () => {
    const props = { tieuDe: "Bài viết", nhanXemThem: "Xem thêm bài viết", nhanThuGon: "Thu gọn", rong: "r" };
    const it9 = ve(<Luoi props={props} data={await nap(9)} />);
    expect(it9).not.toContain("pub-tt-them");
    const it12 = ve(<Luoi props={props} data={await nap(12)} />);
    expect(it12).toContain('id="pub-tt-them"');
    expect(it12).toContain("Xem thêm bài viết");
    expect(it12).toContain("Thu gọn");
    expect(it12).not.toContain("aria-label"); // tên truy cập lấy từ nhãn (đổi theo trạng thái)
  });

  it("[PUB3-TT-02c] lưới rỗng ⇒ nói rõ, không thẻ nào; bài chưa có ảnh bìa ⇒ khung giữ chỗ có logo (không ảnh vỡ)", async () => {
    const rong = ve(<Luoi props={{ tieuDe: "Bài viết", nhanXemThem: "x", nhanThuGon: "Thu gọn", rong: "Chưa có bài viết nào." }} data={await nap(0)} />);
    expect(rong).toContain("Chưa có bài viết nào.");
    expect(rong).not.toContain("pub-tt-the");
    const co = ve(<Luoi props={{ tieuDe: "Bài viết", nhanXemThem: "x", nhanThuGon: "Thu gọn", rong: "r" }} data={await nap(1)} />);
    expect(co).toContain("pub-tt-anh-cho");
  });

  it("[PUB3-TT-02d] theo dõi: liên kết ngoài mở tab mới có rel an toàn; chữ hiển thị suy từ URL thật", async () => {
    const html = ve(
      <TheoDoi props={{ tieuDe: "KHÔNG BỎ LỠ", moTa: "m", nhanTheoDoi: "Theo dõi", ghiChu: { facebook: "a", youtube: "b", zalo: "c" } }} data={await nap(1)} />,
    );
    expect(html).toContain(`href="${SATA_ROBO_CONTACT.facebook}"`);
    expect(html).toContain(`href="${SATA_ROBO_CONTACT.youtube}"`);
    expect(html.match(/rel="noopener noreferrer"/g)).toHaveLength(3);
    expect(hienLienKet("https://www.facebook.com/satarobo", "facebook")).toBe("facebook.com/satarobo");
    expect(hienLienKet("https://www.youtube.com/@satarobo", "youtube")).toBe("@satarobo");
    expect(hienLienKet("không-phải-url", "facebook")).toBe("không-phải-url");
  });

  it("[PUB3-TT-02e] data sai hình ⇒ khối ném", () => {
    expect(() => ve(<Luoi props={{ tieuDe: "X", nhanXemThem: "Y", nhanThuGon: "Thu gọn", rong: "Z" }} data={{ "tin-tuc.danh-sach": { lung: 1 } }} />)).toThrow();
  });
});

describe("[PUB3-TT-03] trang chi tiết", () => {
  const PROPS = trangChiTietTinTuc.zones.main[0]!.props as never;
  const bai = (noiDung: string, o: Record<string, unknown> = {}) =>
    ({
      "tin-tuc.chi-tiet": dtoChiTietTinTuc({ ...hang(1, { content: noiDung, tags: ["STEM"], ...o }), updatedAt: new Date() } as never, {
        lienQuan: [],
        truoc: { slug: "cu", title: "Bài cũ" },
        sau: { slug: "moi", title: "Bài mới" },
      }),
    }) as Record<string, unknown>;

  it("[PUB3-TT-03a] MỘT h1; mục lục trỏ đúng id của h2 trong bài; chia sẻ có Facebook/Zalo/Sao chép; thẻ, bài trước/sau, CTA học thử", () => {
    const html = ve(<Bai props={PROPS} data={bai("## Mục A\n\nchữ\n\n## Mục A\n\nchữ nữa\n\n## Mục B\n\nxong")} />);
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    for (const id of ["muc-a", "muc-a-2", "muc-b"]) {
      expect(html, id).toContain(`id="${id}"`);
      expect(html, id).toContain(`href="#${id}"`);
    }
    expect(html).toContain("facebook.com/sharer");
    expect(html).toContain("zalo.me/share");
    expect(html).toContain("Sao chép liên kết bài viết");
    expect(html).toContain('href="/tin-tuc/tag/STEM"');
    expect(html).toContain('href="/tin-tuc/cu"');
    expect(html).toContain('href="/tin-tuc/moi"');
    expect(html.match(/href="\/lien-he\?free-trial=true"/g)).toHaveLength(2);
  });

  it("[PUB3-TT-03b] markdown được LỌC như V2: script/onerror/iframe bị bỏ, bảng được bọc vùng cuộn, ảnh trong bài vẽ qua next/image, liên kết ngoài mở tab mới", () => {
    const md = ['<script>alert(1)</script>', '<img src="/x.png" onerror="alert(2)">', "<iframe src=\"https://e.example\"></iframe>", "", "| a | b |", "|---|---|", "| 1 | 2 |", "", "[ngoài](https://example.org)"].join("\n");
    const html = ve(<Bai props={PROPS} data={bai(md)} />);
    expect(html).not.toMatch(/<script[ >]alert|onerror|<iframe/);
    expect(html).toContain("pub-tt-bang");
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it("[PUB3-TT-03c] bài chưa có ảnh bìa ⇒ khung giữ chỗ; có ảnh bìa ⇒ <img> có alt = tiêu đề", () => {
    expect(ve(<Bai props={PROPS} data={bai("x")} />)).toContain("pub-tt-anh-cho");
    const co = ve(<Bai props={PROPS} data={bai("x", { coverImage: "/uploads/bia.jpg" })} />);
    expect(co).toMatch(/<img[^>]*alt="Bài số 1"/);
  });

  it("[PUB3-TT-03d] bài liên quan: không có ⇒ không vẽ gì; có ⇒ đủ thẻ", () => {
    const dto = (n: number) => ({
      "tin-tuc.chi-tiet": dtoChiTietTinTuc({ ...hang(1), tags: [], updatedAt: new Date() } as never, { lienQuan: Array.from({ length: n }, (_, i) => hang(i + 2) as never), truoc: null, sau: null }),
    });
    expect(ve(<LienQuan props={{ tieuDe: "BÀI VIẾT LIÊN QUAN" }} data={dto(0)} />)).toBe("");
    const html = ve(<LienQuan props={{ tieuDe: "BÀI VIẾT LIÊN QUAN" }} data={dto(3)} />);
    expect(html.match(/<article/g)).toHaveLength(3);
    expect(html).toContain("BÀI VIẾT LIÊN QUAN");
  });
});

describe("[PUB3-TT-04] cấu hình trang + ảnh + cờ + SEO", () => {
  const anhTrong = (x: unknown, ra: string[] = []): string[] => {
    if (Array.isArray(x)) x.forEach((v) => anhTrong(v, ra));
    else if (x && typeof x === "object") {
      const o = x as Record<string, unknown>;
      if (o.loai === "thiet-ke" && typeof o.id === "string") ra.push(o.id);
      else Object.values(o).forEach((v) => anhTrong(v, ra));
    }
    return ra;
  };

  it("[PUB3-TT-04a] MỌI mã ảnh thiết kế dùng ở trang tin tức đã được ghi cho nhóm «Tin tức» (lib/pub-anh/vi-tri-dung.ts) — không thêm vị trí mới", () => {
    const ids = [...trangTinTuc.zones.main, ...trangChiTietTinTuc.zones.main].flatMap((m) => anhTrong(m.props));
    expect(ids.length).toBeGreaterThanOrEqual(3);
    for (const id of ids) expect(VI_TRI_DUNG_ANH[id], id).toContain("Tin tức");
    // ngoài props, khối không được nhúng mã ảnh viết tay (trừ logo giữ chỗ — đã ghi cho «Tin tức»)
    const nguon = ["anh-bia.tsx", "the-bai.tsx", "markdown.tsx", "dau/index.tsx", "luoi/index.tsx", "theo-doi/index.tsx", "bai/index.tsx", "lien-quan/index.tsx"].map((f) => doc(`components/public/v3/sections/tin-tuc/${f}`)).join("\n");
    const loi = [...nguon.matchAll(/\b[0-9a-f]{32}\b/g)].map((m) => m[0]).filter((id) => !(VI_TRI_DUNG_ANH[id] ?? []).includes("Tin tức"));
    expect(loi).toEqual([]);
  });

  it("[PUB3-TT-04b] props là JSON thuần; hai route có đúng MỘT lời gọi theo cờ, giữ revalidate (60 / 300), không force-dynamic; chi tiết rẽ nhánh SAU kiểm 404", () => {
    for (const t of [trangTinTuc, trangChiTietTinTuc]) for (const m of t.zones.main) expect(timLoiPropsJson(m.props)).toBeNull();
    const ds = doc("app/(public)/tin-tuc/page.tsx");
    const ct = doc("app/(public)/tin-tuc/[slug]/page.tsx");
    expect(ds.match(/daChuyenV3\(/g)).toHaveLength(1);
    expect(ds).toContain('daChuyenV3("tin-tuc", danhSachRouteV3())');
    expect(ds).toMatch(/export const revalidate = 60;/);
    expect(ct.match(/daChuyenV3\(/g)).toHaveLength(1);
    expect(ct).toContain('daChuyenV3("tin-tuc.chi-tiet", danhSachRouteV3())');
    expect(ct).toMatch(/export const revalidate = 300;/);
    for (const s of [ds, ct]) expect(s).not.toMatch(/force-dynamic|cookies\(|headers\(/);
    expect(ct.indexOf("notFound();")).toBeLessThan(ct.indexOf('daChuyenV3("tin-tuc.chi-tiet"'));
    expect(ct).toContain("export async function generateMetadata");
  });

  it("[PUB3-TT-04c] V2 và V3 phát JSON-LD qua CÙNG thành phần ⇒ bật cờ không đổi JSON-LD", () => {
    expect(doc("app/(public)/tin-tuc/page.tsx")).toContain("<JsonLdTinTucDanhSach />");
    expect(doc("app/(public)/tin-tuc/[slug]/page.tsx")).toContain("<JsonLdTinTucBai post={post} />");
    const v3 = doc("components/public/v3/trang/tin-tuc-v3.tsx");
    expect(v3).toContain("<JsonLdTinTucDanhSach />");
    expect(v3).toContain("<JsonLdTinTucBai post={post} />");
  });

  it("[PUB3-TT-04d] không đụng phần ngoài phạm vi: quản trị tin tức, schema, revalidate.ts, og image", () => {
    // chỉ kiểm sự có mặt của tệp ngoài phạm vi chưa bị V3 import
    const v3 = ["trang/tin-tuc.ts", "trang/tin-tuc-v3.tsx"].map((f) => doc(`components/public/v3/${f}`)).join("\n");
    expect(v3).not.toMatch(/admin\/news|public-site\/revalidate|opengraph-image|prisma\/schema/);
  });

  it("[PUB3-TT-04e] LUẬT CHUNG: khoá khối `dinhNghiaKhoi` (pub.<nhóm>.<tên>) CHỈ gồm a-z, dấu chấm, gạch ngang — không chữ số (gitleaks ở bước đẩy gương bắt nhầm khoá có số thành secret)", () => {
    const goc = resolve(process.cwd(), "components/public/v3/sections");
    const khoa: string[] = [];
    const quet = (d: string) => {
      for (const e of readdirSync(d, { withFileTypes: true })) {
        const p = resolve(d, e.name);
        if (e.isDirectory()) quet(p);
        else if (e.name === "dinh-nghia.ts") for (const m of readFileSync(p, "utf8").matchAll(/key:\s*"(pub\.[^"]+)"/g)) khoa.push(m[1]!);
      }
    };
    quet(goc);
    expect(khoa.length).toBeGreaterThan(10);
    expect(khoa.filter((k) => !/^pub\.[a-z]+(-[a-z]+)*\.[a-z]+(-[a-z]+)*$/.test(k))).toEqual([]);
  });
});

describe("[PUB3-TT-05] nối News CMS (chồng #1333/#1340/#1356) vào V3", () => {
  const KHOA = "news/ab/0123456789abcdef0123456789abcdef.webp";
  let cu: Record<string, string | undefined>;
  beforeEach(() => {
    cu = { NEWS_MEDIA_LOCAL: process.env.NEWS_MEDIA_LOCAL, NEWS_MEDIA_DIR: process.env.NEWS_MEDIA_DIR, MEDIA_PUBLIC_URL: process.env.MEDIA_PUBLIC_URL };
    delete process.env.MEDIA_PUBLIC_URL;
    process.env.NEWS_MEDIA_LOCAL = "true";
    process.env.NEWS_MEDIA_DIR = "/tmp/khong-dung";
  });
  const tra = () => {
    for (const [k, v] of Object.entries(cu)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  };
  const khoi = {
    version: 1,
    blocks: [
      { type: "heading", level: 2, text: "Mục một" },
      { type: "paragraph", children: [{ type: "text", text: "Đoạn văn." }] },
      { type: "image", src: `media:${KHOA}`, alt: "Ảnh lớp học" },
    ],
  };

  it("[PUB3-TT-05a] danh sách V3 lọc bằng ĐÚNG điều kiện công khai chung (status PUBLISHED + isPublished), không đọc thẳng isPublished", async () => {
    try {
      mockDb.news.findMany.mockResolvedValue([]);
      await docDanhSachTinTuc();
      expect(mockDb.news.findMany.mock.calls[0]![0].where).toEqual(DIEU_KIEN_CONG_KHAI);
    } finally {
      tra();
    }
  });

  it("[PUB3-TT-05b] bài dạng khối: thân V3 lấy từ khối (không phải `content` cũ), ảnh `media:` ⇒ đường route kho, mục lục từ khối heading; ảnh bìa `media:` được giải", () => {
    try {
      const d = dtoChiTietTinTuc(
        { ...hang(1, { content: "BẢN CŨ KHÔNG ĐƯỢC HIỆN", coverImage: `media:${KHOA}`, blocks: khoi }), tags: [], updatedAt: new Date() } as never,
        { lienQuan: [], truoc: null, sau: null },
      );
      expect(d.noiDung.van).toContain("## Mục một");
      expect(d.noiDung.van).toContain(`/api/news-media/${KHOA}`);
      expect(d.noiDung.van).not.toContain("BẢN CŨ");
      expect(JSON.stringify(d)).not.toContain("media:");
      expect(d.anhBia).toBe(`/api/news-media/${KHOA}`);
      expect(d.mucLuc.map((m) => m.text)).toEqual(["Mục một"]);
    } finally {
      tra();
    }
  });

  it("[PUB3-TT-05c] khối hỏng hoặc bài cũ (blocks NULL) ⇒ thân là `content` như trước", () => {
    try {
      const cu1 = dtoChiTietTinTuc({ ...hang(1, { content: "Bài cũ.", blocks: null }), tags: [], updatedAt: new Date() } as never, { lienQuan: [], truoc: null, sau: null });
      expect(cu1.noiDung.van).toBe("Bài cũ.");
      const hong = dtoChiTietTinTuc({ ...hang(1, { content: "Dự phòng.", blocks: { version: 9 } }), tags: [], updatedAt: new Date() } as never, { lienQuan: [], truoc: null, sau: null });
      expect(hong.noiDung.van).toBe("Dự phòng.");
    } finally {
      tra();
    }
  });

  it("[PUB3-TT-05d] ảnh kho trong thân bài V3 phát THẲNG (unoptimized) — không đi qua /_next/image (bị chặn 400)", () => {
    try {
      const d = dtoChiTietTinTuc({ ...hang(1, { blocks: khoi }), tags: [], updatedAt: new Date() } as never, { lienQuan: [], truoc: null, sau: null });
      const html = ve(<Bai props={trangChiTietTinTuc.zones.main[0]!.props as never} data={{ "tin-tuc.chi-tiet": d }} />);
      expect(html).toContain(`src="/api/news-media/${KHOA}"`);
      expect(html).not.toContain("/_next/image?url=%2Fapi%2Fnews-media");
    } finally {
      tra();
    }
  });
});

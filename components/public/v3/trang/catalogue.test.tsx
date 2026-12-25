// PS-v3 — [PUB3-CAT] catalogue Khoá online + Học cụ. Dữ liệu mock ở TẦNG THẤP (`@/lib/db`): reader công khai THẬT và binding THẬT chạy trên dòng DB giả.
// KHÔNG chạm tiền: chỉ ĐỌC giá có sẵn; không giỏ, không đơn.
import { isValidElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  khoa: [] as Record<string, unknown>[],
  chiTiet: null as Record<string, unknown> | null,
  kit: [] as Record<string, unknown>[],
  loiDb: false,
}));

vi.mock("@/lib/db", () => ({
  db: {
    onlCourse: {
      count: async () => h.khoa.length,
      findMany: async () => {
        if (h.loiDb) throw new Error("db");
        return h.khoa;
      },
      findFirst: async () => {
        if (h.loiDb) throw new Error("db");
        return h.chiTiet;
      },
    },
    onlLesson: { findMany: async () => [{ versionId: "v1", durationSec: 600 }], findFirst: async () => null },
    onlChapter: { findMany: async () => [{ title: "Chương 1", lessons: [{ stableId: "b1", title: "Bài mở đầu", kind: "READ", durationSec: 300, freePreview: true }, { stableId: "b2", title: "Bài trả phí", kind: "VIDEO", durationSec: 300, freePreview: false }] }] },
    zMRoboKit: {
      findMany: async () => h.kit,
      findFirst: async () => h.kit[0] ?? null,
    },
  },
}));

import KhoaOnlineTrang from "@/app/(public)/khoa-online/page";
import KhoaOnlineChiTietTrang from "@/app/(public)/khoa-online/[slug]/page";
import HocCuTrang from "@/app/(public)/hoc-cu/page";
import HocCuChiTietTrang from "@/app/(public)/hoc-cu/[slug]/page";
import * as hocCuMeta from "@/app/(public)/hoc-cu/page";
import { DungTrang } from "@/components/public/v3/dung-trang";
import { dungGia, dungLop, dungThe, dungThoiLuong } from "@/lib/public-site/bindings/khoa-online";
import { dungKit } from "@/lib/public-site/bindings/hoc-cu";
import { theLocTuKhoaOnline, trangKhoaOnlineHocThu } from "@/components/public/v3/trang/catalogue";

const dongKhoa = (o: Record<string, unknown> = {}) => ({
  slug: "scratch-co-ban", code: "ONL-SC1", name: "Scratch cơ bản", shortDescription: "Làm quen lập trình kéo thả", level: null, gradeFrom: 1, gradeTo: 3, coverImageKey: null,
  displayOrder: 1, listPrice: 1_500_000, salePrice: 990_000, validityMonths: 6, renewalEnabled: false, saleStatus: "ON_SALE", saleOpensAt: null, publishedVersionId: "v1",
  category: { name: "Lập trình", slug: "lap-trinh" },
  ...o,
});
const dongKit = (o: Record<string, unknown> = {}) => ({
  slug: "alpha-set", title: "Alpha Set", subtitle: "Nhập môn", brand: "ZMROBO", series: "Alpha", code: "ZM-A1", shortDescription: "Bộ nhập môn", description: "Mô tả dài", priceDisplay: "Liên hệ tư vấn",
  isAvailable: true, mainImage: null, highlights: ["Dễ lắp"], specs: { pieces: "300" },
  ...o,
});

const render = async (el: unknown) => {
  const cay = el as ReactElement<Parameters<typeof DungTrang>[0]>;
  const dt = isValidElement(cay) && cay.type === DungTrang ? cay : (cay.props as unknown as { children: ReactElement[] }).children.find((c) => isValidElement(c) && c.type === DungTrang)!;
  return renderToStaticMarkup(<>{await DungTrang((dt as ReactElement<Parameters<typeof DungTrang>[0]>).props)}</>);
};

beforeEach(() => {
  h.khoa = [];
  h.chiTiet = null;
  h.kit = [];
  h.loiDb = false;
});
afterEach(() => vi.unstubAllEnvs());

describe("[PUB3-CAT-01] quy tắc giá: chỉ ĐỌC giá sẵn có, không tự tính", () => {
  it("[PUB3-CAT-01a] có giá khuyến mãi ⇒ hiện giá KM, gạch giá niêm yết nếu lớn hơn", () => {
    expect(dungGia(1_500_000, 990_000)).toMatchObject({ so: 990_000, hien: expect.stringContaining("990.000") });
    expect(dungGia(1_500_000, 990_000)?.goc).toContain("1.500.000");
  });
  it("[PUB3-CAT-01b] KM không nhỏ hơn niêm yết ⇒ không gạch; chỉ niêm yết ⇒ giá niêm yết; cả hai 0 ⇒ null (nhãn «chưa niêm yết»)", () => {
    expect(dungGia(990_000, 990_000)?.goc).toBeNull();
    expect(dungGia(1_200_000, 0)).toMatchObject({ so: 1_200_000, goc: null });
    expect(dungGia(0, 0)).toBeNull();
  });
  it("[PUB3-CAT-01c] lớp / thời lượng", () => {
    expect(dungLop(1, 3)).toBe("Lớp 1–3");
    expect(dungThoiLuong(0)).toBeNull();
  });
  it("[PUB3-CAT-01d] thẻ không mang trường nhạy cảm (nội dung bài, khoá media, id bản)", () => {
    const the = dungThe({ ...dongKhoa(), banTrangThai: "ON_SALE", moBanLuc: null, soBai: 2, tongThoiLuongGiay: 600, danhMuc: { name: "Lập trình", slug: "lap-trinh" } } as never, 0);
    expect(the.danhMuc).toEqual({ ten: "Lập trình", slug: "lap-trinh" });
    expect(theLocTuKhoaOnline(the).danhMuc).toBe("Lập trình");
    const json = JSON.stringify(the);
    for (const cam of ["contentJson", "publishedVersionId", "coverImageKey", "trailerKey"]) expect(json).not.toContain(cam);
  });
  it("[PUB3-CAT-01e] học cụ: giá = chuỗi admin khai (mặc định «Liên hệ tư vấn»), không có trường giỏ / số lượng", () => {
    const k = dungKit(dongKit() as never, 0);
    expect(k.gia).toBe("Liên hệ tư vấn");
    expect(Object.keys(k)).not.toEqual(expect.arrayContaining(["soLuong", "tonKho"]));
  });
});

describe("[PUB3-CAT-05] ảnh bìa khoá Online (Owner 22/12/2026): binding giải khoá ⇒ URL công khai; khoá lạ ⇒ khung giữ chỗ", () => {
  const BIA = "onl/anh-bia/khoa1/0f8fad5b-d9cb-469f-a165-70867728950e.webp";
  const kho = (goc: string) => {
    for (const k of ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET_NAME"]) vi.stubEnv(k, "gia-tri-test");
    vi.stubEnv("R2_PUBLIC_URL", goc);
  };
  const the = (coverImageKey: string | null) =>
    dungThe({ ...dongKhoa({ coverImageKey }), banTrangThai: "ON_SALE", moBanLuc: null, soBai: 2, tongThoiLuongGiay: 600, danhMuc: null } as never, 0);

  it("[PUB3-CAT-05a] khoá đúng vùng ⇒ `anhBia` = URL CDN, đi tới thẻ lọc; DTO không mang tên cột `coverImageKey`", () => {
    kho("https://cdn.satarobo.vn");
    const t = the(BIA);
    expect(t.anhBia).toBe(`https://cdn.satarobo.vn/${BIA}`);
    expect(theLocTuKhoaOnline(t).anhUrl).toBe(`https://cdn.satarobo.vn/${BIA}`);
    expect(JSON.stringify(t)).not.toContain("coverImageKey");
  });

  it("[PUB3-CAT-05b] 🔴 khoá ngoài vùng (video riêng, ảnh admin khác), rỗng, hoặc kho chưa cấu hình ⇒ null — không đẩy khoá lạ ra HTML", () => {
    kho("https://cdn.satarobo.vn");
    expect(the("online/video/khoa1/bai1/x.mp4").anhBia).toBeNull();
    expect(the("uploads/images/2026-12/a.png").anhBia).toBeNull();
    expect(the(null).anhBia).toBeNull();
    vi.unstubAllEnvs();
    for (const k of ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET_NAME", "R2_PUBLIC_URL"]) vi.stubEnv(k, "");
    expect(the(BIA).anhBia).toBeNull();
  });

  it("[PUB3-CAT-05c] trang danh sách + chi tiết vẽ ảnh: CDN chính ⇒ qua `/_next/image`; kho khác (TEST) ⇒ phát thẳng; không ảnh ⇒ «Ảnh đang cập nhật»", async () => {
    vi.stubEnv("PUBLIC_V3_ROUTES", "khoa-online");
    kho("https://cdn.satarobo.vn");
    h.khoa = [dongKhoa({ coverImageKey: BIA }), dongKhoa({ slug: "khoa-khong-anh", name: "Khoá không ảnh" })];
    const ds = await render(await KhoaOnlineTrang());
    expect(ds).toContain(`/_next/image?url=${encodeURIComponent(`https://cdn.satarobo.vn/${BIA}`)}`);
    expect(ds).toContain('alt="Scratch cơ bản"');
    expect(ds).toContain("Ảnh đang cập nhật");

    kho("https://pub-test.r2.dev");
    h.chiTiet = { ...dongKhoa({ coverImageKey: BIA }), fullDescription: null, trailerKey: null, seoTitle: null, seoDescription: null, renewalPrice: null, prerequisiteMode: "NONE", prerequisite: null };
    h.khoa = [dongKhoa({ coverImageKey: BIA })];
    const ct = await render(await KhoaOnlineChiTietTrang({ params: Promise.resolve({ slug: "scratch-co-ban" }) }));
    expect(ct).toContain(`src="https://pub-test.r2.dev/${BIA}"`);
    expect(ct).not.toContain("/_next/image?url=https%3A%2F%2Fpub-test");
  });
});

describe("[PUB3-CAT-02] /khoa-online qua ĐÚNG entry point, hai nhánh cờ", () => {
  it("[PUB3-CAT-02a] cờ TẮT ⇒ 404 (route mới, chưa có bản V2)", async () => {
    vi.stubEnv("PUBLIC_V3_ROUTES", "");
    await expect(KhoaOnlineTrang()).rejects.toThrow();
    await expect(KhoaOnlineChiTietTrang({ params: Promise.resolve({ slug: "scratch-co-ban" }) })).rejects.toThrow();
  });
  it("[PUB3-CAT-02b] cờ BẬT ⇒ danh sách qua reader thật: tên khoá, giá KM, một h1, không giỏ", async () => {
    vi.stubEnv("PUBLIC_V3_ROUTES", "khoa-online");
    h.khoa = [dongKhoa(), dongKhoa({ slug: "khoa-chua-gia", name: "Khoá chưa giá", listPrice: 0, salePrice: 0 })];
    const html = await render(await KhoaOnlineTrang());
    expect(html).toContain("Scratch cơ bản");
    expect(html).toContain("990.000");
    expect(html).toContain("Khoá chưa giá");
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).not.toMatch(/gio-hang|Thêm vào giỏ|thanh-toan/i);
  });
  it("[PUB3-CAT-02c] danh sách rỗng ⇒ trạng thái rỗng; lỗi DB ⇒ trạng thái lỗi có nút thử lại (không văng, không 500)", async () => {
    vi.stubEnv("PUBLIC_V3_ROUTES", "khoa-online");
    expect(await render(await KhoaOnlineTrang())).toContain("Chưa có khoá online nào đang mở bán.");
    h.loiDb = true;
    const html = await render(await KhoaOnlineTrang());
    expect(html).toContain("Chưa tải được danh sách khoá online.");
    expect(html).toContain('href="/khoa-online"');
  });
  it("[PUB3-CAT-02d] chi tiết: khoá không công khai (reader trả null) ⇒ 404; khoá công khai ⇒ CTA «Nhờ tư vấn đặt khoá» → /lien-he, không giỏ, không nội dung bài trả phí", async () => {
    vi.stubEnv("PUBLIC_V3_ROUTES", "khoa-online");
    h.chiTiet = null;
    await expect(KhoaOnlineChiTietTrang({ params: Promise.resolve({ slug: "khong-co" }) })).rejects.toThrow();
    h.chiTiet = { ...dongKhoa(), fullDescription: "Mô tả dài", trailerKey: "k", seoTitle: null, seoDescription: null, renewalPrice: null, prerequisiteMode: "NONE", prerequisite: null };
    h.khoa = [dongKhoa()];
    const html = await render(await KhoaOnlineChiTietTrang({ params: Promise.resolve({ slug: "scratch-co-ban" }) }));
    expect(html).toContain("Nhờ tư vấn đặt khoá");
    expect(html).toContain("/lien-he?subject=khoa-online");
    expect(html).toContain("Bài mở đầu");
    expect(html).not.toMatch(/gio-hang|Thêm vào giỏ|thanh-toan/i);
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).not.toContain("trailerKey");
  });
});

describe("[PUB3-CAT-04] lỗi nguồn ở trang chi tiết: KHÔNG dựng trang rỗng để ISR cache", () => {
  it("[PUB3-CAT-04a] DB lỗi ⇒ trang chi tiết ném lỗi (không 200 rỗng, không 404 sai)", async () => {
    vi.stubEnv("PUBLIC_V3_ROUTES", "khoa-online");
    h.loiDb = true;
    await expect(KhoaOnlineChiTietTrang({ params: Promise.resolve({ slug: "scratch-co-ban" }) })).rejects.toThrow("Không đọc được");
  });
});

describe("[PUB3-CAT-03] /hoc-cu: đang ẩn — chỉ hiện khi cờ gọi ĐÚNG tên, noindex, không giỏ", () => {
  it("[PUB3-CAT-03a] cờ vắng / không có khoá ⇒ 404", async () => {
    for (const v of ["", "khoa-online,trang-chu"]) {
      vi.stubEnv("PUBLIC_V3_ROUTES", v);
      await expect(HocCuTrang()).rejects.toThrow();
      await expect(HocCuChiTietTrang({ params: Promise.resolve({ slug: "alpha-set" }) })).rejects.toThrow();
    }
  });
  it("[PUB3-CAT-03b] `*` KHÔNG bật học cụ (route ẩn vì hồ sơ Bộ Công Thương, phải gọi tên)", async () => {
    vi.stubEnv("PUBLIC_V3_ROUTES", "*");
    await expect(HocCuTrang()).rejects.toThrow();
    await expect(HocCuChiTietTrang({ params: Promise.resolve({ slug: "alpha-set" }) })).rejects.toThrow();
  });
  it("[PUB3-CAT-03c] cờ `hoc-cu` ⇒ hiện; giá «Liên hệ tư vấn»; không giỏ; metadata noindex", async () => {
    vi.stubEnv("PUBLIC_V3_ROUTES", "khoa-online,hoc-cu");
    h.kit = [dongKit(), dongKit({ slug: "beta-set", title: "Beta Set" })];
    const html = await render(await HocCuTrang());
    expect(html).toContain("Alpha Set");
    expect(html).toContain("Beta Set");
    expect(html).toContain("Liên hệ tư vấn");
    expect(html).not.toMatch(/gio-hang|Thêm vào giỏ|thanh-toan/i);
    expect(hocCuMeta.metadata.robots).toMatchObject({ index: false });
    const ct = await render(await HocCuChiTietTrang({ params: Promise.resolve({ slug: "alpha-set" }) }));
    expect(ct).toContain("Tư vấn ngay");
    expect(ct).toContain("/lien-he?product=alpha-set");
    expect(ct).not.toMatch(/gio-hang|Thêm vào giỏ|thanh-toan/i);
  });
  it("[PUB3-CAT-03d] chi tiết: bộ không đăng ⇒ 404", async () => {
    vi.stubEnv("PUBLIC_V3_ROUTES", "hoc-cu");
    h.kit = [];
    await expect(HocCuChiTietTrang({ params: Promise.resolve({ slug: "khong-co" }) })).rejects.toThrow();
  });
});

// Sự cố PROD 23/12/2026: tên khoá thật dài 95 / 99 ký tự (admin cho tới 120), breadcrumb khối «pub.chung.dau-trang» chỉ nhận ≤ 80
// ⇒ `dung()` ném ⇒ /khoa-online/<slug>/hoc-thu trả 500 (digest 1401022609) cho CẢ HAI khoá đang bán.
describe("[PUB3-CAT-06] trang học thử: tên khoá dài không được làm vỡ trang", () => {
  const nhanTenKhoa = (ten: string) => {
    const dau = trangKhoaOnlineHocThu(ten).zones.main[0]!.props as { duongDan: { nhan: string }[] };
    return dau.duongDan[2]!.nhan;
  };
  const TEN_PROD = "[GIẢI ĐỀ ROBOSIM R1] Cấp Tiểu Học – Hậu cần thông minh Sáng Tạo Robotics 2026 (18 bài Video + Quiz)";
  it("[PUB3-CAT-06a] tên đúng dữ liệu PROD (99 ký tự) và tên dài tối đa admin cho (120) ⇒ dựng được, nhãn ≤ 80 và kết thúc «…»", () => {
    for (const ten of [TEN_PROD, "Đ".repeat(120)]) {
      const nhan = nhanTenKhoa(ten);
      expect(nhan.length).toBeLessThanOrEqual(80);
      expect(nhan.endsWith("…")).toBe(true);
      expect(ten.startsWith(nhan.slice(0, -1).trimEnd())).toBe(true);
    }
  });
  it("[PUB3-CAT-06b] tên ngắn (và đúng 80 ký tự) ⇒ giữ nguyên, không thêm «…»", () => {
    expect(nhanTenKhoa("Scratch cơ bản")).toBe("Scratch cơ bản");
    expect(nhanTenKhoa("a".repeat(80))).toBe("a".repeat(80));
  });
});

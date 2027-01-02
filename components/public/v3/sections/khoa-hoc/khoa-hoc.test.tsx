// PS-v3 B2/KHOÁ-HỌC — binding + khối + cấu hình trang: dữ liệu thật qua DTO, cổng ẩn học phí không lọt số tay, ảnh đúng vị trí «Khoá học», một h1, cờ ở page.tsx.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const loader = vi.hoisted(() => ({ gia: {} as Record<string, number>, loiNguon: false }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/khoa-hoc/khoa-hoc-loader", async (goc) => {
  const that = await goc<typeof import("@/lib/khoa-hoc/khoa-hoc-loader")>();
  return {
    ...that,
    layGiaNiemYet: vi.fn(async (slug: string) => {
      if (loader.loiNguon) throw new Error("nguồn lỗi");
      return loader.gia[slug] ?? null;
    }),
    layBangGia: vi.fn(async () => {
      if (loader.loiNguon) throw new Error("nguồn lỗi");
      return { ...loader.gia };
    }),
  };
});
vi.mock("@/lib/promotions", () => ({
  getPromotions: vi.fn(async () => ({
    primary: [{ id: "p1", title: "Ưu đãi A", highlight: "-10%", description: "Mô tả A", details: [], cta: "", target: "", icon: "x", featured: true }],
    secondary: [],
  })),
}));
vi.mock("@/lib/marketing-policy", () => ({
  getGifts: vi.fn(async () => [{ id: 1, title: "Quà một", value: "100.000đ" }]),
  getCommitments: vi.fn(async () => [
    { id: 1, icon: "Shield", title: "Cam kết một 100%", description: "Mô tả cam kết một." },
    { id: 3, icon: "Plane", title: "Cam kết ba 3-7 triệu", description: "Mô tả cam kết ba." },
    { id: 5, icon: "Award", title: "Cam kết năm 3 triệu", description: "Mô tả cam kết năm." },
  ]),
  getInternalAwards: vi.fn(async () => ({ totalValue: "37.200.000đ", perYear: 12, perEvent: "3.100.000đ", prizes: [{ rank: 1, icon: "", name: "Nhất", reward: "1.200.000đ" }] })),
}));
vi.mock("@/lib/testimonials", () => ({ getTestimonials: vi.fn(async () => []) }));

import { BO_ROBOT } from "@/components/public/home/home-thuan";
import { VI_TRI_DUNG_ANH } from "@/lib/pub-anh/vi-tri-dung";
import { docDanhSachKhoaHoc, docTrangKhoa, docTrangLapTrinhRobot, docTrangLuyenThiOnline, tabCuaKhoa, rutGonTrieu } from "@/lib/public-site/bindings/khoa-hoc";
import { jsonLdLapTrinhRobot, jsonLdLuyenThiOnline } from "@/lib/khoa-hoc/json-ld-nhom";
import { danhSachKhoaHocDto, trangKhoaDto } from "@/lib/public-site/bindings/khoa-hoc-dto";
import { NOI_DUNG_KHOA, THU_TU_KHOA_NAM, THU_TU_KHOA_THI } from "@/lib/khoa-hoc/noi-dung-khoa";
import { timLoiPropsJson } from "@/lib/public-site/kieu";
import { DungTrang } from "../../dung-trang";
import { trangChiTietKhoaHoc, trangKhoaHoc } from "../../trang/khoa-hoc";
import { trangLapTrinhRobot, trangLuyenThiOnline } from "../../trang/khoa-hoc-nhom";
import { DanhMuc } from "./danh-sach";
import { DauKhoa, HocPhi } from "./chi-tiet";

const ve = (el: unknown) => renderToStaticMarkup(el as React.ReactElement);
const GIA = { sata3: 10_560_000, sata4: 11_520_000, sata5: 12_480_000, sata6: 13_440_000, sata7: 14_400_000, sata1: 2_400_000, sata2: 3_040_000, "combo-sata1-sata2": 4_690_000, sata8: 2_500_000 };
const TAT_CA = [...THU_TU_KHOA_NAM, ...THU_TU_KHOA_THI];

beforeEach(() => {
  loader.gia = { ...GIA };
  loader.loiNguon = false;
});

describe("[PUB3-KH-01] binding danh sách", () => {
  it("[PUB3-KH-01a] DTO đúng hình; giá thẻ đọc từ nguồn (học phí THÁNG cho khoá năm), đơn vị phụ đúng", async () => {
    const d = danhSachKhoaHocDto.parse(await docDanhSachKhoaHoc());
    const the = d.nhom.flatMap((g) => g.the);
    expect(the).toHaveLength(9); // Owner 22/12: thẻ luyện thi RoboSim R1/R2 online bỏ khỏi /khoa-hoc (bán trong «Khoá online»)
    expect(the.some((t) => t.slug === "luyenthirobosim" || t.href.includes("luyenthirobosim"))).toBe(false);
    const s3 = the.find((t) => t.slug === "sata3")!;
    expect(s3.gia.so).toBe("880.000đ");
    expect(s3.giaPhu).toBe("/ tháng · 4 buổi");
    expect(s3.tieuDe).toBe("SATA3 · ƯƠM MẦM TÀI NĂNG");
    expect(the.find((t) => t.slug === "combo-sata1-sata2")!.tieuDe).toBe("COMBO SATA1 + SATA2");
    expect(the.find((t) => t.slug === "sata1")!.giaPhu).toMatch(/^\/ khoá · \d+ buổi$/);
  });

  it("[PUB3-KH-01b] CỔNG ẨN HỌC PHÍ: nguồn không trả giá ⇒ «Liên hệ trung tâm», KHÔNG số tiền nào lọt ra (mọi thẻ đều là khoá tại trung tâm từ 22/12)", async () => {
    loader.gia = {};
    const d = await docDanhSachKhoaHoc();
    for (const t of d.nhom.flatMap((g) => g.the)) {
      expect(t.gia).toEqual({ so: "Liên hệ trung tâm", donVi: "" });
      expect(t.giaPhu).toBe("");
      expect(JSON.stringify(t)).not.toMatch(/\d{1,3}(\.\d{3})+\s?đ/);
    }
  });

  it("[PUB3-KH-01c] nguồn giá ném lỗi ⇒ binding KHÔNG ném (DungTrang ném cả trang nếu loader ném), giá rơi về «Liên hệ trung tâm»", async () => {
    loader.loiNguon = true;
    const d = await docDanhSachKhoaHoc();
    expect(d.nhom[0]!.the[0]!.gia.so).toBe("Liên hệ trung tâm");
  });

  it("[PUB3-KH-01d] bảy tab lọc; số khoá mỗi tab (Figma «11 khoá» trừ thẻ RoboSim online bỏ 22/12 ⇒ «10 khoá»); khoá không có số lớp (Sata8) chỉ ở Tất cả + Luyện thi", async () => {
    const d = await docDanhSachKhoaHoc();
    expect(d.tab.map((t) => t.nhan)).toEqual(["Tất cả", "Lớp 1–2", "Lớp 3–4", "Lớp 5", "Lớp 6–7", "Lớp 8", "Luyện thi"]);
    // Mỗi tab mà thẻ RoboSim online (R1 lớp 3–5 · R2 lớp 6–9 · luyện thi) từng góp mặt giảm đúng 1; «Lớp 1–2» giữ nguyên 2.
    expect(d.tab.map((t) => t.dem)).toEqual(["10 khoá", "2 khoá cho lớp 1–2", "5 khoá cho lớp 3–4", "5 khoá cho lớp 5", "5 khoá cho lớp 6–7", "5 khoá cho lớp 8", "4 khoá luyện thi"]);
    expect(tabCuaKhoa("Đã có nền tảng", true)).toEqual([0, 6]);
    expect(tabCuaKhoa("Lớp 3–8", true)).toEqual([0, 2, 3, 4, 5, 6]);
    expect(tabCuaKhoa("Lớp 1–2", false)).toEqual([0, 1]);
  });

  it("[PUB3-KH-01e] ưu đãi / quà / giải đến từ nguồn V2 (không gõ tay): đổi nguồn ⇒ đổi DTO", async () => {
    const d = await docDanhSachKhoaHoc();
    expect(d.uuDai).toEqual([{ khoa: "p1", lon: "-10%", tieuDe: "Ưu đãi A", moTa: "Mô tả A" }]);
    expect(d.qua.muc).toEqual([{ ten: "Quà một", giaTri: "100.000đ" }]);
    expect(d.giai?.tongGiai).toBe("37,2 TRIỆU");
    expect(d.giai?.hang).toEqual([{ hang: "Nhất", thuong: "1.200.000đ" }]);
    expect(d.giai?.cauQuocGia).toEqual(["Cam kết ba 3-7 triệu", "Cam kết năm 3 triệu"]);
    expect(d.camNhan).not.toBeNull(); // dữ liệu tĩnh của repo (không bịa lời mới)
    expect(rutGonTrieu("37.200.000đ")).toBe("37,2 triệu");
    expect(rutGonTrieu("abc")).toBe("abc");
  });

  it("[PUB3-KH-01f] DTO là strictObject: khoá lạ ⇒ ném", async () => {
    const d = await docDanhSachKhoaHoc();
    expect(() => danhSachKhoaHocDto.parse({ ...d, thua: 1 })).toThrow();
  });
});

describe("[PUB3-KH-02] binding chi tiết (9 khoá dùng chung một template)", () => {
  it.each(TAT_CA)("[PUB3-KH-02a] %s: DTO đúng hình, một h1 ở khối đầu, lộ trình có học phần, hỏi đáp = faqs của nội dung", async (slug) => {
    const d = trangKhoaDto.parse(await docTrangKhoa(slug));
    expect(d.slug).toBe(slug);
    expect(d.loTrinh!.hocPhan.length).toBeGreaterThan(0);
    expect(d.hoiDap.length).toBeGreaterThan(0);
    expect(d.khac).toHaveLength(3);
    const html = ve(DauKhoa({ props: { nutChinh: { nhan: "A", href: "/lien-he?free-trial=true" }, nutPhu: { nhan: "B", href: "/lien-he?subject=tu-van-lo-trinh" } }, data: { "khoa-hoc.trang": d } }));
    expect(html.match(/<h1/g)).toHaveLength(1);
  });

  it("[PUB3-KH-02b] slug lạ ⇒ null (page.tsx đã 404 trước đó)", async () => {
    expect(await docTrangKhoa("khong-co")).toBeNull();
  });

  it("[PUB3-KH-02c] học phí: có giá ⇒ ô học phí là «880.000đ/tháng»; nguồn không có giá ⇒ «Liên hệ trung tâm» ở thông số + khối học phí, KHÔNG số nào", async () => {
    const co = trangKhoaDto.parse(await docTrangKhoa("sata3"));
    expect(co.thongSo.at(-1)!.giaTri).toBe("880.000đ/tháng");
    expect(co.hocPhi!.gia).toEqual({ so: "880.000đ", donVi: "/tháng" });
    loader.gia = {};
    const an = trangKhoaDto.parse(await docTrangKhoa("sata3"));
    expect(an.thongSo.at(-1)!.giaTri).toBe("Liên hệ trung tâm");
    expect(an.hocPhi!.gia).toBeNull();
    const html = ve(HocPhi({ props: { nutChinh: { nhan: "A", href: "/lien-he?free-trial=true" }, nutPhu: { nhan: "B", href: "/lien-he" } }, data: { "khoa-hoc.trang": an } }));
    expect(html).toContain("Liên hệ trung tâm");
    expect(html).not.toMatch(/\d{1,3}(\.\d{3})+\s?đ/);
  });

  it("[PUB3-KH-02d] giá thẻ «Khoá học tiếp theo» cùng nguồn với trang riêng của khoá đó", async () => {
    const d = trangKhoaDto.parse(await docTrangKhoa("sata3"));
    expect(d.khac.find((k) => k.href === "/khoa-hoc/sata4")!.moTa).toContain("960.000đ/tháng");
  });
});

describe("[PUB3-KH-03] ảnh: mọi mã ∈ vi-tri-dung.ts và đúng nhóm «Khoá học» (không thêm vị trí mới)", () => {
  const anhTrong = (x: unknown, ra: string[] = []): string[] => {
    if (Array.isArray(x)) x.forEach((m) => anhTrong(m, ra));
    else if (x && typeof x === "object") {
      const o = x as Record<string, unknown>;
      if (o.loai === "thiet-ke" && typeof o.id === "string") ra.push(o.id);
      else Object.values(o).forEach((m) => anhTrong(m, ra));
    }
    return ra;
  };
  const ok = (id: string) => (VI_TRI_DUNG_ANH[id] ?? []).includes("Khoá học");

  it("[PUB3-KH-03a] props của hai trang cấu hình", () => {
    const ids = [...trangKhoaHoc.zones.main, ...trangChiTietKhoaHoc.zones.main, ...trangLapTrinhRobot.zones.main, ...trangLuyenThiOnline.zones.main].flatMap((m) => anhTrong(m.props));
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.filter((i) => !ok(i))).toEqual([]);
  });

  it("[PUB3-KH-03b] ảnh đến từ binding: danh sách + chín trang chi tiết", async () => {
    const ids = [...anhTrong(await docDanhSachKhoaHoc()), ...anhTrong(await docTrangLapTrinhRobot()), ...anhTrong(await docTrangLuyenThiOnline())];
    for (const s of TAT_CA) ids.push(...anhTrong(await docTrangKhoa(s)));
    expect(ids.length).toBeGreaterThan(30);
    expect([...new Set(ids)].filter((i) => !ok(i))).toEqual([]);
  });
});

describe("[PUB3-KH-04] trang: props là JSON thuần, DungTrang vẽ đủ, một h1, chữ không HTML", () => {
  it("[PUB3-KH-04a] props các khối không vi phạm lưới JSON", () => {
    for (const m of [...trangKhoaHoc.zones.main, ...trangChiTietKhoaHoc.zones.main, ...trangLapTrinhRobot.zones.main, ...trangLuyenThiOnline.zones.main]) expect(timLoiPropsJson(m.props), m.khoi.key).toBeNull();
  });

  it("[PUB3-KH-04b] /khoa-hoc: đúng MỘT h1, đủ khối, bộ lọc 7 radio ⇒ 7 chip, không chữ «undefined»", async () => {
    const html = ve(await DungTrang({ trang: trangKhoaHoc, nap: { "khoa-hoc.danh-sach": () => docDanhSachKhoaHoc() } }));
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html.match(/type="radio"/g)).toHaveLength(7);
    expect(html.match(/class="pub-kh-chip /g)).toHaveLength(7);
    expect(html).toContain("data-pub3=\"khoa-hoc\"");
    expect(html).not.toContain("undefined");
    expect(html).toContain("/lien-he?free-trial=true");
  });

  it("[PUB3-KH-04c] /khoa-hoc/[slug]: đúng MỘT h1, lộ trình có học phần mở sẵn đầu tiên, FAQ trùng nội dung", async () => {
    const d = await docTrangKhoa("sata1");
    const html = ve(await DungTrang({ trang: trangChiTietKhoaHoc, nap: { "khoa-hoc.trang": async () => d } }));
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html.match(/<details class="pub-kh-hp" open=""/g)).toHaveLength(1);
    for (const c of d!.hoiDap) expect(html).toContain(c.hoi.replace(/&/g, "&amp;"));
  });

  it("[PUB3-KH-04d] DanhMuc không cần JS: radio đầu tiên checked mặc định", async () => {
    const d = await docDanhSachKhoaHoc();
    const html = ve(DanhMuc({ props: { tieuDe: "T" }, data: { "khoa-hoc.danh-sach": d } }));
    expect(html.match(/checked=""/g)).toHaveLength(1);
  });
});

describe("[PUB3-KH-05] page.tsx: một lời gọi cờ, thân V2 + metadata + ISR giữ nguyên", () => {
  const doc = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
  it.each([
    ["app/(public)/khoa-hoc/page.tsx", "khoa-hoc", "TrangDanhSach", 60],
    ["app/(public)/khoa-hoc/[slug]/page.tsx", "khoa-hoc.chi-tiet", "TrangKhoa", 60],
    ["app/(public)/khoa-hoc/laptrinhrobot/page.tsx", "khoa-hoc.laptrinhrobot", "TrangLapTrinhRobot", 60],
    ["app/(public)/khoa-hoc/luyenthirobosim/page.tsx", "khoa-hoc.luyenthirobosim", "TrangLuyenThiOnline", 300],
  ])("[PUB3-KH-05a] %s", (p, khoa, v2, giay) => {
    const s = doc(p);
    expect(s.match(/daChuyenV3\(/g)).toHaveLength(1);
    expect(s).toContain(`daChuyenV3("${khoa}", danhSachRouteV3())`);
    expect(s).toContain(`<${v2}`);
    expect(s).toContain("alternates: { canonical");
    expect(s).toContain(`export const revalidate = ${giay};`);
    expect(s).not.toMatch(/force-dynamic|searchParams|cookies\(|headers\(/);
  });
});

describe("[PUB3-KH-06] hai trang nhóm: Lập trình Robot + SataWorld", () => {
  it("[PUB3-KH-06a] Lập trình Robot: năm cấp độ, giá THÁNG của từng khoá năm, học phí «từ …», quà từ nguồn V2", async () => {
    const d = trangKhoaDto.parse(await docTrangLapTrinhRobot());
    expect(d.banDo!.nam.map((n) => n.ma)).toEqual(["SATA3", "SATA4", "SATA5", "SATA6", "SATA7"]);
    expect(d.banDo!.nam[0]!.giaThang).toBe("880.000đ/tháng");
    expect(d.banDo!.nam[0]!.giaNam).toBe("Trọn năm 10.560.000đ");
    expect(d.hocPhi!.gia).toEqual({ so: "từ 880.000đ", donVi: "/tháng" });
    expect(d.hocPhi!.ghiChu).toContain("880.000đ – 1.200.000đ/tháng");
    expect(d.qua!.muc).toEqual([{ ten: "Quà một", giaTri: "100.000đ" }]);
    expect(d.hoiDap).toHaveLength(5);
    // Owner 22/12: gợi ý RoboSim online (trang nay chuyển hướng sang /khoa-online) thay bằng Sata8.
    expect(d.khac.map((k) => k.href)).toEqual(["/khoa-hoc/sata1", "/khoa-hoc/combo-sata1-sata2", "/khoa-hoc/sata8"]);
  });

  it("[PUB3-KH-06b] CỔNG ẨN HỌC PHÍ ở Lập trình Robot: không giá ⇒ «Liên hệ tư vấn» / «Liên hệ trung tâm», KHÔNG số tiền khoá offline", async () => {
    loader.gia = {};
    const d = trangKhoaDto.parse(await docTrangLapTrinhRobot());
    expect(d.thongSo.at(-1)!.giaTri).toBe("Liên hệ tư vấn");
    expect(d.hocPhi!.gia).toBeNull();
    expect(d.hocPhi!.ghiChu).not.toMatch(/\d{3}\.\d{3}đ/);
    for (const n of d.banDo!.nam) {
      expect(n.giaThang).toBe("Liên hệ trung tâm");
      expect(n.giaNam).toBe("");
    }
    expect(JSON.stringify(d.khac)).not.toMatch(/\d{1,3}(\.\d{3})+\s?đ/);
  });

  it("[PUB3-KH-06c] SataWorld: bảng R1/R2 đọc từ dữ liệu bảng (giá + giảm % tính từ giá gốc/giá bán), GIỮ giá khi ẩn học phí", async () => {
    loader.gia = {};
    const d = trangKhoaDto.parse(await docTrangLuyenThiOnline());
    expect(d.bang!.map((b) => b.nhan)).toEqual(["Bảng R1", "Bảng R2"]);
    for (const b of d.bang!) {
      expect(b.giaBan).toMatch(/\d\.\d{3}đ$/);
      expect(b.giamGia).toMatch(/^Giảm \d+%$/);
    }
    expect(d.thongSo.at(-1)!.giaTri).toMatch(/đ\/bảng$/);
    expect(d.hocPhi).toBeNull();
  });

  it("[PUB3-KH-06d] vẽ đủ: một h1, hai radio chọn bảng (R1 checked), ba chặng, dải kết quả; Lập trình Robot một h1 + bản đồ 5 cấp", async () => {
    const online = ve(await DungTrang({ trang: trangLuyenThiOnline, nap: { "khoa-hoc.trang": () => docTrangLuyenThiOnline() } }));
    expect(online.match(/<h1/g)).toHaveLength(1);
    expect(online.match(/type="radio"/g)).toHaveLength(2);
    expect(online.match(/checked=""/g)).toHaveLength(1);
    expect(online).toContain("180:00");
    expect(online).toContain("781/800");
    expect(online).not.toContain("undefined");
    const ltr = ve(await DungTrang({ trang: trangLapTrinhRobot, nap: { "khoa-hoc.trang": () => docTrangLapTrinhRobot() } }));
    expect(ltr.match(/<h1/g)).toHaveLength(1);
    expect(ltr.match(/class="pub-kh-bd-muc"/g)).toHaveLength(5);
    expect(ltr).not.toContain("undefined");
  });

  it("[PUB3-KH-06e] JSON-LD nhóm: FAQ + breadcrumb đúng V2; online có offers chỉ khi có giá", () => {
    const a = jsonLdLapTrinhRobot()["@graph"];
    expect(a.map((x) => x["@type"])).toEqual(["EducationalOrganization", "Course", "FAQPage", "BreadcrumbList"]);
    expect("offers" in a[1]!).toBe(false);
    const co = jsonLdLuyenThiOnline(490000)["@graph"][1] as Record<string, unknown>;
    const khong = jsonLdLuyenThiOnline(null)["@graph"][1] as Record<string, unknown>;
    expect(co.offers).toMatchObject({ price: "490000", priceCurrency: "VND" });
    expect("offers" in khong).toBe(false);
  });
});

describe("[PUB3-KH-07] Figma parity 03/12: dải chỉ số /khoa-hoc + bố cục «Con nhận được gì»", () => {
  it("[PUB3-KH-07a] /khoa-hoc: dải 4 chỉ số nằm ngay sau hero, trước danh mục; mỗi câu đều đang có trên hero V2 (không cam kết mới)", async () => {
    const khoa = trangKhoaHoc.zones.main.map((m) => m.khoi.key);
    expect(khoa.slice(0, 3)).toEqual(["pub.khoa-hoc.dau-danh-sach", "pub.khoa-hoc.chi-so", "pub.khoa-hoc.danh-muc"]);
    const html = ve(await DungTrang({ trang: trangKhoaHoc, nap: { "khoa-hoc.danh-sach": () => docDanhSachKhoaHoc() } }));
    expect(html.match(/class="pub-kh-chi-so-so"/g)).toHaveLength(4);
    const v2 = readFileSync(resolve(process.cwd(), "components/public/khoa-hoc/trang-danh-sach.tsx"), "utf8");
    // Chip V2: «Hoàn <b>100%</b>», «<b>≤12</b> học viên», «Trả góp <b>0%</b>», «Lab Robotics đầy đủ»
    for (const mau of ["Hoàn <b>100%</b>", "<b>≤12</b> học viên", "Trả góp <b>0%</b>", "Lab Robotics đầy đủ"]) expect(v2, mau).toContain(mau);
    for (const chu of ["Hoàn 100%", "≤ 12", "Trả góp 0%", "Lab Robotics"]) expect(html).toContain(chu);
  });

  it("[PUB3-KH-07b] «Con nhận được gì»: tiêu đề nằm NGOÀI danh sách (ngang trên), mô tả cỡ body-l; CSS không còn chia cột 5fr/7fr", async () => {
    const d = await docTrangKhoa("sata3");
    const html = ve(await DungTrang({ trang: trangChiTietKhoaHoc, nap: { "khoa-hoc.trang": async () => d } }));
    const kq = html.slice(html.indexOf('class="pub-khoi pub-kh-kq"'));
    expect(kq.indexOf("<h2")).toBeLessThan(kq.indexOf('class="pub-kh-kq-ds"'));
    expect(kq).toContain('<p class="pub-t-body-l">');
    const css = readFileSync(resolve(process.cwd(), "components/public/v3/sections/khoa-hoc/pub3-khoa-hoc.css"), "utf8");
    expect(css).not.toMatch(/\.pub-kh-kq \.pub-khoi-trong \{ display: grid/);
  });
});

describe("[PUB3-KH-08] khối riêng từng khoá (Figma SRD·02, 03/12) — chữ thiết kế không mang tiền; số/điều kiện/tên bài từ nguồn đã công bố", () => {
  const kieu = async (s: string) => {
    const d = await docTrangKhoa(s, BO_ROBOT.find((b) => b.id === "alpha")!.moHinh);
    return { truoc: d!.rieng.truoc.map((k) => k.kieu), sau: d!.rieng.sau.map((k) => k.kieu), d: d! };
  };

  it("[PUB3-KH-08a] đúng bộ khối + thứ tự theo frame Figma của từng khoá", async () => {
    expect((await kieu("sata1")).truoc).toEqual(["mua-thi"]);
    expect((await kieu("sata2")).truoc).toEqual(["buoc", "mua-thi"]);
    expect((await kieu("sata3")).truoc).toEqual(["buoc", "mo-hinh"]);
    expect(await kieu("sata4").then((x) => [x.truoc, x.sau])).toEqual([["buoc"], ["giai"]]);
    expect((await kieu("sata5")).truoc).toEqual(["luoi", "luoi"]);
    expect((await kieu("sata6")).truoc).toEqual(["buoc", "luoi", "con-so"]);
    expect((await kieu("sata7")).truoc).toEqual(["buoc", "luoi", "luoi"]);
    expect((await kieu("sata8")).truoc).toEqual(["dieu-kien", "mua-thi"]);
    expect((await kieu("combo-sata1-sata2")).truoc).toEqual(["mua-thi"]);
  });

  it("[PUB3-KH-08b] tệp chữ thiết kế KHÔNG chứa số tiền / giải (mọi số đi qua nguồn đã công bố)", () => {
    const src = readFileSync(resolve(process.cwd(), "lib/khoa-hoc/noi-dung-khoa-rieng.ts"), "utf8")
      .split("\n")
      .filter((l) => !l.trim().startsWith("//"))
      .join("\n");
    expect(src).not.toMatch(/\d[\d.,]*\s*(?:đ|triệu|vnđ)|\d\s*%/iu);
  });

  it("[PUB3-KH-08c] Sata4/Sata6: số giải + hỗ trợ lấy từ marketing-policy (đổi nguồn ⇒ đổi trang), không chép chữ Figma", async () => {
    const s4 = (await kieu("sata4")).d.rieng.sau[0]!;
    expect(s4.kieu === "giai" && s4.so).toBe("37,2 TRIỆU");
    expect(s4.kieu === "giai" && s4.ghiChu).toEqual(["Cam kết ba 3-7 triệu", "Cam kết năm 3 triệu"]);
    const s6 = (await kieu("sata6")).d.rieng.truoc[2]!;
    expect(s6.kieu === "con-so" && s6.muc.map((m) => m.tieuDe)).toEqual(["Cam kết ba 3-7 triệu", "Cam kết năm 3 triệu", "Sata Robo Championship"]);
    expect(s6.kieu === "con-so" && s6.muc.map((m) => m.so)).toEqual(["3–7 triệu", "3 triệu", "37,2 triệu"]);
  });

  it("[PUB3-KH-08j] Sata1 hero «Phòng thi»: số phút đọc từ bài «Thi thử N phút» của giáo trình, hero không ảnh; khoá khác giữ hero ảnh", async () => {
    const s1 = (await kieu("sata1")).d;
    expect(s1.phongThi?.phut).toBe("180");
    expect(s1.anhHero).toBeNull();
    for (const k of ["sata2", "sata3", "sata8", "combo-sata1-sata2"]) {
      const d = (await kieu(k)).d;
      expect(d.phongThi, k).toBeNull();
      expect(d.anhHero, k).not.toBeNull();
    }
    const html = ve(await DungTrang({ trang: trangChiTietKhoaHoc, nap: { "khoa-hoc.trang": async () => s1 } }));
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(html).toContain("pub-kh-hero--phong-thi");
    expect(html).toMatch(/<p class="pub-kh-dong-ho-so"><span aria-hidden="true">180<span class="pub-kh-dong-ho-cham">:<\/span>00<\/span><span class="pub-kh-an">180<\/span><\/p>/);
    // Dải thông số nối liền nền tối của hero (lớp `--toi` theo phongThi).
    expect(html).toContain('<section class="pub-khoi pub-kh-tso pub-kh-tso--toi">');
    const s2 = ve(await DungTrang({ trang: trangChiTietKhoaHoc, nap: { "khoa-hoc.trang": async () => (await kieu("sata2")).d } }));
    expect(s2).not.toMatch(/pub-kh-tso--toi|pub-kh-hero--phong-thi/);
  });

  it("[PUB3-KH-08i] dữ liệu admin xấu (giải rỗng, phần thưởng quá dài, tiêu đề cam kết mất số) ⇒ chỉ BỎ khối đó, trang vẫn dựng", async () => {
    const mp = await import("@/lib/marketing-policy");
    const giai = vi.mocked(mp.getInternalAwards);
    const camKet = vi.mocked(mp.getCommitments);
    giai.mockResolvedValueOnce({ totalValue: "37.200.000đ", perYear: 12, perEvent: "3.100.000đ", prizes: [] } as never);
    const s4 = await docTrangKhoa("sata4");
    expect(s4).not.toBeNull();
    expect(s4!.rieng.sau.map((k) => k.kieu)).toEqual([]);
    expect(s4!.rieng.truoc.map((k) => k.kieu)).toContain("buoc");
    giai.mockResolvedValueOnce({ totalValue: "37.200.000đ", perYear: 12, perEvent: "3.100.000đ", prizes: [{ rank: 1, icon: "", name: "Nhất", reward: "x".repeat(400) }] } as never);
    expect((await docTrangKhoa("sata4"))!.rieng.sau).toEqual([]);
    camKet.mockResolvedValueOnce([
      { id: 3, icon: "Plane", title: "Giải thưởng du lịch cho học viên đạt giải cao nhất trong năm", description: "Mô tả." },
      { id: 5, icon: "Award", title: "Hỗ trợ lệ phí thi 3 triệu", description: "y".repeat(400) },
    ] as never);
    const s6 = await docTrangKhoa("sata6");
    expect(s6).not.toBeNull();
    expect(s6!.rieng.truoc.map((k) => k.kieu)).not.toContain("con-so");
  });

  it("[PUB3-KH-08h] Sata8: ba điều kiện hoàn tiền khớp đúng câu nguồn NOI_DUNG_KHOA.sata8 (sửa nguồn mà quên khối ⇒ đỏ)", async () => {
    const nguon = NOI_DUNG_KHOA.sata8!.hocPhan[0]!;
    const k = (await kieu("sata8")).d.rieng.truoc.find((x) => x.kieu === "dieu-kien");
    expect(k?.kieu).toBe("dieu-kien");
    const muc = k?.kieu === "dieu-kien" ? k.muc.map((m) => m.ten.toLowerCase()) : [];
    expect(muc).toHaveLength(3);
    for (const m of muc) expect(nguon.ketQua.toLowerCase()).toContain(m);
    expect(nguon.ketQua).toMatch(/hoàn 100% học phí gói/);
    expect(k?.kieu === "dieu-kien" && k.tieuDe).toBe("ĐIỀU KIỆN HOÀN 100% HỌC PHÍ*");
    expect(k?.kieu === "dieu-kien" && k.moTa).toContain("hoàn 100% học phí gói");
    expect(nguon.ma).toBe("5 buổi");
    // Ghi chú «*» = điều kiện ĐĂNG KÝ gói, đúng câu tóm tắt nguồn.
    expect(k?.kieu === "dieu-kien" && k.ghiChu).toContain(nguon.tomTat.replace(/^Điều kiện: /, "").replace(/\.$/, ""));
  });

  it("[PUB3-KH-08d] mùa thi: chặng đang luyện đúng khoá; Sata3 mô hình chỉ dùng ảnh trong thư viện đã duyệt của Sata3", async () => {
    const chang = async (s: string) => {
      const k = (await kieu(s)).d.rieng.truoc.find((x) => x.kieu === "mua-thi");
      return k?.kieu === "mua-thi" ? k.chang.map((c) => c.trangThai) : null;
    };
    expect(await chang("sata1")).toEqual(["dang-luyen", "sau", "sau"]);
    expect(await chang("sata2")).toEqual(["truoc", "dang-luyen", "sau"]);
    expect(await chang("combo-sata1-sata2")).toEqual(["dang-luyen", "dang-luyen", "sau"]);
    const mh = (await kieu("sata3")).d.rieng.truoc[1]!;
    const ids = mh.kieu === "mo-hinh" ? mh.muc.map((m) => (m.anh.loai === "thiet-ke" ? m.anh.id : "")) : [];
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.every((i) => NOI_DUNG_KHOA.sata3!.thuVien.includes(i))).toBe(true);
  });

  it("[PUB3-KH-08e] Sata5/7: dự án lấy từ học phần 1 của giáo trình; kỹ năng chỉ đứng riêng ở Sata3", async () => {
    const s5 = (await kieu("sata5")).d;
    const p = s5.rieng.truoc[0]!;
    expect(p.kieu === "luoi" && p.muc).toContain("MÁY ĐẬP BÓNG CƠ");
    expect(s5.kyNang).toEqual([]);
    expect((await kieu("sata3")).d.kyNang.length).toBe(8);
    expect((await kieu("sata1")).d.kyNang).toEqual([]);
  });

  it("[PUB3-KH-08f] render sata4: thứ tự khối, tiêu đề biến thể, bỏ «HÌNH ẢNH TỪ LỚP HỌC», một h1", async () => {
    const d = await docTrangKhoa("sata4");
    const html = ve(await DungTrang({ trang: trangChiTietKhoaHoc, nap: { "khoa-hoc.trang": async () => d } }));
    const vt = ["TỪ MÔ PHỎNG RA SA BÀN", "CON SẴN SÀNG RA SÂN", "THI ĐẤU MỖI THÁNG", "LỘ TRÌNH", "CÂU HỎI VỀ SATA4"].map((t) => html.indexOf(t));
    expect(vt.every((i) => i > 0)).toBe(true);
    expect([...vt].sort((a, b) => a - b)).toEqual(vt);
    expect(html).not.toContain("HÌNH ẢNH TỪ LỚP HỌC");
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).not.toContain("undefined");
  });

  it("[PUB3-KH-08g] CTA cuối trang theo khoá: mùa thi (Sata1/2/8/Combo) · hợp cấp (Sata4–7) · Sata3 giữ khối học thử", async () => {
    const cuoi = async (slug: string) => {
      const d = (await docTrangKhoa(slug))!;
      const html = ve(await DungTrang({ trang: trangChiTietKhoaHoc, nap: { "khoa-hoc.trang": async () => d } }));
      return { d, html, sau: html.slice(html.lastIndexOf("<section")) };
    };
    for (const s of ["sata1", "sata2", "sata8", "combo-sata1-sata2"]) {
      const { d, sau } = await cuoi(s);
      expect(d.cuoiTrang?.nen, s).toBe("toi");
      expect(sau, s).toContain("ĐĂNG KÝ TRƯỚC MÙA THI");
    }
    for (const s of ["sata4", "sata5", "sata6", "sata7"]) {
      const { d, html, sau } = await cuoi(s);
      expect(d.cuoiTrang?.nen, s).toBe("gon");
      expect(sau, s).toContain("CON HỢP CẤP NÀO?");
      expect(html, s).not.toContain("CHO CON THỬ MỘT BUỔI");
    }
    const s1 = await cuoi("sata1");
    expect(s1.sau).toContain('href="/lien-he?free-trial=true"');
    expect(s1.sau).toContain("Đăng ký học thử 1-1");
    expect(s1.sau).toMatch(/pub-nut--anh[^>]*>[\s\S]*?Nhận tư vấn/);
    const s3 = await cuoi("sata3");
    expect(s3.d.cuoiTrang).toBeNull();
    expect(s3.sau).toContain("CHO CON THỬ MỘT BUỔI NHÉ!");
    expect(s3.html).not.toMatch(/ĐĂNG KÝ TRƯỚC MÙA THI|CON HỢP CẤP NÀO\?/);
  });

  it("[PUB3-KH-08k] Sata5–7: số trong tiêu đề = độ dài danh sách thật (không viết cứng «8»/«BỐN»)", async () => {
    const { d: d5 } = await kieu("sata5");
    const [pf, td] = d5.rieng.truoc;
    expect(pf?.kieu === "luoi" && pf.moTa).toContain(`hoàn thành ${d5.loTrinh?.hocPhan.length} học phần`);
    expect(td?.kieu === "luoi" && td.nhan).toBe(`${td?.kieu === "luoi" ? td.muc.length : -1} kỹ năng cốt lõi`);
    const { d: d6 } = await kieu("sata6");
    const kn6 = d6.rieng.truoc[1];
    expect(kn6?.kieu === "luoi" && kn6.tieuDe).toBe(`${kn6?.kieu === "luoi" ? kn6.muc.length : -1} KỸ NĂNG THI ĐẤU CẤP CAO`);
    const { d: d7 } = await kieu("sata7");
    const [cap, du, ai] = d7.rieng.truoc;
    const soHp = cap?.kieu === "buoc" ? cap.buoc.length : -1;
    expect(cap?.kieu === "buoc" && cap.tieuDe).toBe(`${({ 2: "HAI", 3: "BA", 4: "BỐN" } as Record<number, string>)[soHp]} HỌC PHẦN, MỘT CAPSTONE`);
    expect(cap?.kieu === "buoc" && cap.moTa).toContain(`Đến học phần ${soHp},`);
    expect(du?.kieu === "luoi" && du.tieuDe).toBe(`${du?.kieu === "luoi" ? du.muc.length : -1} DỰ ÁN ĐẦU TIÊN`);
    expect(ai?.kieu === "luoi" && ai.moTa).toMatch(new RegExp(`^${ai?.kieu === "luoi" ? ai.muc.length : -1} kỹ năng cốt lõi`));
  });
});

describe("[PUB3-KH-07c] dải chỉ số /khoa-hoc: cỡ số theo Figma 246:111155 (Public DS v2/h1 40/44; điện thoại h1-m)", () => {
  it("CSS dùng token h1 cho máy tính và h1-m dưới 640px", () => {
    const css = readFileSync(resolve(process.cwd(), "components/public/v3/sections/khoa-hoc/pub3-khoa-hoc.css"), "utf8");
    expect(css).toMatch(/\.pub-kh-chi-so-so \{[^}]*font-size: var\(--pub-type-h1-size\); line-height: var\(--pub-type-h1-line\)/);
    const dt = css.slice(css.indexOf("@media (max-width: 639.98px)"));
    expect(dt).toMatch(/\.pub-kh-chi-so-so \{ font-size: var\(--pub-type-h1-m-size\)/);
  });
});

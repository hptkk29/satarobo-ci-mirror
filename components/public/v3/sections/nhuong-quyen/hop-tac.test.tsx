// PS-v3 B1/HỢP-TÁC — `/nhuong-quyen` + `/nha-dau-tu`: nội dung từ Admin (SitePageContent) qua binding, trạng thái rỗng trung tính (KHÔNG chữ giả Figma), khối vẽ ra, ảnh, cờ + noindex.
// Dữ liệu trong test là GIẢ, ghi rõ «TEST».
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockDb = vi.hoisted(() => ({ sitePageContent: { findMany: vi.fn() } }));
vi.mock("@/lib/db", () => ({ db: mockDb }));

import { VI_TRI_DUNG_ANH } from "@/lib/pub-anh/vi-tri-dung";
import { docNhaDauTu, docNhuongQuyen } from "@/lib/public-site/bindings/hop-tac";
import { timLoiPropsJson } from "@/lib/public-site/kieu";
import { kiemNoiDungJson, laTrangNoiDungJson, khoaMucCuaTrang } from "@/lib/public-site/noi-dung-trang";
import { trangNhaDauTu } from "../../trang/nha-dau-tu";
import { trangNhuongQuyen } from "../../trang/nhuong-quyen";
import { ChiSo } from "../nha-dau-tu/chi-so";
import { HoSoCoSo } from "../nha-dau-tu/ho-so-co-so";
import { Hero as HeroNdt } from "../nha-dau-tu/hero";
import { TraoDoi } from "../nha-dau-tu/trao-doi";
import { CoHoi } from "./co-hoi";
import { DangKy } from "./dang-ky";
import { Hero } from "./hero";
import { HoTro } from "./ho-tro";
import { HoiDapNq } from "./hoi-dap";
import { LoTrinh } from "./lo-trinh";
import { MoHinh } from "./mo-hinh";
import { Phi } from "./phi";
import { QuanTri } from "./quan-tri";
import { SoLieuTinh } from "./so-lieu-tinh";
import { ThongKe } from "./thong-ke";

const ve = (el: React.ReactElement) => renderToStaticMarkup(el);
const doc = (f: string) => readFileSync(resolve(process.cwd(), f), "utf8");
const ANH = { loai: "thiet-ke", id: "9befff8c7810fdf04d94f687c7c23e67" } as const;

const NQ = {
  hero: { nhan: "NHAN TEST", tieuDe: "TIEU DE TEST NQ", moTa: "Mo ta test", nutChinh: { nhan: "Nut chinh TEST", href: "#dang-ky" }, nutPhu: { nhan: "Nut phu TEST", href: "#phi" } },
  "thong-ke": { muc: [{ giaTri: "SO-A TEST", nhan: "Nhan A" }, { giaTri: "SO-B TEST", nhan: "Nhan B" }], ghiChu: "Ghi chu thong ke TEST" },
  "co-hoi": { tieuDe: "CO HOI TEST", muc: [{ tieuDe: "Ly do 1", moTa: "Mo ta 1", nguon: "Nguon TEST" }, { tieuDe: "Ly do 2", moTa: "Mo ta 2" }] },
  phi: {
    tieuDe: "PHI TEST",
    goi: [{ ten: "Goi X" }, { ten: "Goi Y", nhan: "Pho bien" }],
    dong: [{ nhan: "Dong 1", giaTri: ["A1", "B1"] }, { nhan: "Dong 2", giaTri: ["A2", "B2"] }],
    luuY: "Luu y TEST",
  },
  "so-lieu-tinh": { tieuDe: "TINH TEST", cot: ["Tinh", "So"], dong: [["Tinh A", "1"], ["Tinh B", "2"]], nguon: "Nguon tinh TEST" },
  "lo-trinh": { tieuDe: "LO TRINH TEST", buoc: [{ tieuDe: "Buoc 1" }, { tieuDe: "Buoc 2", moTa: "Chi tiet" }] },
  "mo-hinh": { tieuDe: "MO HINH TEST", muc: [1, 2, 3, 4, 5].map((i) => ({ tieuDe: `Canh ${i}`, moTa: `Mo ta canh ${i}` })), ghiChu: "Anh phoi canh TEST" },
  "ho-tro": { tieuDe: "HO TRO TEST", muc: [{ tieuDe: "Viec 1", moTa: "Chi tiet viec" }, { tieuDe: "Viec 2" }] },
  "quan-tri": { tieuDe: "QUAN TRI TEST", muc: [{ tieuDe: "Module 1" }, { tieuDe: "Module 2", moTa: "Chi tiet module" }] },
  "hoi-dap": { tieuDe: "HOI DAP TEST", muc: [{ hoi: "Cau 1?", dap: "Dap 1" }, { hoi: "Cau 2?", dap: "Dap 2" }] },
  "dang-ky": { tieuDe: "DANG KY TEST", moTa: "Mo ta dang ky", thanhCongTieuDe: "Xong TEST" },
};
const NDT = {
  hero: { tieuDe: "TIEU DE TEST NDT", moTa: "Mo ta NDT" },
  "ho-so-co-so": { tieuDe: "HO SO TEST", dong: [{ nhan: "Phap nhan", giaTri: "CONG TY TEST" }], lienKet: { nhan: "Xem them", href: "/khoa-hoc" } },
  "chi-so": {
    tieuDe: "CHI SO TEST",
    canhBao: { tieuDe: "Canh bao TEST", moTa: "Chi cong bo so da xac minh" },
    dong: [
      { chiSo: "Chi so 1", giaTri: "10", nguon: "Nguon 1", trangThai: "da-xac-minh" },
      { chiSo: "Chi so 2", trangThai: "dang-xac-minh" },
      { chiSo: "Chi so 3", trangThai: "chua-cong-bo" },
      { chiSo: "Chi so 4", trangThai: "chua-cong-bo" },
      { chiSo: "Chi so 5", trangThai: "chua-cong-bo" },
    ],
  },
  "trao-doi": { tieuDe: "TRAO DOI TEST", moTa: "Moi lien he", nutChinh: { nhan: "Nut A", href: "mailto:test@example.test" }, nutPhu: { nhan: "Nut B", href: "tel:0900000000" } },
};
const RONG_NQ = Object.fromEntries(khoaMucCuaTrang("nhuong-quyen").map((k) => [k, null]));
const RONG_NDT = Object.fromEntries(khoaMucCuaTrang("nha-dau-tu").map((k) => [k, null]));
const hang = (pageKey: string, contentKey: string, v: unknown) => ({ pageKey, contentKey, contentValue: typeof v === "string" ? v : JSON.stringify(v) });
const doiTuongDong = (pageKey: string, o: Record<string, unknown>) => Object.entries(o).map(([k, v]) => hang(pageKey, k, v));

beforeEach(() => {
  mockDb.sitePageContent.findMany.mockReset();
});
afterEach(() => vi.unstubAllEnvs());

describe("[PUB3-HT-01] binding đọc SitePageContent", () => {
  it("[PUB3-HT-01a] đủ mục hợp lệ ⇒ trả đủ; chỉ hỏi đúng pageKey; mục thiếu ⇒ null", async () => {
    mockDb.sitePageContent.findMany.mockResolvedValue(doiTuongDong("nhuong-quyen", { hero: NQ.hero, phi: NQ.phi }));
    const d = await docNhuongQuyen();
    expect(mockDb.sitePageContent.findMany.mock.calls[0]![0]).toMatchObject({ where: { pageKey: "nhuong-quyen" } });
    expect(d.hero).toMatchObject({ tieuDe: "TIEU DE TEST NQ" });
    expect(d.phi).toBeTruthy();
    expect(d["co-hoi"]).toBeNull();
    expect(Object.keys(d).sort()).toEqual(khoaMucCuaTrang("nhuong-quyen").sort());
  });

  it("[PUB3-HT-01b] JSON hỏng / sai schema / khoá lạ trong DB ⇒ mục đó null (ẩn), mục tốt còn lại vẫn có; KHÔNG ném, KHÔNG chữ dự phòng", async () => {
    mockDb.sitePageContent.findMany.mockResolvedValue([
      hang("nhuong-quyen", "hero", "{hỏng"),
      hang("nhuong-quyen", "phi", { tieuDe: "P", goi: [{ ten: "A" }], dong: [{ nhan: "x", giaTri: ["1", "2"] }] }), // sai: số giá trị ≠ số gói
      hang("nhuong-quyen", "lo-trinh", NQ["lo-trinh"]),
      hang("nhuong-quyen", "khoa-la", { a: 1 }),
      hang("nhuong-quyen", "co-hoi", "   "),
    ]);
    const d = await docNhuongQuyen();
    expect(d.hero).toBeNull();
    expect(d.phi).toBeNull();
    expect(d["co-hoi"]).toBeNull();
    expect(d["lo-trinh"]).toBeTruthy();
    expect(d).not.toHaveProperty("khoa-la");
  });

  it("[PUB3-HT-01c] LỖI DB ⇒ binding NÉM (ISR giữ trang cũ; không cache «rỗng» vì lỗi tạm) — cả hai trang", async () => {
    mockDb.sitePageContent.findMany.mockRejectedValue(new Error("db down"));
    await expect(docNhuongQuyen()).rejects.toThrow("db down");
    await expect(docNhaDauTu()).rejects.toThrow("db down");
  });

  it("[PUB3-HT-01d] kiemNoiDungJson: chỉ hai trang hợp tác; trang khác ⇒ từ chối; liên kết nguy hiểm bị chặn", () => {
    expect(laTrangNoiDungJson("nhuong-quyen")).toBe(true);
    expect(laTrangNoiDungJson("tuyen-dung")).toBe(false);
    expect(laTrangNoiDungJson("__proto__")).toBe(false);
    expect(kiemNoiDungJson("tuyen-dung", "hero", "{}").ok).toBe(false);
    expect(kiemNoiDungJson("nhuong-quyen", "constructor", "{}").ok).toBe(false);
    expect(kiemNoiDungJson("nhuong-quyen", "hero", JSON.stringify({ tieuDe: "x", nutChinh: { nhan: "a", href: "data:text/html,x" } })).ok).toBe(false);
    expect(kiemNoiDungJson("nhuong-quyen", "hero", JSON.stringify(NQ.hero)).ok).toBe(true);
  });
});

describe("[PUB3-HT-02] TRẠNG THÁI RỖNG trung tính — không chữ giả của Figma", () => {
  const FIGMA_GIA = ["100 triệu", "15.447.900", "Từ 2015", "GÓI KHỞI ĐẦU", "BA GÓI NHƯỢNG QUYỀN", "TP. Hồ Chí Minh", "CƠ HỘI ĐẦU TƯ", "SATA ROBO NGUYỄN HỮU THỌ", "Sở Tài chính", "0402301783", "Doanh thu thực thu"];

  it("[PUB3-HT-02a] nhượng quyền chưa có nội dung: chỉ khối đầu hiện «Nhượng quyền» + «Nội dung đang được cập nhật.»; MỌI khối khác ra rỗng; một h1; không chữ Figma", () => {
    const data = { "nhuong-quyen": RONG_NQ };
    const html = [
      ve(<Hero props={{ tenTrang: "Nhượng quyền", anh: ANH, anhAlt: "Linh vật" }} data={data} />),
      ve(<ThongKe props={{}} data={data} />),
      ve(<CoHoi props={{}} data={data} />),
      ve(<Phi props={{ nhanCotDau: "Gói" }} data={data} />),
      ve(<SoLieuTinh props={{}} data={data} />),
      ve(<LoTrinh props={{}} data={data} />),
      ve(<MoHinh props={{}} data={data} />),
      ve(<HoTro props={{}} data={data} />),
      ve(<QuanTri props={{}} data={data} />),
      ve(<HoiDapNq props={{}} data={data} />),
    ].join("");
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toContain("Nhượng quyền");
    expect(html).toContain("Nội dung đang được cập nhật.");
    expect(html.match(/<h2[ >]/g)).toBeNull();
    for (const g of FIGMA_GIA) expect(html, g).not.toContain(g);
  });

  it("[PUB3-HT-02b] nhà đầu tư chưa có nội dung: tương tự; hồ sơ, chỉ số, trao đổi ra rỗng", () => {
    const data = { "nha-dau-tu": RONG_NDT };
    const html = [
      ve(<HeroNdt props={{ tenTrang: "Nhà đầu tư", anh: ANH, anhAlt: "Linh vật" }} data={data} />),
      ve(<HoSoCoSo props={{}} data={data} />),
      ve(<ChiSo props={{}} data={data} />),
      ve(<TraoDoi props={{}} data={data} />),
    ].join("");
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toContain("Nội dung đang được cập nhật.");
    expect(html.match(/<h2[ >]/g)).toBeNull();
    for (const g of FIGMA_GIA) expect(html, g).not.toContain(g);
  });

  it("[PUB3-HT-02c] có MỘT mục (vd chỉ bảng phí) ⇒ KHÔNG hiện «đang cập nhật» (trang đã có nội dung), mục đó vẽ ra", () => {
    const data = { "nhuong-quyen": { ...RONG_NQ, phi: NQ.phi } };
    expect(ve(<Hero props={{ tenTrang: "Nhượng quyền", anh: ANH, anhAlt: "x" }} data={data} />)).not.toContain("đang được cập nhật");
    expect(ve(<Phi props={{ nhanCotDau: "Gói" }} data={data} />)).toContain("PHI TEST");
  });
});

describe("[PUB3-HT-03] khối nhượng quyền vẽ nội dung Admin", () => {
  const data = { "nhuong-quyen": NQ };

  it("[PUB3-HT-03a] hero: chữ + hai nút (liên kết do Admin nhập) + ảnh; một h1", () => {
    const h = ve(<Hero props={{ tenTrang: "Nhượng quyền", anh: ANH, anhAlt: "Linh vật Sata Robo" }} data={data} />);
    expect(h.match(/<h1[ >]/g)).toHaveLength(1);
    expect(h).toContain("TIEU DE TEST NQ");
    expect(h).toContain('href="#dang-ky"');
    expect(h).toContain('href="#phi"');
    expect(h).toContain('alt="Linh vật Sata Robo"');
  });

  it("[PUB3-HT-03b] bảng phí: đúng số cột/dòng, th scope, vùng cuộn có thể focus, ghi chú; KHÔNG máy tính phí / KHÔNG số tự tính", () => {
    const h = ve(<Phi props={{ nhanCotDau: "Gói" }} data={data} />);
    expect(h).toContain('id="phi"');
    expect(h.match(/<th scope="col"/g)).toHaveLength(1 + NQ.phi.goi.length);
    expect(h.match(/<tr>/g)).toHaveLength(1 + NQ.phi.dong.length);
    expect(h).toContain("Pho bien");
    expect(h).toContain("Luu y TEST");
    expect(h).toContain('tabindex="0"');
    expect(h).not.toMatch(/<input|<form|tính tổng|Tổng phí/i);
  });

  it("[PUB3-HT-03c] số liệu tỉnh, lộ trình, cơ hội, thống kê: có chữ Admin nhập + nguồn", () => {
    expect(ve(<SoLieuTinh props={{}} data={data} />)).toMatch(/Tinh A[\s\S]*Nguồn: Nguon tinh TEST/);
    expect(ve(<LoTrinh props={{}} data={data} />).match(/<li/g)).toHaveLength(2);
    expect(ve(<CoHoi props={{}} data={data} />)).toContain("Nguồn: Nguon TEST");
    expect(ve(<ThongKe props={{}} data={data} />)).toContain("SO-A TEST");
  });

  it("[PUB3-HT-03e] mô hình: 5 ảnh phối cảnh có tệp thật + alt, chữ đúng thứ tự, ghi chú hiện; thiếu/thừa ảnh ⇒ schema từ chối", () => {
    const h = ve(<MoHinh props={{}} data={data} />);
    expect(h.match(/<figure/g)).toHaveLength(5);
    expect(h.match(/alt="Phối cảnh [^"]+"/g)).toHaveLength(5);
    const tep = [...doc("components/public/v3/sections/nhuong-quyen/mo-hinh/index.tsx").matchAll(/tep: "([a-z-]+)"/g)].map((x) => x[1]);
    expect(tep).toHaveLength(5);
    for (const t of tep) expect(existsSync(resolve(process.cwd(), `public/images/nhuong-quyen/${t}.webp`)), t).toBe(true);
    expect(h).toMatch(/Canh 1[\s\S]*Canh 5[\s\S]*Anh phoi canh TEST/);
    expect(kiemNoiDungJson("nhuong-quyen", "mo-hinh", JSON.stringify(NQ["mo-hinh"])).ok).toBe(true);
    expect(kiemNoiDungJson("nhuong-quyen", "mo-hinh", JSON.stringify({ ...NQ["mo-hinh"], muc: NQ["mo-hinh"].muc.slice(0, 4) })).ok).toBe(false);
  });

  it("[PUB3-HT-03f] hỗ trợ, quản trị, hỏi đáp vẽ chữ Admin; ô giá mang tên gói (nhãn cột trên điện thoại)", () => {
    expect(ve(<HoTro props={{}} data={data} />)).toMatch(/HO TRO TEST[\s\S]*Viec 1[\s\S]*Chi tiet viec[\s\S]*Viec 2/);
    expect(ve(<QuanTri props={{}} data={data} />)).toMatch(/Module 1[\s\S]*Chi tiet module/);
    const hd = ve(<HoiDapNq props={{}} data={data} />);
    expect(hd.match(/<details/g)).toHaveLength(2);
    expect(hd).toContain("Dap 2");
    expect(ve(<Phi props={{ nhanCotDau: "Gói" }} data={data} />)).toMatch(/data-goi="Goi X">A1[\s\S]*data-goi="Goi Y">B1/);
  });

  it("[PUB3-HT-03d] khối đăng ký: id dang-ky, có form; chữ giới thiệu từ Admin, thiếu ⇒ tiêu đề trung tính của props", () => {
    const c = ve(<DangKy props={{ tieuDeMacDinh: "Để lại thông tin" }} data={data} />);
    expect(c).toContain('id="dang-ky"');
    expect(c).toContain("DANG KY TEST");
    expect(c).toContain("<form");
    const r = ve(<DangKy props={{ tieuDeMacDinh: "Để lại thông tin" }} data={{ "nhuong-quyen": RONG_NQ }} />);
    expect(r).toContain("Để lại thông tin");
    expect(r).not.toContain("TEST");
  });
});

describe("[PUB3-HT-04] khối nhà đầu tư vẽ nội dung Admin", () => {
  const data = { "nha-dau-tu": NDT };

  it("[PUB3-HT-04a] bảng chỉ số: trạng thái bằng CHỮ (không chỉ màu), «Chưa công bố» khi không có giá trị, «—» khi không có nguồn; cảnh báo hiện; dòng thứ 4+ ẩn tới khi mở bảng (checkbox + nhãn khớp id + CSS)", () => {
    const h = ve(<ChiSo props={{}} data={data} />);
    for (const t of ["Đã xác minh", "Đang xác minh", "Chưa công bố"]) expect(h, t).toContain(t);
    expect(h).toContain("Canh bao TEST");
    expect(h.match(/pub-ndt-dong--an/g)).toHaveLength(2); // 5 dòng, hiện sẵn 3
    expect(h).toContain("Còn 2 chỉ số");
    expect(h).toContain('id="pub-ndt-mo-bang"');
    expect(h).toContain('for="pub-ndt-mo-bang"');
    expect(doc("components/public/v3/sections/nha-dau-tu/pub3-nha-dau-tu.css")).toContain("#pub-ndt-mo-bang:checked");
    expect(h).toMatch(/Chua|Chưa công bố<\/td>/);
    expect(h).toContain("—");
  });

  it("[PUB3-HT-04b] ít dòng hơn mức hiện sẵn ⇒ KHÔNG có nút «Mở bảng đầy đủ»; hồ sơ cơ sở + trao đổi vẽ chữ Admin; liên kết là liên kết thật", () => {
    const it2 = { "nha-dau-tu": { ...NDT, "chi-so": { ...NDT["chi-so"], dong: NDT["chi-so"].dong.slice(0, 2) } } };
    expect(ve(<ChiSo props={{}} data={it2} />)).not.toContain("Mở bảng đầy đủ");
    expect(ve(<HoSoCoSo props={{}} data={data} />)).toMatch(/Phap nhan[\s\S]*CONG TY TEST/);
    const t = ve(<TraoDoi props={{}} data={data} />);
    expect(t).toContain('href="mailto:test@example.test"');
    expect(t).toContain('href="tel:0900000000"');
  });

  it("[PUB3-HT-04c] data sai hình dạng ⇒ khối ném (không vẽ dữ liệu lạ)", () => {
    expect(() => ve(<HoSoCoSo props={{}} data={{ "nha-dau-tu": { "ho-so-co-so": { lung: 1 } } }} />)).toThrow();
  });
});

describe("[PUB3-HT-05] ảnh + cờ + noindex + ranh giới", () => {
  const anhTrong = (x: unknown, ra: string[] = []): string[] => {
    if (Array.isArray(x)) x.forEach((v) => anhTrong(v, ra));
    else if (x && typeof x === "object") {
      const o = x as Record<string, unknown>;
      if (o.loai === "thiet-ke" && typeof o.id === "string") ra.push(o.id);
      else Object.values(o).forEach((v) => anhTrong(v, ra));
    }
    return ra;
  };

  it("[PUB3-HT-05a] ảnh của hai trang: robot/thiết bị đã ghi cho đúng nhóm («Nhượng quyền» / «Nhà đầu tư») và KHÔNG phải ảnh có trẻ em đã biết (13da897…, c677879…, ảnh lớp học)", () => {
    const nq = trangNhuongQuyen.zones.main.flatMap((m) => anhTrong(m.props));
    const ndt = trangNhaDauTu.zones.main.flatMap((m) => anhTrong(m.props));
    expect(nq.length).toBeGreaterThanOrEqual(1);
    expect(ndt.length).toBeGreaterThanOrEqual(1);
    for (const id of nq) expect(VI_TRI_DUNG_ANH[id], id).toContain("Nhượng quyền");
    for (const id of ndt) expect(VI_TRI_DUNG_ANH[id], id).toContain("Nhà đầu tư");
    const CO_TRE_EM = ["13da897c33250d37f7f5ee9047ef2b1b", "c677879211312a5ef81bc9af29c69e92", "85fbe2407f3b02e50e40d7e94d1c1bb3", "115b2c0af08632a373b177181586bc33", "029a284702854cdb0fb142cbce5bc3fb", "8fc7aaf0088b11dee2ad657e3688f291"];
    for (const id of [...nq, ...ndt]) expect(CO_TRE_EM, id).not.toContain(id);
  });

  it("[PUB3-HT-05b] props là JSON thuần; khoá trang đúng; trang KHÔNG nhúng chữ nội dung nào ngoài chữ giao diện trung tính", () => {
    for (const t of [trangNhuongQuyen, trangNhaDauTu]) for (const m of t.zones.main) expect(timLoiPropsJson(m.props)).toBeNull();
    expect(trangNhuongQuyen.key).toBe("nhuong-quyen");
    expect(trangNhaDauTu.key).toBe("nha-dau-tu");
    const nguon = doc("components/public/v3/trang/nhuong-quyen.ts") + doc("components/public/v3/trang/nha-dau-tu.ts");
    expect(nguon).not.toMatch(/\d{2,3}\s?triệu|15\.447|Từ 2015|34 tỉnh|Sở Tài chính|0402301783/);
  });

  it.each([
    ["nhuong-quyen", "app/(public)/nhuong-quyen/page.tsx"],
    ["nha-dau-tu", "app/(public)/nha-dau-tu/page.tsx"],
  ])("[PUB3-HT-05c] %s: page.tsx gọi cờ ĐÚNG MỘT lần, cờ tắt ⇒ notFound, ISR (revalidate số), noindex, không force-dynamic/searchParams/cookies", (khoa, f) => {
    const p = doc(f);
    expect(p.match(/daChuyenV3\(/g)).toHaveLength(1);
    expect(p).toContain(`if (!daChuyenV3("${khoa}", danhSachRouteV3())) notFound();`);
    expect(p).toMatch(/export const revalidate = 60;/);
    expect(p).toMatch(/robots: \{ index: false, follow: false/);
    expect(p).not.toMatch(/force-dynamic|searchParams|cookies\(|headers\(|jsonLd|application\/ld\+json/i);
  });

  it("[PUB3-HT-05d] HÀNH VI thật của page.tsx: cờ TẮT/vắng/khoá khác ⇒ 404; cờ có khoá ⇒ dựng được (không 404)", async () => {
    mockDb.sitePageContent.findMany.mockResolvedValue([]);
    const laNotFound = (e: unknown) => String((e as { digest?: string })?.digest ?? "").includes("404");
    const chay = async (mod: () => Promise<{ default: () => unknown }>) => {
      try {
        await (await mod()).default();
        return "KHONG-404";
      } catch (e) {
        return laNotFound(e) ? "404" : `LOI:${String(e)}`;
      }
    };
    const nq = () => import("../../../../../app/(public)/nhuong-quyen/page");
    const ndt = () => import("../../../../../app/(public)/nha-dau-tu/page");
    vi.stubEnv("PUBLIC_V3_ROUTES", "");
    expect(await chay(nq)).toBe("404");
    expect(await chay(ndt)).toBe("404");
    vi.stubEnv("PUBLIC_V3_ROUTES", "tin-tuc,lien-he");
    expect(await chay(nq)).toBe("404");
    vi.stubEnv("PUBLIC_V3_ROUTES", "nhuong-quyen");
    expect(await chay(nq)).toBe("KHONG-404");
    expect(await chay(ndt)).toBe("404"); // cờ của trang kia KHÔNG mở trang này
    vi.stubEnv("PUBLIC_V3_ROUTES", "nha-dau-tu");
    expect(await chay(ndt)).toBe("KHONG-404");
  });
});

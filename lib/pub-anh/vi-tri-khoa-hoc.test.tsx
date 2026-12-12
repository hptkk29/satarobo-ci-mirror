// D2 mở rộng — khu «Khoá học»: sổ vị trí KHỚP đúng các `data-vt` vẽ ra trên trang thật (Owner 04/12/2026 mục IV).
// Nguồn ảnh của trang khoá đến từ binding (DB + nội dung tĩnh) ⇒ vẽ trang với nguồn DB giả lập có ĐỦ mọi khối (giải thưởng, cam kết…),
// rồi đòi tập `data-vt` = tập khoá trong sổ cho trang đó. Lệch (thêm ảnh mà quên sổ, đổi tên bước…) là đỏ.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: { sitePageContent: { findUnique: async () => null } } }));
vi.mock("@/components/public/home/home-loader", () => ({ layGiaTrangChu: vi.fn() }));
vi.mock("@/lib/khoa-hoc/khoa-hoc-loader", async (goc) => {
  const that = await goc<typeof import("@/lib/khoa-hoc/khoa-hoc-loader")>();
  const GIA: Record<string, number> = { sata3: 10_560_000, sata4: 11_520_000, sata5: 12_480_000, sata6: 13_440_000, sata7: 14_400_000, sata1: 2_400_000, sata2: 3_040_000, "combo-sata1-sata2": 4_690_000, sata8: 2_500_000 };
  return { ...that, layGiaNiemYet: vi.fn(async (s: string) => GIA[s] ?? null), layBangGia: vi.fn(async () => ({ ...GIA })) };
});
vi.mock("@/lib/promotions", () => ({ getPromotions: vi.fn(async () => ({ primary: [], secondary: [] })) }));
vi.mock("@/lib/marketing-policy", () => ({
  getGifts: vi.fn(async () => [{ id: 1, title: "Quà một", value: "100.000đ" }]),
  getCommitments: vi.fn(async () => [
    { id: 3, icon: "Plane", title: "Cam kết ba 3-7 triệu", description: "Mô tả." },
    { id: 5, icon: "Award", title: "Cam kết năm 3 triệu", description: "Mô tả." },
  ]),
  getInternalAwards: vi.fn(async () => ({ totalValue: "37.200.000đ", perYear: 12, perEvent: "3.100.000đ", prizes: [{ rank: 1, icon: "", name: "Nhất", reward: "1.200.000đ" }] })),
}));
vi.mock("@/lib/testimonials", () => ({ getTestimonials: vi.fn(async () => []) }));

import { BO_ROBOT } from "@/components/public/home/home-thuan";
import { DungTrang } from "@/components/public/v3/dung-trang";
import { trangChiTietKhoaHoc, trangKhoaHoc } from "@/components/public/v3/trang/khoa-hoc";
import { trangLapTrinhRobot, trangLuyenThiOnline } from "@/components/public/v3/trang/khoa-hoc-nhom";
import { NOI_DUNG_KHOA } from "@/lib/khoa-hoc/noi-dung-khoa";
import { docDanhSachKhoaHoc, docTrangKhoa, docTrangLapTrinhRobot, docTrangLuyenThiOnline } from "@/lib/public-site/bindings/khoa-hoc";
import { layViTri, soViTri } from "./vi-tri";
import { VI_TRI_KHOA_HOC } from "./vi-tri-khoa-hoc";
import { ANH_NGHI_CHUA_DUYET } from "./anh-nghi";

const MO_HINH_ALPHA = BO_ROBOT.find((b) => b.id === "alpha")?.moHinh ?? [];
const ve = async (el: Promise<React.ReactNode>) => renderToStaticMarkup(<>{await el}</>);

/** Cặp (vt, mã ảnh gốc) của mọi `<img data-vt>` trên trang; ô giữ chỗ của ảnh nghi chưa duyệt (anh-nghi.ts) ghi `giu-cho`. */
function cap(html: string): string[] {
  return [...html.matchAll(/<img\b[^>]*>/g)]
    .map((m) => m[0])
    .filter((t) => t.includes("data-vt="))
    .map((t) => `${/data-vt="([^"]+)"/.exec(t)![1]}|${t.includes("data-anh-giu-cho") ? "giu-cho" : (/([0-9a-f]{32})/.exec(decodeURIComponent(t))?.[1] ?? "?")}`);
}

async function trangKhoaHocHtml(): Promise<Record<string, string>> {
  const ra: Record<string, string> = {};
  ra["/khoa-hoc"] = await ve(DungTrang({ trang: trangKhoaHoc, nap: { "khoa-hoc.danh-sach": () => docDanhSachKhoaHoc() } }));
  for (const slug of Object.keys(NOI_DUNG_KHOA)) {
    ra[`/khoa-hoc/${slug}`] = await ve(DungTrang({ trang: trangChiTietKhoaHoc, nap: { "khoa-hoc.trang": () => docTrangKhoa(slug, MO_HINH_ALPHA) } }));
  }
  ra["/khoa-hoc/laptrinhrobot"] = await ve(DungTrang({ trang: trangLapTrinhRobot, nap: { "khoa-hoc.trang": () => docTrangLapTrinhRobot() } }));
  ra["/khoa-hoc/luyenthirobosim"] = await ve(DungTrang({ trang: trangLuyenThiOnline, nap: { "khoa-hoc.trang": () => docTrangLuyenThiOnline() } }));
  return ra;
}

const TRANG = ["/khoa-hoc", ...Object.keys(NOI_DUNG_KHOA).map((s) => `/khoa-hoc/${s}`), "/khoa-hoc/laptrinhrobot", "/khoa-hoc/luyenthirobosim"];
const cuaTrang = (r: string) =>
  soViTri()
    .filter((v) => v.vt.startsWith("khoa-hoc/") && v.trang === r)
    .map((v) => `${v.vt}|${ANH_NGHI_CHUA_DUYET.has(v.ma) ? "giu-cho" : v.ma}`)
    .sort();

describe("[PAV-08] khu «Khoá học»: (vt, mã) vẽ ra trên 12 trang = sổ, không ảnh nào còn theo mã", () => {
  it("[PAV-08a] sổ = bảng VI_TRI_KHOA_HOC; mọi dòng xem trước đúng một trong 12 trang", () => {
    const so = soViTri().filter((v) => v.vt.startsWith("khoa-hoc/"));
    expect(so.map((v) => `${v.vt}|${v.ma}`).sort()).toEqual(VI_TRI_KHOA_HOC.map((v) => `${v.vt}|${v.ma}`).sort());
    for (const v of so) expect(TRANG, v.vt).toContain(v.trang);
  });

  it("[PAV-08b] từng trang: tập (data-vt, mã) = sổ của trang đó; KHÔNG còn `<img>` ảnh thiết kế thiếu data-vt", async () => {
    const ra = await trangKhoaHocHtml();
    expect(Object.keys(ra).sort()).toEqual([...TRANG].sort());
    for (const r of TRANG) {
      const html = ra[r]!;
      expect(cap(html).sort(), r).toEqual(cuaTrang(r));
      const theoMa = [...html.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]).filter((t) => !t.includes("data-vt=") && /[0-9a-f]{32}/.test(decodeURIComponent(t)));
      expect(theoMa, `${r} còn ảnh theo mã`).toEqual([]);
    }
  });

  it("[PAV-08c] ảnh nghi f71e84fb ở /khoa-hoc/sata4 là vị trí riêng; ảnh học thử 42d4d66e mỗi trang một vị trí", () => {
    expect(layViTri("khoa-hoc/sata4/giai/anh")?.ma).toBe("f71e84fb731737f008e409125c96e7d5");
    const hocThu = soViTri().filter((v) => v.ma === "42d4d66e4311582de0d03b3122bb7b04" && v.vt.startsWith("khoa-hoc/"));
    expect(new Set(hocThu.map((v) => v.trang)).size).toBe(hocThu.length);
    expect(hocThu.length).toBeGreaterThanOrEqual(3);
  });

  it("[PAV-08d] khối học thử cuối trang chi tiết lấy khoá THEO SLUG của trang (khoá không có biến thể cuối trang ⇒ vẫn vị trí riêng)", async () => {
    const d = await docTrangKhoa("sata5", MO_HINH_ALPHA);
    const html = await ve(DungTrang({ trang: trangChiTietKhoaHoc, nap: { "khoa-hoc.trang": async () => ({ ...d!, cuoiTrang: null }) } }));
    expect(cap(html)).toContain("khoa-hoc/sata5/hoc-thu/anh|42d4d66e4311582de0d03b3122bb7b04");
    expect(cap(html).filter((c) => c.includes("/hoc-thu/"))).toHaveLength(1);
  });
});

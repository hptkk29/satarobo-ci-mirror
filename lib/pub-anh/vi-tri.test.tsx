// D2 — SỔ VỊ TRÍ ẢNH: hợp lệ, khớp cấu hình trang, khớp đúng các `data-vt` vẽ ra trên trang thật (Owner 04/12/2026 mục IV).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/public/home/home-loader", () => ({ layGiaTrangChu: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { sitePageContent: { findUnique: async () => null } } }));

import { NOI_DUNG_KHOA } from "@/components/public/khoa-hoc/noi-dung-khoa";
import { BO_ROBOT, chuoiGiaThe, dungCauHoi, dungGiaTrangChu } from "@/components/public/home/home-thuan";
import { dungBoRobot, dungHoiDap, dungKhoaTheoLop, dungLienHe } from "@/lib/public-site/bindings/trang-chu";
import { docGioiThieuCoSo } from "@/lib/public-site/bindings/gioi-thieu";
import { docCauHinhBanDo, docLienHe } from "@/lib/public-site/bindings/lien-he";
import { DungTrang, type BangNapBinding } from "@/components/public/v3/dung-trang";
import { trangTrangChu } from "@/components/public/v3/trang/trang-chu";
import { trangLienHe } from "@/components/public/v3/trang/lien-he";
import { trangGioiThieu } from "@/components/public/v3/trang/gioi-thieu";
import { trangTuyenDung } from "@/components/public/v3/trang/tuyen-dung";
import { trangNhaDauTu } from "@/components/public/v3/trang/nha-dau-tu";
import { trangNhuongQuyen } from "@/components/public/v3/trang/nhuong-quyen";
import { trangChiTietTinTuc } from "@/components/public/v3/trang/tin-tuc";
import { Khoi404V3 } from "@/components/public/v3/trang/khong-tim-thay-v3";
import { KhungXacThucV3 } from "@/components/public/v3/trang/khung-xac-thuc-v3";
import { docDanhSachViecLam } from "@/lib/public-site/bindings/tuyen-dung";
import { ANH_MEGA_HOC_THU } from "@/components/public/v3/khung/dau-trang-dao";
import { VI_TRI_GGD } from "@/components/public/goc-gia-dinh/v2/vi-tri-anh";
import { layOAnh } from "./danh-muc";
import { LINH_VAT_XAC_THUC, MA_404_LINH_VAT, MA_MEGA_HOC_THU, MA_PHAP_LY_HO_TRO, MA_XAC_THUC_ROBOT, VT_404_LINH_VAT, VT_MEGA_HOC_THU, VT_PHAP_LY_HO_TRO, VT_XAC_THUC_ROBOT } from "./vi-tri-khoa";
import { laKhoaViTri } from "./vi-tri-thuan";
import { TRANG_BAI_MOI_NHAT, VI_TRI_CAU_HINH, layViTri, soViTri } from "./vi-tri";

/** Logo = khung chung, CỐ Ý dùng chung (Owner 05/12 mục 1) — ảnh tác giả của trang bài cũng là logo. */
const MA_LOGO = "7f3174f1b3c85f9cd78c9295c2624fe4";

const doc = (f: string) => readFileSync(resolve(process.cwd(), f), "utf8").replace(/\r\n/g, "\n");

/** Mọi `{ loai: "thiet-ke", id, vt? }` trong props (đệ quy). */
function anhTrongProps(x: unknown, ra: { id: string; vt?: string }[] = []): { id: string; vt?: string }[] {
  if (Array.isArray(x)) x.forEach((y) => anhTrongProps(y, ra));
  else if (x && typeof x === "object") {
    const o = x as Record<string, unknown>;
    if (o.loai === "thiet-ke" && typeof o.id === "string") ra.push({ id: o.id, vt: typeof o.vt === "string" ? o.vt : undefined });
    else Object.values(o).forEach((y) => anhTrongProps(y, ra));
  }
  return ra;
}

const dataVt = (html: string) => [...html.matchAll(/data-vt="([^"]+)"/g)].map((m) => m[1]!);
// Khối GGD (bốn Robot DISC ở `/`, `/goc-gia-dinh`, `/disc`) không nằm trong cấu hình trang V3 ⇒ loại khỏi phép so với trang V3; khối ấy có test riêng
// (`components/public/goc-gia-dinh/v2/vi-tri-anh.test.tsx`).
const VT_GGD = new Set(VI_TRI_GGD.map((g) => g.vt));
const cuaTrang = (trang: string) => soViTri().filter((v) => v.trang === trang && !v.vt.startsWith("chung/") && !VT_GGD.has(v.vt)).map((v) => v.vt);

describe("[PAV-04] sổ vị trí hợp lệ", () => {
  it("[PAV-04a] mọi khoá đúng dạng, KHÔNG trùng, trỏ mã ảnh có trong danh mục, trang xem trước an toàn", () => {
    const so = soViTri();
    // 13 trang chủ (07/12: hero thêm 2 ảnh xoay `trang-chu/hero/anh-2`, `anh-3`) + 6 tab khoá + 16 mô hình robot + 2 cơ sở /lien-he + 9 + 2 cơ sở /ve-chung-toi + 1 menu + 6 /tuyen-dung + 69 khu «Khoá học» (22/12: bỏ thẻ RoboSim online ở /khoa-hoc)
    // + (05/12 mục 3) 1 /nhuong-quyen + 1 /nha-dau-tu + 2 trang bài tin + 1 đăng nhập + 1 trang 404 + 1 trang chính sách
    // + (24/12) 4 linh vật màn tài khoản (đăng ký, kích hoạt, quên mật khẩu, đặt mật khẩu riêng — Figma Tài khoản V2)
    // + 9 khối GGD (4 Robot × 2 khối `/`, `/goc-gia-dinh` + 1 ảnh minh hoạ kết quả `/disc`; Owner 18/12/2026 bỏ 8 ô Robot của `/disc`)
    expect(so.length).toBe(144);
    expect(new Set(so.map((v) => v.vt)).size).toBe(so.length);
    for (const v of so) {
      expect(laKhoaViTri(v.vt), v.vt).toBe(true);
      expect(layOAnh(v.ma), v.vt).not.toBeNull();
      if (v.vt.startsWith("khoa-hoc/")) expect(v.trang, v.vt).toMatch(/^\/khoa-hoc(\/[a-z0-9-]+)?$/);
      else expect(["/", "/lien-he", "/ve-chung-toi", "/tuyen-dung", "/nhuong-quyen", "/nha-dau-tu", TRANG_BAI_MOI_NHAT, "/login", "/kich-hoat", "/quen-mat-khau", "/doi-mat-khau", "/trang-khong-ton-tai-xem-truoc", "/chinh-sach-bao-mat", "/goc-gia-dinh", "/disc"]).toContain(v.trang);
      expect(v.nhanTrang && v.nhanKhu && v.nhanO, v.vt).toBeTruthy();
      expect(v.nhanKhu, `${v.vt} thiếu nhãn khu`).not.toMatch(/^[a-z0-9-]+$/);
    }
  });
  it("[PAV-04b] `layViTri`: khoá lạ / sai dạng ⇒ null; khoá có thật ⇒ đúng dòng", () => {
    expect(layViTri("trang-chu/hero/khong-co")).toBeNull();
    expect(layViTri("../../etc/passwd")).toBeNull();
    expect(layViTri("lien-he/co-so/anh")).toBeNull(); // khoá GỐC của khối không phải vị trí — chỉ khoá theo từng cơ sở
    expect(layViTri("lien-he/co-so/anh/cs2")?.ma).toBe("ae64602080af6eeebb18341c8404c4e4");
  });
  it("[PAV-04d] khu «Khoá học»: xem trước đúng trang con — danh sách ⇒ /khoa-hoc, khoá ⇒ /khoa-hoc/<slug>", () => {
    expect(layViTri("khoa-hoc/danh-sach/dau/anh-chinh")?.trang).toBe("/khoa-hoc");
    expect(layViTri("khoa-hoc/sata4/giai/anh")).toMatchObject({ trang: "/khoa-hoc/sata4", ma: "f71e84fb731737f008e409125c96e7d5" });
    expect(layViTri("tuyen-dung/dau/phong-lab")).toMatchObject({ trang: "/tuyen-dung", ma: "13da897c33250d37f7f5ee9047ef2b1b" });
  });
  it("[PAV-04c] /lien-he: HAI cơ sở dùng chung mã ae646020 ⇒ HAI vị trí độc lập", () => {
    const lh = soViTri().filter((v) => v.ma === "ae64602080af6eeebb18341c8404c4e4" && v.trang === "/lien-he");
    expect(lh.map((v) => v.vt)).toEqual(["lien-he/co-so/anh/cs1", "lien-he/co-so/anh/cs2"]);
  });
});

describe("[PAV-05] sổ KHỚP cấu hình trang V3 (một nguồn, lệch là đỏ)", () => {
  it("[PAV-05a] mọi ảnh thiết kế trong cấu hình trang chủ / liên hệ / về chúng tôi / tuyển dụng đều có `vt`, và tập (mã, vt) = VI_TRI_CAU_HINH", () => {
    const thuc = [trangTrangChu, trangLienHe, trangGioiThieu, trangTuyenDung, trangNhaDauTu, trangNhuongQuyen, trangChiTietTinTuc]
      .flatMap((t) => t.zones.main.flatMap((k) => anhTrongProps(k.props)))
      .filter((a) => a.id !== MA_LOGO);
    expect(thuc.filter((a) => !a.vt)).toEqual([]);
    const key = (a: { id?: string; ma?: string; vt?: string }) => `${a.id ?? a.ma}|${a.vt}`;
    expect(thuc.map(key).sort()).toEqual(VI_TRI_CAU_HINH.map(key).sort());
  });
  it("[PAV-05b] menu Khoá học của đầu trang dùng đúng mã + khoá của sổ", () => {
    expect(ANH_MEGA_HOC_THU).toBe(MA_MEGA_HOC_THU);
    expect(layViTri(VT_MEGA_HOC_THU)?.ma).toBe(MA_MEGA_HOC_THU);
    expect(doc("components/public/v3/khung/dau-trang-dao.tsx")).toMatch(/<PubAnh id=\{ANH_MEGA_HOC_THU\} vt=\{VT_MEGA_HOC_THU\}/);
  });
});

describe("[PAV-06] `data-vt` vẽ ra trên trang thật = đúng tập vị trí của trang trong sổ", () => {
  it("[PAV-06a] trang chủ V3 (mọi tab khoá, mọi mô hình robot)", async () => {
    const gia = dungGiaTrangChu([{ slug: "sata3", price: 10_560_000, isPublished: true }]);
    const nap: BangNapBinding = {
      "trang-chu.khoa-theo-lop": async () => dungKhoaTheoLop(chuoiGiaThe(gia), NOI_DUNG_KHOA),
      "trang-chu.bo-robot": async () => dungBoRobot(BO_ROBOT),
      "trang-chu.hoi-dap": async () => dungHoiDap(dungCauHoi(gia), BO_ROBOT),
      "trang-chu.co-so": async () => dungLienHe("T3 - CN: 8:00 - 21:00"),
      "trang-chu.hero-cau-hinh": async () => null,
    };
    const html = renderToStaticMarkup(<>{await DungTrang({ trang: trangTrangChu, nap })}</>);
    expect(dataVt(html).sort()).toEqual(cuaTrang("/").sort());
  });
  it("[PAV-06b] /lien-he — mỗi cơ sở một vị trí", async () => {
    const html = renderToStaticMarkup(<>{await DungTrang({ trang: trangLienHe, nap: { "lien-he": async () => docLienHe(await docCauHinhBanDo()) } })}</>);
    expect(dataVt(html).sort()).toEqual(cuaTrang("/lien-he").sort());
  });
  it("[PAV-06c] /ve-chung-toi V3 (cây TEST đang hiện)", async () => {
    const html = renderToStaticMarkup(<>{await DungTrang({ trang: trangGioiThieu, nap: { "gioi-thieu.co-so": () => docGioiThieuCoSo() } })}</>);
    expect(dataVt(html).sort()).toEqual(cuaTrang("/ve-chung-toi").sort());
  });
  it("[PAV-06d] /tuyen-dung — ảnh 13da897c ở HAI khối là HAI vị trí độc lập", async () => {
    const html = renderToStaticMarkup(<>{await DungTrang({ trang: trangTuyenDung, nap: { "tuyen-dung.danh-sach": () => docDanhSachViecLam() } })}</>);
    expect(dataVt(html).sort()).toEqual(cuaTrang("/tuyen-dung").sort());
    expect(cuaTrang("/tuyen-dung").filter((vt) => layViTri(vt)?.ma === "13da897c33250d37f7f5ee9047ef2b1b")).toEqual(["tuyen-dung/dau/phong-lab", "tuyen-dung/mot-ngay/phong-lab"]);
  });
});

describe("[PAV-07] tệp đã chuyển: MỌI `<PubAnh` có `vt` (quét nhiều dòng)", () => {
  const DA_CHUYEN = [
    "components/public/v3/sections/trang-chu/hero/index.tsx",
    "components/public/v3/sections/trang-chu/bat-dau/index.tsx",
    "components/public/v3/sections/trang-chu/chon-khoa/index.tsx",
    "components/public/v3/sections/trang-chu/trong-90-phut/index.tsx",
    "components/public/v3/sections/trang-chu/robot/index.tsx",
    "components/public/v3/sections/trang-chu/thi-dau/index.tsx",
    "components/public/v3/sections/trang-chu/hoi-dap/index.tsx",
    "components/public/v3/sections/lien-he/co-so/index.tsx",
    "components/public/v3/sections/gioi-thieu/index.tsx",
    "components/public/v3/ui/khung-anh.tsx",
    "components/public/v3/khung/dau-trang-dao.tsx",
    "components/public/v3/sections/khoa-hoc/chi-tiet/index.tsx",
    "components/public/v3/sections/khoa-hoc/danh-sach/index.tsx",
  ];
  it.each(DA_CHUYEN)("[PAV-07] %s", (f) => {
    const the = [...doc(f).matchAll(/<PubAnh\b[^>]*?\/>/g)].map((m) => m[0]);
    expect(the.length, `${f} không còn <PubAnh>?`).toBeGreaterThan(0);
    expect(the.filter((t) => !/\svt=\{/.test(t) && !/\svt="/.test(t))).toEqual([]);
  });
});

describe("[PAV-09] ảnh vẽ trong THÀNH PHẦN (Owner 05/12 mục 3): đăng nhập, 404, chính sách — đúng cặp (mã, khoá) của sổ", () => {
  it("[PAV-09a] sổ có đủ ba vị trí, đúng mã, xem trước đúng trang", () => {
    expect(layViTri(VT_XAC_THUC_ROBOT)).toMatchObject({ ma: MA_XAC_THUC_ROBOT, trang: "/login" });
    expect(layViTri(VT_404_LINH_VAT)).toMatchObject({ ma: MA_404_LINH_VAT, trang: "/trang-khong-ton-tai-xem-truoc" });
    expect(layViTri(VT_PHAP_LY_HO_TRO)).toMatchObject({ ma: MA_PHAP_LY_HO_TRO, trang: "/chinh-sach-bao-mat" });
  });
  it("[PAV-09b] trang 404 V3 vẽ data-vt của sổ", () => {
    expect(dataVt(renderToStaticMarkup(<Khoi404V3 />))).toEqual([VT_404_LINH_VAT]);
  });
  it("[PAV-09c] khung đăng nhập V3 vẽ data-vt của sổ (logo thanh thương hiệu giữ dùng chung)", () => {
    const html = renderToStaticMarkup(<KhungXacThucV3 cot={{ nho: "a", tieuDe: "b" }}>x</KhungXacThucV3>);
    expect(dataVt(html)).toEqual([VT_XAC_THUC_ROBOT]);
  });
  it("[PAV-09f] linh vật TỪNG màn tài khoản (Figma Tài khoản V2): khung vẽ đúng (mã, khoá) được truyền; sổ có đủ 5 vị trí, xem trước đúng route, khác ảnh «Khủng long» cũ", () => {
    const cac = Object.values(LINH_VAT_XAC_THUC);
    expect(new Set(cac.map((l) => l.ma)).size).toBe(5);
    expect(new Set(cac.map((l) => l.vt)).size).toBe(5);
    for (const l of cac) {
      expect(l.ma).not.toBe("a666ac3e1e338d2186c3c7704b0fa511");
      expect(layViTri(l.vt)?.ma, l.vt).toBe(l.ma);
      const html = renderToStaticMarkup(<KhungXacThucV3 cot={{ nho: "a", tieuDe: "b", linhVat: l }}>x</KhungXacThucV3>);
      expect(dataVt(html), l.vt).toEqual([l.vt]);
      expect(html).toContain(l.ma);
    }
    expect(layViTri(LINH_VAT_XAC_THUC.quenMatKhau.vt)?.trang).toBe("/quen-mat-khau");
    expect(layViTri(LINH_VAT_XAC_THUC.kichHoat.vt)?.trang).toBe("/kich-hoat");
    // Mỗi màn gắn ĐÚNG linh vật của nó (không màn nào rơi về mặc định trừ DISC).
    const t = doc("components/public/v3/trang/xac-thuc-v3.tsx");
    for (const [cot, khoa] of [["COT_CONG", "dangNhap"], ["COT_KICH_HOAT", "kichHoat"], ["COT_DANG_KY", "dangKy"], ["COT_QUEN_MAT_KHAU", "quenMatKhau"], ["COT_DOI_MAT_KHAU", "doiMatKhau"]] as const) {
      const khoi = t.slice(t.indexOf(`const ${cot}: ChuCotAnh = {`), t.indexOf("};", t.indexOf(`const ${cot}: ChuCotAnh = {`)));
      expect(khoi, cot).toContain(`linhVat: LINH_VAT_XAC_THUC.${khoa},`);
    }
  });
  it("[PAV-09d] khung chính sách gắn khoá của sổ cho linh vật hỗ trợ", () => {
    expect(doc("components/public/v3/sections/phap-ly/khung.tsx")).toMatch(/<PubAnh id=\{ANH_HO_TRO_PHAP_LY\} vt=\{VT_PHAP_LY_HO_TRO\}/);
  });
  it("[PAV-09e] trang bài tin: hai ảnh CTA là hai vị trí; xem trước mở bài mới nhất (đường giữ chỗ)", () => {
    expect(layViTri("tin-tuc/bai/cta-giua-bai")).toMatchObject({ ma: "21be53cabd4ac017cdbde87433593cfb", trang: TRANG_BAI_MOI_NHAT });
    expect(layViTri("tin-tuc/bai/cta-cot-ben")).toMatchObject({ ma: "214f70bfc7cb9a92126b0a2e6207c48a", trang: TRANG_BAI_MOI_NHAT });
  });
});

describe("[PAV-10] vị trí hiện trên NHIỀU route: hộp xác nhận nêu nơi hiển thị thật (không chỉ trang xem trước)", () => {
  it("[PAV-10a] bài tin, đăng nhập, 404, chính sách", async () => {
    const { cauXacNhanPhamVi, phamViXuatBanTheoViTri } = await import("./vi-tri-thuan");
    const hop = (vt: string) => cauXacNhanPhamVi(phamViXuatBanTheoViTri(vt, soViTri()));
    expect(hop("tin-tuc/bai/cta-giua-bai")).toMatch(/mọi trang bài \/tin-tuc\/<bài>/);
    expect(hop("tin-tuc/bai/cta-giua-bai")).not.toMatch(/bai-moi-nhat/);
    expect(hop(VT_XAC_THUC_ROBOT)).toMatch(/\/login \(và màn nhận bài DISC/);
    expect(hop(LINH_VAT_XAC_THUC.quenMatKhau.vt)).toMatch(/\/quen-mat-khau/);
    expect(hop(LINH_VAT_XAC_THUC.quenMatKhau.vt)).not.toMatch(/\/login/);
    expect(hop(VT_404_LINH_VAT)).toMatch(/trang 404/);
    expect(hop(VT_PHAP_LY_HO_TRO)).toMatch(/mọi trang chính sách/);
    expect(layViTri("lien-he/co-so/anh/cs1")?.hienO).toBeUndefined();
  });
});

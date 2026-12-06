// @vitest-environment jsdom
/**
 * [GGD-VT-*] Bốn Robot DISC ở khối Góc gia đình có KHOÁ VỊ TRÍ ảnh riêng (D2): `/`, `/goc-gia-dinh`, `/disc` — 17 vị trí trong DOM
 * (16 hiện ở màn ≥ 861px: Robot C của sân khấu `/disc` bị CSS ẩn). Canh: sổ có đủ + đúng mã + đúng trang xem trước; trang THẬT vẽ đúng `data-vt`
 * và KHÔNG còn ảnh Robot nào trên ba trang thiếu `vt`; chỗ cố ý dùng chung (menu đầu trang) vẫn theo mã.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

vi.mock("next/link", () => ({ default: ({ prefetch: _boQua, ...p }: { prefetch?: boolean; href: string; children?: ReactNode }) => <a {...p}>{p.children}</a> }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  usePathname: () => "/",
}));
vi.mock("@/lib/db", () => ({ db: { sitePageContent: { findUnique: async () => null } } }));
vi.mock("@/components/public/home/home-loader", () => ({ layGiaTrangChu: async () => ({}) }));
vi.mock("@/lib/goc-gia-dinh/cau-hinh", () => ({ boQuaDeMoiVaCapMoi: async () => null }));
vi.mock("@/lib/goc-gia-dinh/qua-da-nhan", () => ({ cacBoQuaMoLaiDuoc: async () => [] }));
vi.mock("@/components/public/goc-gia-dinh/thanh-qua-da-nhan", () => ({ ThanhQuaDaNhan: () => null }));
vi.mock("@/components/public/disc/v2/landing-qua-may-chu", () => ({ KhoiQuaLandingDiscMayChu: () => null }));

import TrangHub from "@/app/(public)/goc-gia-dinh/page";
import DiscLandingPage from "@/app/(public)/disc/page";
import { ketQuaMinhHoa } from "@/lib/disc/ket-qua-cong-khai/cham";
import { ANH_ROBOT, THU_TU_NHOM } from "@/components/public/disc/v2/robot";
import { XemTruocKetQua } from "@/components/public/disc/v2/xem-truoc-ket-qua";
import { ANH_NGHI_CHUA_DUYET } from "@/lib/pub-anh/anh-nghi";
import { layOAnh } from "@/lib/pub-anh/danh-muc";
import { laKhoaViTri } from "@/lib/pub-anh/vi-tri-thuan";
import { layViTri, soViTri } from "@/lib/pub-anh/vi-tri";
import { BonRobot } from "./hinh-loi-vao";
import { KhoiGocGiaDinhTrangChu } from "./khoi-trang-chu";
import { MA_KET_QUA_MAU, VI_TRI_GGD, VT_KET_QUA_MAU, vtRobotGgd } from "./vi-tri-anh";

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

const doc = (f: string) => readFileSync(resolve(process.cwd(), f), "utf8").replace(/\r\n/g, "\n");
const bat = () => {
  // W15: landing DISC mới theo cờ riêng DISC_MOI_ENABLED (S4 = DISC MỚI ∧ V2).
  for (const k of ["GOC_GIA_DINH_V2_ENABLED", "DISC_ENABLED", "DISC_MOI_ENABLED", "TU_SACH_ENABLED", "SUC_KHOE_ENABLED"]) vi.stubEnv(k, "true");
};
const MA_ROBOT = new Set(Object.values(ANH_ROBOT));

/** Mọi `<img>` mang mã Robot: (khoá `data-vt` hoặc null, mã ảnh trong `src`). `src` của next/image là `/_next/image?url=%2Fpub%2F<mã>.webp…`. */
function anhRobot(goc: ParentNode) {
  return Array.from(goc.querySelectorAll("img"))
    .map((i) => ({ vt: i.getAttribute("data-vt"), src: decodeURIComponent(i.getAttribute("src") ?? "") }))
    .map((a) => ({ vt: a.vt, ma: [...MA_ROBOT].find((m) => a.src.includes(m)) }))
    .filter((a): a is { vt: string | null; ma: string } => !!a.ma);
}
const theoNhom = (khu: Parameters<typeof vtRobotGgd>[0]) => THU_TU_NHOM.map((m) => ({ vt: vtRobotGgd(khu, m), ma: ANH_ROBOT[m] }));

/** Mười bảy khoá viết tay (KHÔNG dựng từ hàm) — đổi khuôn tên khoá là đỏ ở đây. */
const KHOA_DU_KIEN = [
  ...["d", "i", "s", "c"].flatMap((m) => [`trang-chu/goc-gia-dinh/robot-${m}`, `goc-gia-dinh/the-disc/robot-${m}`, `disc/dau-trang/robot-${m}`, `disc/bon-robot/robot-${m}`]),
  "disc/ket-qua-mau/robot-noi-bat",
].sort();

describe("[GGD-VT-01] sổ vị trí có đủ 17 khoá của khối Góc gia đình", () => {
  const cuaKhoi = () => soViTri().filter((v) => KHOA_DU_KIEN.includes(v.vt));

  it("đủ đúng 17 khoá viết tay, đúng khuôn tên, không trùng, không trùng khoá V3", () => {
    expect(VI_TRI_GGD.map((g) => g.vt).sort()).toEqual(KHOA_DU_KIEN);
    expect(cuaKhoi().map((v) => v.vt).sort()).toEqual(KHOA_DU_KIEN);
    const moi = soViTri().map((v) => v.vt);
    expect(new Set(moi).size).toBe(moi.length);
    for (const vt of KHOA_DU_KIEN) expect(laKhoaViTri(vt), vt).toBe(true);
    // Hai ô V3 dùng CÙNG mã với Robot I / S (cta-giua-bai, linh-vat pháp lý) vẫn còn và là khoá KHÁC ⇒ tách hẳn.
    expect(layViTri("tin-tuc/bai/cta-giua-bai")?.ma).toBe(ANH_ROBOT.I);
    expect(layViTri("chinh-sach/ho-tro/linh-vat")?.ma).toBe(ANH_ROBOT.S);
    expect(KHOA_DU_KIEN).not.toContain("tin-tuc/bai/cta-giua-bai");
  });

  it("mỗi khoá: mã ảnh = Robot đúng nhóm (ảnh gốc làm mặc định), mã có trong danh mục, KHÔNG thuộc bốn ảnh nghi chưa duyệt, xem trước đúng trang", () => {
    for (const v of cuaKhoi()) {
      const nhom = v.vt.match(/robot-([disc])$/)?.[1]?.toUpperCase();
      if (nhom) expect(v.ma, v.vt).toBe(ANH_ROBOT[nhom as keyof typeof ANH_ROBOT]);
      expect(layOAnh(v.ma), v.vt).not.toBeNull();
      expect(ANH_NGHI_CHUA_DUYET.has(v.ma), v.vt).toBe(false);
      const trangDuKien = v.vt.startsWith("trang-chu/") ? "/" : v.vt.startsWith("goc-gia-dinh/") ? "/goc-gia-dinh" : "/disc";
      expect(v.trang, v.vt).toBe(trangDuKien);
      expect(v.nhanTrang && v.nhanKhu && v.nhanO, v.vt).toBeTruthy();
      expect(v.nhanKhu, `${v.vt} thiếu nhãn khu`).not.toMatch(/^[a-z0-9-]+$/);
    }
  });

  it("ảnh minh hoạ kết quả: mã trong sổ = Robot của nhóm nổi bật của `ketQuaMinhHoa()` (lệch là đỏ)", () => {
    expect(layViTri(VT_KET_QUA_MAU)?.ma).toBe(MA_KET_QUA_MAU);
    expect(MA_KET_QUA_MAU).toBe(ANH_ROBOT[ketQuaMinhHoa().noiBat.ma]);
  });
});

describe("[GGD-VT-02] trang THẬT vẽ đúng `data-vt`, không còn ảnh Robot nào thiếu `vt`", () => {
  it("`/` — khối Góc gia đình: bốn Robot, mỗi Robot một khoá riêng đúng mã", () => {
    bat();
    const { container } = render(<KhoiGocGiaDinhTrangChu disc co={{ sucKhoe: false, tuSach: false }} />);
    expect(anhRobot(container)).toEqual(theoNhom("trang-chu/goc-gia-dinh"));
  });

  it("`/goc-gia-dinh` — hàng «Khám phá DISC»: bốn Robot, mỗi Robot một khoá riêng đúng mã", async () => {
    bat();
    const { container } = render(await TrangHub());
    expect(anhRobot(container)).toEqual(theoNhom("goc-gia-dinh/the-disc"));
  });

  it("`/disc` — sân khấu (4) + thẻ «Bốn Robot» (4) + minh hoạ kết quả (1) = 9 ảnh Robot, ĐỀU có `vt`, đúng khoá từng ô", () => {
    bat();
    const { container } = render(DiscLandingPage());
    const ra = anhRobot(container);
    expect(ra.filter((a) => !a.vt)).toEqual([]);
    expect(ra).toHaveLength(9);
    expect(ra.filter((a) => a.vt?.startsWith("disc/dau-trang/"))).toEqual(theoNhom("disc/dau-trang"));
    expect(ra.filter((a) => a.vt?.startsWith("disc/bon-robot/"))).toEqual(theoNhom("disc/bon-robot"));
    expect(ra.filter((a) => a.vt === VT_KET_QUA_MAU)).toEqual([{ vt: VT_KET_QUA_MAU, ma: MA_KET_QUA_MAU }]);
    // Mọi `vt` vẽ ra phải CÓ trong sổ (nếu không, admin không thay được chỗ ấy).
    for (const a of ra) expect(layViTri(a.vt!)?.ma, a.vt!).toBe(a.ma);
  });

  it("`XemTruocKetQua` gắn khoá minh hoạ cho ảnh Robot nổi bật", () => {
    const { container } = render(<XemTruocKetQua mau={ketQuaMinhHoa()} />);
    expect(anhRobot(container)).toEqual([{ vt: VT_KET_QUA_MAU, ma: ANH_ROBOT[ketQuaMinhHoa().noiBat.ma] }]);
  });

  it("chỗ CỐ Ý dùng chung vẫn theo mã: `BonRobot` không có `vtKhu` (menu Góc gia đình ở đầu trang) không mang `data-vt`", () => {
    const { container } = render(<BonRobot />);
    const ra = anhRobot(container);
    expect(ra.map((a) => a.ma)).toEqual(THU_TU_NHOM.map((m) => ANH_ROBOT[m]));
    expect(ra.filter((a) => a.vt)).toEqual([]);
  });
});

describe("[GGD-VT-03] lưới mã nguồn: không còn `<PubAnh>` Robot thiếu `vt` ở khối đã chuyển", () => {
  it.each([
    "components/public/goc-gia-dinh/v2/hinh-loi-vao.tsx",
    "components/public/goc-gia-dinh/v2/o-robot.tsx",
    "components/public/disc/v2/xem-truoc-ket-qua.tsx",
  ])("[GGD-VT-03] %s — mọi <PubAnh có vt", (f) => {
    const the = [...doc(f).matchAll(/<PubAnh\b[^>]*?\/>/g)].map((m) => m[0]);
    expect(the.length, `${f} không còn <PubAnh>?`).toBeGreaterThan(0);
    expect(the.filter((t) => !/\svt=\{/.test(t))).toEqual([]);
  });

  it("nơi gọi: landing DISC gắn `vt` cho MỌI `<ORobot nhom={n.ma}`; trang chủ + hub gắn `vtKhu` cho `<BonRobot`; menu để trống có chủ ý", () => {
    const orobot = [...doc("components/public/disc/v2/landing.tsx").matchAll(/<ORobot\b[^>]*?\/>/g)].map((m) => m[0]);
    expect(orobot).toHaveLength(2);
    expect(orobot.filter((t) => !/\svt=\{vtRobotGgd\("disc\/(dau-trang|bon-robot)", n\.ma\)\}/.test(t))).toEqual([]);
    expect(doc("components/public/goc-gia-dinh/v2/khoi-trang-chu.tsx")).toMatch(/<BonRobot [^>]*vtKhu="trang-chu\/goc-gia-dinh"/);
    expect(doc("components/public/goc-gia-dinh/v2/hub.tsx")).toMatch(/<BonRobot vtKhu="goc-gia-dinh\/the-disc"/);
    expect(doc("components/public/goc-gia-dinh/v2/menu-goc.tsx")).not.toMatch(/<BonRobot[^>]*vtKhu/);
  });
});

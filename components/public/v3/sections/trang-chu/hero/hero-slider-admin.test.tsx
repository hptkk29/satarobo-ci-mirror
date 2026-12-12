// @vitest-environment jsdom
// Owner 10/12 «Hoàn thiện Public Site V3» mục 2 — hero: cấu hình admin ghép lên cấu hình gốc, nút trước / sau / tạm dừng, luật dữ liệu.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { HERO_TRANG_CHU_GOC } from "../../../trang/trang-chu-hero";
import { trangTrangChu } from "../../../trang/trang-chu";
import { KHOA_BINDING_TRANG_CHU } from "@/lib/public-site/bindings/trang-chu";
import {
  HERO_VT,
  LS_TOI_DA,
  cauHinhHeroSchema,
  dayVaoLichSuHero,
  dongGoiLichSuHero,
  khoiPhucHero,
  phanTichBanHero,
  phanTichLichSuHero,
  type CauHinhHero,
} from "@/lib/pub-anh/hero-thuan";
import { LS_TOI_DA as LS_TOI_DA_ANH } from "@/lib/pub-anh/nhap-thuan";
import { soViTri } from "@/lib/pub-anh/vi-tri";
import { cauHinhTuGoc, heroHien } from "./ap-cau-hinh";
import { khoiHeroTrangChu } from "./dinh-nghia";
import { Hero } from "./index";

const GOC = HERO_TRANG_CHU_GOC;
const macDinh = cauHinhTuGoc(GOC, HERO_VT);
const cfg = (o: Partial<CauHinhHero> = {}): CauHinhHero => ({ ...macDinh, ...o });
const ve = (c: CauHinhHero | null) => renderToStaticMarkup(<Hero props={GOC} data={{ [KHOA_BINDING_TRANG_CHU.heroCauHinh]: c }} />);
const css = readFileSync(resolve(process.cwd(), "components/public/v3/sections/trang-chu/pub3-trang-chu.css"), "utf8");

describe("[HSL] hero slider + cấu hình admin", () => {
  it("[HSL-01] khối hero khai binding cấu hình; trang chủ dùng đúng cấu hình gốc tách riêng; lịch sử hero giữ cùng số bản với ảnh", () => {
    expect(khoiHeroTrangChu.bindings).toEqual(["trang-chu.hero-cau-hinh"]);
    expect(trangTrangChu.zones.main[0]!.props).toEqual(GOC); // `dung()` kiểm lại props bằng Zod ⇒ bản sao, cùng nội dung
    expect(LS_TOI_DA).toBe(LS_TOI_DA_ANH);
  });

  it("[HSL-02] chưa có cấu hình admin (null) ⇒ HTML y hệt khi không có binding (trang hôm nay không đổi)", () => {
    expect(ve(null)).toBe(renderToStaticMarkup(<Hero props={GOC} />));
    expect(heroHien(GOC, null).slides.map((s) => s.vt)).toEqual([...HERO_VT]);
  });

  it("[HSL-03] cấu hình gốc đổi sang dạng admin vẫn qua luật (form mở ra lưu được ngay)", () => {
    expect(cauHinhHeroSchema.safeParse(macDinh).success).toBe(true);
    expect(macDinh.dauDienThoai).toBe(GOC.anhChinhDienThoai);
  });

  it("[HSL-04] cấu hình admin: chữ / nút / thứ tự / alt / điểm lấy nét đổi theo; slide đầu là ảnh ưu tiên (LCP); mã ảnh vẫn lấy từ cấu hình gốc", () => {
    const c = cfg({
      tieuDe: ["TIÊU ĐỀ MỚI"],
      hanhDongChinh: { nhan: "Gọi ngay", href: "tel:0900000000" },
      slides: [
        { vt: "trang-chu/hero/anh-2", alt: "Alt mới hai", chuThich: "Chú thích hai", tieuDiem: { pc: "10% 20%", mb: "30% 40%" } },
        { vt: "trang-chu/hero/anh-chinh", alt: "Alt mới chính", chuThich: "Chú thích chính", tieuDiem: { pc: "50% 90%", mb: "50% 80%" } },
      ],
      dauDienThoai: 2,
    });
    const html = ve(c);
    expect(html).toContain("TIÊU ĐỀ MỚI");
    expect(html).toContain('href="tel:0900000000"');
    expect(html).toContain('data-so-anh="2"');
    expect(html).toContain('data-chinh-mb="2"');
    const imgs = [...html.matchAll(/<img[^>]*>/g)].map((x) => x[0]);
    expect(imgs).toHaveLength(2);
    expect(imgs[0]).toContain('alt="Alt mới hai"');
    expect(imgs[0]).toContain('data-vt="trang-chu/hero/anh-2"');
    expect(imgs[0]).toContain("--v3-hero-vt:10% 20%");
    expect(imgs[0]).toContain("115b2c0af08632a373b177181586bc33");
    expect(imgs[1]).toContain('alt="Alt mới chính"');
    expect(imgs[1]).toContain('loading="eager"');
  });

  it("[HSL-05] ô không có trong cấu hình gốc bị bỏ; bỏ hết ⇒ về cấu hình gốc (không bao giờ hero rỗng)", () => {
    const lech = { ...macDinh, slides: [{ ...macDinh.slides[0]!, vt: "trang-chu/hero/anh-9" }] } as unknown as CauHinhHero;
    expect(heroHien(GOC, lech).slides.map((s) => s.vt)).toEqual([...HERO_VT]);
    expect(heroHien(GOC, lech).nhan).toBe(GOC.nhan);
  });

  it("[HSL-06] dòng DB hỏng / sai luật ⇒ null; lịch sử: bỏ phần tử hỏng, trùng liền kề không đẩy, cắt 10, khôi phục giữ bản đang chạy", () => {
    expect(phanTichBanHero("{không phải json")).toBeNull();
    expect(phanTichBanHero(JSON.stringify({ ...macDinh, hanhDongChinh: { nhan: "x", href: "javascript:alert(1)" } }))).toBeNull();
    expect(phanTichBanHero(JSON.stringify({ macDinh: true }))).toEqual({ loai: "mac-dinh" });
    const raw = JSON.stringify([{ luc: "2026-12-10T00:00:00.000Z", ban: macDinh }, { luc: "x", ban: macDinh }, 5, { luc: "2026-12-09T00:00:00.000Z", ban: { macDinh: true } }]);
    const ds = phanTichLichSuHero(raw);
    expect(ds.map((b) => b.loai)).toEqual(["cau-hinh", "mac-dinh"]);
    expect(dayVaoLichSuHero(ds, { loai: "cau-hinh", cauHinh: macDinh }, "2026-12-11T00:00:00.000Z")).toHaveLength(2);
    let dai = ds;
    for (let i = 0; i < 15; i++) dai = dayVaoLichSuHero(dai, { loai: "cau-hinh", cauHinh: cfg({ moTa: `b${i}` }) }, "2026-12-11T00:00:00.000Z");
    expect(phanTichLichSuHero(dongGoiLichSuHero(dai))).toHaveLength(LS_TOI_DA);
    const kq = khoiPhucHero(ds, 1, { loai: "cau-hinh", cauHinh: cfg({ moTa: "đang chạy" }) }, "2026-12-11T00:00:00.000Z");
    expect(kq?.chay).toEqual({ loai: "mac-dinh" });
    expect(kq?.lichSu[0]).toMatchObject({ loai: "cau-hinh", cauHinh: { moTa: "đang chạy" } });
    expect(khoiPhucHero(ds, 7, { loai: "mac-dinh" }, "x")).toBeNull();
  });

  it("[HSL-07] mọi ô hero trong luật admin đã đăng ký trong sổ vị trí ảnh D2 (đổi tệp ảnh đi đúng một đường duyệt)", () => {
    const so = new Set(soViTri().map((v) => v.vt));
    for (const vt of HERO_VT) expect(so.has(vt), vt).toBe(true);
  });

  it("[HSL-08] nút trước / sau / tạm dừng: máy chủ vẽ sẵn khung nút (không xô bố cục); CSS chỉ dùng token, vùng bấm 44px", () => {
    const html = ve(null);
    expect(html).toContain('class="pub-hero-dk"');
    expect(html.match(/class="pub-hero-dk-nut"/g)).toHaveLength(3);
    expect(html).toContain('aria-label="Ảnh trước"');
    expect(html).toContain('aria-label="Tạm dừng ảnh tự chuyển"');
    expect(css).toMatch(/\.pub-hero-dk-nut \{[^}]*width: 44px; height: 44px;/);
    expect(css).toMatch(/\.pub-hero-dk-nut:focus-visible/);
    expect(css).toMatch(/\.pub-hero-dk-nut\[data-an\] \{ visibility: hidden; \}/);
  });

  it("[HSL-09] XoayAnhHero: sau / trước đổi ngay và đếm lại nhịp; tạm dừng ⇒ không tự chuyển; phát tiếp ⇒ chuyển lại; giảm chuyển động ⇒ nút dừng ẩn (giữ chỗ), nút trước / sau vẫn chạy", async () => {
    const { act } = await import("react");
    const { createRoot } = await import("react-dom/client");
    const { XoayAnhHero } = await import("../../../ui/xoay-anh-hero");
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    vi.useFakeTimers();
    try {
      for (const giam of [false, true]) {
        window.matchMedia = ((q: string) => ({ matches: giam && q.includes("reduce"), media: q })) as unknown as typeof window.matchMedia;
        const khung = document.createElement("section");
        khung.className = "pub-hero";
        khung.dataset.anhHien = "1";
        document.body.append(khung);
        const root = createRoot(khung);
        act(() => root.render(<XoayAnhHero soAnh={3} chuThich={["A", "B", "C"]} />));
        const nut = (nhan: string) => khung.querySelector<HTMLButtonElement>(`button[aria-label="${nhan}"]`);
        const bam = (nhan: string) => act(() => nut(nhan)!.click());
        bam("Ảnh sau");
        expect(khung.dataset.anhHien).toBe("2");
        expect(khung.querySelector(".pub-hero-dk-doc")?.textContent).toBe("Ảnh 2 trên 3: B");
        bam("Ảnh trước");
        bam("Ảnh trước");
        expect(khung.dataset.anhHien).toBe("3");
        if (giam) {
          // Nút dừng giữ chỗ nhưng ẩn + tắt (không có gì tự chuyển).
          expect(nut("Tạm dừng ảnh tự chuyển")?.disabled).toBe(true);
          expect(nut("Tạm dừng ảnh tự chuyển")?.hasAttribute("data-an")).toBe(true);
          act(() => vi.advanceTimersByTime(20_000));
          expect(khung.dataset.anhHien).toBe("3");
        } else {
          act(() => vi.advanceTimersByTime(5_000));
          expect(khung.dataset.anhHien).toBe("3");
          act(() => vi.advanceTimersByTime(1_000));
          expect(khung.dataset.anhHien).toBe("1");
          bam("Tạm dừng ảnh tự chuyển");
          expect(nut("Phát tiếp ảnh tự chuyển")?.getAttribute("aria-pressed")).toBe("true");
          act(() => vi.advanceTimersByTime(30_000));
          expect(khung.dataset.anhHien).toBe("1");
          bam("Phát tiếp ảnh tự chuyển");
          act(() => vi.advanceTimersByTime(6_000));
          expect(khung.dataset.anhHien).toBe("2");
        }
        act(() => root.unmount());
        khung.remove();
      }
    } finally {
      vi.useRealTimers();
    }
  });

  it("[HSL-10] điện thoại: chú thích đọc ra theo slide đang HIỆN (slide `chinhMb` đổi vai với slide 1)", async () => {
    const { slideDangHien } = await import("../../../ui/xoay-anh-hero");
    expect([1, 2, 3].map((h) => slideDangHien(h, 3, true))).toEqual([3, 2, 1]);
    expect([1, 2, 3].map((h) => slideDangHien(h, 3, false))).toEqual([1, 2, 3]);
    expect([1, 2, 3].map((h) => slideDangHien(h, undefined, true))).toEqual([1, 2, 3]);
  });
});

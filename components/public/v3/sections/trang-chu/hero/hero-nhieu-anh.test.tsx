// @vitest-environment jsdom
// Owner 07/12 — hero trang chủ: ảnh chính căn vào học viên (không căn trần nhà) + 3 ảnh xoay bằng CSS, ảnh chính vẫn là LCP.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { trangTrangChu } from "../../../trang/trang-chu";
import { khoiHeroTrangChu } from "./dinh-nghia";
import { Hero, type HeroProps } from "./index";

const heroCauHinh = trangTrangChu.zones.main[0]!;
const props = heroCauHinh.props as HeroProps;
const css = readFileSync(resolve(process.cwd(), "components/public/v3/sections/trang-chu/pub3-trang-chu.css"), "utf8");

describe("[HERO3] hero trang chủ ba ảnh", () => {
  it("[HERO3-01] cấu hình: ba ảnh, mỗi ảnh một khoá vị trí riêng, ảnh chính căn đáy (không còn mặc định 35% chỉ thấy trần)", () => {
    expect(heroCauHinh.khoi.key).toBe("pub.trang-chu.hero");
    expect(khoiHeroTrangChu.props.safeParse(props).success).toBe(true);
    expect(props.tieuDiemAnh?.pc).toBe("50% 100%");
    expect(props.anhThem).toHaveLength(2);
    const vt = [props.anh, ...(props.anhThem ?? []).map((a) => a.anh)].map((a) => (a.loai === "thiet-ke" ? a.vt : null));
    expect(vt).toEqual(["trang-chu/hero/anh-chinh", "trang-chu/hero/anh-2", "trang-chu/hero/anh-3"]);
  });

  it("[HERO3-02] vẽ: ba <img>, chỉ ảnh chính là ưu tiên (LCP), ảnh xoay mang thứ tự + điểm căn qua biến CSS; chú thích xoay ẩn với trình đọc màn hình", () => {
    const html = renderToStaticMarkup(<Hero props={props} />);
    expect(html).toContain('data-so-anh="3" data-anh-hien="1"');
    expect((html.match(/<img /g) ?? []).length).toBe(3);
    expect((html.match(/pub-hero-anh-xoay/g) ?? []).length).toBe(2);
    expect(html).toContain('data-thu-tu="2"');
    expect(html).toContain('data-thu-tu="3"');
    expect(html).toContain("--v3-hero-vt:50% 100%");
    expect(html).toContain('aria-hidden="true"><span data-thu-tu="1">');
    // ảnh chính tải ưu tiên; ảnh xoay không chen LCP
    const imgs = html.match(/<img [^>]*>/g) ?? [];
    expect(imgs[0]).not.toContain('loading="lazy"');
    expect(imgs[1]).toContain('loading="lazy"');
  });

  it("[HERO3-03] không có ảnh thêm ⇒ hero một ảnh như cũ (một <img>, chú thích tĩnh)", () => {
    const { anhThem: _bo, tieuDiemAnh: _bo2, ...mot } = props;
    const html = renderToStaticMarkup(<Hero props={mot} />);
    expect((html.match(/<img /g) ?? []).length).toBe(1);
    expect(html).not.toContain("pub-hero-chu-thich-xoay");
    expect(html).not.toContain("--v3-hero-vt");
    expect(html).not.toContain("<span hidden");
    expect(html).not.toContain("data-chinh-mb");
  });

  it("[HERO3-04] lược đồ: tối đa 2 ảnh thêm; điểm căn chỉ nhận «x% y%» 0–100 (chặn chèn CSS)", () => {
    const them = props.anhThem!;
    expect(khoiHeroTrangChu.props.safeParse({ ...props, anhThem: [...them, them[0]] }).success).toBe(false);
    for (const xau of ["50% 101%", "center", "50% 50%; background:url(x)", "var(--x)", "50%  50%"]) {
      expect(khoiHeroTrangChu.props.safeParse({ ...props, tieuDiemAnh: { pc: xau } }).success, xau).toBe(false);
    }
  });

  it("[HERO3-05] CSS: điểm căn đọc từ biến --v3-* (không đẻ biến --pub-*); ảnh xoay chỉ hiện theo data-anh-hien; chuyển mờ ≤ 0,6 giây; giảm chuyển động ⇒ không chuyển mờ; không @keyframes", () => {
    expect(css).toContain("object-position: var(--v3-hero-vt, center 35%)");
    expect(css).toContain('.page .pub3 .pub-hero[data-anh-hien="2"] img.pub-hero-anh-xoay[data-thu-tu="2"]');
    expect(css).toContain('.page .pub3 .pub-hero[data-anh-hien="3"] img.pub-hero-anh-xoay[data-thu-tu="3"]');
    expect(css).toMatch(/\.pub-hero-chu-thich-xoay > span \{ opacity: 0; transition: opacity 0\.6s ease; \}/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.page \.pub3 \.pub-hero img\.pub-hero-anh-xoay,\s*\.page \.pub3 \.pub-hero-chu-thich-xoay > span \{ transition: none; \}/);
    expect(css).not.toContain("@keyframes");
    expect(css).not.toContain("--pub-hero-vt");
  });

  it("[HERO3-07] điện thoại: ảnh 3 đứng đầu (Owner 09/12) — khung mang data-chinh-mb=\"3\", ảnh 3 tải ngay; CSS đảo vai ảnh 3 với ảnh chính chỉ trong khung ≤ 640px", () => {
    expect(props.anhChinhDienThoai).toBe(3);
    const html = renderToStaticMarkup(<Hero props={props} />);
    expect(html).toContain('data-anh-hien="1" data-chinh-mb="3"');
    const imgs = html.match(/<img [^>]*>/g) ?? [];
    expect(imgs[2]).toContain('data-thu-tu="3"');
    expect(imgs[2]).not.toContain('loading="lazy"');
    // khai số lớn hơn số ảnh ⇒ bỏ qua, không đảo vai một ảnh không có
    const motAnh = renderToStaticMarkup(<Hero props={{ ...props, anhThem: props.anhThem!.slice(0, 1) }} />);
    expect(motAnh).not.toContain("data-chinh-mb");
    for (const xau of [1, 4, "3"]) expect(khoiHeroTrangChu.props.safeParse({ ...props, anhChinhDienThoai: xau }).success, String(xau)).toBe(false);
    const mb = css.slice(css.indexOf("@media (max-width: 639.98px)"));
    const h = '.page .pub3 .pub-hero[data-chinh-mb="3"]';
    expect(mb).toContain(`${h}[data-anh-hien="1"] img.pub-hero-anh-xoay[data-thu-tu="3"],`);
    expect(mb).toContain(`${h}[data-anh-hien="3"] .pub-hero-chu-thich-xoay > span[data-thu-tu="1"] { opacity: 1; }`);
    expect(mb).toContain(`${h}[data-anh-hien="3"] img.pub-hero-anh-xoay[data-thu-tu="3"],`);
    expect(mb).toContain(`${h}[data-anh-hien="1"] .pub-hero-chu-thich-xoay > span[data-thu-tu="1"] { opacity: 0; }`);
    expect(css.slice(0, css.indexOf("@media (max-width: 639.98px)"))).not.toContain("data-chinh-mb");
  });

  it("[HERO3-06] XoayAnhHero: đổi data-anh-hien 1→2→3→1 mỗi 6 giây; giảm chuyển động ⇒ đứng ở 1; tab ẩn ⇒ không đổi", async () => {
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
        act(() => root.render(<XoayAnhHero soAnh={3} />));
        const thay: string[] = [];
        for (let k = 0; k < 3; k++) {
          act(() => vi.advanceTimersByTime(6000));
          thay.push(khung.dataset.anhHien ?? "");
        }
        expect(thay, `giam=${giam}`).toEqual(giam ? ["1", "1", "1"] : ["2", "3", "1"]);
        act(() => root.unmount());
        khung.remove();
      }
    } finally {
      vi.useRealTimers();
    }
  });

  it("[HERO3-08] ≥640px: cụm nút lên góc phải trên (khỏi vùng nút nổi .fab ở đáy phải — đo TEST 11/12, 1440×900 bị đè); <640px giữ chỗ cũ", () => {
    const khoi = css.match(/@media \(min-width: 640px\) \{([^}]*\})\s*\}/);
    expect(khoi, "thiếu khối @media (min-width: 640px) cho .pub-hero-dk").not.toBeNull();
    expect(khoi![1]).toMatch(/\.page \.pub3 \.pub-hero-dk \{[^}]*position: absolute;[^}]*top: 120px;[^}]*right: var\(--v3-le-ngang\);/);
    // Không còn rule desktop nào kéo cụm nút xuống đáy.
    expect(css).not.toMatch(/\.pub-hero-dk \{[^}]*bottom:/);
  });
});

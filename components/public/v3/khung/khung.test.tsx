// @vitest-environment jsdom
// PS-v3 KHUNG — header / menu Mobile Web / chân trang V3: nguồn nav chung, ranh giới cờ, OD-06, pháp lý BCT, nối layout.
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/khoa-hoc/sata3" }));

import { LEGAL_PAGES } from "@/lib/legal-pages";
import { SATA_ROBO_CONTACT } from "@/lib/locations";
import { ChanTrangV3 } from "./chan-trang";
import { DauTrangDao } from "./dau-trang-dao";
import { dangO, dungMegaKhoaHoc, dungMucNav } from "./nav";

const GOC = process.cwd();
const doc = (p: string) => readFileSync(resolve(GOC, p), "utf8").replace(/\r\n/g, "\n");
const boChuThich = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
const TAT = { tuSach: false, sucKhoe: false };
const BAT = { tuSach: true, sucKhoe: true };
/** Cờ thương mại (layout đọc `routeV3DuocGoiTen`): TEST/PROD hiện đều gọi tên cả `khoa-online` lẫn `gio-hang`. */
const TM_BAT = { khoaOnline: true, gioHang: true };
const TM_TAT = { khoaOnline: false, gioHang: false };

describe("[PUB3-KH-01] nguồn nav chung", () => {
  it("[PUB3-KH-01a] cờ cổng tắt hết ⇒ không có nhóm «Góc gia đình»; thứ tự đúng khung Figma", () => {
    expect(dungMucNav(false, TAT).map((m) => m.nhan)).toEqual(["Trang chủ", "Khoá học", "Hệ sinh thái Sata", "Tin tức", "Liên hệ"]);
  });

  it("[PUB3-KH-01b] một mục bật ⇒ liên kết thường; từ hai mục ⇒ nhóm, đứng ngay sau «Khoá học»", () => {
    const mot = dungMucNav(true, TAT);
    expect(mot.map((m) => m.kieu)).toEqual(["lien-ket", "khoa-hoc", "lien-ket", "he-sinh-thai", "lien-ket", "lien-ket"]);
    const nhieu = dungMucNav(true, BAT);
    expect(nhieu[2]).toMatchObject({ kieu: "goc", nhan: "Góc gia đình" });
    expect(nhieu[2]!.kieu === "goc" && nhieu[2]!.nhom.map((g) => g.ma)).toEqual(["disc", "tu-sach", "suc-khoe"]);
  });

  it("[PUB3-KH-01c] KHÔNG có liên kết chết: «Học cụ» (ẩn theo BCT) vắng; mọi đích có route thật", () => {
    const muc = dungMucNav(true, BAT, true, true);
    const nhan = muc.map((m) => m.nhan).join("|");
    expect(nhan).not.toMatch(/Học cụ/);
    const href = muc.flatMap((m): string[] => (m.kieu === "goc" ? m.nhom.map((g) => g.href) : m.kieu === "he-sinh-thai" ? m.nhom.flatMap((g) => (g.href === null ? [] : [g.href])) : [m.href]));
    expect(href).toContain("/nhuong-quyen");
    for (const h of href) {
      const thu = h === "/" ? "app/(public)/page.tsx" : `app/(public)${h}/page.tsx`;
      expect(existsSync(resolve(GOC, thu)), h).toBe(true);
    }
  });

  it("[PUB3-KH-01d] bảng Khoá học lấy tên/lớp từ nội dung khoá của repo; mỗi đích là khoá có trang", () => {
    const m = dungMegaKhoaHoc();
    expect(m.theoLop.map((k) => k.href)).toEqual(["/khoa-hoc/sata3", "/khoa-hoc/sata4", "/khoa-hoc/sata5", "/khoa-hoc/sata6", "/khoa-hoc/sata7"]);
    expect(m.luyenThi.map((k) => k.href)).toEqual(["/khoa-hoc/sata1", "/khoa-hoc/sata2", "/khoa-hoc/combo-sata1-sata2", "/khoa-hoc/sata8"]);
    expect(m.theoLop[0]).toMatchObject({ ten: "Sata3 · Ươm mầm tài năng", phu: "Lớp 1–2" });
    expect(m.luyenThi[2]!.ten).toBe("Combo Sata1 + Sata2");
    expect(existsSync(resolve(GOC, "app/(public)/khoa-hoc/[slug]/page.tsx"))).toBe(true);
    expect(existsSync(resolve(GOC, "app/(public)/khoa-hoc/laptrinhrobot/page.tsx"))).toBe(true);
  });

  it("[PUB3-KH-01f] khoá online GỘP vào mục «Khoá học» (Owner 02/01/2027): không có mục riêng; `hrefOnline` CHỈ khi cờ `khoa-online` bật, trỏ /khoa-online (có route)", () => {
    expect(dungMucNav(false, TAT, true).map((m) => m.nhan)).toEqual(["Trang chủ", "Khoá học", "Hệ sinh thái Sata", "Tin tức", "Liên hệ"]);
    expect(dungMucNav(true, BAT, true)[1]).toEqual({ kieu: "khoa-hoc", nhan: "Khoá học", href: "/khoa-hoc", hrefOnline: "/khoa-online" });
    expect(dungMucNav(true, BAT, false)[1]).toEqual({ kieu: "khoa-hoc", nhan: "Khoá học", href: "/khoa-hoc" });
    expect(existsSync(resolve(GOC, "app/(public)/khoa-online/page.tsx"))).toBe(true);
  });

  it("[PUB3-KH-01g] nhóm «Hệ sinh thái Sata» (Owner 02/01/2027): Về chúng tôi · Nhượng quyền (CHỈ khi cờ bật) · Đầu tư (chưa mở, không có đích)", () => {
    const nhom = (co: boolean) => dungMucNav(true, BAT, true, co).flatMap((m) => (m.kieu === "he-sinh-thai" ? m.nhom.map((g) => [g.nhan, g.href]) : []));
    expect(nhom(true)).toEqual([["Về chúng tôi", "/ve-chung-toi"], ["Nhượng quyền", "/nhuong-quyen"], ["Đầu tư", null]]);
    expect(nhom(false)).toEqual([["Về chúng tôi", "/ve-chung-toi"], ["Đầu tư", null]]);
  });

  it("[PUB3-KH-01e] mục đang đứng: `/` chỉ khớp `/`; `/khoa-hoc/sata3` thuộc «Khoá học» chứ không thuộc «Tin tức»", () => {
    expect(dangO("/", "/")).toBe(true);
    expect(dangO("/khoa-hoc/sata3", "/")).toBe(false);
    expect(dangO("/khoa-hoc/sata3", "/khoa-hoc")).toBe(true);
    expect(dangO("/khoa-hoc-moi", "/khoa-hoc")).toBe(false);
    expect(dangO(null, "/khoa-hoc")).toBe(false);
  });
});

/** Slot danh mục online giả (bản thật là server component đọc DB — `danh-muc-online.tsx`, test riêng). */
const SLOT_ONLINE = {
  bang: (
    <ul data-testid="slot-bang">
      <li>
        <a href="/khoa-online?danh-muc=dm-a">Danh mục A</a>
      </li>
    </ul>
  ),
  diDong: (
    <li>
      <a href="/khoa-online?danh-muc=dm-a">Danh mục A</a>
    </li>
  ),
};
const dau = (co = BAT, tm = TM_BAT, nq = true) => (
  <DauTrangDao muc={dungMucNav(true, co, tm.khoaOnline, nq)} khoa={dungMegaKhoaHoc()} thuongMai={tm} soDienThoai="0837.312.860" soTho="0837312860" khoaOnline={tm.khoaOnline ? SLOT_ONLINE : undefined} />
);

describe("[PUB3-KH-02] header + menu Mobile Web", () => {
  it("[PUB3-KH-02a] header có đăng nhập, nút học thử đúng đích, gọi điện thoại ở menu; «Khoá học» đang đứng chỉ sau khi gắn (không lệch hydrate)", () => {
    const html = renderToStaticMarkup(dau());
    expect(html).not.toContain('aria-current="page"'); // SSR: chưa đánh dấu
    render(dau());
    expect(screen.getAllByRole("link", { name: "Đăng nhập" })[0]!.getAttribute("href")).toBe("/login");
    expect(screen.getAllByRole("link", { name: "Đăng ký học thử" })[0]!.getAttribute("href")).toBe("/lien-he?free-trial=true");
    expect(screen.getAllByRole("link", { name: "Khoá học" })[0]!.getAttribute("aria-current")).toBe("page");
  });

  it("[PUB3-KH-02b] menu Mobile Web mở bằng nút ☰: đủ mọi mục của header + đăng nhập + học thử; Esc đóng", () => {
    render(dau());
    fireEvent.click(screen.getByRole("button", { name: "Mở menu" }));
    const hop = screen.getByRole("dialog", { name: "Menu điều hướng" });
    const nhan = within(hop).getAllByRole("link").map((a) => a.textContent);
    expect(nhan).toEqual(expect.arrayContaining(["Trang chủ", "Tin tức", "Liên hệ", "Đăng nhập", "Đăng ký học thử"]));
    expect(within(hop).getByRole("button", { name: "Khoá học" })).toBeTruthy();
    expect(within(hop).getByRole("button", { name: "Góc gia đình" })).toBeTruthy();
    fireEvent.click(within(hop).getByRole("button", { name: "Hệ sinh thái Sata" }));
    expect(within(hop).getByRole("link", { name: "Về chúng tôi" }).getAttribute("href")).toBe("/ve-chung-toi");
    expect(within(hop).getByRole("link", { name: "Nhượng quyền" }).getAttribute("href")).toBe("/nhuong-quyen");
    expect(within(hop).queryByRole("link", { name: /Đầu tư/ })).toBeNull();
    expect(within(hop).getByText("Đầu tư · Sắp ra mắt")).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("[PUB3-KH-02c] menu: bấm nhóm «Khoá học» xổ đủ 9 khoá + lộ trình 5 năm + tất cả, rồi phần «Khoá online» = danh mục + tất cả; mỗi lần một nhóm; bấm danh mục online thì đóng menu", () => {
    render(dau());
    fireEvent.click(screen.getByRole("button", { name: "Mở menu" }));
    const hop = screen.getByRole("dialog");
    fireEvent.click(within(hop).getByRole("button", { name: "Khoá học" }));
    // 11 đích `/khoa-hoc*`; «Luyện thi RoboSim online» bỏ 22/12 (trang chuyển hướng sang /khoa-online).
    expect(within(hop).getAllByRole("link").filter((a) => a.getAttribute("href")?.startsWith("/khoa-hoc"))).toHaveLength(11);
    expect(hop.querySelector('a[href*="luyenthirobosim"]')).toBeNull();
    expect(within(hop).queryByRole("button", { name: "Khoá online" })).toBeNull();
    expect(within(hop).getByText("HỌC TẠI TRUNG TÂM")).toBeTruthy();
    expect(within(hop).getByText("KHOÁ ONLINE")).toBeTruthy();
    expect(within(hop).getByRole("link", { name: "Danh mục A" }).getAttribute("href")).toBe("/khoa-online?danh-muc=dm-a");
    expect(within(hop).getByRole("link", { name: "Tất cả khoá online" }).getAttribute("href")).toBe("/khoa-online");
    fireEvent.click(within(hop).getByRole("button", { name: "Góc gia đình" }));
    expect(within(hop).queryByRole("link", { name: "Sata3 · Ươm mầm tài năng" })).toBeNull();
    expect(within(hop).queryByRole("link", { name: "Tất cả khoá online" })).toBeNull();
    expect(within(hop).getByRole("link", { name: "Khám phá DISC" })).toBeTruthy();
    fireEvent.click(within(hop).getByRole("button", { name: "Khoá học" }));
    fireEvent.click(within(hop).getByRole("link", { name: "Danh mục A" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("[PUB3-KH-02d] bảng xổ: bấm mũi tên mở / đóng, aria-expanded đổi; Esc đóng và trả tiêu điểm về mũi tên", () => {
    render(dau());
    const mui = screen.getByTestId("khoa-hoc-header");
    expect(mui.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(mui);
    expect(mui.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("region", { name: "Khoá học" })).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("region", { name: "Khoá học" })).toBeNull();
    expect(document.activeElement).toBe(mui);
  });

  it("[PUB3-KH-02e] bảng «Góc gia đình»: mỗi lối vào là liên kết tới đúng trang cổng, kèm mô tả", () => {
    render(dau());
    fireEvent.click(screen.getByTestId("goc-header"));
    const bang = screen.getByTestId("goc-header-panel");
    for (const ma of ["disc", "tu-sach", "suc-khoe"]) expect(within(bang).getByTestId(`goc-header-${ma}`)).toBeTruthy();
    expect(within(bang).getByTestId("goc-header-tu-sach").getAttribute("href")).toBe("/tu-sach");
  });

  it("[PUB3-KH-02f] bảng «Hệ sinh thái Sata»: hai liên kết thật, «Đầu tư» chỉ là chữ kèm «Sắp ra mắt»; cờ nhượng quyền tắt ⇒ không có lối vào", () => {
    render(dau());
    fireEvent.click(screen.getByTestId("he-sinh-thai-header"));
    const bang = screen.getByTestId("he-sinh-thai-header-panel");
    expect(within(bang).getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(["/ve-chung-toi", "/nhuong-quyen"]);
    expect(within(bang).getByText("Đầu tư").closest("a")).toBeNull();
    expect(within(bang).getByText("Sắp ra mắt")).toBeTruthy();
    cleanup();
    render(dau(BAT, TM_BAT, false));
    fireEvent.click(screen.getByTestId("he-sinh-thai-header"));
    expect(document.querySelector('a[href="/nhuong-quyen"]')).toBeNull();
  });
});

describe("[PUB3-KH-03] OD-06: lời mời học thử còn bị CSS ẩn khi có cảnh báo sức khoẻ", () => {
  it("[PUB3-KH-03a] mọi lời mời trong khung đi qua `/lien-he?free-trial` — đúng selector mà suc-khoe-v2.css ẩn", () => {
    const css = doc("app/(public)/pub-design/suc-khoe-v2.css");
    expect(css).toContain('html[data-ggd-an-loi-moi] .page a[href^="/lien-he?free-trial"]');
    const html = renderToStaticMarkup(dau()) + renderToStaticMarkup(<ChanTrangV3 discEnabled congThongTin={BAT} thuongMai={TM_BAT} />);
    const moi = [...html.matchAll(/href="(\/lien-he[^"]*)"/g)].map((m) => m[1]!);
    // header: nút Đăng ký học thử; «Liên hệ» (không kèm ?free-trial) là mục điều hướng thường, không phải lời mời
    expect(moi.filter((h) => h.startsWith("/lien-he?free-trial"))).toEqual(["/lien-he?free-trial=true"]);
    expect(html).not.toMatch(/href="\/lien-he\?(?!free-trial)/);
  });

  it("[PUB3-KH-03b] khung V3 KHÔNG dựng lại `.fab` / `.mbar` / `.ggd-lv` (V2 `FloatingCta` vẫn đứng ngoài nhánh cờ và vẫn bị ẩn bởi CSS cũ)", () => {
    for (const f of ["dau-trang-dao.tsx", "dau-trang.tsx", "chan-trang.tsx", "chan-trang-nhom.tsx"]) {
      expect(boChuThich(doc(`components/public/v3/khung/${f}`)), f).not.toMatch(/["'`\s](fab|mbar|ggd-lv)["'`\s]/);
    }
    const layout = boChuThich(doc("app/(public)/layout.tsx"));
    expect(layout.match(/<FloatingCta/g)).toHaveLength(1);
    expect(layout.match(/<PopupHocThu11/g)).toHaveLength(1);
  });
});

describe("[PUB3-KH-04] ranh giới: khung KHÔNG đọc cờ / env; layout nối đúng", () => {
  it.each(["dau-trang-dao.tsx", "dau-trang.tsx", "chan-trang.tsx", "chan-trang-nhom.tsx", "nav.ts"])("[PUB3-KH-04a] %s không đọc cờ, không đọc process.env", (f) => {
    const s = boChuThich(doc(`components/public/v3/khung/${f}`));
    expect(s).not.toMatch(/process\.env|@\/lib\/flags|isGocGiaDinhV2Enabled|isPublicV3KhungEnabled|danhSachRouteV3|GOC_GIA_DINH_V2/);
  });

  it("[PUB3-KH-04b] layout: `AnLoiMoiSom` đứng TRƯỚC cả hai nhánh header; chỉ một lời gọi cờ khung; dòng GGD nguyên văn", () => {
    const s = doc("app/(public)/layout.tsx");
    const ai = s.indexOf("<AnLoiMoiSom />");
    expect(ai).toBeGreaterThan(-1);
    expect(ai).toBeLessThan(s.indexOf("<DauTrangV3"));
    expect(ai).toBeLessThan(s.indexOf("<Header "));
    expect(s.match(/isPublicV3KhungEnabled\s*\(/g)).toHaveLength(1);
    // [PUB3-KH-04c] khung V3 ⇒ không nạp fx.js (Owner 01/12: bỏ viền cam khi rê chuột)
    expect(s).toContain("<PubRoot fx={!khungV3}>");
    expect(s).toContain("{isGocGiaDinhV2Enabled() && isSucKhoeEnabled() ? <AnLoiMoiSom /> : null}");
    // cờ TẮT ⇒ đúng khung V2: Header + SiteFooter còn nguyên, cùng props như trước
    // Header V2 giữ DẠNG GGD ĐỌC (tests/disc/luoi-day-noi-co.test.ts): ba cờ viết thẳng, không qua biến.
    expect(s).toContain("<Header discEnabled={isDiscEnabled()} congThongTin={{ tuSach: isTuSachEnabled(), sucKhoe: isSucKhoeEnabled() }} />");
    expect(s).toContain("<SiteFooter />");
  });

  it("[PUB3-KH-04c] bỏ phóng to ≥1920px CHỈ khi khung V3 có mặt: `.page:has([data-pub3-khung])` đưa zoom và --pz về 1; khung phát đúng dấu đó", () => {
    expect(doc("app/(public)/pub-design/pub3-khung.css")).toMatch(/\.page:has\(\[data-pub3-khung\]\)\s*\{\s*zoom:\s*1;\s*--pz:\s*1;\s*\}/);
    const html = renderToStaticMarkup(<ChanTrangV3 discEnabled congThongTin={BAT} thuongMai={TM_BAT} />);
    expect(html).toContain('data-pub3-khung="chan"');
  });
});

describe("[PUB3-KH-05] chân trang giữ phần pháp lý (hồ sơ BCT)", () => {
  const html = renderToStaticMarkup(<ChanTrangV3 discEnabled congThongTin={BAT} thuongMai={TM_BAT} />);

  it("[PUB3-KH-05a] đủ nhãn chính sách đúng nguyên văn từ lib/legal-pages + hai trang phụ + trang mục lục", () => {
    for (const p of LEGAL_PAGES) expect(html, p.label).toContain(`>${p.label.replace(/&/g, "&amp;")}</a>`);
    expect(html).toContain(">Chính sách của website</a>");
    expect(html).toContain(">Điều khoản sử dụng</a>");
    expect(html).toContain(">Quyền riêng tư</a>");
  });

  it("[PUB3-KH-05b] khối pháp nhân (mã số doanh nghiệp, cơ quan cấp, địa chỉ) + MST + hotline + email lấy từ lib/locations", () => {
    expect(html).toContain(`Mã số doanh nghiệp: ${SATA_ROBO_CONTACT.businessCode}`);
    expect(html).toContain(SATA_ROBO_CONTACT.businessCodeIssuer);
    expect(html).toContain(SATA_ROBO_CONTACT.address);
    expect(html).toContain(`MST ${SATA_ROBO_CONTACT.businessCode}`);
    expect(html).toContain('href="tel:0837312860"');
    expect(html).toContain(SATA_ROBO_CONTACT.emails.general);
  });

  it("[PUB3-KH-05c] cột «Góc gia đình» chỉ có khi cờ bật; liên kết cột Khoá học/Sata Robo đều có route", () => {
    expect(renderToStaticMarkup(<ChanTrangV3 discEnabled={false} congThongTin={TAT} thuongMai={TM_BAT} />)).not.toContain("Góc gia đình");
    expect(html).toContain("Góc gia đình");
    expect(html).not.toContain("luyenthirobosim"); // Owner 22/12: trang chuyển hướng sang /khoa-online (cột «Cửa hàng» đã có «Khoá online»)
    for (const h of ["/khoa-hoc/sata3", "/khoa-hoc/laptrinhrobot", "/ve-chung-toi", "/tin-tuc", "/tuyen-dung", "/lien-he"]) {
      const thu = `app/(public)${h}/page.tsx`;
      expect(existsSync(resolve(GOC, thu)) || existsSync(resolve(GOC, thu.replace("sata3", "[slug]"))), h).toBe(true);
    }
  });

  it("[PUB3-KH-05d] chân trang chỉ có MỘT khối pháp nhân và một nav chính sách", () => {
    expect(html.match(/Mã số doanh nghiệp/g)).toHaveLength(1);
    expect(html.match(/aria-label="Chính sách &amp; điều khoản"/g)).toHaveLength(1);
  });
});

describe("[PUB3-KH-09] nút nổi Mobile Web: bỏ nút gọi trùng với «Gọi ngay» của thanh đáy", () => {
  const css = boChuThich(doc("app/(public)/pub-design/pub3-khung.css"));

  it("[PUB3-KH-09a] ≤860px, trang khung V3 còn `.mbar`: ẩn ĐÚNG liên kết `tel:` con của `.fab`", () => {
    const khoi = css.match(/@media \(max-width: 860px\) \{([\s\S]*?)\n\}/);
    expect(khoi?.[1]).toMatch(/\.page:has\(\[data-pub3-khung\]\):not\(:has\(\[data-pub3-tdd\]\)\) \.fab > a\[href\^="tel:"\] \{ display: none; \}/);
    expect(khoi?.[1]).not.toMatch(/\.fab\s*\{|\.mbar\s*\{|data-canh-bao-y-te/);
  });

  it("[PUB3-KH-09b] thanh đáy V2 vẫn mang «Gọi ngay» cùng số `tel:` (không mất lối gọi trên điện thoại)", () => {
    const f = doc("components/public/floating-cta.tsx");
    const mbar = f.slice(f.indexOf('className="mbar"'));
    expect(mbar).toMatch(/href=\{`tel:\$\{SATA_ROBO_PHONE\.tho\}`\}[\s\S]*?Gọi ngay/);
    expect(doc("app/(public)/pub-design/chung.css")).toMatch(/@media \(max-width:860px\)\{[\s\S]*?:where\(\.page\) \.mbar\{display:flex/);
  });
});

describe("[PUB3-KH-10] chế độ tập trung DISC (Figma 258:114829): màn làm bài không có header/footer site", () => {
  const css = boChuThich(doc("app/(public)/pub-design/pub3-khung.css"));

  it("[PUB3-KH-10a] CSS ẩn ĐÚNG hai khung V3 khi main chứa thanh làm bài `.dv2-dau` — không chạm nút nổi (OD-06)", () => {
    expect(css).toMatch(/\.page \[data-pub3-khung="dau"\]:has\(~ main \.dv2-dau\)/);
    expect(css).toMatch(/\.page main:has\(\.dv2-dau\) ~ \[data-pub3-khung="chan"\]\s*\{\s*display:\s*none;\s*\}/);
    // Màn «Robot lộ diện» (thanh `.dv2-lo-dau`, Figma 258:152431) cũng ẩn hai khung.
    expect(css).toMatch(/\.page \[data-pub3-khung="dau"\]:has\(~ main \.dv2-lo-dau\)/);
    expect(css).toMatch(/\.page main:has\(\.dv2-lo-dau\) ~ \[data-pub3-khung="chan"\]\s*\{\s*display:\s*none;\s*\}/);
    const luat = css.split("}").filter((r) => /\.dv2-(?:lo-)?dau\b/.test(r));
    expect(luat.length).toBeGreaterThan(0);
    for (const r of luat) expect(r).not.toMatch(/\.fab|\.mbar|data-canh-bao-y-te/);
  });

  it("[PUB3-KH-10b] layout: header V3 đứng TRƯỚC <main>, footer V3 SAU <main> (điều kiện để bộ chọn `~` khớp)", () => {
    const l = doc("app/(public)/layout.tsx");
    const iDau = l.indexOf("<DauTrangV3");
    const iMain = l.indexOf("<main");
    const iChan = l.indexOf("<ChanTrangV3");
    expect(iDau).toBeGreaterThan(-1);
    expect(iDau).toBeLessThan(iMain);
    expect(iMain).toBeLessThan(iChan);
  });

  it("[PUB3-KH-10c] thanh làm bài vẫn mang class `.dv2-dau` và lối «Thoát» về /disc (không nhốt khách)", async () => {
    const { ThanhDauBai } = await import("@/components/public/disc/v2/thanh-dau-bai");
    const h = renderToStaticMarkup(<ThanhDauBai />);
    expect(h).toContain('class="dv2-dau"');
    expect(h).toMatch(/href="\/disc"[^>]*>[\s\S]*Thoát/);
  });

  it("[PUB3-KH-10d] màn «Robot lộ diện» vẫn mang thanh `.dv2-lo-dau` có lối «Bỏ qua hiệu ứng» (điều kiện để CSS ẩn khung mà không nhốt khách)", () => {
    const m = doc("components/public/disc/v2/mo-man-robot.tsx");
    expect(m).toMatch(/className="dv2-lo-dau"[\s\S]*?Bỏ qua hiệu ứng/);
  });
});

describe("[PUB3-KH-11] lối vào khoá online và giỏ hàng (cờ do layout truyền, từng lối theo cờ của chính trang đích)", () => {
  const hrefCo = (html: string, h: string) => html.includes(`href="${h}"`);
  const tepTrang = (h: string) => `app/(public)${h}/page.tsx`;

  it("[PUB3-KH-11a] (Owner 02/01/2027) MỘT mục «Khoá học»: bảng xổ có phần «Khoá online» = danh mục (slot server) + «Tất cả khoá online», CHỈ khi cờ `khoa-online` bật", () => {
    expect(Object.keys(dungMegaKhoaHoc())).toEqual(["theoLop", "luyenThi", "laptrinh"]);

    render(dau(BAT, TM_BAT));
    fireEvent.click(screen.getByTestId("khoa-hoc-header"));
    const bangKhoa = screen.getByRole("region", { name: "Khoá học" });
    expect(bangKhoa.querySelector('a[href*="luyenthirobosim"]')).toBeNull();
    expect(screen.queryByTestId("khoa-online-header")).toBeNull();

    const bang = within(bangKhoa).getByTestId("khoa-hoc-header-online");
    expect(within(bang).getByText("KHOÁ ONLINE")).toBeTruthy();
    expect(within(bang).getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(["/khoa-online?danh-muc=dm-a", "/khoa-online"]);
    // Liên kết danh mục chỉ đổi `?danh-muc=` (pathname không đổi) ⇒ bấm phải tự đóng bảng.
    fireEvent.click(within(bang).getByRole("link", { name: "Danh mục A" }));
    expect(screen.queryByRole("region", { name: "Khoá học" })).toBeNull();
    expect(screen.getByTestId("khoa-hoc-header").getAttribute("aria-expanded")).toBe("false");
    cleanup();

    render(dau(BAT, TM_TAT));
    fireEvent.click(screen.getByTestId("khoa-hoc-header"));
    expect(screen.queryByTestId("khoa-hoc-header-online")).toBeNull();
    expect(document.querySelector('a[href^="/khoa-online"]')).toBeNull();
  });

  it("[PUB3-KH-11b] biểu tượng giỏ ở header: có khi CẢ hai cờ bật (giỏ chỉ chứa khoá online); thiếu một cờ ⇒ không có", () => {
    const bat = renderToStaticMarkup(dau(BAT, TM_BAT));
    const the = bat.match(/<a [^>]*data-testid="gio-header"[^>]*>/)?.[0] ?? "";
    expect(the).toContain('href="/gio-hang"');
    expect(the).toContain('aria-label="Giỏ hàng"');
    expect(existsSync(resolve(GOC, tepTrang("/gio-hang")))).toBe(true);
    for (const tm of [TM_TAT, { khoaOnline: false, gioHang: true }, { khoaOnline: true, gioHang: false }]) {
      expect(hrefCo(renderToStaticMarkup(dau(BAT, tm)), "/gio-hang"), JSON.stringify(tm)).toBe(false);
    }
    // Không nằm trong nhóm bị ẩn dưới 1024px (đăng nhập / học thử): đứng cạnh nút chủ đề, cùng lớp tiện ích 44px.
    render(dau(BAT, TM_BAT));
    const gio = screen.getByTestId("gio-header");
    expect(gio.className).toBe("pub-hd-tien-ich");
    expect(gio.closest(".pub-hd-nhom")).not.toBeNull();
  });

  it("[PUB3-KH-11c] chân trang: cột «Cửa hàng» = Khoá online (+ Giỏ hàng khi cả hai cờ); cờ khoá online tắt ⇒ không có cột", () => {
    const ca = renderToStaticMarkup(<ChanTrangV3 discEnabled congThongTin={BAT} thuongMai={TM_BAT} />);
    expect(ca).toContain("Cửa hàng");
    expect(hrefCo(ca, "/khoa-online") && hrefCo(ca, "/gio-hang")).toBe(true);
    const khongGio = renderToStaticMarkup(<ChanTrangV3 discEnabled congThongTin={BAT} thuongMai={{ khoaOnline: true, gioHang: false }} />);
    expect(hrefCo(khongGio, "/khoa-online")).toBe(true);
    expect(hrefCo(khongGio, "/gio-hang")).toBe(false);
    for (const tm of [TM_TAT, { khoaOnline: false, gioHang: true }]) {
      const h = renderToStaticMarkup(<ChanTrangV3 discEnabled congThongTin={BAT} thuongMai={tm} />);
      expect(h, JSON.stringify(tm)).not.toContain("Cửa hàng");
      expect(hrefCo(h, "/khoa-online") || hrefCo(h, "/gio-hang"), JSON.stringify(tm)).toBe(false);
    }
  });

  it.each(["app/(public)/layout.tsx", "app/not-found.tsx"])("[PUB3-KH-11d] %s đọc cờ bằng `routeV3DuocGoiTen` (phải gọi đúng tên) và truyền `thuongMai` cho CẢ header lẫn chân trang V3", (f) => {
    const s = boChuThich(doc(f));
    expect(s).toMatch(/\{ khoaOnline: routeV3DuocGoiTen\("khoa-online"\), gioHang: routeV3DuocGoiTen\("gio-hang"\) \}/);
    expect(s).toMatch(/<DauTrangV3 [^>]*thuongMai=\{\w+\} \/>/);
    expect(s).toMatch(/<DauTrangV3 [^>]*nhuongQuyen=\{routeV3DuocGoiTen\("nhuong-quyen"\)\}/);
    expect(s).toMatch(/<ChanTrangV3 [^>]*thuongMai=\{\w+\} \/>/);
    expect(s).not.toMatch(/danhSachRouteV3/);
  });

  it("[PUB3-KH-11e] trang đích dùng ĐÚNG điều kiện mà khung dựa vào: /gio-hang đòi gọi đúng tên; /khoa-online bật theo `khoa-online`", () => {
    expect(doc("app/(public)/gio-hang/page.tsx")).toContain('routeV3DuocGoiTen("gio-hang")');
    expect(doc("app/(public)/khoa-online/page.tsx")).toContain('daChuyenV3("khoa-online", danhSachRouteV3())');
  });
});

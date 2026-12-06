// @vitest-environment jsdom
/** [GGD2-LV-*] Lối vào Góc gia đình: trang chủ (cờ tắt không đổi gì) và trang hub (cờ tắt ⇒ 404; không phát quà từ hub). */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const h = vi.hoisted(() => ({ daNhan: [] as string[], moi: {} as Record<string, unknown>, an: true }));

vi.mock("next/link", () => ({ default: ({ prefetch: _boQua, ...p }: { prefetch?: boolean; href: string; children?: ReactNode }) => <a {...p}>{p.children}</a> }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  usePathname: () => "/goc-gia-dinh",
}));
vi.mock("@/components/public/home/home-loader", () => ({ layGiaTrangChu: async () => ({}) }));
vi.mock("@/lib/testimonials", () => ({ getTestimonials: async () => [] }));
vi.mock("@/lib/goc-gia-dinh/cau-hinh", () => ({ boQuaDeMoiVaCapMoi: async (n: string) => h.moi[n] ?? null }));
vi.mock("@/lib/goc-gia-dinh/qua-da-nhan", () => ({ cacBoQuaMoLaiDuoc: async () => h.daNhan }));
// Owner 05/12: lời giới thiệu bộ quà đang TẠM ẨN (mặc định); các ca đối chứng dương bật lại.
vi.mock("@/lib/goc-gia-dinh/an-loi-hua-qua", () => ({ get AN_LOI_HUA_QUA() { return h.an; } }));

import TrangChu from "@/app/(public)/page";
import TrangHub, { dynamic, metadata } from "@/app/(public)/goc-gia-dinh/page";
import { KhoiGocGiaDinhTrangChu } from "./khoi-trang-chu";
import { DanhDauGocGiaDinhV2 } from "../tin-hieu-v2";
import { NhomGocGiaDinh } from "@/components/public/nhom-goc-gia-dinh";
import { MobileNavDrawer } from "@/components/sections/mobile-nav-drawer";
import { mucGocGiaDinh } from "@/lib/public/goc-gia-dinh";
import { boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";
import { nhomHienThi } from "@/lib/disc/ket-qua-cong-khai/cham";

const doc = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");
const bat = (v2: boolean) => {
  vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", v2 ? "true" : "");
  for (const k of ["DISC_ENABLED", "TU_SACH_ENABLED", "SUC_KHOE_ENABLED"]) vi.stubEnv(k, "true");
};
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  h.daNhan = [];
  h.moi = {};
  h.an = true;
});

/** Tên các phần tử con CẤP MỘT của trang (không dựng component con). */
const conCuaTrang = async () => {
  const cay = (await TrangChu()) as ReactElement<{ children: ReactNode[] }>;
  return cay.props.children
    .filter((c): c is ReactElement => isValidElement(c))
    .map((c) => (typeof c.type === "string" ? c.type : (c.type as { name: string }).name));
};

/** Cây của trang chủ TRƯỚC đợt này. */
const TRUOC = ["script", "script", "Hero", "LoiVaoQuaTrangTinh", "KhoaHocSection", "RobotTuLap", "BuoiHocSection", "CamKetSection", "DauTruongSection", "PhanHoiSection", "FaqSection", "LienHeForm"];

describe("[GGD2-LV-01] trang chủ", () => {
  it("cờ V2 TẮT ⇒ cây trang y như trước, không phần tử nào của khối mới", async () => {
    bat(false);
    expect(await conCuaTrang()).toEqual(TRUOC);
  });

  it("ĐỐI CHỨNG cờ BẬT ⇒ đúng một khối mới, đứng sau thanh «Mở quà đã nhận»; phần còn lại giữ nguyên", async () => {
    bat(true);
    const co = await conCuaTrang();
    expect(co.indexOf("KhoiGocGiaDinhTrangChu")).toBe(TRUOC.indexOf("LoiVaoQuaTrangTinh") + 1);
    expect(co.filter((x) => x !== "KhoiGocGiaDinhTrangChu")).toEqual(TRUOC);
  });

  it("trang chủ vẫn là ISR; khối mới chỉ dùng dữ liệu công khai (không cookie / header / DB) ⇒ không biến trang chủ thành trang động", () => {
    const trang = doc("app/(public)/page.tsx");
    expect(trang).toMatch(/^export const revalidate = 60;$/m);
    expect(trang).not.toMatch(/force-dynamic/);
    for (const p of ["components/public/goc-gia-dinh/v2/khoi-trang-chu.tsx", "components/public/goc-gia-dinh/v2/hinh-loi-vao.tsx"]) {
      expect(doc(p), p).not.toMatch(/next\/headers|cookies\(|headers\(|@\/lib\/db|doc-the-qua|qua-da-nhan"|cau-hinh|isGocGiaDinhV2Enabled|process\.env/);
    }
  });

  it("chỉ bày công cụ đang bật; không công cụ nào ⇒ không vẽ gì; không lời mời quà / học thử", () => {
    const r = render(<KhoiGocGiaDinhTrangChu disc co={{ sucKhoe: false, tuSach: false }} />);
    expect(screen.getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(["/goc-gia-dinh", "/disc"]);
    expect(screen.getByText(nhomHienThi("D").nhanVat)).toBeTruthy();
    r.rerender(<KhoiGocGiaDinhTrangChu disc={false} co={{ sucKhoe: true, tuSach: true }} />);
    expect(screen.getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(["/goc-gia-dinh", "/suc-khoe", "/tu-sach"]);
    expect(document.body.innerHTML).not.toMatch(/free-trial|\/goc-gia-dinh\/qua/);
    r.rerender(<KhoiGocGiaDinhTrangChu disc={false} co={{ sucKhoe: false, tuSach: false }} />);
    expect(r.container.innerHTML).toBe("");
  });
});

describe("[GGD2-LV-02] hub /goc-gia-dinh", () => {
  it("động, không cho lập chỉ mục", () => {
    expect(dynamic).toBe("force-dynamic");
    expect(metadata.robots).toEqual({ index: false, follow: false });
    expect(doc("app/sitemap.ts")).not.toMatch(/["'`]\/goc-gia-dinh["'`]/);
  });

  it("cờ V2 tắt ⇒ 404 như trước; cờ bật mà không công cụ nào ⇒ cũng 404", async () => {
    bat(false);
    await expect(TrangHub()).rejects.toThrow("NOT_FOUND");
    bat(true);
    for (const k of ["DISC_ENABLED", "TU_SACH_ENABLED", "SUC_KHOE_ENABLED"]) vi.stubEnv(k, "false");
    await expect(TrangHub()).rejects.toThrow("NOT_FOUND");
  });

  it("không phát quà từ hub: không lối vào món, không «Tải xuống», không nút nhận, không học thử", async () => {
    bat(true);
    h.moi = { disc: boQuaDangBat("disc"), "tu-sach": boQuaDangBat("tu-sach") };
    const { container } = render(await TrangHub());
    const lk = Array.from(container.querySelectorAll("a")).map((a) => a.getAttribute("href"));
    expect([...new Set(lk)].sort()).toEqual(["/disc", "/suc-khoe", "/tu-sach"]);
    expect(container.querySelector("form, input, button")).toBeNull();
    expect(container.textContent).not.toMatch(/Tải xuống|học thử/i);
    expect(Array.from(container.querySelectorAll("a")).filter((a) => /nhận/i.test(a.textContent ?? ""))).toEqual([]);
  });

  it("Owner 05/12: bộ được mời nhưng lời hứa đang tạm ẩn ⇒ hub không nhắc tên bộ, không có mục «bộ quà»; lối mở lại quà đã nhận vẫn còn", async () => {
    bat(true);
    h.moi = { disc: boQuaDangBat("disc"), "tu-sach": boQuaDangBat("tu-sach") };
    const { container } = render(await TrangHub());
    expect(container.querySelector(".g2-hub-qua-ds")).toBeNull();
    expect(container.textContent).not.toContain(boQuaDangBat("disc")!.ten);
    expect(container.textContent).not.toMatch(/bộ quà|Mỗi công cụ có một/i);
    expect(container.querySelector("[data-loi-vao-qua]")).toBeNull();
  });

  it("(đối chứng dương, gỡ ẩn 05/12) bộ KHÔNG được mời thì hub không nhắc tên; được mời thì có (đối chứng); chưa nhận gì thì không có lối mở lại", async () => {
    h.an = false;
    bat(true);
    h.moi = { disc: boQuaDangBat("disc") };
    const { container } = render(await TrangHub());
    expect(container.textContent).toContain(boQuaDangBat("disc")!.ten);
    // Luật bìa quà là bộ chọn GHÉP `.ggd2.g2-mon…` ⇒ chính thẻ phải mang lớp `ggd2`, đứng trong khối V2 thôi chưa đủ.
    const the = Array.from(container.querySelectorAll(".g2-hub-qua-ds > li"));
    expect(the.length).toBeGreaterThan(0);
    for (const li of the) {
      expect(li.classList.contains("ggd2")).toBe(true);
      // Thẻ chỉ giới thiệu (không có lối vào) ⇒ không được giả vờ bấm được khi rê chuột.
      expect(li.classList.contains("g2-mon--xem")).toBe(true);
    }
    const khoi = doc("app/(public)/pub-design/ggd2-khoi.css");
    const luatRe = khoi.split(/\r?\n/).filter((d) => d.includes(":hover .g2-mon-"));
    expect(luatRe).toHaveLength(2);
    for (const d of luatRe) expect(d).toContain(":not(.g2-mon--xem):hover");
    expect(container.textContent).not.toContain(boQuaDangBat("suc-khoe")!.ten);
    expect(container.querySelector("[data-loi-vao-qua]")).toBeNull();
  });

  // Câu cũ «Quà chỉ được giới thiệu sau khi ba mẹ đã xem kết quả hoặc dùng công cụ» SAI: chính hub và khối quà trên /disc giới thiệu trước, còn
  // trang quà `/goc-gia-dinh/qua/<bộ>` và Tủ sách `#kham-pha` bày phiếu khi chưa dùng gì (kiểm toán 12.5; QA đợt 3).
  it("(đối chứng dương, gỡ ẩn 05/12) đoạn dẫn mục bộ quà chỉ nói điều đúng; không hứa «quà chỉ tới sau khi dùng công cụ»", async () => {
    h.an = false;
    bat(true);
    h.moi = { disc: boQuaDangBat("disc") };
    const { container } = render(await TrangHub());
    const muc = container.querySelector(".g2-hub-qua-ds")!.closest("section")!;
    expect(Array.from(muc.querySelectorAll("p.g2-hub-phu"), (p) => p.textContent)).toEqual(["Kết quả luôn xem được đầy đủ, không cần để lại thông tin."]);
    expect(container.textContent).not.toMatch(/chỉ (được |mở |hiện )?[^.]{0,30}sau khi/i);
  });

  it("máy đã nhận quà ⇒ lối mở lại mang dấu `data-loi-vao-qua` (trang cảnh báo y tế ẩn được cùng nhóm)", async () => {
    bat(true);
    h.daNhan = ["suc-khoe"];
    render(await TrangHub());
    const lk = screen.getByRole("link", { name: "Mở quà đã nhận · Sức khỏe" });
    expect(lk.getAttribute("href")).toBe("/goc-gia-dinh/qua/suc-khoe");
    expect(lk.closest("[data-loi-vao-qua]")).not.toBeNull();
  });
});

describe("[GGD2-LV-04] ranh giới server / client: tệp server không lấy HẰNG từ module \"use client\" (chạy thật ra undefined)", () => {
  const laClient = (s: string) => /^\s*(?:\/\*[\s\S]*?\*\/\s*|\/\/[^\n]*\n\s*)*["']use client["']/.test(s);
  const duyet = (d: string): string[] =>
    readdirSync(resolve(process.cwd(), d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? duyet(`${d}/${e.name}`) : [`${d}/${e.name}`]));
  const tepNguon = (tu: string, duong: string) => {
    const goc = duong.startsWith("@/") ? duong.slice(2) : join(dirname(tu), duong).replace(/\\/g, "/");
    return [".tsx", ".ts", "/index.tsx", "/index.ts"].map((x) => goc + x).find((p) => existsSync(resolve(process.cwd(), p)));
  };

  it("mọi tệp server của khu Góc gia đình chỉ lấy THÀNH PHẦN (PascalCase), hook hoặc kiểu từ module client", () => {
    const ds = [...duyet("components/public/goc-gia-dinh"), ...duyet("app/(public)/goc-gia-dinh"), "app/(public)/page.tsx"].filter(
      (p) => /\.tsx?$/.test(p) && !/\.test\./.test(p),
    );
    const viPham: string[] = [];
    let daSoi = 0;
    for (const tep of ds) {
      const s = doc(tep);
      if (laClient(s)) continue;
      for (const m of s.matchAll(/^import\s+(?!type\b)\{([^}]*)\}\s+from\s+"([^"]+)"/gm)) {
        if (!/^(@\/|\.)/.test(m[2]!)) continue;
        const nguon = tepNguon(tep, m[2]!);
        if (!nguon || !laClient(doc(nguon))) continue;
        for (const ten of m[1]!.split(",").map((x) => x.trim()).filter((x) => x && !x.startsWith("type "))) {
          daSoi += 1;
          if (!/^[A-Z][a-z0-9]\w*$|^use[A-Z]/.test(ten.split(/\s+as\s+/)[0]!)) viPham.push(`${tep}: ${ten} từ ${m[2]}`);
        }
      }
    }
    expect(daSoi).toBeGreaterThan(5);
    expect(viPham).toEqual([]);
  });
});

describe("[GGD2-LV-03] mega menu và menu điện thoại: chỉ đổi theo TÍN HIỆU của trang đang đứng", () => {
  const NHOM = mucGocGiaDinh(true, { tuSach: true, sucKhoe: true });
  const dung = (coTinHieu: boolean) => (
    <div className="page">
      {coTinHieu ? <DanhDauGocGiaDinhV2 /> : null}
      <NhomGocGiaDinh nhan="Góc gia đình" nhom={NHOM} />
      <MobileNavDrawer discEnabled congThongTin={{ tuSach: true, sucKhoe: true }} />
    </div>
  );
  const moCaHai = () => {
    fireEvent.click(screen.getByTestId("goc-header"));
    fireEvent.click(screen.getByRole("button", { name: "Mở menu" }));
  };

  it("trang không phát tín hiệu (cờ tắt, hay trang ngoài Góc gia đình) ⇒ bảng nhỏ như cũ, không lối vào hub", async () => {
    render(dung(false));
    moCaHai();
    await act(async () => {});
    expect(screen.queryByTestId("goc-mega-v2")).toBeNull();
    expect(screen.queryByTestId("goc-mnav-v2")).toBeNull();
    expect(document.querySelector('a[href="/goc-gia-dinh"]')).toBeNull();
    expect(screen.getByTestId("goc-header-disc")).toBeTruthy();
    expect(screen.getByTestId("goc-menu-disc")).toBeTruthy();
  });

  it("ĐỐI CHỨNG trang phát tín hiệu ⇒ bản V2: đủ ba lối vào + hub, vẫn trong đúng bảng cũ, không thêm CTA học thử trong bảng", async () => {
    render(dung(true));
    moCaHai();
    const mega = await screen.findByTestId("goc-mega-v2", undefined, { timeout: 10_000 });
    const mobile = await screen.findByTestId("goc-mnav-v2", undefined, { timeout: 10_000 });
    for (const khoi of [mega, mobile]) {
      const lk = Array.from(khoi.querySelectorAll("a")).map((a) => a.getAttribute("href"));
      for (const h of ["/disc", "/tu-sach", "/suc-khoe", "/goc-gia-dinh"]) expect(lk).toContain(h);
      expect(lk.filter((h) => h!.startsWith("/lien-he"))).toEqual([]);
    }
    expect(mega.closest(".nav-goc-panel")).not.toBeNull();
    expect(mobile.closest(".mnav-nhom")).not.toBeNull();
  });

  it("OD-06: trên trang có cảnh báo y tế, menu V2 không mời quà / học thử; lối mở quà ĐÃ NHẬN giữ như menu cũ", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ boQua: ["suc-khoe"] }))));
    render(
      <div className="page">
        <DanhDauGocGiaDinhV2 />
        <span data-canh-bao-y-te="" hidden />
        <NhomGocGiaDinh nhan="Góc gia đình" nhom={NHOM} />
        <MobileNavDrawer discEnabled congThongTin={{ tuSach: true, sucKhoe: true }} />
      </div>,
    );
    moCaHai();
    const mega = await screen.findByTestId("goc-mega-v2", undefined, { timeout: 10_000 });
    const mobile = await screen.findByTestId("goc-mnav-v2", undefined, { timeout: 10_000 });
    await waitFor(() => expect(document.querySelectorAll("a[data-loi-vao-qua]").length).toBeGreaterThanOrEqual(2));
    const css = doc("app/(public)/pub-design/suc-khoe-v2.css");
    const dong = css.split(/\r?\n/).find((d) => d.startsWith(".page:has([data-canh-bao-y-te])"))!;
    const chon = dong.slice(0, dong.indexOf("{"));
    for (const khoi of [mega, mobile]) {
      const lkQua = Array.from(khoi.querySelectorAll("a[data-loi-vao-qua]"));
      expect(lkQua).toHaveLength(1);
      expect(lkQua[0]!.matches(chon)).toBe(false);
      // Ngoài lối mở lại, không chữ nào trong menu nhắc tới quà hay học thử.
      const con = khoi.cloneNode(true) as HTMLElement;
      con.querySelectorAll("a[data-loi-vao-qua]").forEach((a) => a.remove());
      expect(con.textContent).not.toMatch(/quà|học thử/i);
      expect(khoi.querySelector('a[href^="/lien-he"]')).toBeNull();
    }
    vi.unstubAllGlobals();
  });

  it("thanh trên và menu điện thoại không đọc cờ V2, và chỉ nạp lười bản V2 (không kéo phông / CSS V2 vào mọi trang)", () => {
    for (const p of ["components/public/nhom-goc-gia-dinh.tsx", "components/sections/mobile-nav-drawer.tsx"]) {
      const s = doc(p);
      expect(s, p).not.toMatch(/isGocGiaDinhV2Enabled|GOC_GIA_DINH_V2_ENABLED|@\/lib\/flags/);
      expect(s, p).not.toMatch(/^import [^\n]*goc-gia-dinh\/v2\//m);
      expect(s, p).toMatch(/lazy\(\(\) => import\("@\/components\/public\/goc-gia-dinh\/v2\/menu-goc"\)/);
    }
  });
});

// @vitest-environment jsdom
/**
 * ĐĂNG NHẬP KHI JAVASCRIPT CỦA TRANG KHÔNG CHẠY (sự cố iPhone 29/11/2026: khung trắng chỗ biểu mẫu).
 * Ba lớp: biểu mẫu nằm trong HTML server · đường gửi POST thuần · lời nhắn không phụ thuộc chunk nào.
 */
import { describe, expect, it, vi } from "vitest";
import { renderToString } from "react-dom/server";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("next-auth/react", () => ({ signIn: vi.fn(), getSession: vi.fn() }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

import { chuTheoMaLoi, LOI_SAI_THONG_TIN } from "@/lib/auth/loi-dang-nhap";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { CheDoCoBan } from "./che-do-co-ban";
import { LoginForm } from "./login-form";
import { CHO_CHUNG_MS, CHO_MAY_CU_MS, SCRIPT_CHAN_DOAN, THUOC_TINH_LOAI_LOI, THUOC_TINH_SAN_SANG } from "./script-chan-doan";


describe("HTML do server dựng", () => {
  it("[DNK-01] có sẵn biểu mẫu, đủ hai ô mang `name` và ô ẩn callbackUrl — không cần JavaScript", () => {
    const html = renderToString(<LoginForm callbackUrl="/portal/lich" reason={null} loiBanDau="" />);
    expect(html).toContain("<form");
    expect(html).toMatch(/name="identifier"/);
    expect(html).toMatch(/name="password"/);
    expect(html).toMatch(/type="password"/);
    expect(html).toMatch(/name="callbackUrl" value="\/portal\/lich"/);
    expect(html).toContain('type="submit"');
  });

  it("[DNK-02] không vẽ nút hiện mật khẩu khi chưa chạy JavaScript; lỗi từ ?loi= hiện ngay", () => {
    const html = renderToString(<LoginForm callbackUrl="/dashboard" reason={null} loiBanDau={LOI_SAI_THONG_TIN} />);
    expect(html).not.toContain("Hiện ký tự");
    expect(html).toContain(LOI_SAI_THONG_TIN);
  });
});

describe("Đường gửi POST thuần", () => {
  it("[DNK-03] biểu mẫu là POST thuần tới route handler CỐ ĐỊNH (không phải Server Action: id action đổi theo build ⇒ 409)", () => {
    const html = renderToString(<LoginForm callbackUrl="/portal" reason={null} loiBanDau="" />);
    expect(html).toMatch(/<form[^>]*method="post"/);
    expect(html).toContain('action="/api/dang-nhap"');
    expect(html).not.toContain("$ACTION");
  });

  it("[DNK-08] mã lỗi lạ trên URL không hiện chữ nào", () => {
    for (const la of ["<b>", "constructor", "__proto__", "", undefined, ["thong-tin"]]) expect(chuTheoMaLoi(la)).toBe("");
    expect(chuTheoMaLoi("thong-tin")).toBe(LOI_SAI_THONG_TIN);
  });
});

describe("Script chẩn đoán", () => {
  function chay(opts: { biCu?: boolean; onLine?: boolean; sanSang?: boolean }) {
    const attrs = new Map<string, string>();
    const d = {
      hasAttribute: (k: string) => attrs.has(k),
      setAttribute: (k: string, v: string) => void attrs.set(k, v),
    };
    let cho = -1;
    const FunctionGia = function () {
      if (opts.biCu) throw new SyntaxError("Unexpected token '{'");
    };
    new Function("document", "navigator", "setTimeout", "Function", SCRIPT_CHAN_DOAN)(
      { documentElement: d },
      { onLine: opts.onLine ?? true },
      (fn: () => void, ms: number) => {
        cho = ms;
        if (opts.sanSang) attrs.set(THUOC_TINH_SAN_SANG, "1");
        fn();
      },
      FunctionGia,
    );
    return { loai: attrs.get(THUOC_TINH_LOAI_LOI), cho };
  }

  it("[DNK-09] phân loại máy cũ / mất mạng / tải thiếu; app đã chạy thì im", () => {
    expect(chay({ biCu: true })).toEqual({ loai: "cu", cho: CHO_MAY_CU_MS });
    expect(chay({})).toEqual({ loai: "tai", cho: CHO_CHUNG_MS });
    expect(chay({ onLine: false }).loai).toBe("mang");
    expect(chay({ biCu: true, sanSang: true }).loai).toBeUndefined();
  });

  it("[DNK-10] chính script không dùng cú pháp mới và không có ký tự bị escape", () => {
    expect(SCRIPT_CHAN_DOAN).not.toMatch(/=>|\?\.|\?\?|[<>&'"]/);
  });
});

describe("Lời nhắn chế độ cơ bản trên khung V3", () => {
  it("[DNK-V3-01] bản V3 dùng hộp cảnh báo V3 + lớp riêng `dn-co-ban-v3` (không mang lớp V2 `dn-co-ban`); đủ 3 lời nhắn + bản noscript; V2 giữ nguyên", () => {
    const v3 = renderToString(<CheDoCoBan v3 />);
    expect(v3).toContain(SCRIPT_CHAN_DOAN.slice(0, 40));
    // Vỏ hiện/ẩn chứa ĐÚNG một hộp cảnh báo V3 (chữ nằm trong khối con của hộp flex, không rải thẳng).
    expect(v3.match(/<div class="dn-co-ban-v3" data-loai="[a-z-]+"><div role="status" class="pub-xt-bao pub-xt-bao--luu-y pub-t-small"><svg[^]*?<\/svg><div><b>/g)).toHaveLength(4);
    expect(v3).not.toMatch(/class="dn-co-ban[ "]/);
    for (const loai of ["cu", "mang", "tai", "khong-js"]) expect(v3).toContain(`data-loai="${loai}"`);
    expect(v3).toMatch(/<noscript>[\s\S]*data-loai="khong-js"[\s\S]*<\/noscript>/);
    const v2 = renderToString(<CheDoCoBan />);
    expect(v2.match(/class="dn-co-ban"/g)).toHaveLength(4);
    expect(v2).not.toContain("pub-xt-bao");
  });

  it("[DNK-V3-02] CSS V3 ẩn mặc định, chỉ hiện đúng loại lỗi khi app CHƯA sẵn sàng, và luôn hiện trong noscript", () => {
    const css = readFileSync(resolve(process.cwd(), "app/(auth)/login/che-do-co-ban-v3.css"), "utf8");
    expect(css).toMatch(/\.page \.pub3 \.dn-co-ban-v3 \{ display: none;/);
    for (const loai of ["cu", "mang", "tai"]) {
      expect(css).toContain(`html[${THUOC_TINH_LOAI_LOI}="${loai}"]:not([${THUOC_TINH_SAN_SANG}]) .page .pub3 .dn-co-ban-v3[data-loai="${loai}"]`);
    }
    expect(css).toContain(".page .pub3 noscript .dn-co-ban-v3 { display: block; }");
    expect(css).not.toMatch(/\.pub-[\w-]+/);
  });

  it("[DNK-V3-03] trang /login nhánh V3 gắn lời nhắn bản V3", () => {
    const trang = readFileSync(resolve(process.cwd(), "app/(auth)/login/page.tsx"), "utf8");
    const v3 = trang.slice(trang.indexOf("<DangNhapV3>"));
    expect(v3.indexOf("<CheDoCoBan v3 />")).toBeGreaterThan(0);
    expect(v3.indexOf("<CheDoCoBan v3 />")).toBeLessThan(v3.indexOf("</DangNhapV3>"));
  });
});

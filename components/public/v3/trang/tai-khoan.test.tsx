// PS-v3 — [PUB3-TK] /dang-ky là trang GIẢI THÍCH: không biểu mẫu, không ô nhập, chỉ ba liên kết thật (/kich-hoat, /lien-he, /login). Qua ĐÚNG entry point `page.tsx`.
import { isValidElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import DangKyTrang from "@/app/(public)/dang-ky/page";
import { DungTrang } from "@/components/public/v3/dung-trang";

const render = async (el: unknown) => {
  const dt = el as ReactElement<Parameters<typeof DungTrang>[0]>;
  if (!isValidElement(dt) || dt.type !== DungTrang) throw new Error("không phải DungTrang");
  return renderToStaticMarkup(<>{await DungTrang(dt.props)}</>);
};

afterEach(() => vi.unstubAllEnvs());

describe("[PUB3-TK-01] /dang-ky", () => {
  it("[PUB3-TK-01a] cờ route TẮT / vắng ⇒ 404; chỉ danh sách khác ⇒ 404", async () => {
    for (const v of ["", "khoa-online", "dang-ky-x"]) {
      vi.stubEnv("PUBLIC_V3_ROUTES", v);
      await expect(DangKyTrang()).rejects.toThrow();
    }
  });
  it("[PUB3-TK-01b] cờ BẬT (đúng khoá hoặc `*`) ⇒ giải thích; một h1; ba liên kết thật; KHÔNG biểu mẫu / ô nhập / OTP / Google", async () => {
    for (const v of ["dang-ky", "*"]) {
      vi.stubEnv("PUBLIC_V3_ROUTES", v);
      const html = await render(await DangKyTrang());
      expect(html.match(/<h1[ >]/g)).toHaveLength(1);
      for (const href of ["/kich-hoat", "/lien-he", "/login"]) expect(html).toContain(`href="${href}"`);
      expect(html).not.toMatch(/<form|<input|<textarea|<select|OTP|Google|Passkey|Ghi nhớ/i);
      expect(html).toContain("chưa mở tự đăng ký");
    }
  });
});

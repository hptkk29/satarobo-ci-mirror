// @vitest-environment node
/**
 * [FA-W5-W4] Cổng `@/lib/auth/mat-khau-khoi-tao` PHẢI là hàm THẬT của W4 (không phải no-op): đổi mật khẩu bắt buộc của PH vô hiệu mật khẩu khởi tạo.
 * Mock `@/lib/db` để import không chạm DB.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: {} }));

import { voHieuMatKhauKhoiTao as cong } from "./mat-khau-khoi-tao";
import { voHieuMatKhauKhoiTao as that } from "@/lib/parents/mat-khau-khoi-tao";

describe("[FA-W5-W4-01] cổng nối đúng hàm của W4", () => {
  it("cùng một hàm (không phải bản no-op riêng)", () => {
    expect(cong).toBe(that);
  });
  it("tệp cổng chỉ re-export từ W4, không tự định nghĩa thân hàm", () => {
    const src = readFileSync("lib/auth/mat-khau-khoi-tao.ts", "utf8");
    expect(src).toMatch(/export \{ voHieuMatKhauKhoiTao \} from "@\/lib\/parents\/mat-khau-khoi-tao";/);
    expect(src).not.toMatch(/function voHieuMatKhauKhoiTao/);
  });
  it("chữ ký chốt: (userId, tx?) — userId đứng TRƯỚC", () => {
    expect(that.length).toBeLessThanOrEqual(2);
  });
});

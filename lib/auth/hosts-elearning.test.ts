import { afterEach, describe, expect, it, vi } from "vitest";
import { elearningHomeUrl, elearningOrigin, elearningUrl } from "./hosts";

/**
 * [EL-URL-01..] — địa chỉ E-learning CHÍNH THỨC (Owner chốt 07/12/2026): `https://satarobo.vn/elearning`.
 * Host `e-learning.satarobo.vn` chưa có DNS — KHÔNG được sinh ra từ đâu cả.
 */
afterEach(() => vi.unstubAllEnvs());

describe("[EL-URL-01] elearningHomeUrl / elearningUrl", () => {
  it("PROD (không khai gì) ⇒ https://satarobo.vn/elearning", () => {
    vi.stubEnv("ELEARNING_VERIFY_ORIGIN", "");
    expect(elearningHomeUrl()).toBe("https://satarobo.vn/elearning");
    expect(elearningOrigin()).toBe("https://satarobo.vn");
  });

  it("PROD khai tường minh ELEARNING_VERIFY_ORIGIN=https://satarobo.vn ⇒ cùng kết quả", () => {
    vi.stubEnv("ELEARNING_VERIFY_ORIGIN", "https://satarobo.vn");
    expect(elearningHomeUrl()).toBe("https://satarobo.vn/elearning");
  });

  it("TEST khai https://test.satarobo.vn ⇒ KHÔNG rơi về host PROD", () => {
    vi.stubEnv("ELEARNING_VERIFY_ORIGIN", "https://test.satarobo.vn");
    expect(elearningHomeUrl()).toBe("https://test.satarobo.vn/elearning");
    expect(elearningUrl("/online")).toBe("https://test.satarobo.vn/elearning/online");
  });

  it("giữ đích sâu: đường con được nối sau /elearning, không ép về trang gốc", () => {
    vi.stubEnv("ELEARNING_VERIFY_ORIGIN", "");
    expect(elearningUrl("/dao-tao")).toBe("https://satarobo.vn/elearning/dao-tao");
    expect(elearningUrl("/online")).toBe("https://satarobo.vn/elearning/online");
    expect(elearningUrl("hoc/abc")).toBe("https://satarobo.vn/elearning/hoc/abc");
    expect(elearningUrl("/")).toBe("https://satarobo.vn/elearning");
    expect(elearningUrl("")).toBe("https://satarobo.vn/elearning");
  });

  it("giá trị sai (http, có đường dẫn, host lạ dạng rác) ⇒ lùi về PROD, không tin ngầm", () => {
    for (const x of ["http://evil.example", "https://", "javascript:alert(1)", "satarobo.vn", "https://a b.vn"]) {
      vi.stubEnv("ELEARNING_VERIFY_ORIGIN", x);
      expect(elearningHomeUrl(), x).toBe("https://satarobo.vn/elearning");
    }
  });

  it("KHÔNG BAO GIỜ trả host e-learning.satarobo.vn (chưa có DNS)", () => {
    for (const x of ["", "https://satarobo.vn", "https://test.satarobo.vn"]) {
      vi.stubEnv("ELEARNING_VERIFY_ORIGIN", x);
      expect(elearningHomeUrl()).not.toContain("e-learning.satarobo.vn");
      expect(elearningUrl("/hoc/x")).not.toContain("e-learning.satarobo.vn");
    }
  });
});

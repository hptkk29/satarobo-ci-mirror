// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
import { docVe, kyVe } from "./ve-lien-ket";
import { gocGoogleChoPhuHuynh } from "./goc-google";

beforeEach(() => vi.stubEnv("NEXTAUTH_SECRET", "a".repeat(40)));
describe("[GG-VE] vé liên kết", () => {
  const v = { userId: "ph1", tokenVersion: 3 };
  it("ký rồi đọc lại được trong 10 phút; quá hạn ⇒ null", () => {
    expect(docVe(kyVe(v, 1000), 1000 + 599_000)).toEqual(v);
    expect(docVe(kyVe(v, 1000), 1000 + 600_000)).toBeNull();
  });
  it("🔴 sửa nội dung / chữ ký / khoá khác / rác ⇒ null", () => {
    const t = kyVe(v);
    const [, ky] = t.split(".");
    const gia = Buffer.from(JSON.stringify(["ke-khac", 3, Date.now() + 60_000])).toString("base64url");
    for (const x of [`${gia}.${ky}`, `${t}x`, `${t}.x`, "", ".", "a.b"]) expect(docVe(x)).toBeNull();
    vi.stubEnv("NEXTAUTH_SECRET", "b".repeat(40));
    expect(docVe(t)).toBeNull();
  });
  it("gốc để liên kết: hocvien. ⇒ satarobo.vn; host nhân sự / lạ ⇒ null", () => {
    expect(gocGoogleChoPhuHuynh("hocvien.satarobo.vn", {})).toBe("https://satarobo.vn");
    expect(gocGoogleChoPhuHuynh("test.satarobo.vn", { NEXTAUTH_URL: "https://test.satarobo.vn" })).toBe("https://test.satarobo.vn");
    for (const h of ["admin.satarobo.vn", "evil.example", null]) expect(gocGoogleChoPhuHuynh(h, {})).toBeNull();
  });
});

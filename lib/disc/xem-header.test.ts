// @vitest-environment node
/**
 * [DISC-XEM-HDR] Header của trang hồ sơ DISC mở từ email (`/disc/xem/<token>`): token ở ĐƯỜNG DẪN nên phải `Referrer-Policy: no-referrer` và `Cache-Control: no-store`.
 * Luật riêng phải đứng SAU luật chung `/:path*` (cùng khoá: luật sau thắng — xem [GGD-MO-HDR]).
 */
import { describe, expect, it } from "vitest";
import cauHinh from "../../next.config";

type Luat = { source: string; headers: { key: string; value: string }[] };
const lay = () => (cauHinh as { headers: () => Promise<Luat[]> }).headers();

describe("[DISC-XEM-HDR-01]", () => {
  it("/disc/xem/:path* mang no-referrer + no-store và đứng SAU luật toàn trang", async () => {
    const luat = await lay();
    const chung = luat.findIndex((l) => l.source === "/:path*");
    const rieng = luat.findIndex((l) => l.source === "/disc/xem/:path*");
    expect(chung).toBeGreaterThanOrEqual(0);
    expect(rieng).toBeGreaterThan(chung);
    expect(luat[rieng]!.headers).toContainEqual({ key: "Referrer-Policy", value: "no-referrer" });
    expect(luat[rieng]!.headers).toContainEqual({ key: "Cache-Control", value: "no-store" });
  });
  it("luật chung vẫn giữ nguyên chính sách Referrer cũ (không đổi hành vi chỗ khác)", async () => {
    const luat = await lay();
    expect(luat.find((l) => l.source === "/:path*")!.headers).toContainEqual({ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" });
  });
  it("chỉ MỘT luật nhắm /disc/xem (không luật thứ hai đè lên)", async () => {
    const luat = await lay();
    expect(luat.filter((l) => l.source.startsWith("/disc/xem")).length).toBe(1);
  });
});

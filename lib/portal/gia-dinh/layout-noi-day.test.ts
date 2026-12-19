/** [FA-W5-GD-LAYOUT] dây nối layout portal: đoạn `gia-dinh` chỉ được xem khi chưa có bé nếu cờ V2 BẬT ∧ PARENT; cờ tắt ⇒ mảng đoạn y hệt trước FA W5. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const layout = readFileSync("app/(portal)/portal/layout.tsx", "utf8").replace(/\r\n/g, "\n");
const dem = (re: RegExp) => (layout.match(re) ?? []).length;

describe("[FA-W5-GD-LAYOUT-01]", () => {
  it("cờ tính ở SERVER = cờ V2 ∧ PARENT", () => {
    expect(dem(/const coGiaDinh = isGocGiaDinhV2Enabled\(\) && session\.user\.role === "PARENT";/g)).toBe(1);
  });
  it("«gia-dinh» chỉ vào mảng khi coGiaDinh; mảng gốc không đổi", () => {
    expect(dem(/const doanThem = coGiaDinh \? \[\.\.\.doanThemGoc, "gia-dinh"\] : doanThemGoc;/g)).toBe(1);
    expect(dem(/"gia-dinh"/g)).toBe(1);
  });
});

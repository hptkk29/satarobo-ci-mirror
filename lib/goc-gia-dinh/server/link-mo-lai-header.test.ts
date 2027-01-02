// @vitest-environment node
/** [GGD-MO-HDR] Header chung của trang không được ĐÈ `no-referrer` trên đường mang token: luật riêng phải đứng SAU luật chung. */
import { describe, expect, it } from "vitest";
import cauHinh from "../../../next.config";
import { DUONG_DAN_LINK_KHONG_DUNG, DUONG_DAN_MO_LAI } from "./link-mo-lai";

describe("[GGD-MO-HDR-01]", () => {
  it.each([DUONG_DAN_MO_LAI, DUONG_DAN_LINK_KHONG_DUNG])("%s mang Referrer-Policy: no-referrer, đứng sau luật toàn trang", async (duong) => {
    const luat = await (cauHinh as { headers: () => Promise<{ source: string; headers: { key: string; value: string }[] }[]> }).headers();
    const chung = luat.findIndex((l) => l.source === "/:path*");
    const rieng = luat.findIndex((l) => l.source === duong);
    expect(chung).toBeGreaterThanOrEqual(0);
    expect(rieng).toBeGreaterThan(chung);
    expect(luat[rieng]!.headers).toContainEqual({ key: "Referrer-Policy", value: "no-referrer" });
  });
});

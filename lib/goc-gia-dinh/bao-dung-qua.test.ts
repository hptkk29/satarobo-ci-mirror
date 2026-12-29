// @vitest-environment jsdom
/** [GGD-DUNG-TD] Trình duyệt: từ chối cookie phân tích ⇒ không gửi; còn lại gửi mã tạm CHUNG với phễu. */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { acceptAll, clearConsent, rejectAll } from "../cookie-consent";
import { baoDungQua } from "./bao-dung-qua";
import { layMaLuot } from "./su-kien";

const goi = vi.fn(async (_u: string, _i: RequestInit) => new Response(null, { status: 204 }));
const than = () => goi.mock.calls.map((c) => JSON.parse(String(c[1].body)));
beforeEach(() => {
  goi.mockClear();
  vi.stubGlobal("fetch", goi);
});
afterEach(() => {
  clearConsent();
  vi.unstubAllGlobals();
});

it("[DTD-01] từ chối ⇒ không gửi gì, kể cả khi từ chối giữa chừng", () => {
  baoDungQua("disc", "cam-nang", "mo");
  rejectAll();
  baoDungQua("disc", "cam-nang", "dung");
  expect(than().map((t) => t.muc)).toEqual(["mo"]);
});

it("[DTD-02] chưa chọn và đồng ý ⇒ gửi kèm mã tạm của trang, không thêm gì khác", () => {
  baoDungQua("disc", "cam-nang", "mo");
  acceptAll();
  baoDungQua("disc", "cam-nang", "dung");
  expect(than()).toEqual(["mo", "dung"].map((muc) => ({ nguon: "disc", mon: "cam-nang", muc, luot: layMaLuot() })));
  expect(layMaLuot()).toMatch(/^[0-9a-f]{32}$/);
});

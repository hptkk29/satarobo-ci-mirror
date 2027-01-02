// @vitest-environment jsdom
/** [GGD-DUNG-TD] Trình duyệt: chỉ gửi khi đã đồng ý cookie phân tích. */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { acceptAll, clearConsent, rejectAll } from "../cookie-consent";
import { baoDungQua } from "./bao-dung-qua";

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

it("[DTD-01] chưa chọn hoặc từ chối ⇒ không gửi; đồng ý ⇒ gửi đúng ba trường, không mã nào", () => {
  baoDungQua("disc", "cam-nang", "mo");
  rejectAll();
  baoDungQua("disc", "cam-nang", "mo");
  expect(goi).not.toHaveBeenCalled();
  acceptAll();
  baoDungQua("disc", "cam-nang", "dung");
  expect(than()).toEqual([{ nguon: "disc", mon: "cam-nang", muc: "dung" }]);
});

// @vitest-environment jsdom
/** [GGD-SK] `ghiSuKien`: gom sự kiện thành một lời gọi, một lời gọi bay mỗi lúc, chỉ gửi tên + tính năng, độc lập với gtag. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { acceptAll, clearConsent, rejectAll } from "../cookie-consent";
import { SU_KIEN_CHI_GA, SU_KIEN_MAY_CHU, SU_KIEN_TRINH_DUYET, TEN_SU_KIEN } from "./su-kien";

type Goi = { url: string; body: { ds: { ten: string; tinhNang: string }[] }; init: RequestInit };
let goi: Goi[];
let tra: (() => void)[];
let ghiSuKien: typeof import("./su-kien").ghiSuKien;
const nhip = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

beforeEach(async () => {
  vi.resetModules();
  goi = [];
  tra = [];
  vi.stubGlobal("fetch", (url: string, init: RequestInit) => {
    goi.push({ url, init, body: JSON.parse(String(init.body)) });
    return new Promise((ok) => tra.push(() => ok(new Response(null, { status: 204 }))));
  });
  acceptAll();
  ({ ghiSuKien } = await import("./su-kien"));
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete (window as { gtag?: unknown }).gtag;
  clearConsent();
});

describe("[GGD-SK]", () => {
  it("[SK-01] hai sự kiện cùng nhịp ⇒ MỘT lời gọi (máy mới chỉ được cấp một mã); chưa có gtag vẫn gửi", async () => {
    ghiSuKien("family_feature_view", { tinhNang: "disc" });
    ghiSuKien("gift_offer_view", { tinhNang: "disc" });
    await nhip();
    expect(goi).toHaveLength(1);
    expect(goi[0]).toMatchObject({ url: "/api/goc-gia-dinh/su-kien", init: { method: "POST", keepalive: true } });
    expect(goi[0]!.body.ds).toEqual([{ ten: "family_feature_view", tinhNang: "disc" }, { ten: "gift_offer_view", tinhNang: "disc" }]);
  });

  it("[SK-02] lời gọi trước chưa về ⇒ giữ lại; về rồi mới gửi tiếp", async () => {
    ghiSuKien("family_feature_view", { tinhNang: "disc" });
    await nhip();
    ghiSuKien("experience_start", { tinhNang: "disc" });
    await nhip();
    expect(goi).toHaveLength(1);
    tra[0]!();
    await nhip();
    expect(goi).toHaveLength(2);
    expect(goi[1]!.body.ds[0]!.ten).toBe("experience_start");
  });

  it("[SK-03] rời trang ⇒ gửi ngay phần đang giữ, không chờ lời gọi trước", async () => {
    ghiSuKien("family_feature_view", { tinhNang: "disc" });
    await nhip();
    ghiSuKien("lead_submit_success", { tinhNang: "disc" });
    window.dispatchEvent(new Event("pagehide"));
    expect(goi.map((g) => g.body.ds[0]!.ten)).toEqual(["family_feature_view", "lead_submit_success"]);
  });

  it("[SK-04] mất mạng ⇒ không ném, sự kiện sau vẫn gửi", async () => {
    const loi = vi.fn(() => Promise.reject(new TypeError("mạng")));
    vi.stubGlobal("fetch", loi);
    ghiSuKien("family_feature_view", { tinhNang: "disc" });
    await nhip();
    ghiSuKien("experience_start", { tinhNang: "disc" });
    await nhip();
    expect(loi).toHaveBeenCalledTimes(2);
  });

  it("[SK-05] tham số lạ, bước, món, công cụ KHÔNG về máy chủ; gtag vẫn nhận như cũ", async () => {
    const gtag = vi.fn();
    (window as { gtag?: unknown }).gtag = gtag;
    ghiSuKien("gift_view", { tinhNang: "tu-sach", monQua: "robot-giay", buoc: 3, phone: "0900000000", nhom: "D" } as never);
    await nhip();
    expect(goi[0]!.body).toEqual({ ds: [{ ten: "gift_view", tinhNang: "tu-sach" }] });
    expect(gtag).toHaveBeenCalledWith("event", "gift_view", { feature: "tu-sach", gift_id: "robot-giay", step: 3 });
  });

  it("[SK-06] nhóm chỉ-GA và mốc của máy chủ không gửi về máy chủ từ trình duyệt", async () => {
    for (const t of [...SU_KIEN_CHI_GA, ...SU_KIEN_MAY_CHU]) ghiSuKien(t, { tinhNang: "chung" });
    await nhip();
    expect(goi).toHaveLength(0);
  });

  it("[SK-08] chưa chọn cookie ⇒ KHÔNG gửi gì, GA cũng không, không chạm cookie hay kho trình duyệt; đồng ý sau đó ⇒ chỉ lượt xem của trang đang mở, một lần", async () => {
    clearConsent();
    const kho = { getItem: () => null, setItem: vi.fn(), removeItem() {} };
    vi.stubGlobal("sessionStorage", kho);
    const gtag = vi.fn();
    (window as { gtag?: unknown }).gtag = gtag;
    const truoc = document.cookie;
    for (const t of ["family_feature_view", "gift_offer_view", "experience_start", "result_view", "auth_start"] as const) ghiSuKien(t, { tinhNang: "disc" });
    window.dispatchEvent(new Event("pagehide"));
    await nhip();
    expect([goi.length, gtag.mock.calls.length, kho.setItem.mock.calls.length, document.cookie]).toEqual([0, 0, 0, truoc]);
    acceptAll();
    await nhip();
    expect(goi.map((g) => g.body.ds)).toEqual([[{ ten: "family_feature_view", tinhNang: "disc" }]]);
    tra[0]!();
    await nhip();
    acceptAll();
    await nhip();
    expect(goi).toHaveLength(1);
  });

  it("[SK-10] đã sang trang khác rồi mới đồng ý ⇒ không ghi bù trang cũ", async () => {
    clearConsent();
    ghiSuKien("family_feature_view", { tinhNang: "disc" });
    window.history.pushState(null, "", "/trang-khac");
    acceptAll();
    await nhip();
    expect(goi).toHaveLength(0);
    window.history.pushState(null, "", "/");
  });

  it("[SK-09] từ chối ⇒ không gửi, kể cả sự kiện đang nằm chờ; đồng ý ⇒ gửi", async () => {
    rejectAll();
    ghiSuKien("experience_start", { tinhNang: "disc" });
    await nhip();
    expect(goi).toHaveLength(0);
    acceptAll();
    ghiSuKien("experience_start", { tinhNang: "disc" });
    await nhip();
    expect(goi.map((g) => g.body.ds.map((s) => s.ten))).toEqual([["experience_start"]]);
    ghiSuKien("experience_complete", { tinhNang: "disc" });
    rejectAll();
    tra[0]!();
    await nhip();
    expect(goi).toHaveLength(1);
  });

  it("[SK-07] các nhóm không giao nhau", () => {
    expect(TEN_SU_KIEN.length).toBeGreaterThan(SU_KIEN_TRINH_DUYET.length);
    expect(new Set(TEN_SU_KIEN).size).toBe(TEN_SU_KIEN.length);
  });
});

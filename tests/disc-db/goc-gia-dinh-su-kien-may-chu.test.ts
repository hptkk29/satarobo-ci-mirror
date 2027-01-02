// @vitest-environment node
/** [GGD-SKMC-*] Các mốc phễu do máy chủ ghi, nối vào đường THẬT (tạo tài khoản Google, phiếu học thử, nhận quà bằng tài khoản) trên Postgres thật. */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const H = vi.hoisted(() => ({ cookie: null as string | null, ngoaiYeuCau: false, referer: null as string | null, sau: [] as (() => unknown)[], phien: null as unknown, ip: 0 }));
vi.mock("@/lib/auth", () => ({ auth: async () => H.phien }));
vi.mock("next/headers", () => ({
  headers: async () => {
    if (H.ngoaiYeuCau) throw new Error("`headers` was called outside a request scope");
    return new Headers({ "user-agent": "vitest", "x-forwarded-for": `198.51.100.${(H.ip = (H.ip + 1) % 250)}`, ...(H.cookie ? { cookie: H.cookie } : {}), host: "satarobo.vn", ...(H.referer ? { referer: H.referer } : {}) });
  },
  cookies: async () => ({ get: () => undefined }),
}));
vi.mock("next/server", async (goc) => ({ ...(await goc<typeof import("next/server")>()), after: (f: () => unknown) => void H.sau.push(f) }));
vi.mock("@/lib/tracking", () => ({ sendMetaCapi: async () => {}, sendGa4Event: async () => {} }));

import { NextRequest } from "next/server";
import { POST as guiLead } from "../../app/api/leads/route";
import { POST as nhanQua } from "../../app/api/goc-gia-dinh/tai-khoan/route";
import { CONSENT_COOKIE_NAME } from "../../lib/cookie-consent";
import { db } from "../../lib/db";
import { taoGoogleDeps } from "../../lib/auth/google-ph-prisma";
import { POST as ghiTrang } from "../../app/api/goc-gia-dinh/su-kien/route";
import { docBaoCaoPheu } from "../../lib/goc-gia-dinh/bao-cao/pheu";
import { docBaoCaoTheoQua } from "../../lib/goc-gia-dinh/bao-cao/theo-qua";
import { henGhiSuKien } from "../../lib/goc-gia-dinh/server/su-kien-may-chu";
import { clearSettingsCache } from "../../lib/settings/service";
import { CO_NGUON_DAY_DU, damBaoDanhMucGoc, datCoNguon } from "../lead-intake/_nguon-fixture";
import { P, RUN, don, sdtChuan, sdtMoi } from "./_fx";

const describeDb = RUN ? describe : describe.skip;
const DB_CHO_PHEP = ["ci_test", "satarobo_test", "ci_test_qua"];
const may = (analytics: boolean, c = "a") => `sr_ggd_tb=${c.repeat(32)}; ${CONSENT_COOKIE_NAME}=${encodeURIComponent(JSON.stringify({ necessary: true, analytics, marketing: false }))}`;
const chaySau = () => Promise.all(H.sau.splice(0).map((f) => f()));
const moc = () => db.familyFunnelEvent.findMany({ select: { event: true, feature: true, count: true }, orderBy: { event: "asc" } });
const HOC_THU = "Cơ sở: A | Đăng ký buổi học thử 1-1 miễn phí";
const lead = async (phone: string, note: string | undefined, o: Record<string, unknown> = {}) => {
  const r = await guiLead(
    new NextRequest("http://localhost/api/leads", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ parentName: `${P} PH`, phone, source: "lien-he", eventId: `skmc-${Date.now()}-${Math.random()}`, dongYChinhSachBaoMat: true, consentMarketing: false, timeOnPage: 30, note, ...o }),
    }),
  );
  return `${r.status}${await r.text()}`;
};

describeDb("[GGD-SKMC]", () => {
  const ids: string[] = [];
  beforeAll(async () => {
    const [r] = await db.$queryRaw<{ ten: string }[]>`select current_database() as ten`;
    if (!DB_CHO_PHEP.includes(r?.ten ?? "")) throw new Error(`[disc-db] TỪ CHỐI: database "${r?.ten}"`);
    await damBaoDanhMucGoc(db);
    await datCoNguon(CO_NGUON_DAY_DU, {});
    clearSettingsCache();
  });
  beforeEach(async () => {
    for (const k of ["GOC_GIA_DINH_V2_ENABLED", "DISC_ENABLED", "SUC_KHOE_ENABLED", "TU_SACH_ENABLED"]) vi.stubEnv(k, "true");
    Object.assign(H, { cookie: may(true), ngoaiYeuCau: false, referer: null, phien: null });
    H.sau.length = 0;
    await db.familyFunnelEvent.deleteMany({});
  });
  afterAll(async () => {
    vi.unstubAllEnvs();
    await db.familyFunnelEvent.deleteMany({});
    await db.user.deleteMany({ where: { id: { in: ids } } });
    await don();
    await db.$disconnect();
  });

  it("[SKMC-01] ghi SAU phản hồi; chưa có mã máy / chưa chọn / từ chối cookie ⇒ không dòng nào; ngoài yêu cầu ⇒ không ném", async () => {
    await henGhiSuKien("portal_entry", "chung");
    expect(await moc()).toEqual([]);
    await chaySau();
    expect(await moc()).toEqual([{ event: "portal_entry", feature: "chung", count: 1 }]);
    await db.familyFunnelEvent.deleteMany({});
    for (const c of [null, may(true).split("; ")[1]!, may(true).split("; ")[0]!, may(false)]) {
      H.cookie = c;
      await henGhiSuKien("portal_entry", "chung");
    }
    H.ngoaiYeuCau = true;
    await expect(henGhiSuKien("portal_entry", "chung")).resolves.toBeUndefined();
    await chaySau();
    expect(await moc()).toEqual([]);
  });

  it("[SKMC-02] Google: chỉ lượt TẠO tài khoản mới ghi; email đã có ⇒ không; đo hỏng ⇒ vẫn tạo được", async () => {
    const n = `${Date.now()}`;
    const hoSo = { sub: n, email: `skmc-${n}@example.invalid`, ten: "PH Giả" } as Parameters<ReturnType<typeof taoGoogleDeps>["taoPhuHuynh"]>[0];
    const id = await taoGoogleDeps().taoPhuHuynh(hoSo);
    ids.push(id!);
    await chaySau();
    expect(await moc()).toEqual([{ event: "account_created", feature: "chung", count: 1 }]);
    expect(await taoGoogleDeps().taoPhuHuynh({ ...hoSo, sub: `${n}x` })).toBeNull();
    expect(H.sau).toHaveLength(0);
    H.ngoaiYeuCau = true;
    const id2 = await taoGoogleDeps().taoPhuHuynh({ ...hoSo, sub: `${n}y`, email: `skmc-y-${n}@example.invalid` });
    ids.push(id2!);
    expect(id2).toBeTruthy();
  });

  it("[SKMC-03] phiếu học thử: khách mới và khách đã có đều đếm, phản hồi giống nhau, một máy một dòng; hỏi tư vấn / chatbot / bẫy máy ⇒ không", async () => {
    const sdt = sdtChuan(sdtMoi());
    const moi = await lead(sdt, HOC_THU);
    expect(H.sau.length).toBeGreaterThan(0);
    await chaySau();
    expect(await moc()).toEqual([{ event: "trial_registration", feature: "chung", count: 1 }]);
    const trung = await lead(sdt, "[ĐĂNG KÝ HỌC THỬ TỪ TRANG /khoa-hoc/sata3]\nKhóa quan tâm: Sata3");
    await chaySau();
    expect(trung).toBe(moi);
    expect(await moc()).toEqual([{ event: "trial_registration", feature: "chung", count: 2 }]);
    expect((await docBaoCaoPheu({})).taiKhoan.find((m) => m.suKien === "trial_registration")!.may).toBe(1);
    await db.familyFunnelEvent.deleteMany({});
    await lead(sdtChuan(sdtMoi()), "Cơ sở: A");
    await lead(sdtChuan(sdtMoi()), "[NHẬN TƯ VẤN TỪ TRANG /khoa-hoc/sata3]");
    await lead(sdtChuan(sdtMoi()), HOC_THU, { website: "http://bot" });
    await chaySau();
    expect(await moc()).toEqual([]);
  });

  it("[SKMC-04] nhận quà bằng tài khoản: bộ MỚI ghi «nhận được quà» đúng tính năng, bấm lại không ghi thêm; vào báo cáo «từ hai bộ»", async () => {
    const u = await db.user.create({
      data: { email: `skmc-tk-${Date.now()}@example.invalid`, name: `${P} TK`, role: "PARENT", roles: ["PARENT"], accountStatus: "ACTIVE", isActive: true },
      select: { id: true },
    });
    ids.push(u.id);
    H.phien = { user: { id: u.id, role: "PARENT", roles: ["PARENT"], tokenVersion: 0 } };
    const nhan = (loai: string) =>
      nhanQua(
        new Request("https://satarobo.vn/api/goc-gia-dinh/tai-khoan", {
          method: "POST",
          headers: { host: "satarobo.vn", origin: "https://satarobo.vn", "content-type": "application/json", "x-forwarded-for": "198.51.100.9" },
          body: JSON.stringify({ viec: "nhan", loai }),
        }),
      );
    for (const l of ["tu-sach", "tu-sach", "suc-khoe"]) expect((await nhan(l)).status).toBe(200);
    await chaySau();
    expect((await moc()).sort((a, b) => a.feature.localeCompare(b.feature))).toEqual([
      { event: "gift_granted", feature: "suc-khoe", count: 1 },
      { event: "gift_granted", feature: "tu-sach", count: 1 },
    ]);
    const bc = await docBaoCaoPheu({});
    // Đếm tài khoản thật: có ít nhất tài khoản vừa nhận hai bộ ở trên.
    expect(bc.nhanHaiBo.tu).toBeGreaterThanOrEqual(1);
    expect(bc.nhanHaiBo.mau).toBeGreaterThanOrEqual(bc.nhanHaiBo.tu);
  });

  it("[SKMC-06] xem HAI quà trong một ngày rồi đăng nhập MỘT lần từ nút của Tủ sách ⇒ chỉ Tủ sách được tính; đăng nhập thẳng ⇒ không quà nào", async () => {
    const xem = (ds: string[], c: string) => ghiTrang(new Request("http://localhost/api/goc-gia-dinh/su-kien", { method: "POST", body: JSON.stringify({ ds: ds.map((tinhNang) => ({ ten: "family_feature_view", tinhNang })) }), headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", cookie: c } }));
    const dich = `; __Secure-authjs.callback-url=${encodeURIComponent("https://satarobo.vn/tu-sach?vao=cong")}`;
    for (const c of [may(true), may(true, "b")]) expect((await xem(["disc", "tu-sach"], c)).status).toBe(204);
    H.cookie = may(true) + dich;
    H.referer = "https://accounts.google.com/";
    await henGhiSuKien("auth_success", "chung");
    // Máy b: cookie còn đích của lượt Google bỏ dở, nhưng lần này đăng nhập thẳng ở trang đăng nhập.
    H.cookie = may(true, "b") + dich;
    H.referer = "https://satarobo.vn/login";
    await henGhiSuKien("auth_success", "chung");
    await chaySau();
    const bc = await docBaoCaoTheoQua({ sdb: { lead: { findMany: async () => [] } } as never, khoang: {} });
    expect([bc.disc.truyCap.so, bc["tu-sach"].truyCap.so]).toEqual([2, 2]);
    expect([bc["tu-sach"].dangNhap.so, bc.disc.dangNhap.so, bc["suc-khoe"].dangNhap.so]).toEqual([1, 0, null]);
    expect(bc.tong.dangNhap).toMatchObject({ tong: { so: 2 }, khongRo: 1 });
  });

  it("[SKMC-05] báo cáo: mốc chưa từng ghi ⇒ null; khoảng lọc trước ngày đầu ⇒ null; khoảng sau không có máy nào đã đồng ý ⇒ null; có máy mà không ai làm bước đó ⇒ 0", async () => {
    await henGhiSuKien("auth_success", "chung");
    await chaySau();
    await db.familyFunnelEvent.updateMany({ data: { day: new Date("2026-12-10T00:00:00Z") } });
    const mocCua = async (k: { tu?: string; den?: string }) => Object.fromEntries((await docBaoCaoPheu(k)).taiKhoan.map((m) => [m.suKien, m.may]));
    expect(await mocCua({})).toMatchObject({ auth_success: 1, portal_entry: null, auth_start: null });
    expect((await mocCua({ den: "2026-12-09" })).auth_success).toBeNull();
    expect((await mocCua({ tu: "2026-12-11" })).auth_success).toBeNull();
    await henGhiSuKien("portal_entry", "chung");
    await chaySau();
    expect((await mocCua({ tu: "2026-12-11" })).auth_success).toBe(0);
  });
});

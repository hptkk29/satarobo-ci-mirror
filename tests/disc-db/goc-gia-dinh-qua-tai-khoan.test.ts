// @vitest-environment node
/**
 * [QTK-DB-*] Bộ quà thuộc về TÀI KHOẢN phụ huynh — route `/api/goc-gia-dinh/tai-khoan` + kho quà + CRM trên Postgres THẬT.
 * `auth()` giả (phiên JWT), mọi thứ sau nó là thật: kiểm phiên sống, vai trong DB, thẻ ký, khoá duy nhất, `taoLeadTuCong`. Dữ liệu GIẢ.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const H = vi.hoisted(() => ({
  phien: null as null | { user: Record<string, unknown> },
  cookies: new Map<string, string>(),
  sau: [] as (() => unknown)[],
  crmHong: false,
}));
vi.mock("@/lib/auth", () => ({ auth: async () => H.phien }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "user-agent": "vitest" }),
  cookies: async () => ({ get: (k: string) => (H.cookies.has(k) ? { name: k, value: H.cookies.get(k) } : undefined) }),
}));
vi.mock("next/server", async (goc) => ({ ...(await goc<typeof import("next/server")>()), after: (f: () => unknown) => void H.sau.push(f) }));
vi.mock("@/lib/cong-thong-tin/tao-lead", async (goc) => {
  const that = await goc<typeof import("../../lib/cong-thong-tin/tao-lead")>();
  return { ...that, taoLeadTuCong: (...a: Parameters<typeof that.taoLeadTuCong>) => (H.crmHong ? Promise.reject(new Error("CRM hong")) : that.taoLeadTuCong(...a)) };
});

import { db } from "../../lib/db";
import { POST } from "../../app/api/goc-gia-dinh/tai-khoan/route";
import { NGUON_QUA, type NguonQua } from "../../lib/goc-gia-dinh/hop-dong";
import { capQuaChoTaiKhoan, ghiLienHeSauHoSo } from "../../lib/goc-gia-dinh/server/qua-tai-khoan";
import { COOKIE_QUA, kyTheQua } from "../../lib/goc-gia-dinh/the-qua";
import { docQuyenKhoQua } from "../../lib/portal/kho-qua/quyen";
import { docNguCanhTuSach } from "../../lib/portal/tu-sach";
import { clearSettingsCache } from "../../lib/settings/service";
import { CO_NGUON_DAY_DU, damBaoDanhMucGoc, datCoNguon } from "../lead-intake/_nguon-fixture";
import { KHOA, P, RUN, don, sdtChuan, sdtMoi } from "./_fx";

const describeDb = RUN ? describe : describe.skip;
/** Như `assertCiTest` của `_fx`, thêm DB riêng `ci_test_qua` để chạy song song với phiên khác. */
const DB_CHO_PHEP = ["ci_test", "satarobo_test", "ci_test_qua"];
const ids: string[] = [];
let dem = 0;

async function taiKhoan(o: Record<string, unknown> = {}): Promise<string> {
  const u = await db.user.create({
    data: { email: `qtk-${Date.now()}-${++dem}@example.invalid`, name: `${P} QTK`, role: "PARENT", roles: ["PARENT"], accountStatus: "ACTIVE", isActive: true, ...o },
    select: { id: true },
  });
  ids.push(u.id);
  return u.id;
}
const vao = (id: string, o: Record<string, unknown> = {}) => void (H.phien = { user: { id, role: "PARENT", roles: ["PARENT"], tokenVersion: 0, ...o } });
async function goi(than: unknown, o: { cookie?: string; h?: Record<string, string> } = {}) {
  const r = await POST(
    new Request("https://satarobo.vn/api/goc-gia-dinh/tai-khoan", {
      method: "POST",
      headers: {
        host: "satarobo.vn",
        origin: "https://satarobo.vn",
        "content-type": "application/json",
        "x-forwarded-for": `198.51.100.${(dem = dem + 1) % 250}`,
        ...(o.cookie ? { cookie: `${COOKIE_QUA}=${encodeURIComponent(o.cookie)}` } : {}),
        ...o.h,
      },
      body: JSON.stringify(than),
    }),
  );
  return { status: r.status, than: await r.text() };
}
const nhan = (loai: NguonQua, o?: Parameters<typeof goi>[1]) => goi({ viec: "nhan", loai }, o);
/** Chạy phần «sau phản hồi». */
const chaySau = () => Promise.all(H.sau.splice(0).map((f) => f()));
const quyen = (userId: string) => db.familyGiftEntitlement.findMany({ where: { userId }, orderBy: { giftSet: "asc" }, select: { giftSet: true, source: true } });
const lead = (sdt: string) => db.lead.findMany({ where: { phone: { in: [sdt, sdtChuan(sdt)] } } });
const the = (p: { boQua?: NguonQua[]; link?: NguonQua[]; khoa?: string }) => {
  const bayGio = new Date();
  const het = Math.floor(bayGio.getTime() / 1000) + 3600;
  return kyTheQua({ boQua: p.boQua ?? [], giu: (p.link ?? []).map((nguon) => ({ nguon, het, tuLink: true })), bayGio, khoa: p.khoa ?? KHOA });
};

describeDb("[QTK-DB] bộ quà theo tài khoản", () => {
  beforeAll(async () => {
    const [r] = await db.$queryRaw<{ ten: string }[]>`select current_database() as ten`;
    if (!DB_CHO_PHEP.includes(r?.ten ?? "")) throw new Error(`[disc-db] TỪ CHỐI: database "${r?.ten}"`);
    await damBaoDanhMucGoc(db);
    await datCoNguon(CO_NGUON_DAY_DU, {});
    clearSettingsCache();
  });
  beforeEach(() => {
    H.phien = null;
    H.cookies.clear();
    H.sau.length = 0;
    H.crmHong = false;
    for (const k of ["GOC_GIA_DINH_V2_ENABLED", "DISC_ENABLED", "SUC_KHOE_ENABLED", "TU_SACH_ENABLED"]) vi.stubEnv(k, "true");
  });
  afterAll(async () => {
    vi.unstubAllEnvs();
    await db.user.deleteMany({ where: { id: { in: ids } } });
    await don();
    await db.$disconnect();
  });

  it("[QTK-DB-01] mười yêu cầu đồng thời ⇒ đúng MỘT quyền, MỘT hồ sơ CRM; mọi câu trả lời giống hệt nhau", async () => {
    const sdt = sdtMoi();
    const id = await taiKhoan({ contactPhone: sdtChuan(sdt) });
    vao(id);
    const kq = await Promise.all(Array.from({ length: 10 }, () => nhan("tu-sach")));
    expect(new Set(kq.map((k) => `${k.status}${k.than}`))).toEqual(new Set(['200{"ok":true}']));
    expect(await quyen(id)).toEqual([{ giftSet: "tu-sach", source: "ACCOUNT" }]);
    expect(H.sau).toHaveLength(1);
    await chaySau();
    const ds = await lead(sdt);
    expect(ds).toHaveLength(1);
    expect(ds[0]).toMatchObject({ familyConsentStage: "TAI_LIEU", familyConsultConsentAt: null, consentMarketing: false, assignedToId: null, familyGifts: ["tu-sach"] });
  });

  it("[QTK-DB-02] nhận ba bộ gần như cùng lúc ⇒ ba quyền nhưng vẫn MỘT hồ sơ cho số đó", async () => {
    const sdt = sdtMoi();
    const id = await taiKhoan({ contactPhone: sdtChuan(sdt) });
    vao(id);
    await Promise.all(NGUON_QUA.map((n) => nhan(n)));
    await chaySau();
    expect(await quyen(id)).toHaveLength(3);
    const ds = await lead(sdt);
    expect(ds).toHaveLength(1);
    expect([...ds[0]!.familyGifts].sort()).toEqual([...NGUON_QUA].sort());
  });

  it("[QTK-DB-03] người B không thấy quà của A; kho của A mở đúng bộ đã nhận, không cần thẻ trên máy", async () => {
    const [a, b] = [await taiKhoan(), await taiKhoan()];
    vao(a);
    await nhan("disc");
    expect((await docQuyenKhoQua(a)).duocCap).toEqual(["disc"]);
    expect((await docQuyenKhoQua(b)).duocCap).toEqual([]);
    await db.user.delete({ where: { id: a } });
    expect(await db.familyGiftEntitlement.count({ where: { userId: a } })).toBe(0);
  });

  it("[QTK-DB-04] phiên nhân sự / kiêm nhiệm / chết / bị khoá / chưa đăng nhập ⇒ cùng một câu 401, không ghi gì", async () => {
    const nv = await taiKhoan({ role: "SALES_CSM", roles: ["SALES_CSM"] });
    const kiem = await taiKhoan({ role: "PARENT", roles: ["PARENT", "TEACHER"] });
    const doiMk = await taiKhoan({ tokenVersion: 3 });
    const khoa = await taiKhoan({ isActive: false });
    const xoa = await taiKhoan({ deletedAt: new Date() });
    const kq: string[] = [];
    for (const dat of [
      () => vao(nv, { role: "SALES_CSM", roles: ["SALES_CSM"] }),
      () => vao(nv), // JWT cũ còn ghi PARENT, DB đã là nhân sự
      () => vao(kiem),
      () => vao(doiMk),
      () => vao(khoa),
      () => vao(xoa),
      () => void (H.phien = null),
    ]) {
      dat();
      for (const than of [{ viec: "nhan", loai: "disc" }, { viec: "gan-the" }]) {
        const r = await goi(than, { cookie: the({ boQua: ["disc"] }) });
        kq.push(`${r.status}${r.than}`);
      }
    }
    expect(new Set(kq).size).toBe(1);
    expect(kq[0]).toMatch(/^401.*CHUA_DANG_NHAP/);
    expect(await db.familyGiftEntitlement.count({ where: { userId: { in: [nv, kiem, doiMk, khoa, xoa] } } })).toBe(0);
    expect(H.sau).toHaveLength(0);
  });

  it("[QTK-DB-05] gắn thẻ: chỉ bộ từ phiếu; bộ mở bằng link, thẻ sai chữ ký, thẻ rác ⇒ không gắn; không ghi CRM; gửi lại không đổi", async () => {
    const sdt = sdtMoi();
    const id = await taiKhoan({ contactPhone: sdtChuan(sdt) });
    vao(id);
    for (const cookie of [the({ link: ["disc"] }), the({ boQua: ["disc"], khoa: "khoa-gia-khoa-gia-khoa-gia-khoa-gia" }), "rac", undefined]) {
      expect((await goi({ viec: "gan-the" }, { cookie })).status).toBe(200);
      expect(await quyen(id)).toEqual([]);
    }
    const tot = the({ boQua: ["suc-khoe"], link: ["disc"] });
    await Promise.all([goi({ viec: "gan-the" }, { cookie: tot }), goi({ viec: "gan-the" }, { cookie: tot })]);
    expect(await quyen(id)).toEqual([{ giftSet: "suc-khoe", source: "FORM_CARD" }]);
    expect(H.sau).toHaveLength(0);
    expect(await lead(sdt)).toHaveLength(0);
  });

  it("[QTK-DB-06] contactPhone trùng số người khác ⇒ không mở quà của họ, không lộ số đã có hồ sơ, không cho tải ebook theo hồ sơ của họ", async () => {
    const sdt = sdtMoi();
    await db.lead.create({ data: { parentName: `${P} chu so`, phone: sdtChuan(sdt), source: "web", status: "MOI", familyGifts: ["disc", "suc-khoe"], familyConsentStage: "TAI_LIEU" } });
    const id = await taiKhoan({ contactPhone: sdtChuan(sdt) });
    expect(await docQuyenKhoQua(id)).toEqual({ duocCap: [], daXacMinhSdt: false });
    vao(id);
    const coHoSo = await nhan("tu-sach");
    const moi = await taiKhoan({ contactPhone: sdtChuan(sdtMoi()) });
    vao(moi);
    const chuaCo = await nhan("tu-sach");
    const khongSo = await taiKhoan();
    vao(khongSo);
    expect([coHoSo, chuaCo]).toEqual([await nhan("tu-sach"), await nhan("tu-sach")]);
    await chaySau();
    expect((await docQuyenKhoQua(id)).duocCap).toEqual(["tu-sach"]);
    expect(await lead(sdt)).toHaveLength(1);
  });

  it("[QTK-DB-07] CRM hỏng ⇒ vẫn 200 và vẫn có quà; tài khoản không có số ⇒ có quà, không hồ sơ", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const sdt = sdtMoi();
    const id = await taiKhoan({ contactPhone: sdtChuan(sdt) });
    H.crmHong = true;
    vao(id);
    expect((await nhan("disc")).status).toBe(200);
    await expect(chaySau()).resolves.toBeDefined();
    expect(await quyen(id)).toHaveLength(1);
    expect(await lead(sdt)).toHaveLength(0);

    H.crmHong = false;
    const truoc = await db.lead.count();
    const trong = await taiKhoan();
    vao(trong);
    expect((await nhan("disc")).status).toBe(200);
    await chaySau();
    expect(await quyen(trong)).toHaveLength(1);
    expect(await db.lead.count()).toBe(truoc);
  });

  it("[QTK-DB-08] nhận quà trước, điền số sau (màn hồ sơ Google) ⇒ ghi MỘT hồ sơ cho các bộ đã BẤM nhận, không tính bộ gắn từ thẻ", async () => {
    const id = await taiKhoan();
    vao(id);
    await nhan("disc");
    await nhan("tu-sach");
    await capQuaChoTaiKhoan(id, ["suc-khoe"], "FORM_CARD");
    await chaySau();
    const sdt = sdtMoi();
    await ghiLienHeSauHoSo(id, { hoTen: `${P} Sau`, soDienThoai: sdtChuan(sdt) }, null);
    const ds = await lead(sdt);
    expect(ds).toHaveLength(1);
    expect([...ds[0]!.familyGifts].sort()).toEqual(["disc", "tu-sach"]);
  });

  it("[QTK-DB-09] mời bổ sung phường/xã CHỈ khi có số đăng nhập mà hồ sơ chưa có; vào bằng Google (không số) thì không hỏi. Không ai bị chặn tải", async () => {
    expect((await docNguCanhTuSach(await taiKhoan())).coPhuong).toBe(true);
    expect((await docNguCanhTuSach(await taiKhoan({ contactPhone: sdtChuan(sdtMoi()) }))).coPhuong).toBe(true);
    expect((await docNguCanhTuSach(await taiKhoan({ phone: sdtChuan(sdtMoi()) }))).coPhuong).toBe(false);
  });
});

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
import { eventIdLeadTaiKhoan } from "../../lib/goc-gia-dinh/server/lead-tai-khoan";
import { capQuaChoTaiKhoan, ghiLienHeQua, ghiLienHeSauHoSo } from "../../lib/goc-gia-dinh/server/qua-tai-khoan";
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
/** Lead của TÀI KHOẢN chưa có số (kể cả đã xoá mềm). */
const leadTk = (userId: string) => db.lead.findMany({ where: { eventId: eventIdLeadTaiKhoan(userId) }, include: { activities: true, attribution: { include: { group: { select: { code: true } } } } } });
const google = () => ({ emailVerified: new Date(), accounts: { create: { type: "oidc", provider: "google", providerAccountId: `sub-${Date.now()}-${++dem}` } } });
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

  it("[QTK-DB-07] CRM hỏng ⇒ vẫn 200 và vẫn có quà (cả đường theo số lẫn đường tài khoản chưa có số)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const sdt = sdtMoi();
    const id = await taiKhoan({ contactPhone: sdtChuan(sdt) });
    H.crmHong = true;
    vao(id);
    expect((await nhan("disc")).status).toBe(200);
    await expect(chaySau()).resolves.toBeDefined();
    expect(await quyen(id)).toHaveLength(1);
    expect(await lead(sdt)).toHaveLength(0);

    const trong = await taiKhoan(google());
    vao(trong);
    const goc = db.$transaction.bind(db);
    const hong = vi.spyOn(db, "$transaction").mockRejectedValue(new Error("CRM hong"));
    expect((await nhan("disc")).status).toBe(200);
    await expect(chaySau()).resolves.toBeDefined();
    expect(hong).toHaveBeenCalled();
    hong.mockImplementation(goc as never);
    hong.mockRestore();
    expect(await quyen(trong)).toHaveLength(1);
    expect(await leadTk(trong)).toHaveLength(0);
    // Lượt nhận sau tự ghi bù bộ bị hỏng ở lượt trước.
    await nhan("tu-sach");
    await chaySau();
    expect((await leadTk(trong))[0]).toMatchObject({ landingPage: "/disc", familyGifts: ["disc", "tu-sach"] });
  });

  it("[QTK-DB-08] nhận quà trước, điền số sau (màn hồ sơ Google) ⇒ số vào CHÍNH lead đó, không tính bộ gắn từ thẻ; nhật ký chỉ tên trường", async () => {
    const id = await taiKhoan(google());
    vao(id);
    await nhan("disc");
    await nhan("tu-sach");
    await capQuaChoTaiKhoan(id, ["suc-khoe"], "FORM_CARD");
    await chaySau();
    const [truoc] = await leadTk(id);
    const sdt = sdtMoi();
    await ghiLienHeSauHoSo(id, { hoTen: `${P} Sau`, soDienThoai: sdtChuan(sdt) }, null);
    await ghiLienHeSauHoSo(id, { hoTen: `${P} Sau`, soDienThoai: sdtChuan(sdt) }, null);
    const ds = await lead(sdt);
    expect(ds).toHaveLength(1);
    expect(ds[0]).toMatchObject({ id: truoc!.id, phone: sdtChuan(sdt), familyGifts: ["disc", "tu-sach"], familyConsentStage: "TAI_LIEU", assignedToId: null });
    expect(await leadTk(id)).toHaveLength(1);
    const vet = await db.auditLog.findMany({ where: { entityType: "Lead", entityId: truoc!.id, changedFields: { has: "phone" } } });
    expect(vet).toHaveLength(1);
    expect(JSON.stringify(vet[0])).not.toContain(sdt.slice(1));
  });

  it("[QTK-DB-10] Gmail mới, chưa có số ⇒ MỘT lead thật: email đã xác minh, trang quà đầu tiên, mức tài liệu, không ai phụ trách, có quy nguồn + vết đồng ý", async () => {
    const id = await taiKhoan({ ...google(), email: `QTK-Hoa-${Date.now()}@Example.invalid` });
    vao(id);
    expect((await nhan("suc-khoe")).status).toBe(200);
    await chaySau();
    const ds = await leadTk(id);
    expect(ds).toHaveLength(1);
    const l = ds[0]!;
    expect(l).toMatchObject({
      phone: "", parentName: `${P} QTK`, source: "web", status: "MOI", landingPage: "/suc-khoe", familyGifts: ["suc-khoe"], familyConsentStage: "TAI_LIEU",
      familyConsultConsentAt: null, consentMarketing: false, assignedToId: null, centerId: null, createdById: null,
    });
    expect(l.email).toMatch(/^qtk-hoa-\d+@example\.invalid$/);
    expect(l.note).toMatch(/Đăng nhập Google.*chưa có số điện thoại.*CHƯA đồng ý được tư vấn/);
    expect(l.attribution).not.toBeNull();
    const vet = await db.auditLog.findMany({ where: { entityType: "Lead", entityId: l.id } });
    expect(vet).toHaveLength(1);
    expect(vet[0]!.newValues).toMatchObject({ kenh: "nhan-bang-tai-khoan", boQua: "suc-khoe", laLeadMoi: true, dongY: { nhanTin: false, tuVan: false } });
  });

  it("[QTK-DB-11] ba quà LIÊN TIẾP và ba quà ĐỒNG THỜI, mỗi quà gọi lặp ⇒ vẫn một lead; quà đầu tiên giữ nguyên", async () => {
    const lt = await taiKhoan(google());
    vao(lt);
    for (const n of ["tu-sach", "disc", "suc-khoe"] as const) {
      await nhan(n);
      await chaySau();
    }
    const [l, ...du] = await leadTk(lt);
    expect(du).toEqual([]);
    expect(l).toMatchObject({ landingPage: "/tu-sach", familyGifts: ["tu-sach", "disc", "suc-khoe"], familyConsentStage: "TAI_LIEU" });
    expect(l!.activities.map((a) => a.content).sort()).toEqual(["Phụ huynh nhận thêm quà bằng tài khoản: DISC.", "Phụ huynh nhận thêm quà bằng tài khoản: Sức khỏe."]);
    expect(l!.activities.every((a) => (a.metadata as { system?: boolean }).system === true)).toBe(true);
    expect(l!.firstContactAt).toBeNull();

    const dt = await taiKhoan(google());
    vao(dt);
    const truoc = await db.lead.count();
    await Promise.all([...NGUON_QUA, ...NGUON_QUA].map((n) => nhan(n)));
    const tk = { userId: dt, hoTen: `${P} QTK`, soDienThoai: null };
    await Promise.all([chaySau(), ...NGUON_QUA.map((n) => ghiLienHeQua(tk, [n], null))]);
    const ds = await leadTk(dt);
    expect(ds).toHaveLength(1);
    expect([...ds[0]!.familyGifts].sort()).toEqual([...NGUON_QUA].sort());
    expect(await db.lead.count()).toBe(truoc + 1);
    // Mỗi bộ đúng một vết đồng ý, dù ghi lặp.
    const vet = await db.auditLog.findMany({ where: { entityType: "Lead", entityId: ds[0]!.id } });
    expect(vet.map((v) => (v.newValues as { boQua: string }).boQua).sort()).toEqual([...NGUON_QUA].sort());
  });

  it("[QTK-DB-12] hai phụ huynh chưa có số, cùng ngày cùng bộ quà ⇒ HAI lead riêng", async () => {
    const [a, b] = [await taiKhoan(google()), await taiKhoan(google())];
    for (const id of [a, b]) {
      vao(id);
      await nhan("tu-sach");
    }
    await chaySau();
    const [la, lb] = [await leadTk(a), await leadTk(b)];
    expect([la.length, lb.length]).toEqual([1, 1]);
    expect(la[0]!.id).not.toBe(lb[0]!.id);
  });

  it("[QTK-DB-13] số bổ sung đã thuộc hồ sơ khác (kể cả lưu dạng 0…) ⇒ không gộp, không sửa hồ sơ kia, MỘT ghi chú không lộ số", async () => {
    const sdt = sdtMoi();
    const kia = await db.lead.create({ data: { parentName: `${P} chu so`, phone: sdt, source: "web", status: "MOI" } });
    const id = await taiKhoan(google());
    vao(id);
    await nhan("disc");
    await chaySau();
    await db.user.update({ where: { id }, data: { contactPhone: sdtChuan(sdt) } });
    await ghiLienHeSauHoSo(id, { hoTen: `${P} Sau`, soDienThoai: sdtChuan(sdt) }, null);
    await nhan("tu-sach"); // quà sau vẫn vào lead của tài khoản dù nay đã có số
    await chaySau();
    const [l] = await leadTk(id);
    expect(l).toMatchObject({ phone: "", familyGifts: ["disc", "tu-sach"] });
    const chu = l!.activities.filter((a) => a.content.includes(`/leads/${kia.id}`));
    expect(chu).toHaveLength(1);
    expect(JSON.stringify(l!.activities)).not.toContain(sdt.slice(1));
    expect(await db.lead.findUniqueOrThrow({ where: { id: kia.id } })).toEqual(kia);
    expect(await lead(sdt)).toHaveLength(1);
  });

  it("[QTK-DB-14] số có người khác đang TẠO lead cùng lúc ⇒ không bao giờ hai hồ sơ sống cùng số", async () => {
    const sdt = sdtMoi();
    const id = await taiKhoan(google());
    vao(id);
    await nhan("disc");
    await chaySau();
    const kia = await taiKhoan({ contactPhone: sdtChuan(sdt) });
    await capQuaChoTaiKhoan(kia, ["tu-sach"], "ACCOUNT");
    await Promise.all([
      ghiLienHeSauHoSo(id, { hoTen: `${P} Sau`, soDienThoai: sdtChuan(sdt) }, null),
      ghiLienHeQua({ userId: kia, hoTen: `${P} Kia`, soDienThoai: sdtChuan(sdt) }, ["tu-sach"], null),
    ]);
    expect(await lead(sdt)).toHaveLength(1);
  });

  it("[QTK-DB-15] email trùng hồ sơ cũ ⇒ không gộp, một ghi chú; dấu «_» không khớp bừa; email CHƯA xác minh không vào lead", async () => {
    const ma = `${Date.now()}`;
    const cu = await db.lead.create({ data: { parentName: `${P} cu`, phone: "", email: `QTK_${ma}@example.invalid`, source: "web", status: "MOI" } });
    const trung = await taiKhoan({ ...google(), email: `qtk_${ma}@example.invalid` });
    const gan = await taiKhoan({ ...google(), email: `kh_${ma}@example.invalid` });
    const chua = await taiKhoan();
    await db.lead.create({ data: { parentName: `${P} ganh`, phone: "", email: `khx${ma}@example.invalid`, source: "web", status: "MOI" } });
    for (const id of [trung, gan, chua]) {
      vao(id);
      await nhan("disc");
    }
    await chaySau();
    const [lt] = await leadTk(trung);
    expect(lt!.activities.map((a) => a.content).join()).toContain(`/leads/${cu.id}`);
    expect(lt!.activities.map((a) => a.content).join()).not.toContain("@");
    expect((await leadTk(gan))[0]!.activities).toEqual([]);
    expect((await leadTk(chua))[0]).toMatchObject({ email: null });
    expect((await leadTk(chua))[0]!.note).toContain("Đăng nhập bằng email");
    expect(await db.lead.findUniqueOrThrow({ where: { id: cu.id } })).toEqual(cu);
  });

  it("[QTK-DB-16] nhân viên đã xoá lead của tài khoản ⇒ không dựng lại; có số rồi thì đi đường theo số", async () => {
    const id = await taiKhoan(google());
    vao(id);
    await nhan("disc");
    await chaySau();
    await db.lead.update({ where: { eventId: eventIdLeadTaiKhoan(id) }, data: { deletedAt: new Date() } });
    await nhan("tu-sach");
    await chaySau();
    expect((await leadTk(id)).map((l) => [l.familyGifts, l.deletedAt !== null])).toEqual([[["disc"], true]]);
    const sdt = sdtMoi();
    await ghiLienHeSauHoSo(id, { hoTen: `${P} Sau`, soDienThoai: sdtChuan(sdt) }, null);
    const ds = await lead(sdt);
    expect(ds).toHaveLength(1);
    expect(ds[0]!.eventId).not.toBe(eventIdLeadTaiKhoan(id));
  });

  it("[QTK-DB-17] lead đã nối học viên ⇒ số chưa xác minh KHÔNG tự tràn sang hồ sơ học viên; chỉ ghi chú", async () => {
    const id = await taiKhoan(google());
    vao(id);
    await nhan("disc");
    await chaySau();
    const [l] = await leadTk(id);
    const hv = await db.student.create({ data: { name: `${P} HV`, leadId: l!.id }, select: { id: true } });
    try {
      await ghiLienHeSauHoSo(id, { hoTen: `${P} Sau`, soDienThoai: sdtChuan(sdtMoi()) }, null);
      const [sau] = await leadTk(id);
      expect(sau!.phone).toBe("");
      expect(sau!.activities.map((a) => a.content).join()).toContain("đã nối học viên");
      expect(await db.student.findUniqueOrThrow({ where: { id: hv.id }, select: { parentPhone: true } })).toEqual({ parentPhone: null });
    } finally {
      await db.student.delete({ where: { id: hv.id } });
    }
  });

  it("[QTK-DB-09] mời bổ sung phường/xã CHỈ khi có số đăng nhập mà hồ sơ chưa có; vào bằng Google (không số) thì không hỏi. Không ai bị chặn tải", async () => {
    expect((await docNguCanhTuSach(await taiKhoan())).coPhuong).toBe(true);
    expect((await docNguCanhTuSach(await taiKhoan({ contactPhone: sdtChuan(sdtMoi()) }))).coPhuong).toBe(true);
    expect((await docNguCanhTuSach(await taiKhoan({ phone: sdtChuan(sdtMoi()) }))).coPhuong).toBe(false);
  });
});

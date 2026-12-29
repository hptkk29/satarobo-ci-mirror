// @vitest-environment node
/**
 * [KS-DB-*] Kệ sách của tài khoản phụ huynh — route `/api/portal/tu-sach/ke-sach` + `docKeSach` trên Postgres THẬT.
 * `auth()` và ngữ cảnh cổng (chế độ học sinh) giả; kiểm phiên sống, vai trong DB, khoá duy nhất, trần là thật. Dữ liệu GIẢ.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const H = vi.hoisted(() => ({ phien: null as null | { user: Record<string, unknown> }, hocSinh: false, goiAuth: 0 }));
vi.mock("@/lib/auth", () => ({ auth: async () => ((H.goiAuth += 1), H.phien) }));
vi.mock("@/lib/portal/session", () => ({ dangOCheDoHocSinh: async () => H.hocSinh }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ get: () => undefined }) }));

import { db } from "../../lib/db";
import { POST } from "../../app/api/portal/tu-sach/ke-sach/route";
import { decideRoute } from "../../lib/auth/route-policy";
import { capQuaChoTaiKhoan } from "../../lib/goc-gia-dinh/server/qua-tai-khoan";
import { docKeSach } from "../../lib/portal/ke-sach";
import { docBoQuaTuSach } from "../../lib/portal/tu-sach";
import { TRAN_KE_SACH } from "../../lib/tu-sach/ke-sach";
import { SGK } from "../../lib/tu-sach/sgk";
import { RUN, assertCiTest } from "./_fx";

const describeDb = RUN ? describe : describe.skip;
const ids: string[] = [];
let dem = 0;
async function taiKhoan(o: Record<string, unknown> = {}): Promise<string> {
  const u = await db.user.create({
    data: { email: `ks-${Date.now()}-${++dem}@example.invalid`, name: "DISCDB KS", role: "PARENT", roles: ["PARENT"], accountStatus: "ACTIVE", isActive: true, ...o },
    select: { id: true },
  });
  ids.push(u.id);
  return u.id;
}
const vao = (id: string, o: Record<string, unknown> = {}) => void (H.phien = { user: { id, role: "PARENT", roles: ["PARENT"], tokenVersion: 0, ...o } });
const goi = async (than: unknown, h: Record<string, string> = {}) => {
  const r = await POST(
    new Request("https://hocvien.satarobo.vn/api/portal/tu-sach/ke-sach", {
      method: "POST",
      headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", ...h },
      body: typeof than === "string" ? than : JSON.stringify(than),
    }),
  );
  return `${r.status} ${await r.text()}`;
};
const OK = '200 {"ok":true}';
const thich = (loai: string, khoa: string, bat = true) => ({ viec: "yeu-thich", loai, khoa, bat });
const mo = (khoa: string, trang: number) => ({ viec: "mo", loai: "ebook", khoa, trang });
const moSgk = (khoa: string) => ({ viec: "mo", loai: "sgk", khoa });
const dong = (userId: string) => db.familyLibraryItem.findMany({ where: { userId } });

describeDb("[KS-DB] kệ sách theo tài khoản", () => {
  beforeAll(assertCiTest);
  beforeEach(() => {
    H.phien = null;
    H.hocSinh = false;
    H.goiAuth = 0;
    for (const k of ["TU_SACH_ENABLED", "GOC_GIA_DINH_V2_ENABLED"]) vi.stubEnv(k, "true");
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterAll(async () => {
    vi.unstubAllEnvs();
    await db.user.deleteMany({ where: { id: { in: ids } } });
    await db.$disconnect();
  });

  it("[KS-DB-01] tài khoản chưa có con: yêu thích + đọc + mở SGK ⇒ đọc lại đúng; ghi trang không xoá yêu thích và ngược lại; bỏ yêu thích cuốn chưa mở ⇒ xoá dòng", async () => {
    const a = await taiKhoan();
    vao(a);
    const s = SGK[0]!.id;
    for (const yc of [thich("ebook", "3"), mo("3", 7), mo("3", 9), moSgk(s), thich("sgk", s), thich("sgk", s, false), thich("ebook", "5"), thich("ebook", "5", false), thich("ebook", "6", false)]) expect(await goi(yc)).toBe(OK);
    const ke = (await docKeSach(a))!.sort((x, y) => x.loai.localeCompare(y.loai));
    expect(ke).toEqual([
      { loai: "ebook", khoa: "3", yeuThichLuc: expect.any(String), moLuc: expect.any(String), trang: 9 },
      { loai: "sgk", khoa: s, yeuThichLuc: null, moLuc: expect.any(String), trang: null },
    ]);
  });

  it("[KS-DB-02] A và B tách hẳn: không đọc, không ghi, không xoá được dòng của nhau; userId trong body bị từ chối; xoá tài khoản ⇒ dòng đi theo", async () => {
    const [a, b] = [await taiKhoan(), await taiKhoan()];
    vao(a);
    await goi(thich("ebook", "1"));
    await goi(mo("1", 5));
    const truoc = await dong(a);
    vao(b);
    expect(await docKeSach(b)).toEqual([]);
    expect(await goi(thich("ebook", "1", false))).toBe(OK);
    expect(await goi(mo("1", 20))).toBe(OK);
    expect(await goi({ ...thich("ebook", "2"), userId: a })).toMatch(/^400/);
    expect(await dong(a)).toEqual(truoc);
    expect(await dong(b)).toMatchObject([{ itemKey: "1", lastPage: 20, favoritedAt: null }]);
    await db.user.delete({ where: { id: a } });
    expect(await dong(a)).toEqual([]);
  });

  it("[KS-DB-03] nhiều yêu cầu cùng lúc cho cùng một cuốn ⇒ một dòng, không lỗi, giữ cả yêu thích lẫn trang", async () => {
    const a = await taiKhoan();
    vao(a);
    // Nhiều cuốn, mỗi cuốn năm lượt: bỏ khoá theo tài khoản là lượt tạo đụng khoá duy nhất ⇒ 503.
    for (let so = 1; so <= 8; so++) {
      const kq = await Promise.all(Array.from({ length: 5 }, (_, i) => goi(i % 2 ? thich("ebook", String(so)) : mo(String(so), 3))));
      expect(new Set(kq)).toEqual(new Set([OK]));
    }
    const ds = await dong(a);
    expect(ds).toHaveLength(8);
    for (const d of ds) expect(d).toMatchObject({ lastPage: 3, favoritedAt: expect.any(Date) });
  });

  it("[KS-DB-04] nhân sự / JWT cũ / kiêm nhiệm / phiên chết / khoá / xoá / chưa đăng nhập / chế độ học sinh ⇒ cùng một câu 401, không ghi, không đọc được", async () => {
    const nv = await taiKhoan({ role: "SALES_CSM", roles: ["SALES_CSM"] });
    const kiem = await taiKhoan({ roles: ["PARENT", "TEACHER"] });
    const doiMk = await taiKhoan({ tokenVersion: 3 });
    const khoa = await taiKhoan({ isActive: false });
    const xoa = await taiKhoan({ deletedAt: new Date() });
    const con = await taiKhoan();
    const kq: string[] = [];
    for (const dat of [
      () => vao(nv, { role: "SALES_CSM", roles: ["SALES_CSM"] }),
      () => vao(nv),
      () => vao(kiem),
      () => vao(doiMk),
      () => vao(khoa),
      () => vao(xoa),
      () => void (H.phien = null),
      () => (vao(con), void (H.hocSinh = true)),
    ]) {
      dat();
      kq.push(await goi(thich("ebook", "1")));
    }
    expect(new Set(kq)).toEqual(new Set(['401 {"ok":false,"loi":"CHUA_DANG_NHAP"}']));
    expect(await docKeSach(con)).toBeNull();
    H.hocSinh = false;
    for (const id of [nv, kiem, khoa, xoa]) expect(await docKeSach(id)).toBeNull();
    expect(await db.familyLibraryItem.count({ where: { userId: { in: [nv, kiem, doiMk, khoa, xoa, con] } } })).toBe(0);
  });

  it("[KS-DB-05] cờ tắt ⇒ 404 rỗng, không đụng phiên hay DB; khác nguồn 403, không phải JSON 415, quá dài 413, rác/khoá lạ 400", async () => {
    const a = await taiKhoan();
    vao(a);
    vi.stubEnv("TU_SACH_ENABLED", "");
    const tv = [vi.spyOn(db.user, "findUnique"), vi.spyOn(db.user, "findFirst"), vi.spyOn(db, "$transaction")];
    expect(await goi(thich("ebook", "1"))).toBe("404 ");
    expect(H.goiAuth).toBe(0);
    for (const t of tv) expect(t).not.toHaveBeenCalled();
    tv.forEach((t) => t.mockRestore());

    vi.stubEnv("TU_SACH_ENABLED", "true");
    expect(await goi(thich("ebook", "1"), { "sec-fetch-site": "cross-site" })).toMatch(/^403/);
    expect(await goi(thich("ebook", "1"), { "sec-fetch-site": "same-site" })).toMatch(/^403/);
    expect(await goi(thich("ebook", "1"), { "content-type": "text/plain" })).toMatch(/^415/);
    expect(H.goiAuth).toBe(0);
    expect(await goi(" ".repeat(600))).toMatch(/^413/);
    for (const x of ["{", "", thich("ebook", "999"), thich("sgk", "1"), mo("1", 999)]) expect(await goi(x)).toMatch(/^400/);
    expect(await dong(a)).toEqual([]);
  });

  it("[KS-DB-06] đủ trần: lượt mở SGK cũ nhất nhường chỗ, yêu thích và ebook không mất; toàn yêu thích ⇒ 409", async () => {
    const a = await taiKhoan();
    vao(a);
    const goc = Date.parse("2026-01-01T00:00:00Z");
    const s = SGK.slice(0, TRAN_KE_SACH);
    await db.familyLibraryItem.createMany({
      data: [
        { userId: a, itemKind: "ebook", itemKey: "1", lastOpenedAt: new Date(goc - 1e9), lastPage: 4 },
        ...s.slice(1).map((x, i) => ({ userId: a, itemKind: "sgk", itemKey: x.id, lastOpenedAt: new Date(goc + i * 1000), favoritedAt: i === 0 ? new Date(goc) : null })),
      ],
    });
    expect(await goi(thich("ebook", "2"))).toBe(OK);
    const con = new Set((await dong(a)).map((d) => d.itemKey));
    expect(con.size).toBe(TRAN_KE_SACH);
    expect([con.has("1"), con.has("2"), con.has(s[1]!.id), con.has(s[2]!.id), con.has(s[3]!.id)]).toEqual([true, true, true, false, true]);

    await db.familyLibraryItem.updateMany({ where: { userId: a }, data: { favoritedAt: new Date(goc) } });
    expect(await goi(thich("ebook", "7"))).toBe('409 {"ok":false,"loi":"KE_DAY"}');
    expect(await goi(mo("1", 6))).toBe(OK); // cuốn đã có trên kệ vẫn ghi được
    expect(await dong(a)).toHaveLength(TRAN_KE_SACH);
  });

  it("[KS-DB-07] dòng của cuốn đã rút khỏi danh mục không bày; DB hỏng ⇒ route 503, màn nhận null", async () => {
    const im = vi.spyOn(console, "error").mockImplementation(() => {});
    const a = await taiKhoan();
    vao(a);
    await db.familyLibraryItem.createMany({ data: [{ userId: a, itemKind: "ebook", itemKey: "999", favoritedAt: new Date() }, { userId: a, itemKind: "phim", itemKey: "1", favoritedAt: new Date() }] });
    expect(await docKeSach(a)).toEqual([]);
    const h1 = vi.spyOn(db, "$transaction").mockRejectedValueOnce(new Error("db hong"));
    expect(await goi(thich("ebook", "1"))).toBe('503 {"ok":false,"loi":"CHUA_LUU_DUOC"}');
    h1.mockRestore();
    const h2 = vi.spyOn(db.familyLibraryItem, "findMany").mockRejectedValueOnce(new Error("db hong"));
    expect(await docKeSach(a)).toBeNull();
    h2.mockRestore();
    im.mockRestore();
  });

  it("[KS-DB-08] lối vào bộ quà theo quyền thật của tài khoản; cờ V2 tắt ⇒ không có lối vào", async () => {
    const [a, b] = [await taiKhoan(), await taiKhoan()];
    await capQuaChoTaiKhoan(a, ["tu-sach"], "ACCOUNT");
    await capQuaChoTaiKhoan(b, ["disc"], "ACCOUNT");
    expect(await docBoQuaTuSach(a)).toMatchObject({ nguon: "tu-sach", duocCap: true });
    expect(await docBoQuaTuSach(b)).toMatchObject({ nguon: "tu-sach", duocCap: false });
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "");
    expect(await docBoQuaTuSach(a)).toBeNull();
  });

  it("[KS-DB-09] host cổng cho ảnh trang ebook và route kệ đi qua (không viết lại thành /portal/…)", () => {
    for (const pathname of ["/api/tu-sach/trang/1/2", "/api/portal/tu-sach/ke-sach"]) {
      expect(decideRoute({ hostKind: "portal", pathname, sessionValid: true, role: "PARENT", roles: ["PARENT"] })).toEqual({ type: "next" });
    }
  });

  it("[KS-DB-10] bảng bật RLS, FK CASCADE", async () => {
    const [r] = await db.$queryRaw<{ rls: boolean; xoa: string }[]>`
      select c.relrowsecurity as rls, k.confdeltype::text as xoa from pg_class c join pg_constraint k on k.conrelid = c.oid and k.contype = 'f' where c.relname = 'FamilyLibraryItem'`;
    expect(r).toEqual({ rls: true, xoa: "c" });
  });
});

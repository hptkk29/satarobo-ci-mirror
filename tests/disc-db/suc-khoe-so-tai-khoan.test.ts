// @vitest-environment node
/**
 * [SKTK-DB-*] Sổ sức khỏe lưu trong tài khoản — route `/api/portal/suc-khoe/so` + `docSoSucKhoe` + xoá mềm tài khoản trên Postgres THẬT.
 * `auth()` và ngữ cảnh cổng (chế độ học sinh) giả; kiểm phiên sống, vai trong DB, đồng ý, khoá, trần là thật. Dữ liệu GIẢ.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const H = vi.hoisted(() => ({ phien: null as null | { user: Record<string, unknown> }, hocSinh: false, goiAuth: 0 }));
vi.mock("@/lib/auth", () => ({ auth: async () => ((H.goiAuth += 1), H.phien) }));
vi.mock("@/lib/portal/session", () => ({ dangOCheDoHocSinh: async () => H.hocSinh }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => ({ success: true }) }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

import { db } from "../../lib/db";
import { POST } from "../../app/api/portal/suc-khoe/so/route";
import { decideRoute } from "../../lib/auth/route-policy";
import { docSoKhiTamDung, docSoSucKhoe, xoaSoSucKhoeKhiXoaTaiKhoan, xuLySoSucKhoe } from "../../lib/portal/so-suc-khoe";
import { ngayVN } from "../../lib/format/thoi-gian-vn";
import { bmiCua } from "../../lib/suc-khoe/so-cong";
import { PHIEN_BAN_CAU_BAO_CAO } from "../../lib/suc-khoe/bao-cao/cau-hoi";
import { PHIEN_BAN_QUY_TAC } from "../../lib/suc-khoe/bao-cao/tao-bao-cao";
import { PHIEN_BAN_CAU_HOI, PHIEN_BAN_DONG_Y, TRAN_BAO_CAO, TRAN_DO, TRAN_KHAO_SAT, type PhanHoiSo, type SoTaiKhoan } from "../../lib/suc-khoe/so-may-chu";
import { RUN, assertCiTest } from "./_fx";

const describeDb = RUN ? describe : describe.skip;
const ids: string[] = [];
let dem = 0;
async function taiKhoan(o: Record<string, unknown> = {}): Promise<string> {
  const u = await db.user.create({
    data: { email: `sktk-${Date.now()}-${++dem}@example.invalid`, name: "DISCDB SKTK", role: "PARENT", roles: ["PARENT"], accountStatus: "ACTIVE", isActive: true, ...o },
    select: { id: true },
  });
  ids.push(u.id);
  return u.id;
}
const vao = (id: string, o: Record<string, unknown> = {}) => void (H.phien = { user: { id, role: "PARENT", roles: ["PARENT"], tokenVersion: 0, ...o } });
async function goi(than: unknown, h: Record<string, string> = {}): Promise<{ ma: number; loi?: string; so: SoTaiKhoan }> {
  const r = await POST(
    new Request("https://hocvien.satarobo.vn/api/portal/suc-khoe/so", {
      method: "POST",
      headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", ...h },
      body: typeof than === "string" ? than : JSON.stringify(than),
    }),
  );
  const chu = await r.text();
  const j = (chu ? JSON.parse(chu) : {}) as PhanHoiSo & { so: SoTaiKhoan; loi?: string };
  return { ma: r.status, loi: j.loi, so: j.so };
}
/** [mã, thân thô] — để phân biệt 404 RỖNG với 404 có mã lỗi. */
async function tho(than: unknown, h: Record<string, string> = {}): Promise<[number, string]> {
  const r = await POST(new Request("https://hocvien.satarobo.vn/api/portal/suc-khoe/so", { method: "POST", headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", ...h }, body: JSON.stringify(than) }));
  return [r.status, await r.text()];
}
const khoa = () => `k-${++dem}`;
const lanDo = (o: Record<string, unknown> = {}) => ({ khoa: khoa(), ngay: "2026-11-02", cao: 140, nang: 34, ...o });
const khaoSat = (o: Record<string, unknown> = {}) => ({ khoa: khoa(), ngay: "2026-11-02", bo: "tre", phienBan: PHIEN_BAN_CAU_HOI, tl: { "2": 1, "3": 2, "4": 0 }, ...o });
const baoCao = (o: Record<string, unknown> = {}) => ({ khoa: khoa(), ngay: "2026-11-02", quyTac: PHIEN_BAN_QUY_TAC, phienBanCau: PHIEN_BAN_CAU_BAO_CAO, tl: { ngu: ["9"], diUng: ["trung"] }, gt: "nu", canHoiBacSi: null, doId: null, ...o });
const BAT = { viec: "bat", dongY: true, phienBan: PHIEN_BAN_DONG_Y, nhap: null };
const nguoi = (o: Record<string, unknown> = {}) => ({ viec: "them-nguoi", khoa: khoa(), ten: "Bin", thangSinh: "2016-06", lanDo: lanDo(), ...o });
const nhapNguoi = (o: Record<string, unknown> = {}) => ({ khoa: khoa(), ten: "Bin", thangSinh: "2016-06", lanDo: [lanDo()], khaoSat: khaoSat(), ...o });
/** Đếm THẲNG bằng SQL ở cả năm bảng, không qua mã đang kiểm. */
async function demDong(userId: string) {
  const [r] = await db.$queryRaw<{ dy: number; con: number; ng: number; d: number; ks: number; bc: number }[]>`
    select (select count(*) from "FamilyHealthConsent" where "userId" = ${userId})::int as dy,
           (select count(*) from "FamilyHealthConsent" where "userId" = ${userId} and "withdrawnAt" is null)::int as con,
           (select count(*) from "FamilyHealthMember" where "userId" = ${userId})::int as ng,
           (select count(*) from "FamilyHealthMeasurement" x join "FamilyHealthMember" m on m.id = x."memberId" where m."userId" = ${userId})::int as d,
           (select count(*) from "FamilyHealthSurvey" x join "FamilyHealthMember" m on m.id = x."memberId" where m."userId" = ${userId})::int as ks,
           (select count(*) from "FamilyHealthReport" x join "FamilyHealthMember" m on m.id = x."memberId" where m."userId" = ${userId})::int as bc`;
  return r!;
}
/** Tài khoản đã bật, có một bé với một số đo + một khảo sát. */
async function coSo() {
  const id = await taiKhoan();
  vao(id);
  expect((await goi(BAT)).ma).toBe(200);
  const { so } = await goi(nguoi());
  const n = so.nguoi[0]!;
  const r = await goi({ viec: "them-khao-sat", nguoiId: n.id, khaoSat: khaoSat() });
  expect(r.ma).toBe(200);
  return { id, n: r.so.nguoi[0]! };
}

describeDb("[SKTK-DB] sổ sức khỏe trong tài khoản", () => {
  beforeAll(assertCiTest);
  beforeEach(() => {
    H.phien = null;
    H.hocSinh = false;
    H.goiAuth = 0;
    for (const k of ["SUC_KHOE_ENABLED", "SUC_KHOE_LUU_MAY_CHU_ENABLED", "GOC_GIA_DINH_V2_ENABLED", "SUC_KHOE_BAO_CAO_MOI_ENABLED"]) vi.stubEnv(k, "true");
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterAll(async () => {
    vi.unstubAllEnvs();
    await db.user.deleteMany({ where: { id: { in: ids } } });
    await db.$disconnect();
  });

  it("[SKTK-DB-01] CHƯA đồng ý ⇒ mọi lệnh ghi 403 ở máy chủ, không một dòng nào; đồng ý sai phiên bản / không tích ⇒ 400", async () => {
    const a = await taiKhoan();
    vao(a);
    for (const yc of [nguoi(), { viec: "nhap", nhap: [nhapNguoi()] }, { viec: "them-do", nguoiId: "x", lanDo: lanDo() }, { viec: "them-khao-sat", nguoiId: "x", khaoSat: khaoSat() }, { viec: "them-bao-cao", nguoiId: "x", baoCao: baoCao() }]) {
      expect(await goi(yc)).toMatchObject({ ma: 403, loi: "CHUA_DONG_Y" });
    }
    for (const yc of [{ ...BAT, dongY: false }, { ...BAT, phienBan: "cu" }, { viec: "bat", nhap: null }]) expect((await goi(yc)).ma).toBe(400);
    expect(await demDong(a)).toEqual({ dy: 0, con: 0, ng: 0, d: 0, ks: 0, bc: 0 });
    // Đồng ý bản CŨ (văn bản đã đổi) cũng không ghi được, nhưng xem và rút được.
    await db.familyHealthConsent.create({ data: { userId: a, version: "ban-cu", consentedAt: new Date() } });
    expect(await goi(nguoi())).toMatchObject({ ma: 403, loi: "CHUA_DONG_Y" });
    expect((await goi({ viec: "doc" })).so.dongY?.phienBan).toBe("ban-cu");
    expect((await goi(BAT)).so.dongY?.phienBan).toBe(PHIEN_BAN_DONG_Y);
    expect(await demDong(a)).toMatchObject({ dy: 2, con: 1 });
  });

  it("[SKTK-DB-02] bật + thêm + đọc lại ở máy khác; ghi phiên bản và giờ của MÁY CHỦ", async () => {
    const truoc = Date.now();
    const { id, n } = await coSo();
    const so = (await docSoSucKhoe(id)) as SoTaiKhoan;
    expect(so.dongY?.phienBan).toBe(PHIEN_BAN_DONG_Y);
    expect(Date.parse(so.dongY!.luc)).toBeGreaterThanOrEqual(truoc);
    expect(so.nguoi).toEqual([
      { id: n.id, khoa: expect.any(String), ten: "Bin", thangSinh: "2016-06", lanDo: [{ id: expect.any(String), ngay: "2026-11-02", cao: 140, nang: 34, bmi: 17.3 }], khaoSat: [{ id: expect.any(String), ngay: "2026-11-02", bo: "tre", docDuoc: true, tl: { "2": 1, "3": 2, "4": 0 } }], baoCao: [] },
    ]);
  });

  it("[SKTK-DB-03] RÚT ⇒ xoá thật cả ba bảng dữ liệu, chỉ còn dòng đồng ý đã đóng; ghi tiếp bị 403; bật lại là sổ trống", async () => {
    const { id } = await coSo();
    expect(await demDong(id)).toEqual({ dy: 1, con: 1, ng: 1, d: 1, ks: 1, bc: 0 });
    expect(await goi({ viec: "rut" })).toMatchObject({ ma: 200, so: { dongY: null, nguoi: [] } });
    expect(await demDong(id)).toEqual({ dy: 1, con: 0, ng: 0, d: 0, ks: 0, bc: 0 });
    const [mo] = await db.$queryRaw<{ n: number }[]>`select (select count(*) from "FamilyHealthMeasurement" x left join "FamilyHealthMember" m on m.id = x."memberId" where m.id is null)::int as n`;
    expect(mo!.n).toBe(0);
    expect((await goi(nguoi())).ma).toBe(403);
    expect((await goi({ viec: "rut" })).ma).toBe(200); // bấm lại không lỗi
    expect((await goi(BAT)).so.nguoi).toEqual([]);
  });

  it("[SKTK-DB-04] ghi chạy SONG SONG với rút ⇒ không dòng nào sống sót sau khi rút", async () => {
    for (let i = 0; i < 6; i++) {
      const { id, n } = await coSo();
      const kq = await Promise.all([
        goi(nguoi()),
        goi({ viec: "them-do", nguoiId: n.id, lanDo: lanDo() }),
        goi({ viec: "rut" }),
        goi(nguoi()),
        goi({ viec: "nhap", nhap: [nhapNguoi()] }),
      ]);
      expect(kq[2]!.ma).toBe(200);
      for (const k of kq) expect([200, 403]).toContain(k.ma);
      expect(await demDong(id)).toEqual({ dy: 1, con: 0, ng: 0, d: 0, ks: 0, bc: 0 });
    }
  });

  it("[SKTK-DB-05] A và B tách hẳn: không đọc, không ghi vào, không xoá được của nhau; userId trong body bị từ chối", async () => {
    const A = await coSo();
    // Số đo thứ hai để phép xoá của B không vướng luật «còn một lần».
    vao(A.id);
    const soA = (await goi({ viec: "them-do", nguoiId: A.n.id, lanDo: lanDo({ nang: 35 }) })).so;
    const B = await coSo();
    expect(await demDong(A.id)).toMatchObject({ ng: 1, d: 2, ks: 1 });
    expect((await goi({ viec: "doc" })).so.nguoi.map((x) => x.id)).toEqual([B.n.id]);
    expect(await goi({ viec: "them-do", nguoiId: A.n.id, lanDo: lanDo() })).toMatchObject({ ma: 404, loi: "KHONG_THAY" });
    expect(await goi({ viec: "them-khao-sat", nguoiId: A.n.id, khaoSat: khaoSat() })).toMatchObject({ ma: 404, loi: "KHONG_THAY" });
    for (const yc of [{ viec: "xoa-nguoi", id: A.n.id }, { viec: "xoa-do", id: soA.nguoi[0]!.lanDo[0]!.id }, { viec: "xoa-khao-sat", id: A.n.khaoSat[0]!.id }, { viec: "xoa-het" }, { viec: "rut" }]) expect((await goi(yc)).ma).toBe(200);
    expect((await goi({ viec: "xoa-het", userId: A.id })).ma).toBe(400);
    expect(await docSoSucKhoe(A.id)).toEqual(soA);
    // Lần đo DUY NHẤT của A: B vẫn chỉ nhận 200 như id không tồn tại (không lộ là có), dòng của A còn.
    const C = await coSo();
    vao(B.id);
    expect((await goi({ viec: "xoa-do", id: C.n.lanDo[0]!.id })).ma).toBe(200);
    expect((await demDong(C.id)).d).toBe(1);
    // Cùng mã chống trùng ở hai tài khoản là hai người khác nhau.
    await goi(BAT);
    expect((await goi(nguoi({ khoa: A.n.khoa, ten: "Na" }))).so.nguoi[0]).toMatchObject({ ten: "Na" });
    expect(await docSoSucKhoe(A.id)).toEqual(soA);
  });

  it("[SKTK-DB-06] gửi trùng và gửi đồng thời cùng mã ⇒ một dòng; bật hai lần cùng lúc ⇒ một lần đồng ý", async () => {
    const a = await taiKhoan();
    vao(a);
    expect(new Set((await Promise.all([goi(BAT), goi(BAT), goi(BAT)])).map((r) => r.ma))).toEqual(new Set([200]));
    const yc = nguoi();
    const kq = await Promise.all([goi(yc), goi(yc), goi(yc), goi(yc)]);
    expect(new Set(kq.map((r) => r.ma))).toEqual(new Set([200]));
    const nguoiId = kq[0]!.so.nguoi[0]!.id;
    const d = { viec: "them-do", nguoiId, lanDo: lanDo() };
    const k = { viec: "them-khao-sat", nguoiId, khaoSat: khaoSat() };
    expect(new Set((await Promise.all([goi(d), goi(k), goi(d), goi(k), goi(d)])).map((r) => r.ma))).toEqual(new Set([200]));
    expect(await demDong(a)).toEqual({ dy: 1, con: 1, ng: 1, d: 2, ks: 1, bc: 0 });
  });

  it("[SKTK-DB-07] trần: 6 người, 60 số đo, 24 khảo sát, kể cả khi gửi đồng thời; đầy thì từ chối, không tự xoá", async () => {
    const { id, n } = await coSo();
    const kq = await Promise.all(Array.from({ length: 8 }, () => goi(nguoi())));
    expect(kq.filter((r) => r.ma === 200)).toHaveLength(5);
    expect(kq.filter((r) => r.loi === "DAY_NGUOI")).toHaveLength(3);
    expect(await demDong(id)).toMatchObject({ ng: 6 });

    const ngay = new Date("2026-01-05T00:00:00Z");
    await db.familyHealthMeasurement.createMany({ data: Array.from({ length: TRAN_DO - 2 }, (_, i) => ({ memberId: n.id, measuredOn: ngay, heightCm: 139, weightKg: 33, idempotencyKey: `day-${i}` })) });
    await db.familyHealthSurvey.createMany({ data: Array.from({ length: TRAN_KHAO_SAT - 2 }, (_, i) => ({ memberId: n.id, takenOn: ngay, bank: "tre", bankVersion: PHIEN_BAN_CAU_HOI, answers: { "3": 1 }, idempotencyKey: `day-${i}` })) });
    const doi = await Promise.all([1, 2, 3].map(() => goi({ viec: "them-do", nguoiId: n.id, lanDo: lanDo() })));
    expect(doi.map((r) => r.loi ?? "OK").sort()).toEqual(["DAY_LAN", "DAY_LAN", "OK"]);
    const ks = await Promise.all([1, 2, 3].map(() => goi({ viec: "them-khao-sat", nguoiId: n.id, khaoSat: khaoSat() })));
    expect(ks.map((r) => r.loi ?? "OK").sort()).toEqual(["DAY_LAN", "DAY_LAN", "OK"]);
    const so = (await docSoSucKhoe(id)) as SoTaiKhoan;
    expect([so.nguoi[0]!.lanDo.length, so.nguoi[0]!.khaoSat.length]).toEqual([TRAN_DO, TRAN_KHAO_SAT]);
  });

  it("[SKTK-DB-08] máy chủ TÍNH LẠI: gửi kèm BMI / kết quả / ghi chú / giới tính ⇒ 400; BMI trả về theo số đã lưu; dữ liệu sai khuôn ⇒ 400", async () => {
    const { id, n } = await coSo();
    const truoc = await demDong(id);
    const homNay = ngayVN(new Date());
    const mai = ngayVN(new Date(Date.now() + 86_400_000));
    const d = (o: Record<string, unknown>) => ({ viec: "them-do", nguoiId: n.id, lanDo: lanDo(o) });
    const k = (o: Record<string, unknown>) => ({ viec: "them-khao-sat", nguoiId: n.id, khaoSat: khaoSat(o) });
    const sai = [
      d({ bmi: 21 }), d({ phanLoai: "Bình thường" }), d({ ghiChu: "x" }), d({ eo: 60 }), d({ cao: 1720 }), d({ nang: 1 }), d({ cao: "140" }), d({ ngay: mai }), d({ ngay: "2026-02-30" }), d({ ngay: "2016-05-31" }),
      k({ ketQua: "tốt" }), k({ bo: "lon" }), k({ phienBan: "cu" }), k({ tl: {} }), k({ tl: { "3": 9 } }), k({ tl: { "3": [1] } }), k({ tl: { "15": 1 } }), k({ tl: { "15": [1, 1] } }), k({ tl: { "28": 0 } }), k({ tl: { "3": 1.5 } }), k({ ngay: mai }), k({ tl: { x: 1 } }),
      nguoi({ gioiTinh: "nam" }), nguoi({ mt: true }), nguoi({ ten: "0905123456" }), nguoi({ ten: "a@b.vn" }), nguoi({ ten: "Bin\nghi chú" }), nguoi({ ten: "Nguyễn Hoàng Bảo Long Anh" }), nguoi({ thangSinh: "2016-06-01" }), nguoi({ thangSinh: "2016-13" }), nguoi({ thangSinh: "2099-01" }), nguoi({ studentId: "s" }),
    ];
    for (const yc of sai) expect(await goi(yc), JSON.stringify(yc)).toMatchObject({ ma: 400, loi: "DU_LIEU_SAI" });
    expect(await demDong(id)).toEqual(truoc);
    const r = await goi(d({ ngay: homNay, cao: 141.26, nang: 35.04 }));
    expect(r.so.nguoi[0]!.lanDo[0]).toMatchObject({ ngay: homNay, cao: 141.3, nang: 35, bmi: Math.round(bmiCua({ cao: 141.3, nang: 35 }) * 10) / 10 });
    // Sửa thẳng số đã lưu ⇒ BMI đổi theo: không có bản BMI nào được cất riêng.
    await db.familyHealthMeasurement.updateMany({ where: { memberId: n.id }, data: { weightKg: 50 } });
    expect(((await docSoSucKhoe(id)) as SoTaiKhoan).nguoi[0]!.lanDo[1]!.bmi).toBe(Math.round(bmiCua({ cao: 140, nang: 50 }) * 10) / 10);
  });

  it("[SKTK-DB-09] «hôm nay» theo giờ Việt Nam: 00:30 sáng VN (17:30Z hôm trước) nhận số đo của ngày VN, không nhận ngày mai", async () => {
    const { id, n } = await coSo();
    const luc = new Date("2027-03-09T17:30:00Z");
    const them = (ngay: string) => xuLySoSucKhoe(id, { viec: "them-do", nguoiId: n.id, lanDo: { khoa: khoa(), ngay, cao: 141, nang: 35 } }, luc);
    expect((await them("2027-03-10")).ok).toBe(true);
    expect(await them("2027-03-11")).toEqual({ ok: false, loi: "DU_LIEU_SAI" });
  });

  it("[SKTK-DB-10] xoá từng lần, từng người, toàn bộ; lần đo cuối cùng của một người không xoá lẻ được; xoá lại không lỗi", async () => {
    const { id, n } = await coSo();
    const d1 = n.lanDo[0]!.id;
    expect(await goi({ viec: "xoa-do", id: d1 })).toMatchObject({ ma: 409, loi: "CON_MOT_LAN" });
    await goi({ viec: "them-do", nguoiId: n.id, lanDo: lanDo({ ngay: "2026-11-20" }) });
    expect((await goi({ viec: "xoa-do", id: d1 })).so.nguoi[0]!.lanDo.map((x) => x.ngay)).toEqual(["2026-11-20"]);
    expect((await goi({ viec: "xoa-do", id: d1 })).ma).toBe(200);
    expect((await goi({ viec: "xoa-khao-sat", id: n.khaoSat[0]!.id })).so.nguoi[0]!.khaoSat).toEqual([]);
    const hai = (await goi(nguoi({ ten: "Na" }))).so.nguoi;
    expect((await goi({ viec: "xoa-nguoi", id: n.id })).so.nguoi.map((x) => x.id)).toEqual([hai[1]!.id]);
    expect(await goi({ viec: "xoa-het" })).toMatchObject({ ma: 200, so: { dongY: { phienBan: PHIEN_BAN_DONG_Y }, nguoi: [] } });
    expect(await demDong(id)).toEqual({ dy: 1, con: 1, ng: 0, d: 0, ks: 0, bc: 0 });
  });

  it("[SKTK-DB-11] đưa sổ trên máy lên lúc bật: đủ người/số đo/khảo sát, gửi lại không nhân đôi; một người sai ⇒ không ghi gì, kể cả đồng ý", async () => {
    const a = await taiKhoan();
    vao(a);
    const bo = nhapNguoi({ ten: "Bố", thangSinh: "1985-03", lanDo: [lanDo(), lanDo({ ngay: "2026-08-10" })], khaoSat: khaoSat({ bo: "lon" }) });
    expect((await goi({ ...BAT, nhap: [bo, nhapNguoi({ lanDo: [lanDo({ cao: 5 })] })] })).ma).toBe(400);
    expect(await demDong(a)).toEqual({ dy: 0, con: 0, ng: 0, d: 0, ks: 0, bc: 0 });
    const yc = { ...BAT, nhap: [bo, nhapNguoi()] };
    expect((await goi(yc)).so.nguoi.map((x) => [x.ten, x.lanDo.length, x.khaoSat.length])).toEqual([["Bố", 2, 1], ["Bin", 1, 1]]);
    expect((await goi(yc)).ma).toBe(200);
    expect(await demDong(a)).toEqual({ dy: 1, con: 1, ng: 2, d: 3, ks: 2, bc: 0 });
    // Đưa lên lần nữa mà vượt 6 người ⇒ huỷ cả lượt.
    expect(await goi({ viec: "nhap", nhap: Array.from({ length: 5 }, () => nhapNguoi()) })).toMatchObject({ ma: 409, loi: "DAY_NGUOI" });
    expect(await demDong(a)).toMatchObject({ ng: 2 });
  });

  it("[SKTK-DB-12] nhân sự / Admin / kiêm nhiệm / JWT cũ / khoá / xoá / chưa đăng nhập / chế độ học sinh ⇒ cùng một câu 401; không đọc được sổ", async () => {
    const nv = await taiKhoan({ role: "SALES_CSM", roles: ["SALES_CSM"] });
    const sa = await taiKhoan({ role: "SUPER_ADMIN", roles: ["SUPER_ADMIN"] });
    const kiem = await taiKhoan({ roles: ["PARENT", "TEACHER"] });
    const doiMk = await taiKhoan({ tokenVersion: 3 });
    const khoaTk = await taiKhoan({ isActive: false });
    const xoa = await taiKhoan({ deletedAt: new Date() });
    const con = await taiKhoan();
    const kq: string[] = [];
    for (const dat of [
      () => vao(nv, { role: "SALES_CSM", roles: ["SALES_CSM"] }),
      () => vao(sa, { role: "SUPER_ADMIN", roles: ["SUPER_ADMIN"] }),
      () => vao(nv),
      () => vao(sa),
      () => vao(kiem),
      () => vao(doiMk),
      () => vao(khoaTk),
      () => vao(xoa),
      () => void (H.phien = null),
      () => (vao(con), void (H.hocSinh = true)),
    ]) {
      dat();
      const r = await goi(BAT);
      kq.push(`${r.ma} ${r.loi}`);
    }
    expect(new Set(kq)).toEqual(new Set(["401 CHUA_DANG_NHAP"]));
    expect(await docSoSucKhoe(con)).toBe("KHONG_DUOC");
    H.hocSinh = false;
    for (const id of [nv, sa, kiem, khoaTk, xoa]) expect(await docSoSucKhoe(id)).toBe("KHONG_DUOC");
    expect(await db.familyHealthConsent.count({ where: { userId: { in: [nv, sa, kiem, doiMk, khoaTk, xoa, con] } } })).toBe(0);
  });

  it("[SKTK-DB-13] cờ tắt (cờ này HOẶC cờ Sức khỏe) + người CHƯA TỪNG lưu ⇒ mọi việc 404 rỗng, không mở giao dịch, màn cũ với đúng MỘT truy vấn; khác nguồn 403, không JSON 415, quá dài 413", async () => {
    const a = await taiKhoan();
    vao(a);
    const tv = [vi.spyOn(db, "$transaction"), vi.spyOn(db.familyHealthConsent, "findFirst"), vi.spyOn(db.familyHealthMember, "findMany")];
    for (const [k, v] of [["SUC_KHOE_LUU_MAY_CHU_ENABLED", ""], ["SUC_KHOE_LUU_MAY_CHU_ENABLED", "1"], ["SUC_KHOE_ENABLED", ""]] as const) {
      vi.stubEnv(k, v);
      for (const yc of [BAT, { viec: "doc" }, { viec: "rut" }, nguoi()]) expect(await tho(yc)).toEqual([404, ""]);
      const u = vi.spyOn(db.user, "findFirst");
      expect(await docSoKhiTamDung(a)).toBe("KHONG_DUOC");
      expect(u).toHaveBeenCalledTimes(1);
      u.mockRestore();
      // Chưa đăng nhập, khác nguồn: vẫn 404 như trước, không lộ là có API.
      const phien = H.phien;
      H.phien = null;
      expect(await tho(BAT)).toEqual([404, ""]);
      H.phien = phien;
      expect(await tho(BAT, { "sec-fetch-site": "cross-site" })).toEqual([404, ""]);
      vi.stubEnv(k, "true");
    }
    H.goiAuth = 0;
    expect((await goi(BAT, { "sec-fetch-site": "cross-site" })).ma).toBe(403);
    expect((await goi(BAT, { "sec-fetch-site": "same-site" })).ma).toBe(403);
    expect((await goi(BAT, { "content-type": "text/plain" })).ma).toBe(415);
    expect(H.goiAuth).toBe(0);
    for (const t of tv) expect(t).not.toHaveBeenCalled();
    tv.forEach((t) => t.mockRestore());
    expect((await goi(" ".repeat(17 * 1024))).ma).toBe(413);
    for (const x of ["{", "", "null", { viec: "la" }]) expect((await goi(x)).ma).toBe(400);
    expect(await demDong(a)).toMatchObject({ dy: 0 });
  });

  it("[SKTK-DB-14] nhật ký KHÔNG chứa dữ liệu: DB hỏng với thông báo mang cả dòng dữ liệu, thân sai, bị từ chối ⇒ chỉ mã", async () => {
    const { n } = await coSo();
    const ghi: string[] = [];
    const nghe = (["log", "info", "warn", "error", "debug"] as const).map((m) => vi.spyOn(console, m).mockImplementation((...x) => void ghi.push(x.map((y) => (y instanceof Error ? `${y.message}${y.stack}` : JSON.stringify(y))).join(" "))));
    const hong = Object.assign(new Error("Failing row contains (TenBiMat, 141.7, 1987-03)"), { code: "P2010", meta: { x: "TenBiMat" } });
    const g1 = vi.spyOn(db, "$transaction").mockRejectedValueOnce(hong);
    expect(await goi(nguoi({ ten: "TenBiMat", thangSinh: "1987-03", lanDo: lanDo({ cao: 141.7 }) }))).toMatchObject({ ma: 503, loi: "CHUA_LUU_DUOC" });
    g1.mockRestore();
    const g2 = vi.spyOn(db.familyHealthConsent, "findFirst").mockRejectedValueOnce(hong);
    expect(await docSoSucKhoe(H.phien!.user.id as string)).toBe("LOI");
    g2.mockRestore();
    await goi(nguoi({ ten: "TenBiMat", bmi: 141.7 }));
    await goi({ viec: "them-do", nguoiId: n.id, lanDo: lanDo({ cao: 1417 }) });
    await goi(nguoi({ ten: "TenBiMat" }), { "sec-fetch-site": "cross-site" });
    nghe.forEach((x) => x.mockRestore());
    expect(ghi.filter((x) => x.includes("P2010"))).toHaveLength(2);
    expect(ghi.join("\n")).not.toMatch(/TenBiMat|141\.?7|1987|Failing row/);
  });

  it("[SKTK-DB-15] xoá mềm tài khoản ⇒ sổ bị xoá thật, đồng ý bị đóng; xoá hẳn User ⇒ mọi dòng đi theo", async () => {
    const { id } = await coSo();
    const khac = await coSo();
    await db.$transaction((tx) => xoaSoSucKhoeKhiXoaTaiKhoan(tx, id));
    expect(await demDong(id)).toEqual({ dy: 1, con: 0, ng: 0, d: 0, ks: 0, bc: 0 });
    expect(await demDong(khac.id)).toEqual({ dy: 1, con: 1, ng: 1, d: 1, ks: 1, bc: 0 });
    await db.user.delete({ where: { id: khac.id } });
    expect(await demDong(khac.id)).toEqual({ dy: 0, con: 0, ng: 0, d: 0, ks: 0, bc: 0 });
  });

  it("[SKTK-DB-16] năm bảng bật RLS, khoá ngoại CASCADE (riêng số đo của báo cáo: SET NULL); khảo sát của ngân hàng câu hỏi khác bị đánh dấu không đọc được", async () => {
    const r = await db.$queryRaw<{ t: string; rls: boolean; xoa: string }[]>`
      select c.relname::text as t, c.relrowsecurity as rls, k.confdeltype::text as xoa from pg_class c join pg_constraint k on k.conrelid = c.oid and k.contype = 'f' where c.relname like 'FamilyHealth%' order by 1, 3`;
    expect(r).toEqual([["Consent", "c"], ["Measurement", "c"], ["Member", "c"], ["Report", "c"], ["Report", "n"], ["Survey", "c"]].map(([t, xoa]) => ({ t: `FamilyHealth${t}`, rls: true, xoa })));
    const { id, n } = await coSo();
    await db.familyHealthSurvey.updateMany({ where: { memberId: n.id }, data: { bankVersion: "cu" } });
    expect(((await docSoSucKhoe(id)) as SoTaiKhoan).nguoi[0]!.khaoSat[0]!.docDuoc).toBe(false);
  });

  it("[SKTK-DB-18] cờ TẮT khi đã có sổ: vẫn xem, xoá từng phần, xoá hết, rút được (cả khi cờ Sức khỏe tắt); mọi việc ghi mới ⇒ 404 rỗng, không đổi dòng nào", async () => {
    for (const co of ["SUC_KHOE_LUU_MAY_CHU_ENABLED", "SUC_KHOE_ENABLED"]) {
      vi.stubEnv(co, "true");
      const { id, n } = await coSo();
      const so = (await goi({ viec: "them-do", nguoiId: n.id, lanDo: lanDo({ nang: 35 }) })).so;
      const khac = await coSo();
      vao(id);
      vi.stubEnv(co, "");
      expect(await docSoKhiTamDung(id)).toEqual(so);
      expect((await goi({ viec: "doc" })).so).toEqual(so);
      const ghi = [BAT, { ...BAT, nhap: [nhapNguoi()] }, { viec: "nhap", nhap: [nhapNguoi()] }, nguoi(), { viec: "them-do", nguoiId: n.id, lanDo: lanDo() }, { viec: "them-khao-sat", nguoiId: n.id, khaoSat: khaoSat() }, { viec: "them-bao-cao", nguoiId: n.id, baoCao: baoCao() }, { viec: "sua-nguoi", id: n.id, ten: "Khac", thangSinh: "2016-06" }];
      for (const yc of ghi) expect(await tho(yc), yc.viec).toEqual([404, ""]);
      expect(await docSoSucKhoe(id)).toEqual(so);
      // Không xoá được của người khác.
      expect((await goi({ viec: "xoa-nguoi", id: khac.n.id })).ma).toBe(200);
      expect(await demDong(khac.id)).toMatchObject({ con: 1, ng: 1, d: 1, ks: 1 });
      expect((await goi({ viec: "xoa-do", id: so.nguoi[0]!.lanDo[0]!.id })).so.nguoi[0]!.lanDo).toHaveLength(1);
      expect((await goi({ viec: "xoa-khao-sat", id: n.khaoSat[0]!.id })).so.nguoi[0]!.khaoSat).toEqual([]);
      expect((await goi({ viec: "xoa-het" })).so.nguoi).toEqual([]);
      // Hết dữ liệu nhưng đồng ý còn hiệu lực ⇒ vẫn thấy màn để rút.
      expect(await docSoKhiTamDung(id)).toMatchObject({ nguoi: [], dongY: { phienBan: PHIEN_BAN_DONG_Y } });
      expect((await goi({ viec: "rut" })).so).toEqual({ dongY: null, nguoi: [] });
      expect(await demDong(id)).toEqual({ dy: 1, con: 0, ng: 0, d: 0, ks: 0, bc: 0 });
      expect((await goi({ viec: "rut" })).ma).toBe(200); // mất phản hồi rồi bấm lại
      expect(await docSoKhiTamDung(id)).toBe("KHONG_DUOC");
      expect(await tho(BAT)).toEqual([404, ""]);
      H.hocSinh = true;
      vao(khac.id);
      expect(await tho({ viec: "doc" })).toEqual([404, ""]);
      expect(await docSoKhiTamDung(khac.id)).toBe("KHONG_DUOC");
      H.hocSinh = false;
      vi.stubEnv(co, "true");
    }
  });

  it("[SKTK-DB-19] sửa thành viên: đổi tên + tháng sinh giữ nguyên lịch sử; của tài khoản khác 404; thiếu đồng ý 403; trường lạ 400", async () => {
    const { id, n } = await coSo();
    const sua = (o: Record<string, unknown> = {}) => ({ viec: "sua-nguoi", id: n.id, ten: "Cu Bin", thangSinh: "2016-07", ...o });
    const r = await goi(sua());
    expect(r.ma).toBe(200);
    expect(r.so.nguoi).toEqual([{ ...n, ten: "Cu Bin", thangSinh: "2016-07" }]);
    for (const x of [{ ten: "0900000000" }, { ten: "" }, { thangSinh: "2016-13" }, { gt: "nam" }, { userId: id }]) expect((await goi(sua(x))).ma, JSON.stringify(x)).toBe(400);
    await coSo(); // phiên chuyển sang tài khoản khác, có đồng ý hẳn hoi
    expect(await goi(sua({ ten: "Trom" }))).toMatchObject({ ma: 404, loi: "KHONG_THAY" });
    expect(await docSoSucKhoe(id)).toEqual(r.so);
    vao(id);
    await db.familyHealthConsent.updateMany({ where: { userId: id }, data: { version: "cu" } });
    expect(await goi(sua({ ten: "X" }))).toMatchObject({ ma: 403, loi: "CHUA_DONG_Y" });
    // Sửa chạy cùng lúc với rút ⇒ không làm sổ sống lại.
    await goi(BAT);
    await Promise.all([goi(sua({ ten: "Y" })), goi({ viec: "rut" })]);
    expect(await demDong(id)).toMatchObject({ con: 0, ng: 0, d: 0, ks: 0 });
  });

  it("[SKTK-DB-20] tháng sinh mới làm lịch sử vô lý ⇒ 409 THANG_SINH_SAI, KHÔNG đổi gì kể cả tên; khảo sát ngân hàng câu cũ vẫn được kiểm nhóm tuổi", async () => {
    const { id, n } = await coSo();
    const goc = await docSoSucKhoe(id);
    // sau lần đo · tương lai · thành người lớn trong khi khảo sát là bộ câu trẻ em
    for (const thangSinh of ["2026-12", "2099-01", "1990-01"]) expect(await goi({ viec: "sua-nguoi", id: n.id, ten: "Khac", thangSinh }), thangSinh).toMatchObject({ ma: 409, loi: "THANG_SINH_SAI" });
    await db.familyHealthSurvey.updateMany({ where: { memberId: n.id }, data: { bankVersion: "cu", answers: { la: "la" } } });
    expect(await goi({ viec: "sua-nguoi", id: n.id, ten: "Khac", thangSinh: "1990-01" })).toMatchObject({ ma: 409 });
    expect(((await docSoSucKhoe(id)) as SoTaiKhoan).nguoi[0]).toMatchObject({ ten: (goc as SoTaiKhoan).nguoi[0]!.ten, thangSinh: "2016-06" });
    expect((await goi({ viec: "sua-nguoi", id: n.id, ten: "Cu Bin", thangSinh: "2015-01" })).ma).toBe(200);
    // Xoá khảo sát vướng rồi thì đổi được; chỉ còn số đo.
    const ks = (await docSoSucKhoe(id)) as SoTaiKhoan;
    await goi({ viec: "xoa-khao-sat", id: ks.nguoi[0]!.khaoSat[0]!.id });
    expect((await goi({ viec: "sua-nguoi", id: n.id, ten: "Cu Bin", thangSinh: "1990-01" })).ma).toBe(200);
  });

  it("[SKTK-DB-21] còn dữ liệu mà KHÔNG còn đồng ý (bất thường) ⇒ chủ tài khoản vẫn thấy và xoá được, cờ bật hay tắt", async () => {
    const { id, n } = await coSo();
    await db.familyHealthConsent.deleteMany({ where: { userId: id } });
    expect(await docSoSucKhoe(id)).toMatchObject({ dongY: null, nguoi: [{ id: n.id }] });
    vi.stubEnv("SUC_KHOE_LUU_MAY_CHU_ENABLED", "");
    expect(await docSoKhiTamDung(id)).toMatchObject({ dongY: null, nguoi: [{ id: n.id }] });
    expect((await goi({ viec: "rut" })).ma).toBe(200);
    expect(await demDong(id)).toMatchObject({ ng: 0, d: 0, ks: 0 });
  });

  it("[SKTK-DB-22] báo cáo cá nhân: lưu và dựng lại đúng câu trả lời; gửi trùng một dòng; xoá lần đo thì báo cáo còn, số đo trống; chỉ gắn lần đo của chính người đó", async () => {
    const khac = await coSo();
    const { id, n } = await coSo();
    const b = baoCao({ doId: n.lanDo[0]!.id, canHoiBacSi: false });
    const gui = (o: unknown) => goi({ viec: "them-bao-cao", nguoiId: n.id, baoCao: o });
    expect(new Set((await Promise.all([gui(b), gui(b), gui(b)])).map((r) => r.ma))).toEqual(new Set([200]));
    const so = (await docSoSucKhoe(id)) as SoTaiKhoan;
    expect(so.nguoi[0]!.baoCao).toEqual([{ id: expect.any(String), ngay: "2026-11-02", quyTac: PHIEN_BAN_QUY_TAC, docDuoc: true, tl: { ngu: ["9"], diUng: ["trung"] }, gt: "nu", canHoiBacSi: false, doId: n.lanDo[0]!.id }]);
    for (const o of [baoCao({ doId: khac.n.lanDo[0]!.id }), baoCao({ tl: { ngu: ["99"] } }), baoCao({ tl: { vdTuan: ["duoi60"] } }), baoCao({ tl: {} }), baoCao({ ketQua: "x" }), baoCao({ ghiChu: "x" }), baoCao({ benh: "x" }), baoCao({ phienBanCau: "cu" }), baoCao({ ngay: "2016-05-01" })]) expect(await gui(o), JSON.stringify(o)).toMatchObject({ ma: 400, loi: "DU_LIEU_SAI" });
    expect(await demDong(id)).toMatchObject({ bc: 1 });
    // Báo cáo của trẻ thì tháng sinh không thể thành người lớn.
    await goi({ viec: "xoa-khao-sat", id: n.khaoSat[0]!.id });
    await gui(baoCao({ tl: { vd: ["45"] } }));
    expect(await goi({ viec: "sua-nguoi", id: n.id, ten: "Khac", thangSinh: "1990-01" })).toMatchObject({ ma: 409, loi: "THANG_SINH_SAI" });
    await goi({ viec: "them-do", nguoiId: n.id, lanDo: lanDo({ nang: 35 }) });
    const sau = (await goi({ viec: "xoa-do", id: n.lanDo[0]!.id })).so.nguoi[0]!;
    expect(sau.baoCao).toHaveLength(2);
    expect(sau.baoCao.every((x) => x.doId === null)).toBe(true);
    // Người khác không ghi vào, không xoá được.
    vao(khac.id);
    expect(await gui(baoCao())).toMatchObject({ ma: 404, loi: "KHONG_THAY" });
    expect((await goi({ viec: "xoa-bao-cao", id: sau.baoCao[0]!.id })).ma).toBe(200);
    expect(await demDong(id)).toMatchObject({ bc: 2 });
    vao(id);
    expect((await goi({ viec: "xoa-bao-cao", id: sau.baoCao[0]!.id })).so.nguoi[0]!.baoCao).toHaveLength(1);
    // Xoá người ⇒ báo cáo đi theo; đếm cả dòng mồ côi.
    await goi({ viec: "xoa-nguoi", id: n.id });
    const [mo] = await db.$queryRaw<{ n: number }[]>`select (select count(*) from "FamilyHealthReport" x left join "FamilyHealthMember" m on m.id = x."memberId" where m.id is null)::int as n`;
    expect(mo!.n).toBe(0);
  });

  it("[SKTK-DB-23] báo cáo: trần 24 kể cả gửi đồng thời; đồng ý bản cũ chỉ xem và xoá; cờ tắt vẫn xoá được; rút và xoá tài khoản xoá hết", async () => {
    const { id, n } = await coSo();
    const gui = () => goi({ viec: "them-bao-cao", nguoiId: n.id, baoCao: baoCao() });
    await db.familyHealthReport.createMany({ data: Array.from({ length: TRAN_BAO_CAO - 1 }, (_, i) => ({ memberId: n.id, takenOn: new Date("2026-01-05T00:00:00Z"), ruleVersion: "bao-cao/cu", questionVersion: "cu", answers: { la: "la" }, idempotencyKey: `day-${i}` })) });
    expect((await Promise.all([gui(), gui(), gui()])).map((r) => r.loi ?? "OK").sort()).toEqual(["DAY_LAN", "DAY_LAN", "OK"]);
    const so = (await docSoSucKhoe(id)) as SoTaiKhoan;
    expect(so.nguoi[0]!.baoCao).toHaveLength(TRAN_BAO_CAO);
    expect(so.nguoi[0]!.baoCao.at(-1)).toMatchObject({ docDuoc: false, tl: {}, gt: null, canHoiBacSi: null });
    await db.familyHealthConsent.updateMany({ where: { userId: id }, data: { version: "cu" } });
    expect((await goi({ viec: "xoa-bao-cao", id: so.nguoi[0]!.baoCao[0]!.id })).ma).toBe(200);
    expect(await gui()).toMatchObject({ ma: 403, loi: "CHUA_DONG_Y" });
    vi.stubEnv("SUC_KHOE_BAO_CAO_MOI_ENABLED", "");
    expect(await tho({ viec: "them-bao-cao", nguoiId: n.id, baoCao: baoCao() })).toEqual([404, ""]);
    vi.stubEnv("SUC_KHOE_BAO_CAO_MOI_ENABLED", "true");
    vi.stubEnv("SUC_KHOE_LUU_MAY_CHU_ENABLED", "");
    expect((await goi({ viec: "xoa-bao-cao", id: so.nguoi[0]!.baoCao[1]!.id })).so.nguoi[0]!.baoCao).toHaveLength(TRAN_BAO_CAO - 2);
    expect(await tho({ viec: "them-bao-cao", nguoiId: n.id, baoCao: baoCao() })).toEqual([404, ""]);
    expect((await goi({ viec: "rut" })).ma).toBe(200);
    expect(await demDong(id)).toEqual({ dy: 1, con: 0, ng: 0, d: 0, ks: 0, bc: 0 });
  });

  it("[SKTK-DB-17] host cổng cho route đi qua (không viết lại thành /portal/…)", () => {
    expect(decideRoute({ hostKind: "portal", pathname: "/api/portal/suc-khoe/so", sessionValid: true, role: "PARENT", roles: ["PARENT"] })).toEqual({ type: "next" });
  });
});

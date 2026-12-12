// @vitest-environment node
/**
 * [PP-DB-*] LUỒNG DISC «tiến trình» trên Postgres THẬT (ci_test), gọi đúng route, engine THẬT:
 *  bat-dau → tien-trinh (vai/lớp) → luu (SĐT từ cookie, không họ tên/năm sinh) → danhDauDaYeuCauHoSo.
 * Điều phải đúng: một SĐT ⇒ MỘT lead; lead có sẵn KHÔNG bị ghi đè (tên, email, bậc đồng ý, vai); không giao Sale; không tư vấn;
 * bài mới có fullName/birthYear = NULL; bài mới KHÔNG nhận được qua thách đố năm sinh cũ.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const REQ = vi.hoisted(() => ({ h: new Headers() }));
vi.mock("next/headers", () => ({ headers: async () => REQ.h, cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/lib/tracking", () => ({ sendMetaCapi: vi.fn(async () => undefined), sendGa4Event: vi.fn(async () => undefined) }));

import { NextRequest } from "next/server";
import { db } from "../../lib/db";
import { POST as batDauRoute } from "../../app/api/disc/bat-dau/route";
import { POST as tienTrinhRoute } from "../../app/api/disc/tien-trinh/route";
import { POST as luuRoute } from "../../app/api/disc/luu/route";
import { COOKIE_HO_SO, COOKIE_TIEN_TRINH, PHIEN_BAN_DONG_Y_BAT_DAU } from "../../lib/disc/tien-trinh/hop-dong";
import { danhDauDaYeuCauHoSo } from "../../lib/disc/tien-trinh/server";
import { thachDoStore } from "../../lib/disc/nhan-prisma";
import { engineThat } from "../../lib/disc/engine-that";
import { doCau, mucCua, traLoi } from "../../lib/goc-gia-dinh/qua/disc-ho-so.mau";
import { POST as taiRoute } from "../../app/api/disc/tai/route";
import { COOKIE_QUA, docBoQuaTrongThe } from "../../lib/goc-gia-dinh/the-qua";
import { phoneKeyTuSdtChuan } from "../../lib/disc/phone-key";
import { taoLeadTuCong, type PhieuLead } from "../../lib/cong-thong-tin/tao-lead";
import { clearSettingsCache } from "../../lib/settings/service";
import { CO_NGUON_DAY_DU, damBaoDanhMucGoc, datCoNguon } from "../lead-intake/_nguon-fixture";
import { KHOA, NOW, P, RUN, assertCiTest, don, khoaIdem, sdtChuan, sdtMoi } from "./_fx";

const describeDb = RUN ? describe : describe.skip;
const CUA_MINH = "https://satarobo.vn";
let n = 0;

function dauHeader(cookie?: string): Record<string, string> {
  n += 1;
  return {
    host: "satarobo.vn",
    "content-type": "application/json",
    origin: CUA_MINH,
    "sec-fetch-site": "same-origin",
    "user-agent": "TrinhDuyetThu/1.0 (PP-DB)",
    "x-forwarded-for": `203.0.113.${(n % 240) + 1}`,
    ...(cookie ? { cookie } : {}),
  };
}
async function goi(route: (r: NextRequest) => Promise<Response>, duong: string, than: unknown, cookie?: string) {
  const headers = dauHeader(cookie);
  REQ.h = new Headers(headers);
  const res = await route(new NextRequest(`${CUA_MINH}${duong}`, { method: "POST", headers, body: JSON.stringify(than) }));
  const sc = res.headers.getSetCookie?.() ?? [];
  const cookies = Object.fromEntries(sc.map((c) => [c.split("=")[0]!, decodeURIComponent(c.slice(c.indexOf("=") + 1).split(";")[0]!)]));
  return { status: res.status, than: await res.text(), cookies };
}
const nhoCookie = (...ds: Record<string, string>[]) => Object.entries(Object.assign({}, ...ds) as Record<string, string>).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("; ");

const batDau = (sdt: string, cookie?: string) => goi(batDauRoute, "/api/disc/bat-dau", { soDienThoai: sdt, dongY: true }, cookie);
const tienTrinh = (than: unknown, cookie: string) => goi(tienTrinhRoute, "/api/disc/tien-trinh", than, cookie);
const luu = (than: unknown, cookie?: string) => goi(luuRoute, "/api/disc/luu", than, cookie);
const leadCuaSdt = (sdt: string) => db.lead.findMany({ where: { phone: { in: [sdt, sdtChuan(sdt)] }, deletedAt: null }, orderBy: { createdAt: "asc" } });

/** Bài làm THẬT cho lớp `bacHoc` (bộ đề do engine thật chọn theo lớp, KHÔNG năm sinh). */
function baiThat(bacHoc: string) {
  const boPH = engineThat.chonBoDe({ vai: "PH", namNay: 2026 })!;
  const boHS = engineThat.chonBoDe({ vai: "HS", bacHoc, namNay: 2026 })!;
  return { phuHuynh: { maBoDe: boPH.ma, traLoi: traLoi(boPH.ma, mucCua("don-D")) }, hocSinh: { maBoDe: boHS.ma, traLoi: traLoi(boHS.ma, mucCua("pha-DI")) } };
}
const boPH = () => engineThat.chonBoDe({ vai: "PH", namNay: 2026 })!;
/** Mọi câu ở MỨC GIỮA ⇒ hàng rào HL-1 («trả lời phẳng»). */
const baiPhang = (ma: string) => {
  const { cau, max } = doCau(ma);
  return Object.fromEntries(cau.map((c) => [c.id, (max + 1) / 2])) as Record<string, number>;
};
const luuMoi = (bacHoc: string, vai = "ONG") => ({ idempotencyKey: khoaIdem("pp"), vai, bacHoc, bai: baiThat(bacHoc), dongY: { xuLyHoSo: true } });

describeDb("[PP-DB] tiến trình DISC trên DB thật", () => {
  beforeAll(async () => {
    await assertCiTest();
    await don();
  });
  beforeEach(async () => {
    process.env.GOC_GIA_DINH_V2_ENABLED = "true";
    process.env.DISC_ENABLED = "true"; // W15: luồng DISC MỚI theo cờ riêng (cần DISC_ENABLED) — ca này là S4 (cả hai bật), y như trước W15
    process.env.DISC_MOI_ENABLED = "true";
    process.env.DISC_ENABLED = "true";
    await damBaoDanhMucGoc(db);
    await datCoNguon(CO_NGUON_DAY_DU, {});
    clearSettingsCache();
  });
  afterAll(async () => {
    vi.unstubAllEnvs();
    await don();
    await db.$disconnect();
  });

  it("[PP-DB-01] bước 1: SĐT mới ⇒ MỘT lead TAI_LIEU, không giao Sale, không tư vấn, tên mặc định, vết đồng ý mang văn bản bước 1; bấm lại ⇒ vẫn một lead", async () => {
    const sdt = sdtMoi();
    const a = await batDau(sdt);
    expect(a.status).toBe(200);
    expect(a.cookies[COOKIE_TIEN_TRINH]).toBeTruthy();
    // Người cho SĐT ở bước 1 ĐƯỢC cấp bộ quà DISC («Hồ sơ Robot» /goc-gia-dinh/qua/disc/ho-so-robot): thẻ sr_qua ký đúng, mở được bộ «disc»
    expect(docBoQuaTrongThe(a.cookies[COOKIE_QUA], { bayGio: new Date(), khoa: process.env.NEXTAUTH_SECRET! })).toEqual(["disc"]);
    const ds = await leadCuaSdt(sdt);
    expect(ds).toHaveLength(1);
    expect(ds[0]).toMatchObject({
      parentName: "Phụ huynh",
      familyConsentStage: "TAI_LIEU",
      familyConsultConsentAt: null,
      assignedToId: null,
      familyRole: null,
      familyJourney: "BAT_DAU",
      consentMarketing: false,
      email: null,
    });
    expect(ds[0]!.familyGifts).toContain("disc");
    const vet = await db.auditLog.findMany({ where: { entityType: "Lead", entityId: ds[0]!.id, changedFields: { has: "familyConsentStage" } } });
    expect(vet.length).toBeGreaterThanOrEqual(1);
    expect(JSON.stringify(vet[0]!.newValues)).toContain(PHIEN_BAN_DONG_Y_BAT_DAU);
    const b = await batDau(sdt);
    expect(b.status).toBe(200);
    expect(b.than).toBe(a.than); // cùng hình: không oracle
    expect(await leadCuaSdt(sdt)).toHaveLength(1);
  });

  it("[PP-DB-02] lead CÓ SẴN (khách cũ, có tên + email, chưa qua phiếu quà): bước 1/vai KHÔNG ghi đè tên, email, bậc đồng ý; không tạo lead thứ hai; không giao Sale", async () => {
    const sdt = sdtMoi();
    const cu = await db.lead.create({ data: { parentName: `${P} Khách cũ`, phone: sdtChuan(sdt), email: "khach.cu@example.com", status: "MOI", source: "web", consentMarketing: false, eventId: `pp-cu-${Date.now()}-${n}` } });
    const a = await batDau(sdt);
    expect(a.status).toBe(200);
    expect(await leadCuaSdt(sdt)).toHaveLength(1);
    const v = await tienTrinh({ buoc: "VAI", vai: "BO" }, nhoCookie(a.cookies));
    expect(v.status).toBe(200);
    const sau = await db.lead.findUniqueOrThrow({ where: { id: cu.id } });
    expect(sau).toMatchObject({ parentName: `${P} Khách cũ`, email: "khach.cu@example.com", familyConsentStage: null, familyConsultConsentAt: null, assignedToId: null });
    expect(sau.familyRole).toBe("BO"); // chỗ trống ⇒ được điền
  });

  it("[PP-DB-03] vai: người thứ hai dùng cùng SĐT KHÔNG đè vai đã có; phản hồi hai lượt giống hệt; vai không vào parentName", async () => {
    const sdt = sdtMoi();
    const a = await batDau(sdt);
    const v1 = await tienTrinh({ buoc: "VAI", vai: "ME" }, nhoCookie(a.cookies));
    const b = await batDau(sdt); // người khác, phiên khác, cùng SĐT
    const v2 = await tienTrinh({ buoc: "VAI", vai: "KHAC" }, nhoCookie(b.cookies));
    expect(v2.than).toBe(v1.than);
    const [lead] = await leadCuaSdt(sdt);
    expect(lead).toMatchObject({ familyRole: "ME", parentName: "Phụ huynh" });
    const l = await tienTrinh({ buoc: "LOP", bacHoc: "4" }, nhoCookie(b.cookies));
    expect(l.status).toBe(200);
    expect((await leadCuaSdt(sdt))[0]!.familyJourney).toBe("DA_CHON_LOP");
  });

  it("[PP-DB-04] không cookie ⇒ 401 và không ghi gì; cookie giả ⇒ 401", async () => {
    const sdt = sdtMoi();
    await batDau(sdt);
    const r = await tienTrinh({ buoc: "VAI", vai: "BA" }, "");
    expect(r.status).toBe(401);
    const g = await tienTrinh({ buoc: "VAI", vai: "BA" }, `${COOKIE_TIEN_TRINH}=${encodeURIComponent("abc.def")}`);
    expect(g.status).toBe(401);
    expect((await leadCuaSdt(sdt))[0]!.familyRole).toBeNull();
  });

  it.each([
    ["MN", "MN"],
    ["2", "MN"],
    ["4", "TH"],
    ["7", "THCS"],
    ["11", "PH"],
  ])("[PP-DB-05] lưu lớp %s bằng PHIÊN (không SĐT, không tên, không năm sinh): bộ đề %s; bài nối ĐÚNG lead; fullName/birthYear NULL; không tạo lead thứ hai; cookie hồ sơ", async (bacHoc, boMong) => {
    const sdt = sdtMoi();
    const a = await batDau(sdt);
    await tienTrinh({ buoc: "VAI", vai: "ONG" }, nhoCookie(a.cookies));
    await tienTrinh({ buoc: "LOP", bacHoc }, nhoCookie(a.cookies));
    const r = await luu(luuMoi(bacHoc), nhoCookie(a.cookies));
    expect(r.status, r.than).toBe(200);
    const j = JSON.parse(r.than) as { ok: boolean; submissionId: string };
    expect(r.cookies[COOKIE_HO_SO]).toBeTruthy();
    const [lead] = await leadCuaSdt(sdt);
    expect(await leadCuaSdt(sdt)).toHaveLength(1);
    const bai = await db.discSubmission.findUniqueOrThrow({ where: { id: j.submissionId }, include: { subjects: { orderBy: { role: "asc" } } } });
    expect(bai.leadId).toBe(lead!.id);
    expect(bai.phoneKey).toBe(phoneKeyTuSdtChuan(sdtChuan(sdt), KHOA));
    expect(bai.consentSubjectRole).toBeNull(); // «ONG» không phải bằng chứng ai đồng ý
    expect(bai.subjects).toHaveLength(2);
    for (const s of bai.subjects) expect([s.fullName, s.birthYear]).toEqual([null, null]);
    const hs = bai.subjects.find((s) => s.role === "STUDENT")!;
    expect(hs.grade).toBe(bacHoc);
    expect((hs.result as { maBoDe: string }).maBoDe).toBe(boMong);
    expect(hs.observedByAdult).toBe(bacHoc === "MN" || Number(bacHoc) <= 2);
    // câu trả lời thô KHÔNG vào DB
    expect(JSON.stringify(bai.subjects.map((s) => s.result))).not.toMatch(/traLoi/);
    // lead: không ghi đè, hành trình lên DA_CO_HO_SO, không có dữ liệu DISC
    const sau = await db.lead.findUniqueOrThrow({ where: { id: lead!.id } });
    expect(sau).toMatchObject({ parentName: "Phụ huynh", familyRole: "ONG", familyJourney: "DA_CO_HO_SO", assignedToId: null, familyConsultConsentAt: null });
    expect(JSON.stringify(sau)).not.toMatch(/"D":|diem|traLoi/);
  });

  it("[PP-DB-06] lưu KHÔNG cookie, KHÔNG SĐT ⇒ 401 PHIEN_KHONG_CO, KHÔNG ghi bản ghi nào", async () => {
    const key = khoaIdem("pp");
    const r = await luu({ ...luuMoi("4"), idempotencyKey: key });
    expect(r.status).toBe(401);
    expect(JSON.parse(r.than)).toMatchObject({ ok: false, loi: "PHIEN_KHONG_CO" });
    expect(await db.discSubmission.count({ where: { idempotencyKey: key } })).toBe(0);
  });

  it("[PP-DB-07] bấm lặp cùng khoá ⇒ MỘT bài; «đã yêu cầu hồ sơ» đóng dấu mốc, KHÔNG ghi email vào Lead.email, mốc cũ không bị đè", async () => {
    const sdt = sdtMoi();
    const a = await batDau(sdt);
    const cookie = nhoCookie(a.cookies);
    const body = luuMoi("5");
    const r1 = await luu(body, cookie);
    const r2 = await luu(body, cookie);
    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    const id = (JSON.parse(r1.than) as { submissionId: string }).submissionId;
    expect((JSON.parse(r2.than) as { submissionId: string }).submissionId).toBe(id);
    expect(await db.discSubmission.count({ where: { idempotencyKey: body.idempotencyKey } })).toBe(1);
    const t0 = new Date("2026-12-02T01:00:00Z");
    await danhDauDaYeuCauHoSo(id, t0);
    await danhDauDaYeuCauHoSo(id, new Date("2026-12-02T09:00:00Z"));
    const [lead] = await leadCuaSdt(sdt);
    expect(lead).toMatchObject({ familyJourney: "DA_YEU_CAU_HO_SO", email: null });
    expect(lead!.familyProfileRequestedAt?.toISOString()).toBe(t0.toISOString());
  });

  it("[PP-DB-08] bài mới (birthYear NULL) KHÔNG nhận được qua thách đố năm sinh của đường nhận cũ — đóng, không đoán", async () => {
    const sdt = sdtMoi();
    const a = await batDau(sdt);
    const r = await luu(luuMoi("4"), nhoCookie(a.cookies));
    expect(r.status).toBe(200);
    const bai = await db.discSubmission.findFirstOrThrow({ where: { phoneKey: phoneKeyTuSdtChuan(sdtChuan(sdt), KHOA) } });
    expect(bai.claimCodeHash).toBeTruthy();
    // đoán mọi năm sinh hợp lý với đúng mã nhận ⇒ không khớp
    const maHash = bai.claimCodeHash!;
    for (const nam of [2010, 2014, 2016, 2018]) {
      const k = await thachDoStore.thu({ phoneKey: bai.phoneKey, maHash, namSinhCon: nam, now: NOW, toiDaLanThu: 50 });
      expect(k).toBeNull();
    }
  });

  it("[PP-DB-09] phiếu quà ở cuối (nhan-qua nguon disc) cũng đặt cookie tiến trình ⇒ /luu nối bài vào đúng lead đó", async () => {
    const sdt = sdtMoi();
    const phieu: PhieuLead = { hoTen: `${P} PH cuối`, soDienThoai: sdtChuan(sdt), diaChi: null, tiepThi: false, nguon: "disc", nguCanh: null };
    await taoLeadTuCong(phieu, null, () => NOW, { nhanTin: false, tuVan: false, nguon: "disc", boQua: { nguon: "disc", phienBan: "1" }, vanBan: null });
    const { POST: nhanQua } = await import("../../app/api/goc-gia-dinh/nhan-qua/route");
    const res = await goi(nhanQua, "/api/goc-gia-dinh/nhan-qua", { nguon: "disc", hoTen: `${P} PH cuối`, soDienThoai: sdt, dongY: { xuLy: true, nhanTin: false, tuVan: false }, thanhPho: null, phuong: null, nguCanh: null, bay: "" });
    expect(res.status).toBe(200);
    expect(res.cookies[COOKIE_TIEN_TRINH]).toBeTruthy();
    const r = await luu(luuMoi("3"), nhoCookie({ [COOKIE_TIEN_TRINH]: res.cookies[COOKIE_TIEN_TRINH]! }));
    expect(r.status, r.than).toBe(200);
    const [lead] = await leadCuaSdt(sdt);
    expect(await leadCuaSdt(sdt)).toHaveLength(1);
    const bai = await db.discSubmission.findUniqueOrThrow({ where: { id: (JSON.parse(r.than) as { submissionId: string }).submissionId } });
    expect(bai.leadId).toBe(lead!.id);
  });

  it.each([
    ["con phẳng", false, true],
    ["ba/mẹ phẳng", true, false],
    ["cả hai phẳng", true, true],
  ])("[PP-DB-10] %s ⇒ route /luu LƯU báo cáo GIỚI HẠN (200, không điểm giả) và /api/disc/tai dựng được báo cáo nói thật", async (_t, phPhang, hsPhang) => {
    const sdt = sdtMoi();
    const a = await batDau(sdt);
    const cookie = nhoCookie(a.cookies);
    const bo = engineThat.chonBoDe({ vai: "HS", bacHoc: "8", namNay: 2026 })!;
    const body = {
      ...luuMoi("8"),
      bai: {
        phuHuynh: { maBoDe: boPH().ma, traLoi: phPhang ? baiPhang(boPH().ma) : traLoi(boPH().ma, mucCua("don-D")) },
        hocSinh: { maBoDe: bo.ma, traLoi: hsPhang ? baiPhang(bo.ma) : traLoi(bo.ma, mucCua("pha-DI")) },
      },
    };
    const r = await luu(body, cookie);
    expect(r.status, r.than).toBe(200);
    const j = JSON.parse(r.than) as { submissionId: string; tokenTai: string; baoCao: { phuHuynh: { loai: string }; hocSinh: { loai: string } } };
    expect(j.tokenTai).toBe(""); // HF5 F4: chuỗi rỗng tương thích, không còn token thật
    expect([j.baoCao.phuHuynh.loai, j.baoCao.hocSinh.loai]).toEqual([phPhang ? "GIOI_HAN" : "DAY_DU", hsPhang ? "GIOI_HAN" : "DAY_DU"]);
    const bai = await db.discSubmission.findUniqueOrThrow({ where: { id: j.submissionId }, include: { subjects: true } });
    for (const s of bai.subjects) {
      const phang = s.role === "PARENT" ? phPhang : hsPhang;
      expect(JSON.stringify(s.result)).not.toMatch(/traLoi/);
      if (phang) expect(s.result).toEqual({ loai: "GIOI_HAN", tang: "PHAN_HOA_THAP", lyDo: "TRA_LOI_PHANG", maBoDe: expect.any(String), phienBanBoDe: expect.any(String) });
      else expect(s.result).toMatchObject({ diem: expect.any(Object), loai: "DAY_DU" });
    }
    // HF4: /api/disc/tai ĐÃ GỠ (404 đồng nhất). HF5 F4: /luu không còn phát token ⇒ thử bằng chuỗi bất kỳ.
    const tai = await goi(taiRoute, "/api/disc/tai", { token: "khong-con-token-tai-nao-du-dai", dinhDang: "html" });
    expect(tai.status, tai.than).toBe(404);
    expect(tai.than).not.toMatch(/<table>|<html/i);
  });

  it.each([
    [false, "MN", true],
    [true, "TH", false],
    [undefined, "TH", false],
  ])("[PP-DB-11] lớp 3, duDu8=%s ⇒ lưu bộ %s, observedByAdult=%s, KHÔNG năm sinh giả", async (duDu8, boMong, quanSat) => {
    const sdt = sdtMoi();
    const a = await batDau(sdt);
    const o = duDu8 === undefined ? {} : { duDu8 };
    const bo = engineThat.chonBoDe({ vai: "HS", bacHoc: "3", ...o, namNay: 2026 })!;
    const r = await luu({ ...luuMoi("3"), ...o, bai: { phuHuynh: { maBoDe: boPH().ma, traLoi: traLoi(boPH().ma, mucCua("don-D")) }, hocSinh: { maBoDe: bo.ma, traLoi: traLoi(bo.ma, mucCua("pha-DI")) } } }, nhoCookie(a.cookies));
    expect(r.status, r.than).toBe(200);
    const bai = await db.discSubmission.findUniqueOrThrow({ where: { id: (JSON.parse(r.than) as { submissionId: string }).submissionId }, include: { subjects: true } });
    const hs = bai.subjects.find((s) => s.role === "STUDENT")!;
    expect((hs.result as { maBoDe: string }).maBoDe).toBe(boMong);
    expect(hs.observedByAdult).toBe(quanSat);
    expect(hs.grade).toBe("3");
    expect(hs.birthYear).toBeNull();
  });
});

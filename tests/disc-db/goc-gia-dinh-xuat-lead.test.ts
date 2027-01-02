// @vitest-environment node
/**
 * [GGD-XUAT-F8] Hai đường xuất Excel lead (W13/F8): có cột «Đồng ý tư vấn»; số của phụ huynh chưa đồng ý tư vấn KHÔNG nằm trong tệp.
 * Gọi đúng các route trên DB thật rồi MỞ TỆP ra đọc. Chỉ giả phiên đăng nhập và cổng quyền.
 * Lát 8 (kiểm toán mục 9): chữ tự do của phiếu chưa đồng ý không vào tệp đầy đủ (F8-a); sổ chia lead cùng một vị từ (F8-b); cột mới ở CUỐI.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as XLSX from "xlsx";
import { NextRequest } from "next/server";

const PHIEN = vi.hoisted(() => ({ userId: "", xemPii: true }));
vi.mock("@/lib/auth/live-session", () => ({ requireLiveSession: async () => ({ user: { id: PHIEN.userId, name: "QT thử", email: "qt@example.test", role: "SUPER_ADMIN", roles: ["SUPER_ADMIN"] } }) }));
vi.mock("@/lib/export/chan-xuat", () => ({ chanXuat: async () => null }));
vi.mock("@/lib/auth/check-permission", () => ({ canViewLeadPii: async () => PHIEN.xemPii, checkPermissionDetail: async () => ({ allowed: true, fieldMask: [] }), checkPermission: async () => true }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ get: () => undefined }) }));

import { GET as xuatDanhSach } from "../../app/api/admin/leads/export/route";
import { GET as xuatDayDu } from "../../app/api/admin/leads/export-day-du/route";
import { GET as xuatSoChia } from "../../app/api/admin/crm/so-chia-lead-export/route";
import { layCoSoNhanLead } from "../../lib/lead/chia-theo-phuong-ghi";
import { orgUnitIdCuaCoSo } from "../../lib/lead/pool";
import { db } from "../../lib/db";
import { taoLeadTuCong, type PhieuLead } from "../../lib/cong-thong-tin/tao-lead";
import type { DongYGhi } from "../../lib/goc-gia-dinh/server/dong-y";
import { clearSettingsCache } from "../../lib/settings/service";
import { CO_NGUON_DAY_DU, damBaoDanhMucGoc, datCoNguon } from "../lead-intake/_nguon-fixture";
import { NOW, P, RUN, assertCiTest, don, sdtChuan, sdtMoi } from "./_fx";

const describeDb = RUN ? describe : describe.skip;
const EMAIL = "ggdxuat-";
const phieu = (sdt: string, i: number): PhieuLead => ({ hoTen: `${P} PH XUAT ${i}`, soDienThoai: sdtChuan(sdt), diaChi: null, tiepThi: false, nguon: "tu-sach", nguCanh: null });
const dongY = (them: Partial<DongYGhi>): DongYGhi => ({ nhanTin: false, tuVan: false, nguon: "tu-sach", boQua: { nguon: "tu-sach", phienBan: "1" }, vanBan: null, ...them });

describeDb("[GGD-XUAT-F8] xuất Excel lead theo mức đồng ý", () => {
  type Mau = { ten: string; id: string; so: string; goiDuoc: boolean; nhan: string; i: number };
  const mau: Mau[] = [];

  /** Chữ người gõ vào một ô: mang dấu riêng của phiếu + chính số của phiếu. */
  const dau = (m: { i: number }, o: string) => `DAUVET${m.i}X${o}X`;
  const goTay = (m: { i: number; so: string }, o: string) => `${dau(m, o)} gọi ${m.so}`;
  /** Ô chữ tự do của TỪNG sheet — thêm ô chữ mới vào tệp đầy đủ thì thêm vào đây. */
  const O_CHU = ["nhatky", "truong", "khoi", "ghichucon", "lydotrangthai", "lydorot", "bangiao", "giaitrinh", "nhangoc", "lydodoinguon", "lydoquynguon", "duongvao", "duongvaoquy", "duongvaotinhieu"] as const;

  async function gieoChuTuDo(m: Mau) {
    await db.leadActivity.create({ data: { leadId: m.id, type: "NOTE", actorName: "Hệ thống (web)", content: `[Trùng SĐT] ${goTay(m, "nhatky")}` } });
    await db.leadChild.create({ data: { leadId: m.id, fullName: `${P} Con ${m.i}`, schoolName: goTay(m, "truong"), gradeLevel: goTay(m, "khoi"), note: goTay(m, "ghichucon") } });
    await db.leadStatusHistory.create({ data: { leadId: m.id, toStatus: "MOI", source: "MANUAL", changedByName: "NV thử", reason: goTay(m, "lydotrangthai") } });
    await db.lead.update({ where: { id: m.id }, data: { lostNote: goTay(m, "lydorot"), handoverNote: goTay(m, "bangiao"), source: goTay(m, "duongvao") } });
    await db.leadAttribution.update({
      where: { leadId: m.id },
      data: { otherSourceNote: goTay(m, "giaitrinh"), signals: { nhanGoc: goTay(m, "nhangoc") }, changeReason: goTay(m, "lydodoinguon"), reasonText: goTay(m, "lydoquynguon"), conversionEntry: goTay(m, "duongvaoquy") },
    });
    await db.leadTouchpoint.create({ data: { leadId: m.id, kind: "NHAP_LAI", conversionEntry: goTay(m, "duongvaotinhieu") } });
  }

  async function donRieng() {
    const uid = (await db.user.findMany({ where: { email: { startsWith: EMAIL } }, select: { id: true } })).map((u) => u.id);
    await db.leadAssignmentLog.deleteMany({ where: { createdById: { in: uid } } });
    await db.userOrgRole.deleteMany({ where: { userId: { in: uid } } });
    await db.user.deleteMany({ where: { id: { in: uid } } });
  }

  beforeAll(async () => {
    await assertCiTest();
    await don();
    await donRieng();
    await damBaoDanhMucGoc(db);
    await datCoNguon(CO_NGUON_DAY_DU, {});
    clearSettingsCache();
    const u = await db.user.create({ data: { name: `${P} QT xuất`, email: `${EMAIL}${Date.now()}@example.test`, role: "SUPER_ADMIN", roles: ["SUPER_ADMIN"], isActive: true }, select: { id: true } });
    const ho = await db.orgUnit.findFirstOrThrow({ where: { code: "HO" }, select: { id: true } });
    const vai = await db.roleDef.findUniqueOrThrow({ where: { code: "SUPER_ADMIN" }, select: { id: true } });
    await db.userOrgRole.create({ data: { userId: u.id, orgUnitId: ho.id, roleId: vai.id, grantedById: u.id } });
    PHIEN.userId = u.id;

    const coSo = (await layCoSoNhanLead())[0]!.id;
    const orgUnitId = (await orgUnitIdCuaCoSo(coSo))!;
    let i = 0;
    for (const [ten, d, goiDuoc, nhan] of [
      ["chỉ nhận quà", dongY({}), false, "KHÔNG GỌI — chỉ nhận tài liệu"],
      ["đồng ý nhận tin", dongY({ nhanTin: true }), false, "KHÔNG GỌI — chỉ đồng ý nhận tin"],
      ["đồng ý tư vấn", dongY({ tuVan: true }), true, "Đã đồng ý tư vấn"],
      ["lead thường", null, true, "Lead thường (không qua phiếu quà)"],
    ] as const) {
      const sdt = sdtMoi();
      i += 1;
      const id = (await taoLeadTuCong(phieu(sdt, i), null, () => NOW, d ?? undefined)).leadId;
      const so = (await db.lead.update({ where: { id }, data: { centerId: coSo }, select: { phone: true } })).phone!;
      const m = { ten, id, so, goiDuoc, nhan, i };
      mau.push(m);
      await gieoChuTuDo(m);
      // Phiếu từng được chia (thừa kế / gộp / dữ liệu cũ có thể để lại dòng sổ cho phiếu nay chưa đồng ý).
      await db.leadAssignmentLog.create({ data: { leadId: id, orgUnitId, source: "MANAGER", consumedTurn: false, createdById: u.id } });
    }
  });
  afterAll(async () => {
    await don();
    await donRieng();
    await db.$disconnect();
  });

  /** Mọi sheet của tệp thành bảng ô chữ. */
  async function docTep(res: Response) {
    expect(res.status).toBe(200);
    const wb = XLSX.read(Buffer.from(await res.arrayBuffer()), { type: "buffer" });
    const sheet = wb.SheetNames.map((ten) => ({ ten, o: XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[ten]!, { header: 1, defval: "" }).map((r) => r.map(String)) }));
    return { sheet, moiO: sheet.flatMap((s) => s.o.flat()) };
  }
  /** Dòng tiêu đề + dòng của một lead ở sheet chính. */
  function dongCua(sheet: { o: string[][] }, id: string, cotId: string) {
    const tieuDe = sheet.o.find((r) => r.includes(cotId))!;
    const dong = sheet.o.find((r) => r[tieuDe.indexOf(cotId)] === id)!;
    expect(dong, `có dòng của ${id}`).toBeDefined();
    return (cot: string) => {
      expect(tieuDe, `có cột «${cot}»`).toContain(cot);
      return dong[tieuDe.indexOf(cot)];
    };
  }
  /** Chín chữ số cuối: bắt được mọi cách viết (84…, 0…, +84…). */
  const duoi = (so: string) => so.replace(/\D/g, "").slice(-9);

  it.each([
    ["danh sách lead", () => xuatDanhSach(new NextRequest("http://localhost/api/admin/leads/export")), "ID"],
    ["toàn bộ lead (đầy đủ)", () => xuatDayDu(), "Mã lead"],
  ] as const)("%s", async (_t, goi, cotId) => {
    PHIEN.xemPii = true;
    const tep = await docTep(await goi());
    const chinh = tep.sheet.find((s) => s.o.some((r) => r.includes(cotId)))!;
    for (const m of mau) {
      const o = dongCua(chinh, m.id, cotId);
      expect([m.ten, o("Đồng ý tư vấn")]).toEqual([m.ten, m.nhan]);
      if (m.goiDuoc) expect([m.ten, o("SĐT")]).toEqual([m.ten, m.so]); // đối chứng dương: tệp vẫn dùng để gọi được
      else {
        expect([m.ten, o("SĐT")]).toEqual([m.ten, "KHÔNG GỌI"]);
        expect(tep.moiO.filter((c) => c.replace(/\D/g, "").includes(duoi(m.so))), `${m.ten}: số không nằm ở ô nào của tệp`).toEqual([]);
      }
    }
  });

  const dauCoTrong = (moiO: string[], m: Mau) => O_CHU.filter((o) => moiO.some((c) => c.includes(dau(m, o))));

  it("[F8-a] tệp đầy đủ: không một ô chữ tự do nào của phiếu chưa đồng ý; phiếu thường và phiếu đã đồng ý còn đủ", async () => {
    PHIEN.xemPii = true;
    const tep = await docTep(await xuatDayDu());
    for (const m of mau) expect([m.ten, dauCoTrong(tep.moiO, m)]).toEqual([m.ten, m.goiDuoc ? [...O_CHU] : []]);
    // Dòng của phiếu vẫn còn ở các sheet con (chỉ bỏ CHỮ, không bỏ dòng), và nói rõ vì sao không có chữ.
    for (const ten of ["Con", "Lich su trang thai", "Lich su cham soc"]) {
      const dong = tep.sheet.find((x) => x.ten === ten)!.o.filter((r) => r.includes(mau[0]!.id));
      expect(dong.length, ten).toBeGreaterThan(0);
      expect(dong.some((r) => r.includes("KHÔNG ĐƯA VÀO TỆP — chưa đồng ý tư vấn")), ten).toBe(true);
    }
  });

  it("[F8-a] người xuất KHÔNG xem được thông tin liên hệ: quyền không nới — không sheet nhật ký, chữ gõ tay không lộ cho ai", async () => {
    PHIEN.xemPii = false;
    const tep = await docTep(await xuatDayDu());
    expect(tep.sheet.map((x) => x.ten)).not.toContain("Lich su cham soc");
    // Lý do quy nguồn / lý do đổi nguồn / khối lớp vốn không bị che theo quyền (không đổi ở lát này).
    const VON_HIEN = ["khoi", "truong", "lydodoinguon", "lydoquynguon"];
    for (const m of mau) expect([m.ten, dauCoTrong(tep.moiO, m)]).toEqual([m.ten, m.goiDuoc ? O_CHU.filter((o) => VON_HIEN.includes(o)) : []]);
  });

  it("[F8-a] dòng ghi chú trong tệp nói đúng: nói chữ tự do bị bỏ VÀ nói rõ ô nào vẫn còn", async () => {
    PHIEN.xemPii = true;
    const chu = (await docTep(await xuatDayDu())).moiO.find((c) => c.startsWith("Phụ huynh chưa đồng ý tư vấn"))!;
    expect(chu).toContain("chữ tự do");
    expect(chu).toMatch(/Email, Link Facebook, địa chỉ và cột «Ghi chú» trên phiếu VẪN có trong tệp/);
    expect(chu).not.toContain("số không có trong tệp");
  });

  it("[F8-b] sổ chia lead, người xem được SĐT: cùng một vị từ", async () => {
    PHIEN.xemPii = true;
    const tep = await docTep(await xuatSoChia(new NextRequest("http://localhost/api/admin/crm/so-chia-lead-export?tu=2020-01-01&den=2035-01-01")));
    const [cot, ...dongSo] = tep.sheet[0]!.o as [string[], ...string[][]];
    for (const m of mau) {
      const dong = dongSo.find((r) => r[cot.indexOf("Lead")] === `${P} PH XUAT ${m.i}`);
      expect(dong, `có dòng sổ của ${m.ten}`).toBeDefined();
      expect([m.ten, dong![cot.indexOf("SĐT")]]).toEqual([m.ten, m.goiDuoc ? `'${m.so}` : "KHÔNG GỌI"]);
      if (!m.goiDuoc) expect(tep.moiO.filter((c) => c.replace(/\D/g, "").includes(duoi(m.so))), m.ten).toEqual([]);
    }
  });

  it("[F8-b] sổ chia lead, người không được xem SĐT: vẫn «KHÔNG GỌI» (không phải số che), phiếu gọi được vẫn bị che", async () => {
    PHIEN.xemPii = false;
    const tep = await docTep(await xuatSoChia(new NextRequest("http://localhost/api/admin/crm/so-chia-lead-export?tu=2020-01-01&den=2035-01-01")));
    const [cot, ...dongSo] = tep.sheet[0]!.o as [string[], ...string[][]];
    const oSdt = dongSo.map((r) => r[cot.indexOf("SĐT")]!).filter(Boolean);
    expect(oSdt.filter((c) => c === "KHÔNG GỌI").length).toBeGreaterThanOrEqual(2);
    for (const m of mau) expect(tep.moiO.filter((c) => c.replace(/\D/g, "").includes(duoi(m.so))), m.ten).toEqual([]);
  });

  it("cột «Đồng ý tư vấn» ở CUỐI cả hai tệp; các cột cũ giữ nguyên vị trí", async () => {
    PHIEN.xemPii = true;
    const ds = (await docTep(await xuatDanhSach(new NextRequest("http://localhost/api/admin/leads/export")))).sheet[0]!.o[0]!;
    expect(ds).toEqual(["ID", "Phụ huynh", "SĐT", "Email", "Tên con", "Tuổi", "Trạng thái", "Nguồn", "UTM Source", "UTM Medium", "UTM Campaign", "Cơ sở", "Phụ trách", "Ghi chú", "Ngày đăng ký", "Đồng ý tư vấn"]);
    const day = (await docTep(await xuatDayDu())).sheet.flatMap((x) => x.o).find((r) => r.includes("Mã lead") && r.includes("SĐT"))!.filter(Boolean);
    expect(day.at(-1)).toBe("Đồng ý tư vấn");
    expect(day[day.indexOf("SĐT") + 1]).toBe("Email");
  });

  it("[F8-a] phiếu quà chưa đồng ý vẫn thấy đường vào do MÁY đặt (`web`) ở cả hai tệp", async () => {
    PHIEN.xemPii = true;
    const m = mau[0]!;
    const cu = (await db.lead.findUniqueOrThrow({ where: { id: m.id }, select: { source: true } })).source;
    await db.lead.update({ where: { id: m.id }, data: { source: "web" } });
    try {
      const ds = await docTep(await xuatDanhSach(new NextRequest("http://localhost/api/admin/leads/export")));
      expect(dongCua(ds.sheet[0]!, m.id, "ID")("Nguồn")).toBe("web");
      const day = await docTep(await xuatDayDu());
      expect(dongCua(day.sheet.find((x) => x.o.some((r) => r.includes("Mã lead") && r.includes("SĐT")))!, m.id, "Mã lead")("Đường vào")).toBe("web");
    } finally {
      await db.lead.update({ where: { id: m.id }, data: { source: cu } });
    }
  });

  it("người xuất không được xem SĐT: lead chưa đồng ý vẫn ghi «KHÔNG GỌI», không phải số che", async () => {
    PHIEN.xemPii = false;
    const tep = await docTep(await xuatDanhSach(new NextRequest("http://localhost/api/admin/leads/export")));
    const chinh = tep.sheet[0]!;
    expect(dongCua(chinh, mau[0]!.id, "ID")("SĐT")).toBe("KHÔNG GỌI");
    expect(dongCua(chinh, mau[3]!.id, "ID")("SĐT")).not.toBe(mau[3]!.so);
    expect(dongCua(chinh, mau[3]!.id, "ID")("SĐT")).not.toBe("KHÔNG GỌI");
  });
});

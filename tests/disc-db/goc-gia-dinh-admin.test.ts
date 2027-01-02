// @vitest-environment node
/**
 * [GGD-ADM-*] Nghiệm thu HÀNH VI quản trị bộ quà «Góc gia đình» trên Postgres thật: gọi đúng server action, API, trang và đọc đúng bảng.
 * Chỉ giả phiên đăng nhập (`auth`), cookie và `next/cache` / `next/navigation`. Quyền (`checkPermission`), vai (`UserOrgRole`), cách ly cơ sở
 * (`scopedDb`), cấu hình và AuditLog đều là hàng THẬT.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactElement, ReactNode } from "react";

const PHIEN = vi.hoisted(() => ({ nguoi: null as null | { id: string; name: string; email: string; role: string; roles: string[] }, the: "" }));
vi.mock("@/lib/auth", () => ({ auth: async () => (PHIEN.nguoi ? { user: PHIEN.nguoi } : null) }));
vi.mock("next/cache", async (goc) => ({ ...(await goc<typeof import("next/cache")>()), revalidatePath: () => undefined, revalidateTag: () => undefined, updateTag: () => undefined }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({ get: (ten: string) => (ten === "sr_qua" && PHIEN.the ? { value: PHIEN.the } : undefined) }),
}));
vi.mock("next/navigation", async (goc) => ({
  ...(await goc<typeof import("next/navigation")>()),
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));

import { randomUUID } from "node:crypto";
import { db } from "../../lib/db";
import { scopedDb } from "../../lib/db-scope";
import { resolveActor } from "../../lib/auth/actor";
import { clearSettingsCache } from "../../lib/settings/service";
import { taoLeadTuCong, type PhieuLead } from "../../lib/cong-thong-tin/tao-lead";
import type { DongYGhi } from "../../lib/goc-gia-dinh/server/dong-y";
import { KHOA_CAU_HINH_QUA } from "../../lib/goc-gia-dinh/cau-hinh/hinh";
import { boQuaDeMoiVaCapMoi } from "../../lib/goc-gia-dinh/cau-hinh";
import { boQuaDangBat } from "../../lib/goc-gia-dinh/qua/catalog";
import { docDongBaoCao } from "../../lib/goc-gia-dinh/bao-cao/doc";
import type { BaoCaoTheoQua } from "../../lib/goc-gia-dinh/bao-cao/theo-qua-tinh";
import { TIEN_TO_LEAD_TAI_KHOAN } from "../../lib/goc-gia-dinh/qua-tai-khoan-hop-dong";
import { tinhBaoCao, type BaoCaoGocGiaDinh, type SoLieuNhom } from "../../lib/goc-gia-dinh/bao-cao/tinh";
import { kyLinkMoLai } from "../../lib/goc-gia-dinh/server/link-mo-lai";
import { layCoSoNhanLead } from "../../lib/lead/chia-theo-phuong-ghi";
import { luuCauHinhQuaAction } from "../../app/(admin)/admin/marketing/goc-gia-dinh/_actions";
import GocGiaDinhAdminPage from "../../app/(admin)/admin/marketing/goc-gia-dinh/page";
import LeadsPage from "../../app/(admin)/admin/leads/page";
import { POST as nhanQua } from "../../app/api/goc-gia-dinh/nhan-qua/route";
import { GET as moLai } from "../../app/(public)/goc-gia-dinh/qua/mo/route";
import TrangBoQua from "../../app/(public)/goc-gia-dinh/qua/[nguon]/page";
import TrangMonQua from "../../app/(public)/goc-gia-dinh/qua/[nguon]/[mon]/page";
import TrangSucKhoe from "../../app/(public)/suc-khoe/page";
import TrangTuSach from "../../app/(public)/tu-sach/page";
import { CO_NGUON_DAY_DU, damBaoDanhMucGoc, datCoNguon } from "../lead-intake/_nguon-fixture";
import { NOW, P, RUN, assertCiTest, don, sdtChuan, sdtMoi } from "./_fx";

const describeDb = RUN ? describe : describe.skip;
const EMAIL = "ggdadm-";
const MA_LOP = "GGDADM";

/** Tìm phần tử React theo tên component trong cây một trang máy chủ trả về. */
function tim(nut: ReactNode, ten: string): ReactElement<Record<string, unknown>> | null {
  if (Array.isArray(nut)) {
    for (const n of nut) {
      const kq = tim(n, ten);
      if (kq) return kq;
    }
    return null;
  }
  if (!nut || typeof nut !== "object" || !("props" in nut)) return null;
  const el = nut as ReactElement<Record<string, unknown>>;
  if (typeof el.type === "function" && el.type.name === ten) return el;
  return tim(el.props.children as ReactNode, ten);
}

describeDb("[GGD-ADM] quản trị bộ quà: hành vi trên DB thật", () => {
  type Nguoi = NonNullable<typeof PHIEN.nguoi>;
  let cs: string[] = [];
  let qtv: Nguoi;
  let qlA: Nguoi;
  let qlB: Nguoi;
  let saleA: Nguoi;
  let cauHinhCu: { valueJson: unknown } | null = null;
  let i = 0;
  let ipSo = 0;

  async function taoNguoi(vai: "SUPER_ADMIN" | "CENTER_MANAGER" | "CENTER_SALES_CSM", centerId: string | null): Promise<Nguoi> {
    i += 1;
    const role = vai === "CENTER_SALES_CSM" ? "SALES_CSM" : vai;
    const email = `${EMAIL}${i}-${Date.now()}@example.test`;
    const u = await db.user.create({ data: { name: `${P} ADM${i}`, email, role, roles: [role], centerId, isActive: true }, select: { id: true } });
    // Quyền chỉ đến từ UserOrgRole: neo ở đơn vị của cơ sở, quản trị tối cao neo ở gốc.
    const donVi = await db.orgUnit.findFirstOrThrow({ where: centerId ? { centerId } : { code: "HO" }, select: { id: true } });
    const def = await db.roleDef.findUniqueOrThrow({ where: { code: vai }, select: { id: true } });
    await db.userOrgRole.create({ data: { userId: u.id, orgUnitId: donVi.id, roleId: def.id, grantedById: u.id } });
    return { id: u.id, name: `${P} ADM${i}`, email, role, roles: [role] };
  }

  async function donRieng() {
    const uid = (await db.user.findMany({ where: { email: { startsWith: EMAIL } }, select: { id: true } })).map((u) => u.id);
    await db.trialClassV2.deleteMany({ where: { code: { startsWith: MA_LOP } } });
    await db.staffNotification.deleteMany({ where: { userId: { in: uid } } });
    await db.lead.updateMany({ where: { OR: [{ assignedToId: { in: uid } }, { adminId: { in: uid } }] }, data: { assignedToId: null, adminId: null } });
    await db.userOrgRole.deleteMany({ where: { userId: { in: uid } } });
    await db.user.deleteMany({ where: { id: { in: uid } } });
  }

  const dongCauHinh = () => db.systemSetting.findUnique({ where: { key: KHOA_CAU_HINH_QUA }, select: { valueJson: true } });
  const moiNhatKy = () => db.auditLog.findMany({ where: { entityType: "SystemSetting", entityId: KHOA_CAU_HINH_QUA }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
  /** Chốt những dòng ĐÃ có, trả hàm đọc đúng phần ghi thêm (không so giờ: giờ máy chủ test và giờ DB lệch nhau được). */
  async function theoDoiNhatKy() {
    const cu = new Set((await moiNhatKy()).map((d) => d.id));
    return async () => (await moiNhatKy()).filter((d) => !cu.has(d.id));
  }
  async function xoaCauHinh() {
    await db.systemSetting.deleteMany({ where: { key: KHOA_CAU_HINH_QUA } });
    clearSettingsCache();
  }
  /** Quản trị lưu cấu hình bằng ĐÚNG action của màn quản trị. */
  async function luu(cauHinh: unknown, nguoi: Nguoi = qtv, lyDo = "kiểm thử nghiệm thu") {
    const truoc = PHIEN.nguoi;
    PHIEN.nguoi = nguoi;
    try {
      return await luuCauHinhQuaAction({ cauHinh, lyDo });
    } finally {
      PHIEN.nguoi = truoc;
      clearSettingsCache();
    }
  }

  /** Gọi THẲNG API nhận quà, không qua giao diện. */
  async function goiNhanQua(nguon: "suc-khoe" | "tu-sach", sdt: string, nguCanh = "ket-qua") {
    ipSo += 1;
    const res = await nhanQua(
      new Request("http://localhost/api/goc-gia-dinh/nhan-qua", {
        method: "POST",
        headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", "x-forwarded-for": `198.51.100.${ipSo}`, "x-real-ip": `198.51.100.${ipSo}` },
        body: JSON.stringify({ nguon, hoTen: `${P} PH ADM`, soDienThoai: sdt, dongY: { xuLy: true, nhanTin: false, tuVan: false }, thanhPho: null, phuong: null, nguCanh, bay: "" }),
      }),
    );
    const the = /sr_qua=([^;]+)/.exec(res.headers.get("set-cookie") ?? "")?.[1];
    return { status: res.status, the: the ? decodeURIComponent(the) : null };
  }
  const leadCuaSdt = (sdt: string) => db.lead.findMany({ where: { phone: { in: [sdt, sdtChuan(sdt)] } } });

  /** Mở trang quà với một thẻ (rỗng = người chưa có thẻ). Trả tên component hoặc lỗi điều hướng. */
  async function moTrangQua(the: string, nguon: string, mon?: string) {
    PHIEN.the = the;
    try {
      const cay = mon ? await TrangMonQua({ params: Promise.resolve({ nguon, mon }) }) : await TrangBoQua({ params: Promise.resolve({ nguon }) });
      const el = cay as ReactElement<Record<string, unknown>>;
      return { loai: (el.type as { name: string }).name, props: el.props };
    } catch (e) {
      return { loai: (e as Error).message, props: {} as Record<string, unknown> };
    } finally {
      PHIEN.the = "";
    }
  }
  const idMon = (props: Record<string, unknown>) => (props.boQua as { mon: { id: string }[] }).mon.map((m) => m.id);

  beforeAll(async () => {
    await assertCiTest();
    await don();
    await donRieng();
    cauHinhCu = await dongCauHinh();
    cs = (await layCoSoNhanLead()).map((c) => c.id);
    expect(cs.length).toBeGreaterThanOrEqual(2);
    qtv = await taoNguoi("SUPER_ADMIN", null);
    qlA = await taoNguoi("CENTER_MANAGER", cs[0]!);
    qlB = await taoNguoi("CENTER_MANAGER", cs[1]!);
    saleA = await taoNguoi("CENTER_SALES_CSM", cs[0]!);
  });

  beforeEach(async () => {
    process.env.GOC_GIA_DINH_V2_ENABLED = "true";
    process.env.SUC_KHOE_ENABLED = "true";
    process.env.TU_SACH_ENABLED = "true";
    process.env.DISC_ENABLED = "true";
    delete process.env.RBAC_V2_ENABLED;
    PHIEN.nguoi = null;
    PHIEN.the = "";
    await damBaoDanhMucGoc(db);
    await datCoNguon(CO_NGUON_DAY_DU, {});
    await xoaCauHinh();
  });

  afterAll(async () => {
    await xoaCauHinh();
    if (cauHinhCu) await db.systemSetting.create({ data: { key: KHOA_CAU_HINH_QUA, valueJson: cauHinhCu.valueJson as never } });
    delete process.env.RBAC_V2_ENABLED;
    await donRieng();
    await don();
    await db.$disconnect();
  });

  it("[GGD-ADM-01] sửa chữ lời mời + nút ở quản trị ⇒ trang công khai đổi theo; bộ khác không đổi", async () => {
    const boCuaTrang = async (trang: "suc-khoe" | "tu-sach") => {
      const cay = trang === "suc-khoe" ? await TrangSucKhoe() : await TrangTuSach();
      const el = tim(cay as ReactNode, trang === "suc-khoe" ? "CongCuHaySo" : "TuSachV2");
      expect(el, `không thấy khối chính của ${trang}`).not.toBeNull();
      return el!.props.boQua as { loiMoi?: { tieuDe: string | null; moTa: string | null; nutNhan: string | null } };
    };
    expect((await boCuaTrang("suc-khoe")).loiMoi).toBeUndefined();
    expect(await luu({ "suc-khoe": { tat: false, monTat: [], tieuDe: "Tiêu đề do quản trị đặt", moTa: "Mô tả do quản trị đặt", nutNhan: "Lấy quà" } })).toEqual({ ok: true });
    expect((await boCuaTrang("suc-khoe")).loiMoi).toEqual({ tieuDe: "Tiêu đề do quản trị đặt", moTa: "Mô tả do quản trị đặt", nutNhan: "Lấy quà" });
    expect((await boCuaTrang("tu-sach")).loiMoi).toBeUndefined();
  });

  it("[GGD-ADM-02] tắt lời mời ⇒ gọi THẲNG API cũng không cấp mới; người đã nhận vẫn mở và mở lại được", async () => {
    const sdtCu = sdtMoi();
    const cu = await goiNhanQua("suc-khoe", sdtCu);
    expect(cu.status).toBe(200);
    expect(cu.the).toBeTruthy();
    expect((await leadCuaSdt(sdtCu))[0]!.familyGifts).toEqual(["suc-khoe"]);

    expect(await luu({ "suc-khoe": { tat: true, monTat: [], tieuDe: "", moTa: "", nutNhan: "" } })).toEqual({ ok: true });

    const sdtSau = sdtMoi();
    expect(await goiNhanQua("suc-khoe", sdtSau)).toEqual({ status: 404, the: null });
    expect(await leadCuaSdt(sdtSau)).toEqual([]);
    // Người đã có hồ sơ gọi lại cũng không được cấp thêm.
    expect(await goiNhanQua("suc-khoe", sdtCu)).toEqual({ status: 404, the: null });
    // Đối chứng dương: bộ không bị tắt vẫn cấp.
    expect((await goiNhanQua("tu-sach", sdtMoi())).status).toBe(200);
    expect(await boQuaDeMoiVaCapMoi("suc-khoe")).toBeNull();

    const ds = await moTrangQua(cu.the!, "suc-khoe");
    expect(ds.loai).toBe("TrangMoQua");
    const monDau = idMon(ds.props)[0]!;
    expect((await moTrangQua(cu.the!, "suc-khoe", monDau)).loai).toBe("KhungMonQua");
    // Người chưa có thẻ: không phiếu, không nội dung.
    expect((await moTrangQua("", "suc-khoe")).loai).toBe("NOT_FOUND");
    expect((await moTrangQua("", "suc-khoe", monDau)).loai).toBe("NOT_FOUND");

    // Link mở lại đã ký của người đã nhận vẫn mở được; link bịa / sửa một ký tự thì không có thẻ.
    const link = kyLinkMoLai({ boQua: ["suc-khoe"], bayGio: new Date(), khoa: process.env.NEXTAUTH_SECRET! });
    const dung = await moLai(new Request(`http://localhost/goc-gia-dinh/qua/mo?t=${link}`, { headers: { "x-forwarded-for": "198.51.100.201" } }));
    expect(dung.headers.get("location")).toBe("/goc-gia-dinh/qua/suc-khoe");
    expect(dung.headers.get("set-cookie")).toMatch(/sr_qua=/);
    for (const bia of [`${link.slice(0, -2)}${link.endsWith("AA") ? "BB" : "AA"}`, kyLinkMoLai({ boQua: ["suc-khoe"], bayGio: new Date(), khoa: "khoa-bia-khong-phai-cua-may-chu-000000" })]) {
      const sai = await moLai(new Request(`http://localhost/goc-gia-dinh/qua/mo?t=${bia}`, { headers: { "x-forwarded-for": "198.51.100.202" } }));
      expect(sai.headers.get("location")).toContain("/goc-gia-dinh/qua/link-khong-dung");
      expect(sai.headers.get("set-cookie")).toBeNull();
    }
  });

  it("[GGD-ADM-03] thu hồi một món: ngừng mở với MỌI người, nói «tạm gỡ», món khác vẫn mở; gỡ hết ⇒ trang bộ nói rõ, không 404 trơ", async () => {
    const cu = await goiNhanQua("suc-khoe", sdtMoi());
    const tatCa = boQuaDangBat("suc-khoe")!.mon.map((m) => m.id);
    expect(tatCa.length).toBeGreaterThan(1);
    const [bo, giu] = [tatCa[0]!, tatCa[1]!];
    expect(await luu({ "suc-khoe": { tat: false, monTat: [bo], tieuDe: "", moTa: "", nutNhan: "" } })).toEqual({ ok: true });

    for (const the of [cu.the!, ""]) {
      expect((await moTrangQua(the, "suc-khoe", bo)).loai, the ? "người đã nhận" : "người chưa nhận").toBe("QuaTamGo");
    }
    expect((await moTrangQua(cu.the!, "suc-khoe", giu)).loai).toBe("KhungMonQua");
    expect(idMon((await moTrangQua(cu.the!, "suc-khoe")).props)).toEqual(tatCa.slice(1));
    expect((await boQuaDeMoiVaCapMoi("suc-khoe"))!.mon.map((m) => m.id)).toEqual(tatCa.slice(1));

    expect(await luu({ "suc-khoe": { tat: false, monTat: tatCa, tieuDe: "", moTa: "", nutNhan: "" } })).toEqual({ ok: true });
    for (const the of [cu.the!, ""]) expect((await moTrangQua(the, "suc-khoe")).loai).toBe("QuaTamGo");
    expect((await moTrangQua(cu.the!, "suc-khoe", giu)).loai).toBe("QuaTamGo");
    expect(await goiNhanQua("suc-khoe", sdtMoi())).toEqual({ status: 404, the: null });
    // Mã món không có thật vẫn là 404 (không biến mọi đường thành «tạm gỡ»).
    expect((await moTrangQua(cu.the!, "suc-khoe", "mon-khong-co")).loai).toBe("NOT_FOUND");
  });

  it("[GGD-ADM-04] không đủ quyền ⇒ máy chủ từ chối, DB không đổi, không có dòng nhật ký; quản trị tối cao lưu được", async () => {
    const cauHinh = { "tu-sach": { tat: true, monTat: [], tieuDe: "", moTa: "", nutNhan: "" } };
    PHIEN.nguoi = null;
    expect(await luuCauHinhQuaAction({ cauHinh, lyDo: "không đăng nhập" })).toEqual({ ok: false, error: "Chưa đăng nhập" });
    // Cả từ chối lẫn ĐỐI CHỨNG DƯƠNG chạy ở TỪNG giá trị cờ: không thì «bị từ chối» có thể chỉ vì cờ đó chẳng cho ai.
    for (const rbac of ["true", "false"]) {
      process.env.RBAC_V2_ENABLED = rbac;
      await xoaCauHinh();
      const ghiThem = await theoDoiNhatKy();
      for (const nguoi of [saleA, qlA]) {
        const kq = await luu(cauHinh, nguoi);
        expect(kq.ok, `${nguoi.role} RBAC_V2=${rbac}`).toBe(false);
      }
      expect(await dongCauHinh()).toBeNull();
      expect(await ghiThem()).toEqual([]);
      expect((await goiNhanQua("tu-sach", sdtMoi())).status).toBe(200);

      expect(await luu(cauHinh, qtv), `quản trị tối cao RBAC_V2=${rbac}`).toEqual({ ok: true });
      expect((await dongCauHinh())!.valueJson).toMatchObject({ "tu-sach": { tat: true } });
      expect(await ghiThem()).toHaveLength(1);
      expect(await goiNhanQua("tu-sach", sdtMoi())).toEqual({ status: 404, the: null });

      // Màn quản trị (cấu hình + báo cáo): Sale không có `leads:view-all` ⇒ bị đẩy ra; quản lý cơ sở vào được.
      PHIEN.nguoi = saleA;
      await expect(GocGiaDinhAdminPage({ searchParams: Promise.resolve({}) }), `Sale RBAC_V2=${rbac}`).rejects.toThrow("REDIRECT /dashboard");
      PHIEN.nguoi = qlA;
      await expect(GocGiaDinhAdminPage({ searchParams: Promise.resolve({}) }), `QLCS RBAC_V2=${rbac}`).resolves.toBeTruthy();
    }
  });

  it("[GGD-ADM-05] mỗi lượt đổi cấu hình ghi một dòng nhật ký: ai, lý do, giá trị cũ → mới; lượt bị từ chối không ghi", async () => {
    const ghiThem = await theoDoiNhatKy();
    const a = { "suc-khoe": { tat: true, monTat: [], tieuDe: "", moTa: "", nutNhan: "" } };
    const b = { "suc-khoe": { tat: false, monTat: [], tieuDe: "Chữ mới", moTa: "", nutNhan: "" } };
    expect(await luu(a, qtv, "tạm ngừng mời để rà tài liệu")).toEqual({ ok: true });
    expect(await luu(b, qtv, "mời lại với chữ mới")).toEqual({ ok: true });
    expect((await luu(b, qtv, "ngắn")).ok).toBe(false);
    expect((await luu({ "suc-khoe": { ...b["suc-khoe"], monTat: ["mon-khong-co"] } }, qtv)).ok).toBe(false);
    const dong = await ghiThem();
    expect(dong.map((d) => [d.action, d.actorId, d.reason])).toEqual([
      ["CREATE", qtv.id, "tạm ngừng mời để rà tài liệu"],
      ["UPDATE", qtv.id, "mời lại với chữ mới"],
    ]);
    expect(dong[1]!.oldValues).toMatchObject({ value: { "suc-khoe": { tat: true } } });
    expect(dong[1]!.newValues).toMatchObject({ value: { "suc-khoe": { tat: false, tieuDe: "Chữ mới" } } });
    expect(dong.every((d) => d.module === "settings" && d.actorName === qtv.name)).toBe(true);
  });

  it("[GGD-ADM-06] ghi chú lead không mang tên công cụ sức khỏe, kể cả khi gọi thẳng API (H-08)", async () => {
    for (const gui of ["bmi", "ket-qua-bmi", "chieu-cao", "giac-ngu"]) {
      const sdt = sdtMoi();
      expect((await goiNhanQua("suc-khoe", sdt, gui)).status, gui).toBe(200);
      const lead = (await leadCuaSdt(sdt))[0]!;
      const hoSo = JSON.stringify([
        lead,
        await db.leadActivity.findMany({ where: { leadId: lead.id } }),
        await db.auditLog.findMany({ where: { entityId: lead.id } }),
      ]).replace(/"c[a-z0-9]{24}"/g, '"<id>"'); // mã tự sinh có thể tình cờ chứa «bmi» (CI 28/12/2026: `…00wbmix9i`)
      expect(hoSo, gui).not.toMatch(/bmi|chieu-cao|giac-ngu/i);
    }
    // Đối chứng dương: mã chung vẫn đi vào ghi chú.
    const sdt = sdtMoi();
    await goiNhanQua("suc-khoe", sdt, "ket-qua");
    expect((await leadCuaSdt(sdt))[0]!.note).toContain("(ket-qua)");
  });

  describe("[GGD-ADM-07] cách ly cơ sở + số báo cáo khớp câu truy vấn độc lập", () => {
    const cuaA: string[] = [];
    const cuaB: string[] = [];

    const phieu = (sdt: string): PhieuLead => ({ hoTen: `${P} PH ADM CS`, soDienThoai: sdtChuan(sdt), diaChi: null, tiepThi: false, nguon: "tu-sach", nguCanh: null });
    async function leadQua(centerId: string, o: { nguon?: ("disc" | "suc-khoe" | "tu-sach")[]; bac?: string | null; status?: "MOI" | "DANG_HOC_THU"; ghiDanh?: boolean } = {}) {
      const chiQua: DongYGhi = { nhanTin: false, tuVan: false, nguon: "tu-sach", boQua: { nguon: "tu-sach", phienBan: "1" }, vanBan: null };
      const id = (await taoLeadTuCong(phieu(sdtMoi()), null, () => NOW, chiQua)).leadId;
      // Đặt CẢ HAI thước đo phạm vi (centerId + orgUnitId) để ca cách ly đúng dù DB đang đo theo thước nào.
      const donVi = await db.orgUnit.findFirstOrThrow({ where: { centerId }, select: { id: true } });
      await db.lead.update({
        where: { id },
        data: { centerId, orgUnitId: donVi.id, familyGifts: o.nguon ?? ["tu-sach"], familyConsentStage: o.bac === undefined ? "TAI_LIEU" : o.bac, status: o.status ?? "MOI", convertedAt: o.ghiDanh ? NOW : null },
      });
      return id;
    }

    /** Đếm bằng SQL riêng — không dùng hàm nào của báo cáo. */
    async function demDocLap(centerId: string, nguon: string | null): Promise<SoLieuNhom> {
      const [r] = await db.$queryRaw<Record<keyof SoLieuNhom, bigint>[]>`
        with l as (
          select x.*, (
            x."status"::text in ('DA_HEN_HOC_THU','DANG_HOC_THU','DA_HOC_THU')
            or exists (select 1 from "LeadChild" c where c."leadId" = x."id" and (
              c."trialStatus"::text <> 'NONE'
              or exists (select 1 from "TrialEnrollment" e where e."leadChildId" = c."id" and e."status"::text <> 'WITHDRAWN')
              or exists (select 1 from "LeadTrialHistory" h where h."leadChildId" = c."id" and h."attendedCount" > 0)))
          ) as hoc_thu
          from "Lead" x
          where x."deletedAt" is null and x."centerId" = ${centerId}
            and x."familyGifts" && array['disc','suc-khoe','tu-sach']::text[]
            and (${nguon}::text is null or ${nguon}::text = any(x."familyGifts"))
        )
        select count(*) as "duocCapQua",
          count(*) filter (where "familyConsentStage" = 'TAI_LIEU') as "chiTaiLieu",
          count(*) filter (where "familyConsentStage" = 'NHAN_TIN') as "nhanNoiDung",
          count(*) filter (where "familyConsentStage" = 'TU_VAN') as "dongYTuVan",
          count(*) filter (where "familyConsentStage" is null or "familyConsentStage" not in ('TAI_LIEU','NHAN_TIN','TU_VAN')) as "khongGhiBac",
          count(*) filter (where hoc_thu) as "coHocThu",
          count(*) filter (where "convertedAt" is not null) as "daGhiDanh",
          count(*) filter (where hoc_thu or "convertedAt" is not null) as "coHocThuHoacGhiDanh"
        from l`;
      return Object.fromEntries(Object.entries(r!).map(([k, v]) => [k, Number(v)])) as SoLieuNhom;
    }

    const baoCaoTrenMan = async (nguoi: Nguoi): Promise<BaoCaoGocGiaDinh> => {
      PHIEN.nguoi = nguoi;
      const cay = await GocGiaDinhAdminPage({ searchParams: Promise.resolve({}) });
      return tim(cay, "BaoCaoChuyenDoi")!.props.baoCao as BaoCaoGocGiaDinh;
    };
    const idTrenDanhSach = async (nguoi: Nguoi) => {
      PHIEN.nguoi = nguoi;
      const cay = await LeadsPage({ searchParams: Promise.resolve({ q: `${P} PH ADM CS` }) });
      return (tim(cay, "LeadsTable")!.props.leads as { id: string }[]).map((d) => d.id).sort();
    };

    beforeAll(async () => {
      process.env.GOC_GIA_DINH_V2_ENABLED = "true";
      await damBaoDanhMucGoc(db);
      await datCoNguon(CO_NGUON_DAY_DU, {});
      cuaA.push(
        await leadQua(cs[0]!, { nguon: ["tu-sach", "disc"], bac: "TAI_LIEU" }),
        await leadQua(cs[0]!, { bac: "NHAN_TIN", status: "DANG_HOC_THU" }),
        await leadQua(cs[0]!, { nguon: ["suc-khoe"], bac: "TU_VAN", ghiDanh: true }),
        await leadQua(cs[0]!, { nguon: ["suc-khoe"], bac: null }),
      );
      cuaB.push(await leadQua(cs[1]!, { nguon: ["disc"], bac: "TU_VAN", ghiDanh: true }), await leadQua(cs[1]!, { nguon: ["disc"], bac: "TAI_LIEU" }));
      // Học thử qua lượt xếp lớp: một lượt còn hiệu lực (tính) và một lượt đã rút (không tính).
      const lop = await db.trialClassV2.create({ data: { code: `${MA_LOP}-${Date.now()}`, name: "Lớp thử ADM", centerId: cs[0]!, sessionCount: 1 }, select: { id: true } });
      for (const [leadId, status] of [[cuaA[0]!, "ACTIVE"], [cuaA[3]!, "WITHDRAWN"]] as const) {
        const be = await db.leadChild.create({ data: { leadId, fullName: "Bé thử ADM" }, select: { id: true } });
        await db.trialEnrollment.create({ data: { trialClassId: lop.id, leadChildId: be.id, status } });
      }
    });

    describe.each(["false", "true"])("RBAC_V2_ENABLED=%s", (rbac) => {
      beforeEach(() => {
        process.env.RBAC_V2_ENABLED = rbac;
      });

      it("danh sách lead: quản lý cơ sở A không thấy lead cơ sở B và ngược lại; quản trị tối cao thấy cả hai", async () => {
        expect(await idTrenDanhSach(qlA)).toEqual([...cuaA].sort());
        expect(await idTrenDanhSach(qlB)).toEqual([...cuaB].sort());
        expect(await idTrenDanhSach(qtv)).toEqual([...cuaA, ...cuaB].sort());
      });

      it("báo cáo trên màn quản trị: mỗi quản lý chỉ thấy số cơ sở mình, đúng từng ô so với SQL độc lập", async () => {
        for (const [nguoi, coSo] of [[qlA, cs[0]!], [qlB, cs[1]!]] as const) {
          const bc = await baoCaoTrenMan(nguoi);
          expect(bc.tong).toEqual(await demDocLap(coSo, null));
          for (const n of ["disc", "suc-khoe", "tu-sach"] as const) expect(bc.theoBo[n], n).toEqual(await demDocLap(coSo, n));
          // Cùng số khi đọc thẳng qua client đã scope của đúng người đó.
          expect(tinhBaoCao(await docDongBaoCao(scopedDb(await resolveActor(nguoi.id)), {}))).toEqual(bc);
        }
        // Đối chứng: hai cơ sở thật sự khác số, nên «bằng SQL cơ sở mình» không thể đúng nhờ trùng hợp.
        const [a, b] = [await demDocLap(cs[0]!, null), await demDocLap(cs[1]!, null)];
        expect(a).not.toEqual(b);
        expect(a.coHocThu).toBeGreaterThanOrEqual(2);
        expect(a.daGhiDanh).toBeGreaterThanOrEqual(1);
      });

      it("[GGD-TQ-DB] từng món quà: lead tự tạo từ tài khoản theo NGÀY TẠO giờ Việt Nam và đúng cơ sở người xem; lead chưa gán cơ sở chỉ quản trị toàn hệ thống thấy; máy đếm theo ngày", async () => {
        const ngay = new Date("2031-03-03T00:00:00Z");
        const MAY = "ggd-tq-db-";
        const tk = async (centerId: string | null, qua: string[], phone: string, createdAt: string) => {
          const donVi = centerId ? await db.orgUnit.findFirstOrThrow({ where: { centerId }, select: { id: true } }) : null;
          await db.lead.create({ data: { parentName: `${P} PH TQ`, phone, source: "web", status: "MOI", centerId, orgUnitId: donVi?.id ?? null, familyGifts: qua, eventId: `${TIEN_TO_LEAD_TAI_KHOAN}${MAY}${randomUUID()}`, createdAt: new Date(createdAt), lastInboundAt: new Date("2031-05-01T00:00:00Z") } });
        };
        const xoa = async () => {
          await db.familyFunnelEvent.deleteMany({ where: { deviceKey: { startsWith: MAY } } });
          await db.lead.deleteMany({ where: { eventId: { startsWith: `${TIEN_TO_LEAD_TAI_KHOAN}${MAY}` } } });
        };
        await xoa();
        try {
          await tk(cs[0]!, ["disc", "tu-sach"], sdtChuan(sdtMoi()), "2031-03-02T17:30:00Z"); // 00:30 ngày 03 giờ Việt Nam
          await tk(cs[0]!, ["disc"], "", "2031-03-03T17:30:00Z"); // đã sang ngày 04
          await tk(cs[1]!, ["disc"], "", "2031-03-03T05:00:00Z");
          await tk(null, ["disc"], "", "2031-03-03T05:00:00Z");
          const sk = (may: string, feature: string, event: string, persistent = true, day = ngay) => ({ id: randomUUID(), deviceKey: MAY + may, feature, event, persistent, day, count: 5 });
          await db.familyFunnelEvent.createMany({
            data: [
              sk("a", "disc", "family_feature_view"), sk("a", "chung", "auth_success"), sk("a", "disc", "auth_success"),
              sk("d", "chung", "auth_success"), // đăng nhập thẳng: không thuộc món quà nào
              sk("b", "disc", "family_feature_view", false),
              sk("c", "tu-sach", "family_feature_view"), sk("c", "disc", "family_feature_view", true, new Date("2031-03-04T00:00:00Z")),
            ],
          });
          const doc = async (nguoi: Nguoi) => {
            PHIEN.nguoi = nguoi;
            const cay = await GocGiaDinhAdminPage({ searchParams: Promise.resolve({ tu: "2031-03-03", den: "2031-03-03" }) });
            return (tim(cay, "BaoCaoTheoQuaView")!.props.baoCao as BaoCaoTheoQua).disc;
          };
          const lead = async (nguoi: Nguoi) => {
            const d = await doc(nguoi);
            return [d.leadMoi, d.leadCoSo, d.leadNhieuQua];
          };
          expect(await lead(qlA)).toEqual([1, 1, 1]);
          expect(await lead(qlB)).toEqual([1, 0, 0]);
          expect(await lead(qtv)).toEqual([3, 1, 1]);
          const d = await doc(qtv);
          // «b» chưa đồng ý cookie ⇒ không vào báo cáo; «d» không dồn vào DISC.
          expect([d.truyCap.so, d.dangNhap.so]).toEqual([1, 1]);
        } finally {
          await xoa();
        }
      });
    });
  });
});

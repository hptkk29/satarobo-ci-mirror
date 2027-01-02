// @vitest-environment node
/**
 * [GGD-BC-*] BẰNG CHỨNG CRM về đồng ý tư vấn cho Owner, đo trên Postgres thật bằng dữ liệu GIẢ. Mọi khẳng định trong tài liệu là một
 * `expect` ở đây; tài liệu chỉ được ghi ra khi biến `BANG_CHUNG_RA` trỏ tới đường dẫn đích.
 */
import { writeFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const PHIEN = vi.hoisted(() => ({ userId: "" }));
const ip = vi.hoisted(() => ({ n: 0 }));
vi.mock("@/lib/auth", () => ({ auth: async () => ({ user: { id: PHIEN.userId, name: "Quản lý thử", email: "ql@example.test", role: "SUPER_ADMIN", roles: ["SUPER_ADMIN"] } }) }));
vi.mock("@/lib/auth/check-permission", () => ({ checkPermission: async () => true }));
vi.mock("next/cache", async (goc) => ({ ...(await goc<typeof import("next/cache")>()), revalidatePath: () => undefined, revalidateTag: () => undefined, updateTag: () => undefined }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": `192.0.2.${(ip.n += 1) % 250}` }), cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/lib/tracking", () => ({ sendMetaCapi: vi.fn(async () => undefined), sendGa4Event: vi.fn(async () => undefined) }));

import { NextRequest } from "next/server";
import { db } from "../../lib/db";
import { POST as guiFormWeb } from "../../app/api/leads/route";
import { assignLeadToSaleAction } from "../../app/(admin)/admin/leads/actions";
import { taoLeadTuCong, type PhieuLead } from "../../lib/cong-thong-tin/tao-lead";
import { PHIEN_BAN_DONG_Y, VAN_BAN_DONG_Y } from "../../lib/goc-gia-dinh/hop-dong";
import { runSlaCheck } from "../../lib/crm/sla";
import { getSaleBoard } from "../../lib/crm/sale-board";
import { getPendingTasks } from "../../lib/pending-tasks";
import { resolveActor } from "../../lib/auth/actor";
import { layCoSoNhanLead } from "../../lib/lead/chia-theo-phuong-ghi";
import { clearSettingsCache } from "../../lib/settings/service";
import { CO_NGUON_DAY_DU, damBaoDanhMucGoc, datCoNguon } from "../lead-intake/_nguon-fixture";
import { NOW, P, RUN, assertCiTest, don, sdtChuan, sdtMoi } from "./_fx";

const describeDb = RUN ? describe : describe.skip;
const EMAIL = "ggdbc-";
const MUON = new Date("2027-06-01T00:00:00.000Z");

describeDb("[GGD-BC] bằng chứng CRM đồng ý tư vấn", () => {
  let ql = "";
  const sale = new Map<string, string>(); // id → nhãn
  let coSo = "";
  let saleDau = "";

  async function donRieng() {
    const uid = (await db.user.findMany({ where: { email: { startsWith: EMAIL } }, select: { id: true } })).map((u) => u.id);
    await db.staffNotification.deleteMany({ where: { userId: { in: uid } } });
    await db.lead.updateMany({ where: { OR: [{ assignedToId: { in: uid } }, { adminId: { in: uid } }] }, data: { assignedToId: null, adminId: null } });
    await db.leadAssignmentLog.deleteMany({ where: { assignedToId: { in: uid } } });
    await db.leadRotationTurn.deleteMany({ where: { userId: { in: uid } } });
    await db.userOrgRole.deleteMany({ where: { userId: { in: uid } } });
    await db.user.deleteMany({ where: { id: { in: uid } } });
  }
  const capVai = async (userId: string, orgUnitId: string, code: string) => {
    const vai = await db.roleDef.findUniqueOrThrow({ where: { code }, select: { id: true } });
    await db.userOrgRole.create({ data: { userId, orgUnitId, roleId: vai.id, grantedById: ql || userId } });
  };

  beforeAll(async () => {
    await assertCiTest();
    await don();
    await donRieng();
    process.env.GOC_GIA_DINH_V2_ENABLED = "true";
    await damBaoDanhMucGoc(db);
    await datCoNguon(CO_NGUON_DAY_DU, {});
    clearSettingsCache();
    const taoUser = async (ten: string, role: "SUPER_ADMIN" | "SALES_CSM", centerId: string | null) =>
      (await db.user.create({ data: { name: `${P} ${ten}`, email: `${EMAIL}${ten}-${Date.now()}@example.test`, role, roles: [role], centerId, isActive: true }, select: { id: true } })).id;
    ql = await taoUser("ql", "SUPER_ADMIN", null);
    const goc = await db.orgUnit.findFirstOrThrow({ where: { code: "HO" }, select: { id: true } });
    await capVai(ql, goc.id, "SUPER_ADMIN");
    const cs = (await layCoSoNhanLead()).map((c) => c.id);
    coSo = cs[0]!;
    let i = 0;
    for (const c of cs) {
      const id = await taoUser(`sale${(i += 1)}`, "SALES_CSM", c);
      const donVi = await db.orgUnit.findFirstOrThrow({ where: { centerId: c }, select: { id: true } });
      await capVai(id, donVi.id, "CENTER_SALES_CSM");
      sale.set(id, `Sale thử ${i}`);
    }
    saleDau = [...sale.keys()][0]!;
    PHIEN.userId = ql;
  });
  afterAll(async () => {
    delete process.env.GOC_GIA_DINH_V2_ENABLED;
    await donRieng();
    await don();
    await db.$disconnect();
  });

  const phieu = (sdt: string, ten: string): PhieuLead => ({ hoTen: `${P} ${ten}`, soDienThoai: sdtChuan(sdt), diaChi: null, tiepThi: false, nguon: "tu-sach", nguCanh: "ket-qua" });
  const nhanQua = (sdt: string, ten: string, tuVan: boolean) =>
    taoLeadTuCong(phieu(sdt, ten), null, () => NOW, {
      nhanTin: false,
      tuVan,
      nguon: "tu-sach",
      boQua: { nguon: "tu-sach", phienBan: "1" },
      vanBan: { phienBan: PHIEN_BAN_DONG_Y, ...VAN_BAN_DONG_Y },
    });

  async function do_(leadId: string) {
    const l = await db.lead.findUniqueOrThrow({ where: { id: leadId }, select: { familyConsentStage: true, assignedToId: true } });
    const nguoiNhanSla = l.assignedToId ?? saleDau;
    // `runSlaCheck` chỉ báo khi có người nhận: đặt người nhận để số 0 là do cổng, không phải do thiếu người.
    await db.lead.update({ where: { id: leadId }, data: { adminId: nguoiNhanSla } });
    await runSlaCheck(MUON);
    const chuong = await db.staffNotification.count({ where: { entityId: leadId, NOT: { dedupeKey: { startsWith: "sla:" } } } });
    const sla = await db.staffNotification.count({ where: { dedupeKey: { startsWith: "sla:", endsWith: leadId } } });
    const nguoi = l.assignedToId ?? saleDau;
    const bang = await getSaleBoard(await resolveActor(nguoi), nguoi, MUON);
    const nhac = await getPendingTasks({ id: ql, role: "SUPER_ADMIN", roles: ["SUPER_ADMIN"], centerId: null }, await resolveActor(ql));
    await db.lead.update({ where: { id: leadId }, data: { adminId: null } });
    return {
      bac: l.familyConsentStage,
      nguoiPhuTrach: l.assignedToId ? (sale.get(l.assignedToId) ?? "người khác") : "(chưa phân)",
      assignedToId: l.assignedToId,
      chuong,
      sla,
      trongViecHomNay: JSON.stringify([bang.viec, bang.canCham]).includes(leadId),
      trongNhacViec: JSON.stringify(nhac.filter((g) => g.type === "lead_followup")).includes(leadId),
    };
  }

  it("[GGD-BC-01] không đồng ý · có đồng ý · đăng ký học thử sau khi nhận quà", async () => {
    const sdtKhong = sdtMoi();
    const khong = (await nhanQua(sdtKhong, "Gia đình A (không đồng ý)", false)).leadId;
    const co = (await nhanQua(sdtMoi(), "Gia đình B (đồng ý)", true)).leadId;
    await db.lead.update({ where: { id: khong }, data: { centerId: coSo } });

    const truocKhong = await do_(khong);
    const dongCo = await do_(co);
    expect(truocKhong).toMatchObject({ bac: "TAI_LIEU", assignedToId: null, chuong: 0, sla: 0, trongViecHomNay: false, trongNhacViec: false });
    expect(dongCo).toMatchObject({ bac: "TU_VAN", trongViecHomNay: true });
    expect(dongCo.assignedToId).not.toBeNull();
    expect(dongCo.chuong).toBeGreaterThan(0);
    expect(dongCo.sla).toBeGreaterThan(0);

    const giaoTay = await assignLeadToSaleAction(khong, saleDau);
    expect(giaoTay.ok).toBe(false);
    expect((await db.lead.findUniqueOrThrow({ where: { id: khong } })).assignedToId).toBeNull();

    // Cùng gia đình A tự đăng ký học thử trên website.
    const r = await guiFormWeb(
      new NextRequest("http://localhost/api/leads", {
        method: "POST",
        headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
        body: JSON.stringify({ parentName: `${P} Gia đình A`, phone: sdtKhong, source: "lien-he", note: "Đăng ký buổi học thử 1-1 miễn phí", eventId: `ggdbc-${Date.now()}`, consentMarketing: false, dongYChinhSachBaoMat: true }),
      }),
    );
    expect(r.status).toBe(200);
    const sauKhong = await do_(khong);
    expect(sauKhong).toMatchObject({ bac: "TU_VAN", trongViecHomNay: true });
    expect(sauKhong.assignedToId).not.toBeNull();
    expect(sauKhong.chuong).toBeGreaterThan(0);
    expect(sauKhong.sla).toBeGreaterThan(0);
    const soLanChia = await db.leadAssignmentLog.count({ where: { leadId: khong, assignedToId: { not: null } } });
    expect(soLanChia).toBe(1);
    const vet = await db.auditLog.findMany({ where: { entityType: "Lead", entityId: khong, reason: { startsWith: "Nâng lên tư vấn do phụ huynh" } }, select: { reason: true } });
    expect(vet).toHaveLength(1);

    const ra = process.env.BANG_CHUNG_RA;
    if (!ra) return;
    const coKhong = (b: boolean) => (b ? "có" : "không");
    const hang = (nhan: string, x: Awaited<ReturnType<typeof do_>>) =>
      `| ${nhan} | \`${x.bac}\` | ${x.nguoiPhuTrach} | ${x.chuong} | ${x.sla} | ${coKhong(x.trongViecHomNay)} | ${coKhong(x.trongNhacViec)} |`;
    writeFileSync(
      ra,
      `# Bằng chứng CRM — đồng ý tư vấn (OD-04 / OD-07)

Sinh tự động bởi ca \`[GGD-BC-01]\` (\`tests/disc-db/goc-gia-dinh-bang-chung.test.ts\`) trên Postgres local, **dữ liệu và số điện thoại giả**. Mỗi ô dưới đây là một khẳng định mà ca test kiểm; không ô nào gõ tay. Không phải số liệu PROD/TEST.

Cách đo: hai lead đi qua đúng lõi của phiếu nhận quà. «SLA» đo bằng \`runSlaCheck\` ở một mốc rất xa về sau, **sau khi đã đặt sẵn người nhận cảnh báo** cho lead đang đo (để số 0 là do cổng đồng ý chứ không phải do thiếu người nhận). «Việc hôm nay» là bảng việc của tư vấn viên đang phụ trách (lead chưa phân: của tư vấn viên đầu tiên). «Nhắc việc» là nhóm «Lead cần xử lý» của quản trị.

| Trường hợp | familyConsentStage | Người phụ trách (assignedToId) | Thông báo cho nhân viên (không kể SLA) | Cảnh báo SLA | Trong «Việc hôm nay» | Trong «Nhắc việc» |
|---|---|---|---|---|---|---|
${hang("A — nhận quà, KHÔNG tích tư vấn", truocKhong)}
${hang("B — nhận quà, CÓ tích tư vấn", dongCo)}
${hang("A sau khi tự đăng ký học thử trên website", sauKhong)}

## Quản lý cố giao tay lead A (lúc chưa đồng ý)

Kết quả: **bị từ chối**, người phụ trách vẫn trống. Nguyên văn thông báo trả về:

> ${giaoTay.error}

## Gia đình A đăng ký học thử sau khi nhận quà

- Được chia đúng **${soLanChia}** lần.
- Nhật ký đồng ý ghi: «${vet[0]!.reason}».

## Chưa chứng minh ở đây

- Chưa chạy trên giao diện admin thật và chưa chạy trên TEST/PROD.
- Các cửa còn lại (bàn giao, phân bổ, nhập tệp, chuyển cơ sở, tạo việc, đổi bước phễu, học thử do nhân viên, gộp) được kiểm ở \`tests/disc-db/goc-gia-dinh-od4.test.ts\`.
`,
      "utf8",
    );
  });
});

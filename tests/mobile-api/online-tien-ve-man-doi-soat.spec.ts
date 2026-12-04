import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { isValidElement, type ReactNode } from "react";

// Phiên giả lập (đổi được từng ca); `checkPermission` + `resolveActor` + `scopedDb` đi ĐƯỜNG THẬT trên Postgres (RoleDef/UserOrgRole thật) — không giả lập quyền, không chép lại câu tra.
let phien: { user: { id: string; name: string; email: string; role: string; roles: string[]; centerId: string | null } } | null = null;
vi.mock("@/lib/auth", () => ({ auth: vi.fn(async () => phien), signIn: vi.fn(), signOut: vi.fn(), handlers: {} }));
vi.mock("next/cache", async (orig) => ({ ...(await orig<typeof import("next/cache")>()), revalidatePath: vi.fn(), revalidateTag: vi.fn() }));

import { boQuaGiaoDich, ganGiaoDichVaoDon, timDonDeGan } from "@/app/(admin)/admin/bien-dong-so-du/_actions";
import { ganGiaoDichTheoConAction, taiChiTietDonDeGan } from "@/app/(admin)/admin/bien-dong-so-du/_gan-theo-con";
import ManDoiSoat from "@/app/(admin)/admin/bien-dong-so-du/page";
import { BankTxnClient, type BankTxnItem } from "@/app/(admin)/admin/bien-dong-so-du/_components/bank-txn-client";
import { db } from "@/lib/db";
import { allocateToOrder, ingestPayosWebhook } from "@/lib/payments/payos-ingest";
import { laDbCucBo, laTenDbLaDbTest, tenDbCuaUrl } from "@/lib/security/url-db-cuc-bo";
import { assertTestDb, seedOrg, seedRoles, seedUser } from "../e2e/_helpers/seed";

/**
 * [MDS-DB] «Người có quyền THẤY được tiền về trên đơn Online đã huỷ» — đo bằng CHÍNH trang `/admin/bien-dong-so-du` (gọi server component, đọc props nó đưa cho bảng giao dịch
 * ở tab «Cần xử lý»), không dựng lại câu tra của màn. Chạy CẢ RBAC v1 lẫn v2.
 *   [MDS-01] Kế toán Hội sở + Quản trị tối cao: thấy CẢ giao dịch về ĐUA lẫn về SAU, đủ số tiền · tham chiếu · tài khoản nhận · ghi chú nêu đơn
 *   [MDS-02] SỐ ĐO (không phải quyết định mới): kế toán CƠ SỞ cũng thấy — `BankTransaction` thuộc NULL_IS_GLOBAL, đơn Online không có cơ sở
 *   [MDS-03] không có quyền `payments:*` (giáo viên cơ sở) ⇒ trang đá đi, không đọc được gì
 *
 * M8 D2/D4 — THẤY được không có nghĩa XỬ LÝ được. Trước bản vá (review vòng 3 · F1, đo ở 389319030): một Kế toán cơ sở có đúng một vai «Bỏ qua» được tiền Online đang giữ,
 * hoặc rót nó vào đơn offline cơ sở mình. Chưa có luồng đối soát Online ⇒ chặn mọi đường Offline với MỌI người, giao dịch nằm yên ở hàng chờ.
 *   [MDS-04] «Bỏ qua» · [MDS-05] «Rót vào đơn» offline · [MDS-06] «Gắn theo con» offline (+ bước nạp chi tiết) — trên mọi HÌNH DẠNG tiền Online
 *   [MDS-07] đối chứng OFFLINE: giao dịch không phải của đơn Online vẫn bỏ qua / rót được như cũ
 *   [MDS-08] đơn Online CÒN SỐNG, tiền về sai tài khoản nhận (V8.33): không rót tay vào đơn gốc, không bỏ qua, không chuyển; ô tìm đơn không bày đơn Online
 */
const URL_DB = process.env.DATABASE_URL ?? "";
const TEN_DB = tenDbCuaUrl(URL_DB);
const RUN = laDbCucBo(URL_DB) && TEN_DB !== null && laTenDbLaDbTest(TEN_DB);

const NS = "mdstest-";
const MA_DON = "INV-ONL-MDS-0001";
const KHOA = "SRINVONLMDS0001D0";
const TIEN = 500_000;
const TAI_KHOAN = "0011004123456";
const REF_DUA = `${NS}dua`;
const REF_SAU = `${NS}sau`;
const ids: Record<string, string> = {};
const vaiPhien: Record<string, { role: string; centerId: string | null }> = {};

const CAU_TIEN = "Giao dịch này là tiền của đơn Online — không bỏ qua hay chuyển sang đơn khác bằng màn đối soát Offline";
const CAU_CHAN_DON = "Đơn Online: chức năng của đơn Offline không được sửa tiền, khoản thu hay trạng thái tài chính — chỉ đi qua luồng Online chuyên biệt";
const MA_SONG = "INV-ONL-MDS-0002";
const KHOA_SONG = "SRINVONLMDS0002D0";
let cs1Id = "";
let dem = 0;

async function don() {
  const orders = await db.order.findMany({ where: { OR: [{ code: { in: [MA_DON, MA_SONG] } }, { code: { startsWith: NS } }] }, select: { id: true } });
  const oid = orders.map((o) => o.id);
  const khoan = (await db.payment.findMany({ where: { orderId: { in: oid } }, select: { id: true } })).map((x) => x.id);
  await db.domainEvent.deleteMany({ where: { OR: oid.map((id) => ({ payloadJson: { path: ["orderId"], equals: id } })).concat([{ payloadJson: { path: ["orderId"], equals: "khong-co" } }]) } });
  await db.receipt.deleteMany({ where: { paymentId: { in: khoan } } });
  const gd = (await db.bankTransaction.findMany({ where: { providerTxnId: { startsWith: NS } }, select: { id: true } })).map((g) => g.id);
  await db.creditBalance.deleteMany({ where: { OR: [{ orderId: { in: oid } }, { bankTransactionId: { in: gd } }] } });
  await db.paymentAllocation.deleteMany({ where: { OR: [{ bankTransactionId: { in: gd } }, { paymentRequest: { orderId: { in: oid } } }] } });
  await db.payment.deleteMany({ where: { orderId: { in: oid } } });
  await db.paymentRequest.deleteMany({ where: { orderId: { in: oid } } });
  await db.bankTransaction.deleteMany({ where: { id: { in: gd } } });
  await db.orderItem.deleteMany({ where: { orderId: { in: oid } } });
  await db.order.deleteMany({ where: { id: { in: oid } } });
  const uids = (await db.user.findMany({ where: { email: { startsWith: NS } }, select: { id: true } })).map((u) => u.id);
  await db.userOrgRole.deleteMany({ where: { userId: { in: uids } } });
  await db.auditLog.deleteMany({ where: { actorId: { in: uids } } });
  await db.user.deleteMany({ where: { id: { in: uids } } });
}

const dangNhapLa = (k: string) => {
  const v = vaiPhien[k]!;
  phien = { user: { id: ids[k]!, name: `${NS}${k}`, email: `${NS}${k}@ci.test`, role: v.role, roles: [v.role], centerId: v.centerId } };
};
const anhGd = (id: string) => db.bankTransaction.findUniqueOrThrow({ where: { id }, select: { status: true, unmatchedNote: true, centerId: true, allocations: { select: { amount: true } } } });

/** Một giao dịch tiền Online đang giữ, MỚI mỗi lần. Ba hình dạng: webhook thật sau huỷ · mã chỉ nằm ở tham chiếu / viết rời chữ · nội dung không còn mã nhưng đã có phân bổ vào đơn Online. */
type HinhDang = "webhook-sau-huy" | "ma-o-tham-chieu" | "ma-viet-roi" | "chi-con-phan-bo";
const HINH_DANG: HinhDang[] = ["webhook-sau-huy", "ma-o-tham-chieu", "ma-viet-roi", "chi-con-phan-bo"];
async function tienGiu(kieu: HinhDang): Promise<string> {
  const ref = `${NS}giu-${Date.now()}-${++dem}`;
  if (kieu === "webhook-sau-huy") {
    const kq = await ingestPayosWebhook({ reference: ref, description: `${KHOA} HOC PHI`, amount: TIEN, accountNumber: TAI_KHOAN }, "SEPAY");
    if (kq.status !== "UNMATCHED") throw new Error(`dựng sai: ${kq.status}`);
    return kq.bankTransactionId;
  }
  const data = {
    "ma-o-tham-chieu": { referenceCode: KHOA, content: "HOC PHI" },
    "ma-viet-roi": { referenceCode: ref, content: "sr inv-onl-mds-0002 d0 hoc phi" },
    "chi-con-phan-bo": { referenceCode: ref, content: "HOC PHI KHONG CON MA" },
  }[kieu];
  const gd = await db.bankTransaction.create({ data: { provider: "SEPAY", providerTxnId: ref, amount: TIEN, transferredAt: new Date(), accountNumber: TAI_KHOAN, status: "UNMATCHED", ...data }, select: { id: true } });
  if (kieu === "chi-con-phan-bo") {
    const phieu = await db.paymentRequest.findFirstOrThrow({ where: { order: { code: MA_DON } }, select: { id: true } });
    await db.paymentAllocation.create({ data: { bankTransactionId: gd.id, paymentRequestId: phieu.id, amount: 1_000 } });
  }
  return gd.id;
}

/** Đơn offline CS1 còn phiếu thu mở — đích «chuyển sang đơn khác». Tổng lớn hơn tiền để lượt rót không chốt đơn. */
async function donOffline() {
  const ma = `${NS}OFF-${Date.now()}-${++dem}`;
  const o = await db.order.create({ data: { code: ma, type: "COURSE", status: "PENDING_PAYMENT", customerName: `${NS}PH`, customerPhone: "", totalAmount: TIEN * 3, centerId: cs1Id }, select: { id: true } });
  const dong = await db.orderItem.create({ data: { orderId: o.id, type: "COURSE_PACKAGE", itemName: "Bé thử", quantity: 1, unitPrice: TIEN * 3, totalPrice: TIEN * 3 }, select: { id: true } });
  const phieu = await db.paymentRequest.create({ data: { orderId: o.id, installmentNo: 0, amountDue: TIEN * 3, status: "PENDING", sortOrder: 0, matchKey: ma.replace(/[^A-Za-z0-9]/g, ""), centerId: cs1Id }, select: { id: true } });
  return { id: o.id, ma, dong: dong.id, phieu: phieu.id };
}
const soOffline = async (orderId: string) => [await db.payment.count({ where: { orderId } }), await db.paymentAllocation.count({ where: { paymentRequest: { orderId } } })];

async function donCuaCa() {
  const gd = (await db.bankTransaction.findMany({ where: { OR: ["giu-", "off-", "saitk-"].map((x) => ({ providerTxnId: { startsWith: `${NS}${x}` } })) }, select: { id: true } })).map((g) => g.id);
  const oid = (await db.order.findMany({ where: { code: { startsWith: `${NS}OFF-` } }, select: { id: true } })).map((o) => o.id);
  const khoan = (await db.payment.findMany({ where: { orderId: { in: oid } }, select: { id: true } })).map((x) => x.id);
  if (oid.length) await db.domainEvent.deleteMany({ where: { OR: oid.map((id) => ({ payloadJson: { path: ["orderId"], equals: id } })) } });
  await db.creditBalance.deleteMany({ where: { bankTransactionId: { in: gd } } });
  await db.paymentAllocation.deleteMany({ where: { OR: [{ bankTransactionId: { in: gd } }, { paymentRequest: { orderId: { in: oid } } }] } });
  await db.receipt.deleteMany({ where: { paymentId: { in: khoan } } });
  await db.payment.deleteMany({ where: { orderId: { in: oid } } });
  await db.paymentRequest.deleteMany({ where: { orderId: { in: oid } } });
  await db.orderItem.deleteMany({ where: { orderId: { in: oid } } });
  await db.order.deleteMany({ where: { id: { in: oid } } });
  await db.bankTransaction.deleteMany({ where: { id: { in: gd } } });
}

/** Tìm props của `BankTxnClient` trong cây phần tử trang trả về. */
function propsBangGiaoDich(nut: ReactNode): { items: BankTxnItem[] } | null {
  if (Array.isArray(nut)) {
    for (const c of nut) {
      const kq = propsBangGiaoDich(c);
      if (kq) return kq;
    }
    return null;
  }
  if (!isValidElement(nut)) return null;
  if (nut.type === BankTxnClient) return nut.props as { items: BankTxnItem[] };
  return propsBangGiaoDich((nut.props as { children?: ReactNode }).children);
}

async function canXuLy(k: string) {
  const v = vaiPhien[k]!;
  phien = { user: { id: ids[k]!, name: `${NS}${k}`, email: `${NS}${k}@ci.test`, role: v.role, roles: [v.role], centerId: v.centerId } };
  const trang = await ManDoiSoat({ searchParams: Promise.resolve({ status: "unmatched" }) });
  const p = propsBangGiaoDich(trang);
  if (!p) throw new Error("không thấy bảng giao dịch trong trang");
  return p.items.filter((i) => i.providerTxnId.startsWith(NS));
}

describe.skipIf(!RUN)("[MDS-DB] màn đối soát thấy tiền về trên đơn Online đã huỷ — Postgres thật", () => {
  beforeAll(async () => {
    assertTestDb();
    await don();
    await seedOrg(["HO", "CS1"]);
    await seedRoles();
    const goc = (await db.orgUnit.findFirstOrThrow({ where: { type: { in: ["ROOT", "HO"] } }, orderBy: { depth: "asc" }, select: { id: true } })).id;
    const ouCs1 = (await db.orgUnit.findUniqueOrThrow({ where: { code: "CS1" }, select: { id: true } })).id;
    const cs1 = (await db.center.findUniqueOrThrow({ where: { code: "CS1" }, select: { id: true } })).id;
    cs1Id = cs1;
    const nguoi: Array<[string, string, string | null, Array<[string, string]>]> = [
      ["admin", "SUPER_ADMIN", null, [["SUPER_ADMIN", goc]]],
      ["ktHo", "ACCOUNTANT", null, [["HO_ACCOUNTANT", goc]]],
      ["ktCs", "ACCOUNTANT", cs1, [["CENTER_ACCOUNTANT", ouCs1]]],
      ["gvCs", "TEACHER", cs1, [["TEACHER", ouCs1]]],
    ];
    for (const [k, role, centerId] of nguoi) {
      vaiPhien[k] = { role, centerId };
      ids[k] = (await seedUser({ email: `${NS}${k}@ci.test`, name: `${NS}${k}`, role: role as never, centerId })).id;
    }
    for (const [k, , , vais] of nguoi) {
      for (const [code, orgUnitId] of vais) {
        const roleId = (await db.roleDef.findUniqueOrThrow({ where: { code }, select: { id: true } })).id;
        await db.userOrgRole.create({ data: { userId: ids[k]!, orgUnitId, roleId, grantedById: ids.admin! } });
      }
    }

    const o = await db.order.create({ data: { code: MA_DON, type: "ONLINE", status: "CANCELLED", customerName: `${NS}PH`, customerPhone: "", totalAmount: TIEN, centerId: null }, select: { id: true, code: true, centerId: true, orgUnitId: true, studentId: true, leadId: true } });
    const phieu = await db.paymentRequest.create({ data: { orderId: o.id, installmentNo: 0, amountDue: TIEN, status: "VOID", sortOrder: 0, matchKey: KHOA, centerId: null }, select: { id: true } });

    // Đơn Online CÒN SỐNG, có bản chụp tài khoản nhận (cổng V8.33).
    const song = await db.order.create({ data: { code: MA_SONG, type: "ONLINE", status: "PENDING_PAYMENT", customerName: `${NS}PH`, customerPhone: "", totalAmount: TIEN, centerId: null, onlinePaymentSnapshot: { phienBan: 1, chupLuc: new Date().toISOString(), configId: "mds", mode: "TEST", memoPrefix: "SR", nganHang: { ma: "970000", ten: null }, soTaiKhoan: TAI_KHOAN, tenTaiKhoan: "MDS", phuongThucId: "mds", phapNhan: { id: "mds", maSoThue: "0", tenPhapLy: "MDS" } } }, select: { id: true } });
    await db.paymentRequest.create({ data: { orderId: song.id, installmentNo: 0, amountDue: TIEN, status: "PENDING", sortOrder: 0, matchKey: KHOA_SONG, centerId: null } });

    // ĐUA: tra đích đã xong khi đơn còn sống, phần rót chạy sau khi huỷ commit.
    const gd = await db.bankTransaction.create({ data: { provider: "SEPAY", providerTxnId: REF_DUA, amount: TIEN, transferredAt: new Date(), accountNumber: TAI_KHOAN, referenceCode: REF_DUA, content: `${KHOA} HOC PHI`, rawPayload: {} } });
    await allocateToOrder({ bankTransactionId: gd.id, order: { ...o, status: "PENDING_PAYMENT", student: null }, amount: TIEN, provider: "SEPAY", providerTxnId: REF_DUA, target: { paymentRequestId: phieu.id, orderId: o.id, via: "matchKey" }, data: { reference: REF_DUA, amount: TIEN } });
    // SAU: cả đường webhook.
    await ingestPayosWebhook({ reference: REF_SAU, description: `${KHOA} HOC PHI`, amount: TIEN, accountNumber: TAI_KHOAN }, "SEPAY");
  }, 120_000);

  afterAll(async () => {
    phien = null;
    delete process.env.RBAC_V2_ENABLED;
    await don();
  }, 60_000);

  for (const v2 of [false, true]) {
    describe(`RBAC ${v2 ? "v2" : "v1"}`, () => {
      beforeAll(() => {
        process.env.RBAC_V2_ENABLED = v2 ? "true" : "false";
      });
      // Ca xử lý tạo giao dịch + đơn đích riêng: dọn sau mỗi ca để hàng chờ của [MDS-01/02] chỉ còn đúng hai giao dịch dựng ở đầu bộ.
      afterEach(donCuaCa);

      for (const k of ["ktHo", "admin"]) {
        it(`[MDS-01 ${k}] thấy cả hai giao dịch ở «Cần xử lý», đủ dấu truy nguồn`, async () => {
          const ds = await canXuLy(k);
          expect(ds.map((i) => i.providerTxnId).sort()).toEqual([REF_DUA, REF_SAU].sort());
          for (const i of ds) {
            expect(i).toMatchObject({ status: "UNMATCHED", amount: TIEN, referenceCode: i.providerTxnId, accountNumber: TAI_KHOAN, content: `${KHOA} HOC PHI`, allocations: [] });
            expect(i.unmatchedNote).toContain(MA_DON);
          }
        }, 30_000);
      }

      it("[MDS-02] số đo: kế toán cơ sở cũng thấy (giao dịch không thuộc cơ sở nào)", async () => {
        expect((await canXuLy("ktCs")).map((i) => i.providerTxnId).sort()).toEqual([REF_DUA, REF_SAU].sort());
      }, 30_000);

      it("[MDS-03] giáo viên cơ sở không vào được trang", async () => {
        await expect(canXuLy("gvCs")).rejects.toThrow(/NEXT_REDIRECT/);
      }, 30_000);

      for (const kieu of HINH_DANG) {
        it(`[MDS-04 ${kieu}] «Bỏ qua» tiền Online đang giữ bị chặn với Kế toán cơ sở, Kế toán Hội sở và Quản trị tối cao — giao dịch ở nguyên`, async () => {
          for (const ai of ["ktCs", "ktHo", "admin"]) {
            const gd = await tienGiu(kieu);
            const truoc = await anhGd(gd);
            dangNhapLa(ai);
            const kq = await boQuaGiaoDich(gd, "bỏ qua thử nghiệm");
            expect({ ai, kq, sau: await anhGd(gd) }).toEqual({ ai, kq: { ok: false, error: CAU_TIEN }, sau: truoc });
          }
        }, 60_000);

        it(`[MDS-05 ${kieu}] «Rót vào đơn» offline bằng tiền Online đang giữ bị chặn — đơn offline không nhận đồng nào`, async () => {
          for (const ai of ["ktCs", "admin"]) {
            const gd = await tienGiu(kieu);
            const off = await donOffline();
            const truoc = await anhGd(gd);
            dangNhapLa(ai);
            const kq = await ganGiaoDichVaoDon(gd, off.id);
            expect({ ai, kq, sau: await anhGd(gd), off: await soOffline(off.id) }).toEqual({ ai, kq: { ok: false, error: CAU_TIEN }, sau: truoc, off: [0, 0] });
          }
        }, 60_000);

        it(`[MDS-06 ${kieu}] «Gắn theo con» sang đơn offline bị chặn, kể cả ở bước nạp chi tiết`, async () => {
          for (const ai of ["ktCs", "admin"]) {
            const gd = await tienGiu(kieu);
            const off = await donOffline();
            const truoc = await anhGd(gd);
            dangNhapLa(ai);
            expect({ ai, kq: await taiChiTietDonDeGan(off.id, gd) }).toEqual({ ai, kq: { error: CAU_TIEN } });
            const kq = await ganGiaoDichTheoConAction({ bankTransactionId: gd, orderId: off.id, dong: [{ paymentRequestId: off.phieu, orderItemId: off.dong, soTien: TIEN }] as never });
            expect({ ai, kq, sau: await anhGd(gd), off: await soOffline(off.id) }).toEqual({ ai, kq: { ok: false, error: CAU_TIEN }, sau: truoc, off: [0, 0] });
          }
        }, 60_000);
      }

      it("[MDS-07] đối chứng OFFLINE y nguyên: giao dịch không phải của đơn Online — Kế toán cơ sở vẫn «Bỏ qua» và «Rót vào đơn» được", async () => {
        const moi = async () => {
          const ref = `${NS}off-${Date.now()}-${++dem}`;
          return (await db.bankTransaction.create({ data: { provider: "SEPAY", providerTxnId: ref, amount: TIEN, transferredAt: new Date(), accountNumber: TAI_KHOAN, referenceCode: ref, content: "NGUYEN VAN A 0905123456 HOC PHI", status: "UNMATCHED" }, select: { id: true } })).id;
        };
        dangNhapLa("ktCs");
        const a = await moi();
        expect((await boQuaGiaoDich(a, "tiền nhà")).ok).toBe(true);
        expect((await anhGd(a)).status).toBe("IGNORED");
        const b = await moi();
        const off = await donOffline();
        expect((await ganGiaoDichVaoDon(b, off.id)).ok).toBe(true);
        expect((await anhGd(b)).status).toBe("MATCHED");
        expect(await soOffline(off.id)).toEqual([1, 1]);
      }, 60_000);

      it("[MDS-08] đơn Online CÒN SỐNG, tiền về SAI tài khoản nhận: không rót tay vào đơn gốc, không bỏ qua, không chuyển; ô tìm đơn không bày đơn Online", async () => {
        const song = await db.order.findUniqueOrThrow({ where: { code: MA_SONG }, select: { id: true } });
        const ref = `${NS}saitk-${Date.now()}-${++dem}`;
        const kq = await ingestPayosWebhook({ reference: ref, description: `${KHOA_SONG} HOC PHI`, amount: TIEN, accountNumber: "9999999999" }, "SEPAY");
        if (kq.status !== "UNMATCHED") throw new Error(`dựng sai: ${kq.status}`);
        const gd = kq.bankTransactionId;
        const truoc = await anhGd(gd);
        const off = await donOffline();
        for (const ai of ["ktHo", "admin"]) {
          dangNhapLa(ai);
          expect({ ai, kq: await ganGiaoDichVaoDon(gd, song.id) }).toEqual({ ai, kq: { ok: false, error: CAU_CHAN_DON } });
          expect({ ai, kq: await boQuaGiaoDich(gd, "bỏ qua thử") }).toEqual({ ai, kq: { ok: false, error: CAU_TIEN } });
          expect({ ai, kq: await ganGiaoDichVaoDon(gd, off.id) }).toEqual({ ai, kq: { ok: false, error: CAU_TIEN } });
          expect((await timDonDeGan("INV-ONL-MDS")).map((d) => d.code)).toEqual([]);
          expect((await timDonDeGan(off.ma)).map((d) => d.code)).toEqual([off.ma]);
        }
        expect(await anhGd(gd)).toEqual(truoc);
        expect([await db.payment.count({ where: { orderId: song.id } }), await soOffline(off.id)]).toEqual([0, [0, 0]]);
      }, 60_000);
    });
  }
});

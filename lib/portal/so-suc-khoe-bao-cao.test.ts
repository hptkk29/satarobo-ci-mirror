/**
 * [SKBC-*] Lưu báo cáo cá nhân vào tài khoản, trên DB GIẢ trong bộ nhớ (Prisma Client ở máy này chưa có model mới; Postgres thật ở `tests/disc-db`).
 *   01 chưa đồng ý / đồng ý bản cũ ⇒ không ghi · 02 gửi trùng một dòng · 03 lần đo phải của chính thành viên · 04 đủ trần thì từ chối, không tự xoá
 *   05 xoá theo chủ tài khoản, kể cả khi đồng ý là bản cũ · 06 tháng sinh mới phải hợp với báo cáo đã lưu
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PHIEN_BAN_CAU_BAO_CAO } from "@/lib/suc-khoe/bao-cao/cau-hoi";
import { PHIEN_BAN_QUY_TAC } from "@/lib/suc-khoe/bao-cao/tao-bao-cao";
import { PHIEN_BAN_DONG_Y, TRAN_BAO_CAO, type BaoCaoMoi, type YeuCauSo } from "@/lib/suc-khoe/so-may-chu";

type Dong = Record<string, unknown> & { id: string };
const H = vi.hoisted(() => ({ dongY: null as string | null, bang: { nguoi: [], lanDo: [], baoCao: [] } as Record<"nguoi" | "lanDo" | "baoCao", (Record<string, unknown> & { id: string })[]> }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/portal/session", () => ({ dangOCheDoHocSinh: async () => false }));
vi.mock("@/lib/db", () => {
  type W = Record<string, unknown>;
  const chu = (d: Dong) => H.bang.nguoi.find((n) => n.id === d.memberId)?.userId;
  /** Khớp đúng các dạng `where` mà mã đang dùng: cột bằng nhau, khoá kép, `member: { userId }`. */
  const khop = (d: Dong, w: W): boolean =>
    Object.entries(w).every(([k, v]) => (k === "member" ? chu(d) === (v as W).userId : k.includes("_") ? khop(d, v as W) : d[k] === v));
  const bang = (ten: "nguoi" | "lanDo" | "baoCao") => {
    const loc = (w: W = {}) => H.bang[ten].filter((d) => khop(d, w));
    const kem = (d: Dong) => (ten === "nguoi" ? { ...d, measurements: H.bang.lanDo.filter((x) => x.memberId === d.id), surveys: [], reports: H.bang.baoCao.filter((x) => x.memberId === d.id) } : d);
    return {
      findUnique: async ({ where }: { where: W }) => loc(where)[0] ?? null,
      findFirst: async ({ where }: { where: W }) => loc(where).map(kem)[0] ?? null,
      findMany: async ({ where }: { where: W }) => loc(where).map(kem),
      count: async ({ where }: { where: W }) => loc(where).length,
      create: async ({ data }: { data: W }) => {
        const d = { ...data, id: `${ten}-${H.bang[ten].length + 1}` };
        H.bang[ten].push(d);
        return d;
      },
      update: async ({ where, data }: { where: W; data: W }) => Object.assign(loc(where)[0]!, data),
      deleteMany: async ({ where }: { where: W }) => {
        const bo = new Set(loc(where));
        H.bang[ten] = H.bang[ten].filter((d) => !bo.has(d));
        return { count: bo.size };
      },
    };
  };
  const tx = {
    $executeRaw: async () => 1,
    familyHealthConsent: { findFirst: async ({ where }: { where: W }) => (H.dongY !== null && (where.version === undefined || where.version === H.dongY) ? { id: "dy", version: H.dongY, consentedAt: new Date(0) } : null) },
    get familyHealthMember() { return bang("nguoi"); },
    get familyHealthMeasurement() { return bang("lanDo"); },
    get familyHealthReport() { return bang("baoCao"); },
  };
  return { db: { ...tx, $transaction: async (f: (t: typeof tx) => Promise<unknown>) => { const truoc = structuredClone(H.bang); try { return await f(tx); } catch (e) { H.bang = truoc; throw e; } } } };
});
const { xuLySoSucKhoe } = await import("./so-suc-khoe");

const LUC = new Date("2026-12-30T03:00:00Z");
const bc = (o: Partial<BaoCaoMoi> = {}): BaoCaoMoi => ({ khoa: "k1", ngay: "2026-12-30", quyTac: PHIEN_BAN_QUY_TAC, phienBanCau: PHIEN_BAN_CAU_BAO_CAO, tl: { ngu: ["9"], vd: ["45"], diUng: ["trung"] }, gt: "nu", canHoiBacSi: null, doId: "do-a", ...o });
const them = (o: Partial<BaoCaoMoi> = {}, nguoiId = "a") => xuLySoSucKhoe("u1", { viec: "them-bao-cao", nguoiId, baoCao: bc(o) }, LUC);
const lam = (yc: YeuCauSo, u = "u1") => xuLySoSucKhoe(u, yc, LUC);

beforeEach(() => {
  H.dongY = PHIEN_BAN_DONG_Y;
  H.bang = {
    nguoi: [{ id: "a", userId: "u1", idempotencyKey: "a", nickname: "Bé 1", birthMonth: "2017-12" }, { id: "b", userId: "u2", idempotencyKey: "b", nickname: "Bé 1", birthMonth: "2017-12" }],
    lanDo: [{ id: "do-a", memberId: "a", measuredOn: new Date("2026-12-01"), heightCm: 132, weightKg: 28 }, { id: "do-b", memberId: "b", measuredOn: new Date("2026-12-01"), heightCm: 130, weightKg: 27 }],
    baoCao: [],
  };
});

describe("[SKBC] báo cáo cá nhân trong tài khoản", () => {
  it("[SKBC-01] chưa đồng ý, hoặc đồng ý bản cũ ⇒ 403 và không dòng nào; đồng ý bản hiện hành ⇒ lưu đúng câu trả lời, không lưu kết quả", async () => {
    for (const dy of [null, "suc-khoe-tai-khoan/2026-12-29"]) {
      H.dongY = dy;
      expect(await them()).toEqual({ ok: false, loi: "CHUA_DONG_Y" });
    }
    expect(H.bang.baoCao).toEqual([]);
    H.dongY = PHIEN_BAN_DONG_Y;
    const r = await them();
    expect(r.ok && r.so.nguoi[0]!.baoCao).toEqual([{ id: "baoCao-1", ngay: "2026-12-30", quyTac: PHIEN_BAN_QUY_TAC, docDuoc: true, tl: bc().tl, gt: "nu", canHoiBacSi: null, doId: "do-a" }]);
    expect(Object.keys(H.bang.baoCao[0]!).sort()).toEqual(["answers", "askDoctor", "id", "idempotencyKey", "measurementId", "memberId", "questionVersion", "ruleVersion", "sex", "takenOn"]);
  });
  it("[SKBC-02] gửi lại cùng mã ⇒ vẫn một dòng", async () => {
    await them();
    expect((await them()).ok).toBe(true);
    expect(H.bang.baoCao).toHaveLength(1);
  });
  it("[SKBC-03] lần đo của người khác, thành viên của tài khoản khác, câu trả lời sai nhóm tuổi hay ngày mai ⇒ từ chối, không ghi", async () => {
    expect(await them({ doId: "do-b" })).toEqual({ ok: false, loi: "DU_LIEU_SAI" });
    expect(await them({}, "b")).toEqual({ ok: false, loi: "KHONG_THAY" });
    expect(await them({ tl: { vdTuan: ["duoi60"] } })).toEqual({ ok: false, loi: "DU_LIEU_SAI" });
    expect(await them({ ngay: "2026-12-31" })).toEqual({ ok: false, loi: "DU_LIEU_SAI" });
    expect(H.bang.baoCao).toEqual([]);
  });
  it("[SKBC-04] đủ 24 lần ⇒ DAY_LAN, không tự xoá lần cũ; gửi lại lần đã có vẫn thành công", async () => {
    for (let i = 0; i < TRAN_BAO_CAO; i++) expect((await them({ khoa: `k${i}` })).ok).toBe(true);
    expect(await them({ khoa: "moi" })).toEqual({ ok: false, loi: "DAY_LAN" });
    expect((await them({ khoa: "k0" })).ok).toBe(true);
    expect(H.bang.baoCao).toHaveLength(TRAN_BAO_CAO);
  });
  it("[SKBC-05] xoá được khi đồng ý là bản cũ; người khác xoá thì không mất dòng nào", async () => {
    await them();
    H.dongY = "suc-khoe-tai-khoan/2026-12-29";
    expect((await lam({ viec: "xoa-bao-cao", id: "baoCao-1" }, "u2")).ok).toBe(true);
    expect(H.bang.baoCao).toHaveLength(1);
    const r = await lam({ viec: "xoa-bao-cao", id: "baoCao-1" });
    expect(r.ok && r.so.nguoi[0]!.baoCao).toEqual([]);
  });
  it("[SKBC-06] tháng sinh mới làm báo cáo cũ vô lý ⇒ không đổi gì; hợp lý thì đổi, lịch sử giữ nguyên", async () => {
    await them();
    expect(await lam({ viec: "sua-nguoi", id: "a", ten: "Mẹ", thangSinh: "1990-01" })).toEqual({ ok: false, loi: "THANG_SINH_SAI" });
    expect(H.bang.nguoi[0]!.nickname).toBe("Bé 1");
    const r = await lam({ viec: "sua-nguoi", id: "a", ten: "Bé Na", thangSinh: "2017-11" });
    expect(r.ok && r.so.nguoi[0]).toMatchObject({ ten: "Bé Na", thangSinh: "2017-11", baoCao: [{ id: "baoCao-1" }] });
  });
});

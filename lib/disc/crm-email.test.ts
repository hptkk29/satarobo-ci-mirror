// @vitest-environment node
/**
 * [DISC-CRME-*] Đường DUY NHẤT đưa email đã xác minh vào Lead (`crm-email.ts`, CRM-03 / N4) — Owner 02/12: «Hợp nhất vào CRM chính chỉ qua đường xác minh sẵn có (bài CLAIMED)».
 * Chốt bằng test (W7 #3): (a) chỉ đi qua khi bài đã được NHẬN (CLAIMED) ∧ đã xác minh ∧ có emailTo ∧ có lead; (b) chỉ điền chỗ trống; (c) KHÔNG đường nào của luồng
 * «mở liên kết hồ sơ» (/disc/xem, gui-ho-so, email-ho-so*) gọi nó — chỉ hai nơi: xác minh email cũ (`email-prisma`) và sau khi nhận bài bằng OTP + mã (`nhan-prisma`). Dữ liệu GIẢ.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Lead = { id: string; deletedAt: Date | null; email: string | null };
type Bai = { claimStatus: string; emailVerifiedAt: Date | null; emailTo: string | null; leadId: string | null; deletedAt: Date | null };

const kho = vi.hoisted(() => {
  const leads = new Map<string, unknown>();
  const bai = new Map<string, unknown>();
  const kiem = vi.fn(async (_a: unknown) => undefined);
  const dongBo = vi.fn(async (_a: unknown) => ({ leadIds: [], studentIds: [] }));
  const tx = {
    lead: {
      findFirst: vi.fn(async ({ where }: { where: { id: string } }) => {
        const l = leads.get(where.id) as Lead | undefined;
        return l && !l.deletedAt ? { email: l.email } : null;
      }),
      updateMany: vi.fn(async ({ where, data }: { where: { id: string; email: null }; data: Partial<Lead> }) => {
        const l = leads.get(where.id) as Lead | undefined;
        if (!l || l.email !== null) return { count: 0 };
        Object.assign(l, data);
        return { count: 1 };
      }),
    },
  };
  const db = {
    discSubmission: { findUnique: vi.fn(async ({ where }: { where: { id: string } }) => (bai.get(where.id) as Bai | undefined) ?? null) },
    $transaction: vi.fn(async (f: (t: typeof tx) => Promise<unknown>) => f(tx)),
  };
  return { leads, bai, kiem, dongBo, tx, db };
});

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: kho.db }));
vi.mock("@/lib/audit/log", () => ({ logLeadAudit: kho.kiem }));
vi.mock("@/lib/students/dong-bo-lead", () => ({ CHON_PH_LEAD: { email: true } }));
vi.mock("@/lib/students/dong-bo-lead-db", () => ({ dongBoTuLead: kho.dongBo }));
vi.mock("./crm", () => ({ maLoiAnToan: () => "MA_LOI" }));

import { gatEmailDaXacMinhChoLead } from "./crm-email";

const NOW = new Date("2026-12-02T04:00:00Z");
const EMAIL = "phu.huynh@example.com";
const datBai = (o: Partial<Bai> = {}) => kho.bai.set("b1", { claimStatus: "CLAIMED", emailVerifiedAt: NOW, emailTo: EMAIL, leadId: "l1", deletedAt: null, ...o });
const datLead = (o: Partial<Lead> = {}) => kho.leads.set("l1", { id: "l1", deletedAt: null, email: null, ...o });
const lead = () => kho.leads.get("l1") as Lead;

beforeEach(() => {
  kho.leads.clear();
  kho.bai.clear();
  kho.kiem.mockClear();
  kho.dongBo.mockClear();
  kho.db.$transaction.mockClear();
  kho.tx.lead.updateMany.mockClear();
  datBai();
  datLead();
});

describe("[DISC-CRME-01] CHỈ khi bài đã được NHẬN (CLAIMED) ∧ đã xác minh ∧ có emailTo ∧ có lead", () => {
  it("CLAIMED + đã xác minh ⇒ điền Lead.email, có kiểm toán + dội sang học viên trong cùng giao dịch", async () => {
    expect(await gatEmailDaXacMinhChoLead("b1")).toBe("DA_GAT");
    expect(lead().email).toBe(EMAIL);
    expect(kho.kiem).toHaveBeenCalledTimes(1);
    expect((kho.kiem.mock.calls[0]![0] as { tx: unknown }).tx).toBe(kho.tx);
    expect(kho.dongBo).toHaveBeenCalledTimes(1);
  });
  it.each([
    ["PENDING_CLAIM (chưa nhận — đúng trạng thái của bài vừa MỞ LIÊN KẾT hồ sơ)", { claimStatus: "PENDING_CLAIM" }],
    ["EXPIRED", { claimStatus: "EXPIRED" }],
    ["REVOKED", { claimStatus: "REVOKED" }],
    ["CLAIMED nhưng CHƯA xác minh email", { emailVerifiedAt: null }],
    ["CLAIMED, đã xác minh nhưng không có emailTo", { emailTo: null }],
    ["CLAIMED, đã xác minh nhưng bài không nối lead", { leadId: null }],
    ["bài đã xoá", { deletedAt: NOW }],
  ] as const)("%s ⇒ KHONG_DOI, KHÔNG mở giao dịch, Lead.email vẫn trống", async (_n, ghi) => {
    datBai(ghi as Partial<Bai>);
    expect(await gatEmailDaXacMinhChoLead("b1")).toBe("KHONG_DOI");
    expect(kho.db.$transaction).not.toHaveBeenCalled();
    expect(lead().email).toBeNull();
  });
  it("bài không tồn tại ⇒ KHONG_DOI", async () => {
    expect(await gatEmailDaXacMinhChoLead("khong-co")).toBe("KHONG_DOI");
  });
});

describe("[DISC-CRME-02] chỉ ĐIỀN CHỖ TRỐNG, không ghi đè (CRM-03)", () => {
  it("Lead đã có email ⇒ KHONG_DOI, không kiểm toán, không dội học viên, email cũ nguyên vẹn", async () => {
    datLead({ email: "co-san@example.com" });
    expect(await gatEmailDaXacMinhChoLead("b1")).toBe("KHONG_DOI");
    expect(lead().email).toBe("co-san@example.com");
    expect(kho.kiem).not.toHaveBeenCalled();
    expect(kho.dongBo).not.toHaveBeenCalled();
  });
  it("điều kiện «email trống» nằm TRONG phép ghi", async () => {
    await gatEmailDaXacMinhChoLead("b1");
    expect(kho.tx.lead.updateMany.mock.calls[0]![0].where).toMatchObject({ id: "l1", email: null });
  });
  it("lead đã xoá mềm ⇒ không ghi", async () => {
    datLead({ deletedAt: NOW });
    expect(await gatEmailDaXacMinhChoLead("b1")).toBe("KHONG_DOI");
  });
});

describe("[DISC-CRME-03] ai được gọi hàm này: CHỈ xác minh email cũ và sau-khi-nhận; KHÔNG đường «mở liên kết hồ sơ»", () => {
  const duyet = (d: string): string[] => {
    const kq: string[] = [];
    for (const ten of readdirSync(d)) {
      if (ten === "node_modules" || ten.startsWith(".")) continue;
      const p = join(d, ten);
      if (statSync(p).isDirectory()) kq.push(...duyet(p));
      else if (/\.(ts|tsx)$/.test(ten) && !/\.test\./.test(ten)) kq.push(p);
    }
    return kq;
  };
  it("nơi gọi `gatEmailDaXacMinhChoLead(` trong mã sản phẩm chỉ là email-prisma.ts (xác minh cũ) và nhan-prisma.ts (sau OTP + mã nhận)", () => {
    const goc = process.cwd();
    const goi = ["lib", "app", "components"]
      .flatMap((t) => duyet(join(goc, t)))
      .filter((f) => /gatEmailDaXacMinhChoLead\(/.test(readFileSync(f, "utf8")) && !/crm-email\.ts$/.test(f))
      .map((f) => f.slice(goc.length + 1).replace(/\\/g, "/"))
      .sort();
    expect(goi).toEqual(["lib/disc/email-prisma.ts", "lib/disc/nhan-prisma.ts"]);
  });
  it("nhan-prisma gọi nó TRONG `sauKhiNhan` (sau khi bài đã được nhận), không ở đường khác", () => {
    const t = readFileSync("lib/disc/nhan-prisma.ts", "utf8").replace(/\r/g, "");
    const i = t.indexOf("gatEmailDaXacMinhChoLead(p.submissionId)");
    expect(i).toBeGreaterThan(-1);
    expect(t.lastIndexOf("sauKhiNhan:", i)).toBeGreaterThan(-1);
    expect(t.slice(t.lastIndexOf("sauKhiNhan:", i), i)).not.toContain("}\n    },"); // cùng một thân hàm
  });
  it("các tệp của luồng mở liên kết hồ sơ KHÔNG nhắc hàm này", () => {
    for (const f of ["lib/disc/email-ho-so.ts", "lib/disc/email-ho-so-prisma.ts", "lib/disc/email-ho-so-api.ts", "lib/disc/tai-bao-cao-ho-so.ts", "app/api/disc/xem/route.ts", "app/api/disc/gui-ho-so/route.ts", "app/(public)/disc/xem/ho-so-tu-lien-ket.tsx"]) {
      expect(readFileSync(f, "utf8"), f).not.toMatch(/gatEmailDaXacMinhChoLead|crm-email/);
    }
  });
});

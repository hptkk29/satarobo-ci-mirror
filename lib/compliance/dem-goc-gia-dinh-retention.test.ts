// @vitest-environment node
/** [GGD-HAN] Hai bộ đếm «Góc gia đình» giữ 12 tháng — chạy không cần Postgres trên bảng giả có THẬT SỰ lọc `where`. Bản Postgres: `tests/disc-db/goc-gia-dinh-han-giu.test.ts`. */
import { beforeEach, describe, expect, it, vi } from "vitest";

type Dong = { id: string; ngay: Date };
const k = vi.hoisted(() => ({ pheu: [] as { id: string; ngay: Date }[], qua: [] as { id: string; ngay: Date }[], webhook: vi.fn(), hong: false }));
vi.mock("@/lib/db", () => {
  const bang = (ten: "pheu" | "qua", cot: string) => ({
    findMany: async (a: { where: Record<string, { lt: Date }>; take: number }) => {
      if (k.hong) throw new Error("db");
      expect(Object.keys(a.where)).toEqual([cot]);
      return k[ten].filter((d) => d.ngay < a.where[cot]!.lt).slice(0, a.take).map(({ id }) => ({ id }));
    },
    deleteMany: async (a: { where: { id: { in: string[] } } }) => {
      const xoa = new Set(a.where.id.in);
      const truoc = k[ten].length;
      k[ten] = k[ten].filter((d) => !xoa.has(d.id));
      return { count: truoc - k[ten].length };
    },
  });
  const rong = { findMany: async () => (k.webhook(), []), deleteMany: async () => ({ count: 0 }) };
  return { db: { familyFunnelEvent: bang("pheu", "day"), familyGiftUsage: bang("qua", "firstDay"), webhookDelivery: rong, domainEvent: rong } };
});
vi.mock("@/lib/cron/auth", () => ({ verifyCronAuth: () => true }));

import { GET } from "@/app/api/cron/webhook-retention/route";
import { donDemGocGiaDinh, mocGiuDem } from "./dem-goc-gia-dinh-retention";

const d = (ngay: string): Dong => ({ id: ngay, ngay: new Date(`${ngay}T00:00:00Z`) });
/** 01:00 ngày 27/12/2027 giờ VN = 18:00 UTC ngày 26. */
const LUC = new Date("2027-12-26T18:00:00Z");
const con = (ds: Dong[]) => ds.map((x) => x.id);

beforeEach(() => {
  k.pheu = ["2026-01-01", "2026-12-26", "2026-12-27", "2027-12-27"].map(d);
  k.qua = ["2026-12-26", "2026-12-27", "2027-06-01"].map(d);
  k.hong = false;
  k.webhook.mockClear();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("[GGD-HAN]", () => {
  it("[HAN-01] mốc = cùng ngày năm trước theo lịch VN, kể cả 29/02", () => {
    expect(mocGiuDem(LUC).toISOString()).toBe("2026-12-27T00:00:00.000Z");
    expect(mocGiuDem(new Date("2028-02-29T05:00:00Z")).toISOString()).toBe("2027-03-01T00:00:00.000Z");
  });

  it("[HAN-02] chỉ xoá dòng cũ hơn mốc; đúng ngày mốc và mới hơn thì GIỮ; chạy lại không xoá thêm", async () => {
    expect(await donDemGocGiaDinh(LUC)).toEqual({ moc: "2026-12-27", familyFunnelEvent: 2, familyGiftUsage: 1, daChamTran: false });
    expect([con(k.pheu), con(k.qua)]).toEqual([["2026-12-27", "2027-12-27"], ["2026-12-27", "2027-06-01"]]);
    expect(await donDemGocGiaDinh(LUC)).toMatchObject({ familyFunnelEvent: 0, familyGiftUsage: 0 });
  });

  it("[HAN-03] nhiều hơn một lô vẫn xoá hết", async () => {
    k.pheu = Array.from({ length: 5_001 }, (_, i) => ({ ...d("2026-01-01"), id: `x${i}` }));
    expect((await donDemGocGiaDinh(LUC)).familyFunnelEvent).toBe(5_001);
    expect(k.pheu).toHaveLength(0);
  });

  it("[HAN-04] cron `webhook-retention` có gọi việc này; việc này hỏng thì phần webhook vẫn chạy và cả lượt báo 500", async () => {
    const tot = await GET(new Request("http://x") as never);
    expect(await tot.json()).toMatchObject({ ok: true, data: { webhookDelivery: 0, domainEvent: 0, demGocGiaDinh: { daChamTran: false } } });
    k.hong = true;
    k.webhook.mockClear();
    const im = vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await GET(new Request("http://x") as never)).status).toBe(500);
    expect(k.webhook).toHaveBeenCalledTimes(2);
    im.mockRestore();
  });
});

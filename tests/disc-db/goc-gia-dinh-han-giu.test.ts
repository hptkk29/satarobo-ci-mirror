// @vitest-environment node
/** [GGD-HAN-DB] Hạn giữ 12 tháng trên Postgres thật: cột DATE so đúng biên, dòng còn hạn không mất. */
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "../../lib/db";
import { donDemGocGiaDinh } from "../../lib/compliance/dem-goc-gia-dinh-retention";
import { RUN, assertCiTest } from "./_fx";

const describeDb = RUN ? describe : describe.skip;
const LUC = new Date("2027-12-26T18:00:00Z"); // 01:00 ngày 27/12/2027 giờ VN
const NGAY = ["2026-12-26", "2026-12-27", "2027-12-27"];
const xoa = async () => {
  await db.familyFunnelEvent.deleteMany({});
  await db.familyGiftUsage.deleteMany({});
};

describeDb("[GGD-HAN-DB]", () => {
  beforeEach(async () => {
    await assertCiTest();
    await xoa();
  });
  afterAll(xoa);

  it("xoá đúng dòng trước mốc ở cả hai bảng", async () => {
    const ngay = NGAY.map((n) => ({ id: n, d: new Date(`${n}T00:00:00Z`) }));
    await db.familyFunnelEvent.createMany({ data: ngay.map(({ id, d }) => ({ id, deviceKey: "han", persistent: true, feature: "disc", event: "result_view", day: d })) });
    await db.familyGiftUsage.createMany({ data: ngay.map(({ id, d }) => ({ id, deviceKey: id, giftSet: "disc", giftId: "a", level: 1, firstDay: d, lastDay: new Date("2027-12-27T00:00:00Z") })) });
    expect(await donDemGocGiaDinh(LUC)).toEqual({ moc: "2026-12-27", familyFunnelEvent: 1, familyGiftUsage: 1, daChamTran: false });
    const con = { select: { id: true }, orderBy: { id: "asc" } } as const;
    expect((await db.familyFunnelEvent.findMany(con)).map((x) => x.id)).toEqual(NGAY.slice(1));
    expect((await db.familyGiftUsage.findMany(con)).map((x) => x.id)).toEqual(NGAY.slice(1));
  });
});

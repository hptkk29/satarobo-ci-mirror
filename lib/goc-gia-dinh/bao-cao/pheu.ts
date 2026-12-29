/**
 * Đọc báo cáo phễu. TOÀN HỆ, đọc `db` trần CỐ Ý: `FamilyFunnelEvent` ẩn danh, không có lead hay cơ sở nào để lọc.
 * Nơi gọi gác bằng `affiliates:view` (bảng có tên đối tác aff). Phép tính ở `./pheu-tinh.ts`.
 */
import "server-only";
import { db } from "@/lib/db";
import { parseVnYmd, vnDateOnly } from "@/lib/time/vn";
import { MOC_TAI_KHOAN, SU_KIEN_CUA_PHEU, tinhPheu, tinhTaiKhoan, type BaoCaoPheuTinh, type DongPheu, type MocTaiKhoan } from "./pheu-tinh";

export type BaoCaoPheu = BaoCaoPheuTinh & {
  /** Ngày đầu tiên có số (YYYY-MM-DD, không theo bộ lọc); null = bảng còn rỗng. */
  ngayDau: string | null;
  taiKhoan: MocTaiKhoan[];
  tenDoiTac: Record<string, { ten: string; ma: string }>;
};

const ymd = (d: Date | null) => d?.toISOString().slice(0, 10) ?? null;

export async function docBaoCaoPheu(khoang: { tu?: string; den?: string }): Promise<BaoCaoPheu> {
  const tu = khoang.tu ? parseVnYmd(khoang.tu) : null;
  const den = khoang.den ? parseVnYmd(khoang.den) : null;
  const [tho, dau, dauMoc] = await Promise.all([
    // ponytail: DB gom sẵn theo máy × mốc, phần giao tập hợp tính trong bộ nhớ; vượt vài trăm nghìn dòng thì chuyển nốt sang SQL.
    db.familyFunnelEvent.groupBy({
      by: ["deviceKey", "feature", "event", "persistent", "assetId", "campaign"],
      where: {
        event: { in: [...SU_KIEN_CUA_PHEU] },
        ...(tu || den ? { day: { ...(tu ? { gte: vnDateOnly(tu) } : {}), ...(den ? { lte: vnDateOnly(den) } : {}) } } : {}),
      },
      _min: { day: true },
      orderBy: { _min: { day: "asc" } },
    }),
    db.familyFunnelEvent.aggregate({ _min: { day: true } }),
    db.familyFunnelEvent.groupBy({ by: ["event"], where: { event: { in: [...MOC_TAI_KHOAN] }, persistent: true }, _min: { day: true } }),
  ]);
  const assetIds = [...new Set(tho.flatMap((d) => d.assetId ?? []))];
  const taiSan = assetIds.length
    ? await db.affiliateTrackingAsset.findMany({ where: { id: { in: assetIds } }, select: { id: true, partyId: true, party: { select: { name: true, code: true } } } })
    : [];
  const doiTacCuaLink = new Map(taiSan.map((a) => [a.id, a.partyId]));
  const dong: DongPheu[] = tho.map((d) => ({ deviceKey: d.deviceKey, feature: d.feature, event: d.event, persistent: d.persistent, campaign: d.campaign, partyId: d.assetId ? (doiTacCuaLink.get(d.assetId) ?? null) : null }));
  return {
    ...tinhPheu(dong),
    ngayDau: ymd(dau._min.day),
    taiKhoan: tinhTaiKhoan(dong, { ngayDau: Object.fromEntries(dauMoc.flatMap((m) => (m._min.day ? [[m.event, ymd(m._min.day)!]] : []))), den: den ? ymd(vnDateOnly(den)) : null }),
    tenDoiTac: Object.fromEntries(taiSan.map((a) => [a.partyId, { ten: a.party.name, ma: a.party.code }])),
  };
}

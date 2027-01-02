/**
 * Đọc báo cáo «Mức dùng bộ quà». TOÀN HỆ, đọc `db` trần CỐ Ý: bảng `FamilyGiftUsage` ẩn danh, không có lead hay cơ sở nào để lọc.
 * Nơi gọi gác bằng `affiliates:view` (bảng có tên đối tác aff). Phép tính ở `./dung-qua-tinh.ts`.
 */
import "server-only";
import { db } from "@/lib/db";
import { parseVnYmd, vnDateOnly } from "@/lib/time/vn";
import { NGUON_QUA } from "../hop-dong";
import { boQuaBayChoNguoiDaNhan } from "../cau-hinh";
import { tinhDungQua, type MonCuaBo, type SoBoQua } from "./dung-qua-tinh";

export type BaoCaoDungQua = (Omit<SoBoQua, "doiTac"> & { doiTac: (SoBoQua["doiTac"][number] & { ten: string; ma: string })[] })[];

/** Khoảng ngày theo NGÀY MỞ LẦN ĐẦU của từng món (cột DATE, ngày VN). */
export async function docBaoCaoDungQua(khoang: { tu?: string; den?: string }): Promise<BaoCaoDungQua> {
  const tu = khoang.tu ? parseVnYmd(khoang.tu) : null;
  const den = khoang.den ? parseVnYmd(khoang.den) : null;
  const [tho, ...bo] = await Promise.all([
    // ponytail: gom trong bộ nhớ (tối đa 15 dòng/máy, như báo cáo aff kế bên); vượt vài trăm nghìn dòng thì chuyển phép gom sang SQL.
    db.familyGiftUsage.findMany({
      where: tu || den ? { firstDay: { ...(tu ? { gte: vnDateOnly(tu) } : {}), ...(den ? { lte: vnDateOnly(den) } : {}) } } : {},
      select: { deviceKey: true, giftSet: true, giftId: true, level: true, opens: true, assetId: true },
    }),
    ...NGUON_QUA.map((n) => boQuaBayChoNguoiDaNhan(n)),
  ]);
  // Bảng này không có cột đồng ý. Mã tạm của bản trước 31/12/2026 dùng CHUNG khoá với phễu, nơi có cột đó ⇒ bỏ đúng những khoá ấy.
  const tam = tho.length ? await db.familyFunnelEvent.findMany({ where: { persistent: false }, select: { deviceKey: true }, distinct: ["deviceKey"] }) : [];
  const khoaTam = new Set(tam.map((x) => x.deviceKey));
  const dong = tho.filter((d) => !khoaTam.has(d.deviceKey));
  const monCuaBo = Object.fromEntries(NGUON_QUA.map((n, i) => [n, (bo[i]?.mon ?? []).map((m) => ({ id: m.id, ten: m.ten }))])) as unknown as MonCuaBo;

  const assetIds = [...new Set(dong.flatMap((d) => d.assetId ?? []))];
  const taiSan = assetIds.length
    ? await db.affiliateTrackingAsset.findMany({ where: { id: { in: assetIds } }, select: { id: true, partyId: true, party: { select: { name: true, code: true } } } })
    : [];
  const doiTacCuaLink = new Map(taiSan.map((a) => [a.id, a.partyId]));
  const danhTinh = new Map(taiSan.map((a) => [a.partyId, { ten: a.party.name, ma: a.party.code }]));

  return tinhDungQua(
    dong.map(({ assetId, ...d }) => ({ ...d, partyId: assetId ? (doiTacCuaLink.get(assetId) ?? null) : null })),
    monCuaBo,
  ).map((b) => ({ ...b, doiTac: b.doiTac.map((d) => ({ ...d, ...danhTinh.get(d.partyId)! })) }));
}

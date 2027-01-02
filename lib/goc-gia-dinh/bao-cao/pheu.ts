/**
 * Đọc báo cáo phễu. TOÀN HỆ, đọc `db` trần CỐ Ý: `FamilyFunnelEvent` ẩn danh, không có lead hay cơ sở nào để lọc; số tài khoản theo quà chỉ là số đếm.
 * Nơi gọi gác bằng `affiliates:view` (bảng có tên đối tác aff). Phép tính ở `./pheu-tinh.ts`.
 */
import "server-only";
import { db } from "@/lib/db";
import { parseVnYmd, vnDateOnly } from "@/lib/time/vn";
import { phoneVariants } from "@/lib/phone";
import { QUA_VAO_CONG, tinhKhachTheoNguon, tinhNhanNhieuBo, tinhTaiKhoanQua, type DongQuyen, type SoKhachTheoNguon, type SoTaiKhoanQua, type TyLeTk } from "./qua-tai-khoan-tinh";
import { MOC_TAI_KHOAN, SU_KIEN_CUA_PHEU, tinhPheu, tinhTaiKhoan, type BaoCaoPheuTinh, type DongPheu, type MocTaiKhoan } from "./pheu-tinh";

export type BaoCaoPheu = BaoCaoPheuTinh & {
  /** Ngày đầu tiên có số (YYYY-MM-DD, không theo bộ lọc); null = bảng còn rỗng. */
  ngayDau: string | null;
  taiKhoan: MocTaiKhoan[];
  quaTaiKhoan: SoTaiKhoanQua[];
  khachTheoNguon: SoKhachTheoNguon[];
  nhanHaiBo: TyLeTk;
  nhanDuBaBo: TyLeTk;
  tenDoiTac: Record<string, { ten: string; ma: string }>;
};

/** Chỉ trả về SỐ ĐẾM. SĐT, email dùng để dò hồ sơ khách đã có, không rời khỏi hàm. Không đọc sổ sức khỏe của gia đình. */
async function docTaiKhoanQua(tu: Date | null, den: Date | null): Promise<Pick<BaoCaoPheu, "quaTaiKhoan" | "khachTheoNguon" | "nhanHaiBo" | "nhanDuBaBo">> {
  const trong = (luc: Date) => {
    const n = vnDateOnly(luc).getTime();
    return (!tu || n >= vnDateOnly(tu).getTime()) && (!den || n <= vnDateOnly(den).getTime());
  };
  const co = await db.familyGiftEntitlement.findMany({ where: { giftSet: { in: [...QUA_VAO_CONG] }, source: "ACCOUNT" }, select: { userId: true, claimedAt: true } });
  const ids = [...new Set(co.filter((x) => trong(x.claimedAt)).map((x) => x.userId))];
  const tra = (ds: readonly DongQuyen[]) => ({ quaTaiKhoan: tinhTaiKhoanQua(ds, trong, new Date()), khachTheoNguon: tinhKhachTheoNguon(ds, trong), ...tinhNhanNhieuBo(ds, trong) });
  if (!ids.length) return tra([]);
  const [quyen, nguoi, sach] = await Promise.all([
    db.familyGiftEntitlement.findMany({ where: { userId: { in: ids } }, select: { userId: true, giftSet: true, source: true, claimedAt: true } }),
    db.user.findMany({ where: { id: { in: ids } }, select: { id: true, createdAt: true, phone: true, contactPhone: true, email: true, emailVerified: true, _count: { select: { children: { where: { deletedAt: null } } } } } }),
    db.familyLibraryItem.groupBy({ by: ["userId"], where: { userId: { in: ids } }, _max: { lastOpenedAt: true } }),
  ]);
  const bien = new Map(nguoi.map((u) => [u.id, [u.phone, u.contactPhone].flatMap((p) => (p ? phoneVariants(p) : []))]));
  const thu = nguoi.flatMap((u) => (u.email ? [u.email.trim().toLowerCase()] : []));
  const [theoSdt, theoEmail] = await Promise.all([
    db.lead.findMany({ where: { phone: { in: [...bien.values()].flat() }, deletedAt: null }, select: { phone: true, createdAt: true } }),
    db.lead.findMany({ where: { email: { in: thu, mode: "insensitive" }, deletedAt: null }, select: { email: true, createdAt: true } }),
  ]);
  const coLead = new Set(theoSdt.map((l) => l.phone));
  /** Khoá (SĐT hoặc email) → lúc có hồ sơ khách sớm nhất. */
  const leadTu = new Map<string, Date>();
  for (const [k, luc] of [...theoSdt.map((l) => [l.phone, l.createdAt] as const), ...theoEmail.map((l) => [(l.email ?? "").trim().toLowerCase(), l.createdAt] as const)]) {
    const cu = leadTu.get(k);
    if (!cu || luc < cu) leadTu.set(k, luc);
  }
  const ho = new Map(nguoi.map((u) => [u.id, u]));
  const mo = new Map(sach.map((x) => [x.userId, x._max.lastOpenedAt]));
  return tra(
    quyen.map((q) => {
      const u = ho.get(q.userId);
      const khoa = [...(bien.get(q.userId) ?? []), ...(u?.email ? [u.email.trim().toLowerCase()] : [])];
      return {
      userId: q.userId,
      // Bộ gắn từ phiếu SĐT cũ vẫn tính là «bộ đến trước», nhưng không phải lượt vào bằng trang giới thiệu.
      qua: q.source === "ACCOUNT" ? q.giftSet : "the-cu",
      luc: q.claimedAt,
      taoLuc: u?.createdAt ?? q.claimedAt,
      emailXacMinh: !!u?.emailVerified,
      coSdt: !!(u?.phone || u?.contactPhone),
      coHocVien: (u?._count.children ?? 0) > 0,
      coLeadTruoc: khoa.some((k) => (leadTu.get(k)?.getTime() ?? Infinity) < q.claimedAt.getTime()),
      coLead: (bien.get(q.userId) ?? []).some((p) => coLead.has(p)),
      moSachLuc: mo.get(q.userId) ?? null,
      };
    }),
  );
}

const ymd = (d: Date | null) => d?.toISOString().slice(0, 10) ?? null;

export async function docBaoCaoPheu(khoang: { tu?: string; den?: string }): Promise<BaoCaoPheu> {
  const tu = khoang.tu ? parseVnYmd(khoang.tu) : null;
  const den = khoang.den ? parseVnYmd(khoang.den) : null;
  const [tho, dau, dauMoc, taiKhoanQua] = await Promise.all([
    // ponytail: DB gom sẵn theo máy × mốc, phần giao tập hợp tính trong bộ nhớ; vượt vài trăm nghìn dòng thì chuyển nốt sang SQL.
    db.familyFunnelEvent.groupBy({
      by: ["deviceKey", "feature", "event", "assetId", "campaign"],
      // Dòng mã tạm của bản trước 31/12/2026 (`persistent` false) còn trong bảng nhưng không được tính.
      where: {
        persistent: true,
        event: { in: [...SU_KIEN_CUA_PHEU] },
        ...(tu || den ? { day: { ...(tu ? { gte: vnDateOnly(tu) } : {}), ...(den ? { lte: vnDateOnly(den) } : {}) } } : {}),
      },
      _min: { day: true },
      orderBy: { _min: { day: "asc" } },
    }),
    db.familyFunnelEvent.aggregate({ where: { persistent: true }, _min: { day: true } }),
    db.familyFunnelEvent.groupBy({ by: ["event"], where: { event: { in: [...MOC_TAI_KHOAN] }, persistent: true }, _min: { day: true } }),
    docTaiKhoanQua(tu, den),
  ]);
  const assetIds = [...new Set(tho.flatMap((d) => d.assetId ?? []))];
  const taiSan = assetIds.length
    ? await db.affiliateTrackingAsset.findMany({ where: { id: { in: assetIds } }, select: { id: true, partyId: true, party: { select: { name: true, code: true } } } })
    : [];
  const doiTacCuaLink = new Map(taiSan.map((a) => [a.id, a.partyId]));
  const dong: DongPheu[] = tho.map((d) => ({ deviceKey: d.deviceKey, feature: d.feature, event: d.event, campaign: d.campaign, partyId: d.assetId ? (doiTacCuaLink.get(d.assetId) ?? null) : null }));
  return {
    ...tinhPheu(dong),
    ngayDau: ymd(dau._min.day),
    ...taiKhoanQua,
    taiKhoan: tinhTaiKhoan(dong, { ngayDau: Object.fromEntries(dauMoc.flatMap((m) => (m._min.day ? [[m.event, ymd(m._min.day)!]] : []))), den: den ? ymd(vnDateOnly(den)) : null }),
    tenDoiTac: Object.fromEntries(taiSan.map((a) => [a.partyId, { ten: a.party.name, ma: a.party.code }])),
  };
}

/**
 * Đọc báo cáo «link giới thiệu (aff) theo trang Góc gia đình» (Owner 23/12/2026). Phép tính thuần ở `./aff-tinh.ts`.
 *
 * ── Phạm vi — HAI tầng, theo quyết định của Owner 23/12/2026 («số tổng + lead cơ sở mình») ─────────────────────────
 *  · SỐ ĐẾM (lượt bấm, lead điền SĐT, nhận quà, đồng ý tư vấn, học thử, ghi danh — theo trang × đối tác): TOÀN HỆ, đọc bằng `db` trần, CỐ Ý.
 *    Lead Tủ sách / Sức khoẻ chỉ xin quà (không tích đồng ý tư vấn) KHÔNG BAO GIỜ được chia cơ sở (`lib/cong-thong-tin/tao-lead.ts`: tạo với `centerId: null`,
 *    chỉ chia khi vào tuyển sinh); lead DISC chỉ có cơ sở khi khách tự chọn «cơ sở gần nhà» (`lib/disc/crm-that.ts`) ⇒ qua `scopedDb` thì Quản lý cơ sở thấy
 *    bảng gần như rỗng. Bù lại, câu này CHỈ ĐẾM: `select` không có id lead, tên, SĐT, email, địa chỉ,
 *    ghi chú, dữ liệu của bé. Đối tác = tên + mã (không SĐT/email đối tác) — như `lib/affiliate/doc-bao-cao.ts`.
 *  · DANH SÁCH TỪNG LEAD: qua `scopedDb(actor)` — chỉ lead trong tầm nhìn cơ sở của người xem. Tên phụ huynh chỉ đọc khi `xemTen` (quyền `leads:view-pii`).
 *
 * Referral «còn hiệu lực» = VALID / MANUAL_REVIEW / DISPUTED (không tính hai trạng thái REJECTED*). Lấy referral MỚI NHẤT của lead.
 */
import "server-only";
import type { AffiliateReferralStatus, Prisma } from "@prisma/client";
import type { Actor } from "@/lib/auth/actor";
import { db } from "@/lib/db";
import { getModelVisibleCenterIds, type scopedDb } from "@/lib/db-scope";
import { locNgayNhanLead } from "@/lib/lead/khoang-ngay-tao";
import { parseVnYmd, vnEndOfDay } from "@/lib/time/vn";
import { NGUON_QUA, type NguonQua } from "../hop-dong";
import { DUONG_TRANG_QUA, TOI_DA_DONG_LEAD, tinhBaoCaoAff, trangCuaLead, type SoTrang } from "./aff-tinh";
import { CHON_DAU_VET_TRIAL, docGiaiDoan, docNguonDaCap, laTrialLead } from "./lead";

export const TRANG_THAI_REFERRAL_TINH: readonly AffiliateReferralStatus[] = ["VALID", "MANUAL_REVIEW", "DISPUTED"];

const CHON_REFERRAL = {
  affiliateReferrals: {
    where: { status: { in: [...TRANG_THAI_REFERRAL_TINH] } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 1,
    select: { partyId: true },
  },
} satisfies Prisma.LeadSelect;

/** `select` của câu ĐẾM toàn hệ — KHÔNG id, tên, SĐT, email, địa chỉ, ghi chú (lưới `[GGD-AFF-W1]` ghim). */
export const CHON_DEM_TOAN_HE = {
  landingPage: true,
  familyGifts: true,
  familyConsentStage: true,
  convertedAt: true,
  ...CHON_DAU_VET_TRIAL,
  ...CHON_REFERRAL,
} satisfies Prisma.LeadSelect;

export type DongLeadCoSo = {
  id: string;
  /** null = người xem không có quyền xem thông tin cá nhân. */
  ten: string | null;
  ngay: Date;
  /** Trang Góc gia đình của lead (trang tạo lead ∪ bộ quà đã nhận). */
  trang: NguonQua[];
  /** Bộ quà đã nhận (lưu bài DISC / tải ebook không cấp bộ quà). */
  boQua: NguonQua[];
  doiTac: { ten: string; ma: string } | null;
  tuVan: boolean;
  hocThu: boolean;
  ghiDanh: boolean;
};

export type BaoCaoAffGocGiaDinh = {
  trang: (Omit<SoTrang, "doiTac"> & { doiTac: (SoTrang["doiTac"][number] & { ten: string; ma: string })[] })[];
  lead: { dong: DongLeadCoSo[]; biCat: boolean; phamVi: "TAT_CA" | "GIOI_HAN" };
};

/** Lead «điền SĐT ở Góc gia đình»: trang tạo lead là một trong ba trang quà, HOẶC đã nhận một bộ quà (lead cũ nhận thêm quà giữ `landingPage` cũ). */
function whereLead(khoang: { tu?: string; den?: string }): Prisma.LeadWhereInput {
  const locNgay = locNgayNhanLead(khoang.tu, khoang.den);
  const trang: Prisma.LeadWhereInput = { OR: [{ familyGifts: { hasSome: [...NGUON_QUA] } }, { landingPage: { in: NGUON_QUA.map((n) => DUONG_TRANG_QUA[n]) } }] };
  return { deletedAt: null, AND: [trang, ...(locNgay ? [locNgay] : [])] };
}

/** Khung giờ lượt bấm: CÙNG ngày VN với bộ lọc «Ngày nhận lead». Không chọn ngày ⇒ mọi thời điểm (như báo cáo chuyển đổi). */
function khungBam(khoang: { tu?: string; den?: string }): Prisma.DateTimeFilter | undefined {
  const tu = khoang.tu ? parseVnYmd(khoang.tu) : null;
  const den = khoang.den ? parseVnYmd(khoang.den) : null;
  if (!tu && !den) return undefined;
  return { ...(tu ? { gte: tu } : {}), ...(den ? { lte: vnEndOfDay(den) } : {}) };
}

export async function docBaoCaoAff(p: {
  actor: Actor;
  sdb: Pick<ReturnType<typeof scopedDb>, "lead">;
  khoang: { tu?: string; den?: string };
  /** BẮT BUỘC (luật 7): quyền `leads:view-pii` của người xem. */
  xemTen: boolean;
}): Promise<BaoCaoAffGocGiaDinh> {
  const where = whereLead(p.khoang);
  const duong = NGUON_QUA.flatMap((n) => [DUONG_TRANG_QUA[n], `${DUONG_TRANG_QUA[n]}/`]);

  const taiSan = await db.affiliateTrackingAsset.findMany({ where: { landingPath: { in: duong } }, select: { id: true, landingPath: true, partyId: true } });
  const khung = khungBam(p.khoang);
  const [luotBam, leadToanHe, leadCoSo] = await Promise.all([
    taiSan.length > 0
      ? db.referralClick.groupBy({
          by: ["assetId", "outcome"],
          where: { assetId: { in: taiSan.map((a) => a.id) }, ...(khung ? { occurredAt: khung } : {}) },
          _count: { _all: true },
          orderBy: [{ assetId: "asc" }, { outcome: "asc" }],
        })
      : Promise.resolve([]),
    // CỐ Ý không scope — xem đầu tệp. Chỉ đếm.
    db.lead.findMany({ where, select: CHON_DEM_TOAN_HE }),
    p.sdb.lead.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: TOI_DA_DONG_LEAD + 1,
      select: {
        id: true,
        parentName: p.xemTen,
        createdAt: true,
        lastInboundAt: true,
        landingPage: true,
        familyGifts: true,
        familyConsentStage: true,
        convertedAt: true,
        ...CHON_DAU_VET_TRIAL,
        ...CHON_REFERRAL,
      },
    }),
  ]);

  const soTrang = tinhBaoCaoAff({
    taiSan,
    luotBam: luotBam.map((x) => ({ assetId: x.assetId, outcome: x.outcome, n: x._count._all })),
    lead: leadToanHe.map((l) => ({
      landingPage: l.landingPage,
      familyGifts: l.familyGifts,
      familyConsentStage: l.familyConsentStage,
      convertedAt: l.convertedAt,
      hocThu: laTrialLead(l),
      partyId: l.affiliateReferrals[0]?.partyId ?? null,
    })),
  });

  const ids = new Set<string>([...soTrang.flatMap((t) => t.doiTac.map((d) => d.partyId)), ...leadCoSo.flatMap((l) => l.affiliateReferrals.map((r) => r.partyId))]);
  const dsDoiTac = ids.size > 0 ? await db.affiliate.findMany({ where: { id: { in: [...ids] } }, select: { id: true, name: true, code: true } }) : [];
  const danhTinh = new Map(dsDoiTac.map((d) => [d.id, { ten: d.name, ma: d.code }]));
  const tenCua = (id: string) => danhTinh.get(id) ?? { ten: "(đối tác đã xoá)", ma: "—" };

  const coSo = leadCoSo.slice(0, TOI_DA_DONG_LEAD);
  return {
    trang: soTrang.map((t) => ({ ...t, doiTac: t.doiTac.map((d) => ({ ...d, ...tenCua(d.partyId) })) })),
    lead: {
      dong: coSo.map((l) => {
        const partyId = l.affiliateReferrals[0]?.partyId ?? null;
        return {
          id: l.id,
          ten: p.xemTen ? ((l as { parentName?: string | null }).parentName ?? null) : null,
          ngay: l.lastInboundAt && l.lastInboundAt > l.createdAt ? l.lastInboundAt : l.createdAt,
          trang: trangCuaLead(l),
          boQua: docNguonDaCap(l.familyGifts),
          doiTac: partyId ? tenCua(partyId) : null,
          tuVan: docGiaiDoan(l.familyConsentStage) === "TU_VAN",
          hocThu: laTrialLead(l),
          ghiDanh: l.convertedAt !== null,
        };
      }),
      biCat: leadCoSo.length > TOI_DA_DONG_LEAD,
      phamVi: getModelVisibleCenterIds("Lead", p.actor) === "ALL" ? "TAT_CA" : "GIOI_HAN",
    },
  };
}

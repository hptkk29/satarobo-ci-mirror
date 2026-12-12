"use server";

/**
 * HERO TRANG CHỦ — cấu hình chữ / nút / thứ tự slide / alt / chú thích / điểm lấy nét (Owner 10/12 «Hoàn thiện Public Site V3» mục 2).
 * Nháp → xem trước (vé HMAC, cùng route `/api/pub-anh/xem-truoc` với ảnh) → xuất bản → khôi phục (lịch sử ≤ 10).
 * Chỉ ghi ba pageKey `pub-hero*`. TỆP ẢNH không đi qua đây: đổi ảnh của từng slide = ảnh theo vị trí D2 (`/site-content/anh-public`),
 * nên luật duyệt ảnh [PUB3-ANH-01] / ảnh nghi giữ nguyên một đường.
 * Cùng cổng với ảnh public: phiên sống → `site-content:edit`; giao dịch từ chối = `throw` trước phép ghi đầu; AuditLog `PubHero`.
 */
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireLiveSession } from "@/lib/auth/live-session";
import { resolveActor } from "@/lib/auth/actor";
import { assertPermission } from "@/lib/auth/check-permission";
import { scopedDb } from "@/lib/db-scope";
import { writeAudit } from "@/lib/audit/audit-log";
import { taoVe } from "@/lib/pub-anh/nhap-thuan";
import { getSigningSecret } from "@/lib/security/signing-key";
import {
  HERO_TRANG_CHU,
  PUB_HERO_LS_PAGE_KEY,
  PUB_HERO_NHAP_PAGE_KEY,
  PUB_HERO_PAGE_KEY,
  cauHinhHeroSchema,
  dayVaoLichSuHero,
  dongGoiBanHero,
  dongGoiLichSuHero,
  khoiPhucHero,
  loiCauHinh,
  phanTichBanHero,
  phanTichLichSuHero,
  type BanHero,
} from "@/lib/pub-anh/hero-thuan";

type KetQua = { ok: true } | { ok: false; error: string };

const DUONG_ADMIN = "/site-content/hero";
const khoiPhucSchema = z.strictObject({ chiSo: z.number().int().min(0).max(20) });
/** Xuất bản kèm bản nháp người bấm đang nhìn — người khác vừa sửa nháp ⇒ từ chối (không xuất bản thứ mình chưa xem). */
const xuatBanSchema = z.strictObject({ nhapDaXem: z.string().max(20_000) });

type Sdb = ReturnType<typeof scopedDb>;
type Tx = Parameters<Parameters<Sdb["$transaction"]>[0]>[0];
type Cong = { ok: true; uid: string; tv: number; ten: string; sdb: Sdb } | { ok: false; error: string };

/** Cổng (ngay đầu mọi action): phiên SỐNG so với DB (tài khoản vừa khoá không gọi thẳng được) → `site-content:edit`. */
async function cong(): Promise<Cong> {
  const session = await requireLiveSession();
  if (!session?.user) return { ok: false, error: "Chưa đăng nhập hoặc phiên đã hết hiệu lực — hãy đăng nhập lại" };
  try {
    await assertPermission("site-content:edit");
  } catch {
    return { ok: false, error: "Không có quyền" };
  }
  return { ok: true, uid: session.user.id, tv: session.user.tokenVersion, ten: session.user.name ?? session.user.email ?? "Người dùng", sdb: scopedDb(await resolveActor(session.user.id)) };
}

const khoa = (pageKey: string) => ({ pageKey_contentKey: { pageKey, contentKey: HERO_TRANG_CHU } });

function tomTat(b: BanHero | null): Record<string, unknown> | null {
  if (!b) return null;
  if (b.loai === "mac-dinh") return { cauHinh: "gốc" };
  const c = b.cauHinh;
  return { tieuDe: c.tieuDe.join(" "), slides: c.slides.map((s) => s.vt), dauDienThoai: c.dauDienThoai, cta: c.hanhDongChinh.href };
}

function audit(c: { uid: string; ten: string }, action: string, extra: { oldValues?: Record<string, unknown> | null; newValues?: Record<string, unknown> | null } = {}) {
  return writeAudit({
    actor: { id: c.uid, name: c.ten },
    module: "site-content",
    entityType: "PubHero",
    entityId: HERO_TRANG_CHU,
    action,
    oldValues: extra.oldValues ?? undefined,
    newValues: extra.newValues ?? undefined,
  }).catch(() => {});
}

async function ghiDong(tx: Tx, pageKey: string, v: string, uid: string) {
  await tx.sitePageContent.upsert({
    where: khoa(pageKey),
    update: { contentValue: v, updatedById: uid },
    create: { pageKey, contentKey: HERO_TRANG_CHU, contentValue: v, updatedById: uid },
  });
}

async function docChay(tx: Tx): Promise<BanHero> {
  const d = await tx.sitePageContent.findUnique({ where: khoa(PUB_HERO_PAGE_KEY), select: { contentValue: true } });
  const b = d ? phanTichBanHero(d.contentValue) : null;
  return b?.loai === "cau-hinh" ? b : { loai: "mac-dinh" };
}

/** Bản chạy `mac-dinh` = KHÔNG có dòng (trang dùng cấu hình gốc trong mã). */
async function ghiBanChay(tx: Tx, b: BanHero, uid: string) {
  if (b.loai === "mac-dinh") {
    await tx.sitePageContent.deleteMany({ where: { pageKey: PUB_HERO_PAGE_KEY, contentKey: HERO_TRANG_CHU } });
    return;
  }
  await ghiDong(tx, PUB_HERO_PAGE_KEY, dongGoiBanHero(b), uid);
}

async function ghiNhap(c: { uid: string; sdb: Sdb }, b: BanHero | null) {
  await c.sdb.$transaction(async (tx) => {
    if (b === null) await tx.sitePageContent.deleteMany({ where: { pageKey: PUB_HERO_NHAP_PAGE_KEY, contentKey: HERO_TRANG_CHU } });
    else await ghiDong(tx, PUB_HERO_NHAP_PAGE_KEY, dongGoiBanHero(b), c.uid);
  });
}

/** LƯU NHÁP cấu hình (form). Sai luật ⇒ báo lỗi đầu tiên, KHÔNG ghi gì. */
export async function luuNhapHeroAction(input: unknown): Promise<KetQua> {
  const c = await cong();
  if (!c.ok) return c;
  const p = cauHinhHeroSchema.safeParse(input);
  if (!p.success) return { ok: false, error: loiCauHinh(input) ?? "Cấu hình không hợp lệ" };
  await ghiNhap(c, { loai: "cau-hinh", cauHinh: p.data });
  await audit(c, "pub-hero.draft-saved", { newValues: tomTat({ loai: "cau-hinh", cauHinh: p.data }) });
  revalidatePath(DUONG_ADMIN);
  return { ok: true };
}

/** Nháp = «về cấu hình gốc» (xuất bản bản này ⇒ trang dùng lại cấu hình trong mã). */
export async function nhapVeGocHeroAction(): Promise<KetQua> {
  const c = await cong();
  if (!c.ok) return c;
  await ghiNhap(c, { loai: "mac-dinh" });
  await audit(c, "pub-hero.draft-saved", { newValues: tomTat({ loai: "mac-dinh" }) });
  revalidatePath(DUONG_ADMIN);
  return { ok: true };
}

export async function boNhapHeroAction(): Promise<KetQua> {
  const c = await cong();
  if (!c.ok) return c;
  await ghiNhap(c, null);
  await audit(c, "pub-hero.draft-discarded");
  revalidatePath(DUONG_ADMIN);
  return { ok: true };
}

/** XUẤT BẢN nháp, một giao dịch: bản đang chạy vào đầu lịch sử (≤ 10) → nháp thành bản chạy → xoá nháp. */
export async function xuatBanHeroAction(input: unknown): Promise<KetQua> {
  const c = await cong();
  if (!c.ok) return c;
  const p = xuatBanSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "Yêu cầu không hợp lệ" };
  const luc = new Date().toISOString();
  let cu: BanHero | null = null;
  let moi: BanHero | null = null;
  try {
    await c.sdb.$transaction(async (tx) => {
      const dongNhap = await tx.sitePageContent.findUnique({ where: khoa(PUB_HERO_NHAP_PAGE_KEY), select: { contentValue: true } });
      if (!dongNhap) throw new Error("KHONG_CO_NHAP");
      if (dongNhap.contentValue !== p.data.nhapDaXem) throw new Error("NHAP_VUA_DOI");
      const nhap = phanTichBanHero(dongNhap.contentValue);
      if (!nhap) throw new Error("NHAP_HONG");
      const chay = await docChay(tx);
      const dongLs = await tx.sitePageContent.findUnique({ where: khoa(PUB_HERO_LS_PAGE_KEY), select: { contentValue: true } });
      await ghiDong(tx, PUB_HERO_LS_PAGE_KEY, dongGoiLichSuHero(dayVaoLichSuHero(phanTichLichSuHero(dongLs?.contentValue), chay, luc)), c.uid);
      await ghiBanChay(tx, nhap, c.uid);
      await tx.sitePageContent.deleteMany({ where: { pageKey: PUB_HERO_NHAP_PAGE_KEY, contentKey: HERO_TRANG_CHU } });
      cu = chay;
      moi = nhap;
    });
  } catch (e) {
    if (e instanceof Error && e.message === "KHONG_CO_NHAP") return { ok: false, error: "Chưa có bản nháp để xuất bản" };
    if (e instanceof Error && e.message === "NHAP_VUA_DOI") return { ok: false, error: "Bản nháp vừa được người khác đổi — hãy tải lại trang, xem lại rồi xuất bản" };
    if (e instanceof Error && e.message === "NHAP_HONG") return { ok: false, error: "Bản nháp không hợp lệ — hãy lưu nháp lại" };
    throw e;
  }
  await audit(c, "pub-hero.published", { oldValues: tomTat(cu), newValues: tomTat(moi) });
  revalidatePath("/");
  revalidatePath(DUONG_ADMIN);
  return { ok: true };
}

/** KHÔI PHỤC bản thứ `chiSo` của lịch sử; bản đang chạy vào đầu lịch sử (khôi phục luôn quay lại được). */
export async function khoiPhucHeroAction(input: unknown): Promise<KetQua> {
  const c = await cong();
  if (!c.ok) return c;
  const p = khoiPhucSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "Không còn bản này trong lịch sử" };
  const luc = new Date().toISOString();
  let cu: BanHero | null = null;
  let moi: BanHero | null = null;
  try {
    await c.sdb.$transaction(async (tx) => {
      const dongLs = await tx.sitePageContent.findUnique({ where: khoa(PUB_HERO_LS_PAGE_KEY), select: { contentValue: true } });
      const chay = await docChay(tx);
      const kq = khoiPhucHero(phanTichLichSuHero(dongLs?.contentValue), p.data.chiSo, chay, luc);
      if (!kq) throw new Error("KHONG_CO_BAN");
      await ghiDong(tx, PUB_HERO_LS_PAGE_KEY, dongGoiLichSuHero(kq.lichSu), c.uid);
      await ghiBanChay(tx, kq.chay, c.uid);
      cu = chay;
      moi = kq.chay;
    });
  } catch (e) {
    if (e instanceof Error && e.message === "KHONG_CO_BAN") return { ok: false, error: "Không còn bản này trong lịch sử" };
    throw e;
  }
  await audit(c, "pub-hero.restored", { oldValues: tomTat(cu), newValues: tomTat(moi) });
  revalidatePath("/");
  revalidatePath(DUONG_ADMIN);
  return { ok: true };
}

/** Link XEM TRƯỚC trang chủ với nháp hero (vé HMAC 30 phút gắn người phát; cùng route với ảnh public). */
export async function taoLinkXemTruocHeroAction(): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const c = await cong();
  if (!c.ok) return c;
  const ve = taoVe(getSigningSecret(), Date.now(), { uid: c.uid, tv: c.tv });
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "").toLowerCase();
  const goc = host === "admin.satarobo.vn" ? "https://satarobo.vn" : "";
  return { ok: true, url: `${goc}/api/pub-anh/xem-truoc?${new URLSearchParams({ ve, p: "/" }).toString()}` };
}

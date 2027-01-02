"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireLiveSession } from "@/lib/auth/live-session";
import { resolveActor } from "@/lib/auth/actor";
import { assertPermission } from "@/lib/auth/check-permission";
import { scopedDb } from "@/lib/db-scope";
import { writeAudit } from "@/lib/audit/audit-log";
import { layOAnh } from "@/lib/pub-anh/danh-muc";
import { TRANG_DUNG_ANH } from "@/lib/pub-anh/trang-dung";
import { PUB_ANH_PAGE_KEY, hostChoPhep, lyDoUrlKhongHopLe, phanTichGhiDe, tiLeKhop } from "@/lib/pub-anh/ghi-de-thuan";
import {
  PUB_ANH_LS_PAGE_KEY,
  PUB_ANH_NHAP_PAGE_KEY,
  dayVaoLichSu,
  dongGoiBan,
  dongGoiLichSu,
  khoiPhucTuLichSu,
  phanTichLichSu,
  taoVe,
  trangXemTruocCuaO,
  type BanAnh,
} from "@/lib/pub-anh/nhap-thuan";
import { getSigningSecret } from "@/lib/security/signing-key";
import { laAnhChayHopLe, maTepNhap, phanTichNhap } from "@/lib/pub-anh/tep-nhap-thuan";
import { ANH_NGHI_CHUA_DUYET, LOI_ANH_NGHI } from "@/lib/pub-anh/vi-tri-thuan";
import { dayTepNhapLenKho, goDoiTuongKho, tepNhapTonTai, xoaTepCuaNhapCu } from "@/lib/pub-anh/tep-nhap";

type KetQua = { ok: true } | { ok: false; error: string };

const anhSchema = z.strictObject({ id: z.string(), url: z.string().max(1000), w: z.number().int(), h: z.number().int() });
const oSchema = z.strictObject({ id: z.string() });
const khoiPhucSchema = z.strictObject({ id: z.string(), chiSo: z.number().int().min(0).max(20) });

const DUONG_ADMIN = "/site-content/anh-public";

/** Ảnh nằm trong PubRoot của layout nên xuất bản/khôi phục phải dựng lại mọi trang public (ISR). Nháp thì KHÔNG đụng trang public. */
function lamMoiTrangPublic() {
  revalidatePath("/", "layout");
}

type Cong = { ok: true; uid: string; tv: number; ten: string; sdb: ReturnType<typeof scopedDb> } | { ok: false; error: string };

/**
 * Cổng chung (ngay đầu mọi action): đăng nhập → `site-content:edit` (Quản trị tối cao, Quản lý cơ sở, Marketing — cùng quyền với
 * «Nội dung website»). `SitePageContent` là model toàn cục (∉ SCOPED_MODELS) — `scopedDb` giữ đúng nếp ghi của màn admin.
 */
async function cong(): Promise<Cong> {
  // Phiên SỐNG so với DB (Owner 05/12 mục 4): `auth()` chỉ đọc JWT ⇒ tài khoản vừa bị KHOÁ (isActive=false) / xoá mềm / thu hồi
  // (tokenVersion lệch) mà còn cookie vẫn gọi thẳng được action này dù layout đã đá khỏi trang. Chặn ngay tại cổng.
  const session = await requireLiveSession();
  if (!session?.user) return { ok: false, error: "Chưa đăng nhập hoặc phiên đã hết hiệu lực — hãy đăng nhập lại" };
  try {
    await assertPermission("site-content:edit");
  } catch {
    return { ok: false, error: "Không có quyền" };
  }
  return { ok: true, uid: session.user.id, tv: session.user.tokenVersion, ten: session.user.name ?? session.user.email ?? "Người dùng", sdb: scopedDb(await resolveActor(session.user.id)) };
}

const khoa = (pageKey: string, id: string) => ({ pageKey_contentKey: { pageKey, contentKey: id } });

function nhanBan(b: BanAnh | null): string | null {
  return !b ? null : b.loai === "mac-dinh" ? "ảnh gốc" : b.anh.url;
}

/**
 * Lưu ảnh mới thành BẢN NHÁP của một ô (chưa lên trang công khai). Cổng → mã ô có thật → URL là ảnh đã tải lên kho (host + thư mục)
 * → tỉ lệ khớp ô. Ảnh đã được cắt đúng tỉ lệ ở trình duyệt; máy chủ chỉ kiểm lại.
 */
export async function luuNhapAnhPublicAction(input: unknown): Promise<KetQua> {
  const c = await cong();
  if (!c.ok) return c;
  const p = anhSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "Dữ liệu không hợp lệ" };
  const { id, url, w, h } = p.data;
  const o = layOAnh(id);
  if (!o) return { ok: false, error: "Không có ô ảnh này" };
  const hosts = hostChoPhep(process.env.R2_PUBLIC_URL);
  // Ảnh mới tải lên = tệp nháp RIÊNG TƯ (`/api/pub-anh/tep-nhap/<mã>`, mục 5 Owner 05/12); URL CDN cũ vẫn nhận (tương thích).
  const laTepNhap = maTepNhap(url) !== null;
  if (!laTepNhap) {
    const lyDo = lyDoUrlKhongHopLe(url, hosts);
    if (lyDo) return { ok: false, error: lyDo };
  }
  const b = phanTichNhap(JSON.stringify({ url, w, h }), hosts);
  const g = b?.loai === "anh" ? b.anh : null;
  if (!g) return { ok: false, error: "Kích thước ảnh không hợp lệ" };
  if (!tiLeKhop(o.w, o.h, g.w, g.h)) return { ok: false, error: "Tỉ lệ ảnh không khớp khung của trang — hãy chọn lại ảnh và cắt theo khung" };

  const v = dongGoiBan({ loai: "anh", anh: g });
  try {
    await ghiNhapVaDonTep(c, id, v, laTepNhap ? url : null);
  } catch (e) {
    if (e instanceof Error && e.message === "KHONG_CO_TEP") return { ok: false, error: "Ảnh tải lên đã hết hạn — hãy chọn lại ảnh" };
    throw e;
  }
  await writeAudit({ actor: { id: c.uid, name: c.ten }, module: "site-content", entityType: "PubAnh", entityId: id, action: "pub-anh.draft-saved", newValues: { nhap: g.url } }).catch(() => {});
  revalidatePath(DUONG_ADMIN);
  return { ok: true };
}

/** Nháp «quay về ảnh gốc» của ô (xuất bản mới có hiệu lực). */
export async function nhapVeMacDinhAction(input: unknown): Promise<KetQua> {
  const c = await cong();
  if (!c.ok) return c;
  const p = oSchema.safeParse(input);
  if (!p.success || !layOAnh(p.data.id)) return { ok: false, error: "Không có ô ảnh này" };
  const { id } = p.data;
  // Owner 05/12 mục 4: ảnh gốc chưa rõ nguồn không được đưa lại lên trang.
  if (ANH_NGHI_CHUA_DUYET.has(id)) return { ok: false, error: LOI_ANH_NGHI };
  await ghiNhapVaDonTep(c, id, dongGoiBan({ loai: "mac-dinh" }), null);
  await writeAudit({ actor: { id: c.uid, name: c.ten }, module: "site-content", entityType: "PubAnh", entityId: id, action: "pub-anh.draft-saved", newValues: { nhap: "ảnh gốc" } }).catch(() => {});
  revalidatePath(DUONG_ADMIN);
  return { ok: true };
}

/** Bỏ bản nháp của ô. Không có nháp vẫn `ok` (idempotent), không ghi audit rỗng. */
export async function boNhapAnhPublicAction(input: unknown): Promise<KetQua> {
  const c = await cong();
  if (!c.ok) return c;
  const p = oSchema.safeParse(input);
  if (!p.success || !layOAnh(p.data.id)) return { ok: false, error: "Không có ô ảnh này" };
  const { id } = p.data;
  const xoa = await ghiNhapVaDonTep(c, id, null, null);
  if (xoa) await writeAudit({ actor: { id: c.uid, name: c.ten }, module: "site-content", entityType: "PubAnh", entityId: id, action: "pub-anh.draft-discarded" }).catch(() => {});
  revalidatePath(DUONG_ADMIN);
  return { ok: true };
}

/**
 * XUẤT BẢN nháp của ô, trong MỘT giao dịch: bản đang chạy vào đầu lịch sử (≤ 10 bản) → nháp thành bản chạy → xoá nháp.
 * Từ chối = `throw` trong giao dịch (không ghi dở). KHÔNG xoá ảnh cũ trên R2 ⇒ khôi phục luôn mở được.
 */
export async function xuatBanAnhPublicAction(input: unknown): Promise<KetQua> {
  const c = await cong();
  if (!c.ok) return c;
  const p = oSchema.safeParse(input);
  if (!p.success || !layOAnh(p.data.id)) return { ok: false, error: "Không có ô ảnh này" };
  const { id } = p.data;
  const hosts = hostChoPhep(process.env.R2_PUBLIC_URL);
  const luc = new Date().toISOString();
  let cu: BanAnh | null = null;
  let moi: BanAnh | null = null;
  // Nháp là tệp RIÊNG TƯ ⇒ đẩy lên bucket công khai TRƯỚC giao dịch (R2 không nằm trong giao dịch DB); giao dịch hỏng ⇒ gỡ lại.
  const truoc = await c.sdb.sitePageContent.findUnique({ where: khoa(PUB_ANH_NHAP_PAGE_KEY, id), select: { contentValue: true } });
  const nhapTruoc = truoc ? phanTichNhap(truoc.contentValue, hosts) : null;
  if (!truoc || !nhapTruoc) return { ok: false, error: "Ô này chưa có bản nháp để xuất bản" };
  const day = nhapTruoc.loai === "anh" && maTepNhap(nhapTruoc.anh.url) ? await dayTepNhapLenKho(c.sdb, nhapTruoc.anh.url, id) : null;
  if (nhapTruoc.loai === "anh" && maTepNhap(nhapTruoc.anh.url) && !day) return { ok: false, error: "Ảnh nháp đã hết hạn — hãy chọn lại ảnh" };
  try {
    await c.sdb.$transaction(async (tx) => {
      const dongNhap = await tx.sitePageContent.findUnique({ where: khoa(PUB_ANH_NHAP_PAGE_KEY, id), select: { contentValue: true } });
      if (!dongNhap) throw new Error("KHONG_CO_NHAP");
      if (dongNhap.contentValue !== truoc.contentValue) throw new Error("NHAP_VUA_DOI");
      const nhap: BanAnh = nhapTruoc.loai === "anh" && day ? { loai: "anh", anh: { ...nhapTruoc.anh, url: day.url } } : nhapTruoc;
      if (nhap.loai === "anh" && !laAnhChayHopLe(nhap.anh.url, hosts)) throw new Error("URL_CHAY_SAI");
      if (nhap.loai === "mac-dinh" && ANH_NGHI_CHUA_DUYET.has(id)) throw new Error("ANH_NGHI");
      const dongChay = await tx.sitePageContent.findUnique({ where: khoa(PUB_ANH_PAGE_KEY, id), select: { contentValue: true } });
      const gChay = dongChay ? phanTichGhiDe(dongChay.contentValue, hosts) : null;
      const chay: BanAnh = gChay ? { loai: "anh", anh: gChay } : { loai: "mac-dinh" };
      const dongLs = await tx.sitePageContent.findUnique({ where: khoa(PUB_ANH_LS_PAGE_KEY, id), select: { contentValue: true } });
      const ls = dongGoiLichSu(dayVaoLichSu(phanTichLichSu(dongLs?.contentValue, hosts), chay, luc));
      await tx.sitePageContent.upsert({
        where: khoa(PUB_ANH_LS_PAGE_KEY, id),
        update: { contentValue: ls, updatedById: c.uid },
        create: { pageKey: PUB_ANH_LS_PAGE_KEY, contentKey: id, contentValue: ls, updatedById: c.uid },
      });
      await ghiBanChay(tx, id, nhap, c.uid);
      await tx.sitePageContent.deleteMany({ where: { pageKey: PUB_ANH_NHAP_PAGE_KEY, contentKey: id } });
      await xoaTepCuaNhapCu(tx, dongNhap.contentValue, null);
      cu = chay;
      moi = nhap;
    });
  } catch (e) {
    if (day) await goDoiTuongKho(day.khoa);
    if (e instanceof Error && e.message === "KHONG_CO_NHAP") return { ok: false, error: "Ô này chưa có bản nháp để xuất bản" };
    if (e instanceof Error && e.message === "NHAP_VUA_DOI") return { ok: false, error: "Bản nháp vừa được người khác đổi — hãy tải lại trang rồi xuất bản" };
    if (e instanceof Error && e.message === "ANH_NGHI") return { ok: false, error: LOI_ANH_NGHI };
    throw e;
  }
  await writeAudit({ actor: { id: c.uid, name: c.ten }, module: "site-content", entityType: "PubAnh", entityId: id, action: "pub-anh.published", oldValues: { anh: nhanBan(cu) }, newValues: { anh: nhanBan(moi) } }).catch(() => {});
  lamMoiTrangPublic();
  revalidatePath(DUONG_ADMIN);
  return { ok: true };
}

/** KHÔI PHỤC bản thứ `chiSo` của lịch sử lên chạy; bản đang chạy vào đầu lịch sử (khôi phục nhầm thì khôi phục lại được). */
export async function khoiPhucAnhPublicAction(input: unknown): Promise<KetQua> {
  const c = await cong();
  if (!c.ok) return c;
  const p = khoiPhucSchema.safeParse(input);
  if (!p.success || !layOAnh(p.data.id)) return { ok: false, error: "Không có ô ảnh này" };
  const { id, chiSo } = p.data;
  const hosts = hostChoPhep(process.env.R2_PUBLIC_URL);
  const luc = new Date().toISOString();
  let cu: BanAnh | null = null;
  let moi: BanAnh | null = null;
  try {
    await c.sdb.$transaction(async (tx) => {
      const dongLs = await tx.sitePageContent.findUnique({ where: khoa(PUB_ANH_LS_PAGE_KEY, id), select: { contentValue: true } });
      const dongChay = await tx.sitePageContent.findUnique({ where: khoa(PUB_ANH_PAGE_KEY, id), select: { contentValue: true } });
      const gChay = dongChay ? phanTichGhiDe(dongChay.contentValue, hosts) : null;
      const chay: BanAnh = gChay ? { loai: "anh", anh: gChay } : { loai: "mac-dinh" };
      const kq = khoiPhucTuLichSu(phanTichLichSu(dongLs?.contentValue, hosts), chiSo, chay, luc);
      if (!kq) throw new Error("KHONG_CO_BAN");
      if (kq.chay.loai === "mac-dinh" && ANH_NGHI_CHUA_DUYET.has(id)) throw new Error("ANH_NGHI");
      const ls = dongGoiLichSu(kq.lichSu);
      await tx.sitePageContent.upsert({
        where: khoa(PUB_ANH_LS_PAGE_KEY, id),
        update: { contentValue: ls, updatedById: c.uid },
        create: { pageKey: PUB_ANH_LS_PAGE_KEY, contentKey: id, contentValue: ls, updatedById: c.uid },
      });
      await ghiBanChay(tx, id, kq.chay, c.uid);
      cu = chay;
      moi = kq.chay;
    });
  } catch (e) {
    if (e instanceof Error && e.message === "KHONG_CO_BAN") return { ok: false, error: "Không còn bản này trong lịch sử" };
    if (e instanceof Error && e.message === "ANH_NGHI") return { ok: false, error: LOI_ANH_NGHI };
    throw e;
  }
  await writeAudit({ actor: { id: c.uid, name: c.ten }, module: "site-content", entityType: "PubAnh", entityId: id, action: "pub-anh.restored", oldValues: { anh: nhanBan(cu) }, newValues: { anh: nhanBan(moi) } }).catch(() => {});
  lamMoiTrangPublic();
  revalidatePath(DUONG_ADMIN);
  return { ok: true };
}

type Tx = Parameters<Parameters<ReturnType<typeof scopedDb>["$transaction"]>[0]>[0];

/**
 * Ghi (hoặc xoá khi `giaTri` = null) dòng NHÁP của ô, trong một giao dịch, rồi xoá tệp nháp riêng tư mà nháp CŨ trỏ tới (ghi đè /
 * bỏ nháp / về ảnh gốc) ⇒ không còn byte ảnh nào của nháp đã bỏ. `tepMoi` = URL tệp nháp của giá trị mới: phải còn tồn tại.
 * Trả `true` nếu trước đó có nháp.
 */
async function ghiNhapVaDonTep(c: { uid: string; sdb: ReturnType<typeof scopedDb> }, id: string, giaTri: string | null, tepMoi: string | null): Promise<boolean> {
  return c.sdb.$transaction(async (tx) => {
    if (tepMoi && !(await tepNhapTonTai(tx, tepMoi))) throw new Error("KHONG_CO_TEP");
    const cu = await tx.sitePageContent.findUnique({ where: khoa(PUB_ANH_NHAP_PAGE_KEY, id), select: { contentValue: true } });
    if (giaTri === null) await tx.sitePageContent.deleteMany({ where: { pageKey: PUB_ANH_NHAP_PAGE_KEY, contentKey: id } });
    else
      await tx.sitePageContent.upsert({
        where: khoa(PUB_ANH_NHAP_PAGE_KEY, id),
        update: { contentValue: giaTri, updatedById: c.uid },
        create: { pageKey: PUB_ANH_NHAP_PAGE_KEY, contentKey: id, contentValue: giaTri, updatedById: c.uid },
      });
    await xoaTepCuaNhapCu(tx, cu?.contentValue, giaTri);
    return cu !== null;
  });
}

async function ghiBanChay(tx: Tx, id: string, b: BanAnh, uid: string) {
  if (b.loai === "mac-dinh") {
    await tx.sitePageContent.deleteMany({ where: { pageKey: PUB_ANH_PAGE_KEY, contentKey: id } });
    return;
  }
  const v = dongGoiBan(b);
  await tx.sitePageContent.upsert({
    where: khoa(PUB_ANH_PAGE_KEY, id),
    update: { contentValue: v, updatedById: uid },
    create: { pageKey: PUB_ANH_PAGE_KEY, contentKey: id, contentValue: v, updatedById: uid },
  });
}

/**
 * Link XEM TRƯỚC ảnh nháp trên trang công khai (trang đầu tiên dùng ô). Vé ký HMAC sống 30 phút; route `/api/pub-anh/xem-truoc`
 * kiểm vé rồi bật Draft Mode. Đang ở admin.satarobo.vn (PROD) ⇒ link sang satarobo.vn; host khác (TEST, localhost) ⇒ cùng host.
 */
export async function taoLinkXemTruocAction(input: unknown): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const c = await cong();
  if (!c.ok) return c;
  const p = oSchema.safeParse(input);
  const o = p.success ? layOAnh(p.data.id) : null;
  if (!o) return { ok: false, error: "Không có ô ảnh này" };
  const ve = taoVe(getSigningSecret(), Date.now(), { uid: c.uid, tv: c.tv }); // vé gắn người phát (Owner 05/12 mục 4)
  const host = ((await headers()).get("x-forwarded-host") ?? (await headers()).get("host") ?? "").toLowerCase();
  const goc = host === "admin.satarobo.vn" ? "https://satarobo.vn" : "";
  const q = new URLSearchParams({ ve, p: trangXemTruocCuaO(o.nhomTrang, TRANG_DUNG_ANH[o.id]) });
  return { ok: true, url: `${goc}/api/pub-anh/xem-truoc?${q.toString()}` };
}

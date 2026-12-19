"use server";

/**
 * D2 — ẢNH THEO VỊ TRÍ (Owner 04/12/2026 mục IV): nháp / theo ảnh chung / bỏ nháp / xuất bản / khôi phục / xem trước / dùng lại ảnh có sẵn
 * cho MỘT vị trí (`vt`), độc lập với mọi vị trí khác dùng cùng mã ảnh. Cùng cổng, cùng khuôn giao dịch với ảnh theo mã (`actions.ts`).
 * Chỉ ghi ba pageKey `pub-anh-vt*` — không đụng bản chạy / lịch sử ảnh theo mã ([PAV-A] canh).
 */
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireLiveSession } from "@/lib/auth/live-session";
import { resolveActor } from "@/lib/auth/actor";
import { assertPermission } from "@/lib/auth/check-permission";
import { scopedDb } from "@/lib/db-scope";
import { writeAudit } from "@/lib/audit/audit-log";
import { layOAnh } from "@/lib/pub-anh/danh-muc";
import { PUB_ANH_PAGE_KEY, hostChoPhep, lyDoUrlKhongHopLe, phanTichGhiDe, tiLeKhop, type GhiDeAnh } from "@/lib/pub-anh/ghi-de-thuan";
import {
  PUB_ANH_LS_PAGE_KEY,
  dayVaoLichSu,
  dongGoiBan,
  dongGoiLichSu,
  duongXemTruocAnToan,
  khoiPhucTuLichSu,
  phanTichLichSu,
  taoVe,
  type BanAnh,
} from "@/lib/pub-anh/nhap-thuan";
import { ANH_NGHI_CHUA_DUYET, LOI_ANH_NGHI, PUB_ANH_VT_LS_PAGE_KEY, PUB_ANH_VT_NHAP_PAGE_KEY, PUB_ANH_VT_PAGE_KEY } from "@/lib/pub-anh/vi-tri-thuan";
import { TRANG_BAI_MOI_NHAT, layViTri, type ViTriAnh } from "@/lib/pub-anh/vi-tri";
import { getSigningSecret } from "@/lib/security/signing-key";
import { laAnhChayHopLe, maTepNhap, phanTichNhap } from "@/lib/pub-anh/tep-nhap-thuan";
import { dayTepNhapLenKho, goDoiTuongKho, tepNhapTonTai, xoaTepCuaNhapCu } from "@/lib/pub-anh/tep-nhap";

type KetQua = { ok: true } | { ok: false; error: string };

const vtSchema = z.string().max(120);
const anhSchema = z.strictObject({ vt: vtSchema, url: z.string().max(1000), w: z.number().int(), h: z.number().int() });
const dungLaiSchema = z.strictObject({ vt: vtSchema, url: z.string().max(1000) });
const oSchema = z.strictObject({ vt: vtSchema });
const khoiPhucSchema = z.strictObject({ vt: vtSchema, chiSo: z.number().int().min(0).max(20) });

const DUONG_ADMIN = "/site-content/anh-public";
const KHONG_CO_VI_TRI = "Không có vị trí ảnh này";

type Cong = { ok: true; uid: string; tv: number; ten: string; sdb: ReturnType<typeof scopedDb> } | { ok: false; error: string };

/** Cổng (ngay đầu mọi action) — y hệt `actions.ts`: đăng nhập → `site-content:edit`. */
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

const khoa = (pageKey: string, vt: string) => ({ pageKey_contentKey: { pageKey, contentKey: vt } });

function nhanBan(b: BanAnh | null): string | null {
  return !b ? null : b.loai === "mac-dinh" ? "theo ảnh chung" : b.anh.url;
}

function audit(c: { uid: string; ten: string }, vt: string, action: string, extra: { oldValues?: Record<string, unknown>; newValues?: Record<string, unknown> } = {}) {
  return writeAudit({ actor: { id: c.uid, name: c.ten }, module: "site-content", entityType: "PubAnhViTri", entityId: vt, action, ...extra }).catch(() => {});
}

/** Khung tỉ lệ của vị trí = kích thước ảnh mặc định (mã) của vị trí. */
function khungCua(v: ViTriAnh): { w: number; h: number } {
  const o = layOAnh(v.ma);
  if (!o) throw new Error(`Sổ vị trí trỏ mã lạ ${v.ma}`); // sổ đã gác khi nạp — không thể xảy ra
  return { w: o.w, h: o.h };
}

/**
 * Ghi (hoặc xoá khi `b` = null) NHÁP của vị trí trong một giao dịch, rồi xoá tệp nháp riêng tư mà nháp CŨ trỏ tới (ghi đè / bỏ nháp /
 * theo ảnh chung / dùng lại ảnh có sẵn) ⇒ nháp đã bỏ không còn byte ảnh nào. `b` mang tệp nháp thì tệp phải còn. Trả `true` nếu trước đó có nháp.
 */
async function ghiNhap(c: { uid: string; sdb: ReturnType<typeof scopedDb> }, vt: string, b: BanAnh | null): Promise<boolean> {
  const v = b ? dongGoiBan(b) : null;
  const tepMoi = b?.loai === "anh" && maTepNhap(b.anh.url) ? b.anh.url : null;
  return c.sdb.$transaction(async (tx) => {
    if (tepMoi && !(await tepNhapTonTai(tx, tepMoi))) throw new Error("KHONG_CO_TEP");
    const cu = await tx.sitePageContent.findUnique({ where: khoa(PUB_ANH_VT_NHAP_PAGE_KEY, vt), select: { contentValue: true } });
    if (v === null) await tx.sitePageContent.deleteMany({ where: { pageKey: PUB_ANH_VT_NHAP_PAGE_KEY, contentKey: vt } });
    else
      await tx.sitePageContent.upsert({
        where: khoa(PUB_ANH_VT_NHAP_PAGE_KEY, vt),
        update: { contentValue: v, updatedById: c.uid },
        create: { pageKey: PUB_ANH_VT_NHAP_PAGE_KEY, contentKey: vt, contentValue: v, updatedById: c.uid },
      });
    await xoaTepCuaNhapCu(tx, cu?.contentValue, v);
    return cu !== null;
  });
}

/** Lưu ảnh mới (đã tải lên kho, đã cắt theo khung) thành NHÁP riêng của vị trí. */
export async function luuNhapAnhViTriAction(input: unknown): Promise<KetQua> {
  const c = await cong();
  if (!c.ok) return c;
  const p = anhSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "Dữ liệu không hợp lệ" };
  const v = layViTri(p.data.vt);
  if (!v) return { ok: false, error: KHONG_CO_VI_TRI };
  const hosts = hostChoPhep(process.env.R2_PUBLIC_URL);
  // Ảnh mới tải lên = tệp nháp RIÊNG TƯ (`/api/pub-anh/tep-nhap/<mã>`, mục 5 Owner 05/12); URL CDN cũ vẫn nhận (tương thích).
  if (!maTepNhap(p.data.url)) {
    const lyDo = lyDoUrlKhongHopLe(p.data.url, hosts);
    if (lyDo) return { ok: false, error: lyDo };
  }
  const b = phanTichNhap(JSON.stringify({ url: p.data.url, w: p.data.w, h: p.data.h }), hosts);
  const g = b?.loai === "anh" ? b.anh : null;
  if (!g) return { ok: false, error: "Kích thước ảnh không hợp lệ" };
  const k = khungCua(v);
  if (!tiLeKhop(k.w, k.h, g.w, g.h)) return { ok: false, error: "Tỉ lệ ảnh không khớp khung của vị trí — hãy chọn lại ảnh và cắt theo khung" };
  try {
    await ghiNhap(c, v.vt, { loai: "anh", anh: g });
  } catch (e) {
    if (e instanceof Error && e.message === "KHONG_CO_TEP") return { ok: false, error: "Ảnh tải lên đã hết hạn — hãy chọn lại ảnh" };
    throw e;
  }
  await audit(c, v.vt, "pub-anh-vt.draft-saved", { newValues: { nhap: g.url } });
  revalidatePath(DUONG_ADMIN);
  return { ok: true };
}

/**
 * DÙNG LẠI ẢNH CÓ SẴN (tái sử dụng có chủ đích, KHÔNG chép tệp): URL phải là một ảnh ĐÃ có trong kho ảnh public — bản đang chạy hoặc
 * lịch sử của mã ảnh / vị trí bất kỳ. Kích thước lấy từ dòng đã lưu (không tin client), tỉ lệ phải khớp khung vị trí.
 */
export async function dungLaiAnhViTriAction(input: unknown): Promise<KetQua> {
  const c = await cong();
  if (!c.ok) return c;
  const p = dungLaiSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "Dữ liệu không hợp lệ" };
  const v = layViTri(p.data.vt);
  if (!v) return { ok: false, error: KHONG_CO_VI_TRI };
  const hosts = hostChoPhep(process.env.R2_PUBLIC_URL);
  const dong = await c.sdb.sitePageContent.findMany({
    where: { pageKey: { in: [PUB_ANH_PAGE_KEY, PUB_ANH_LS_PAGE_KEY, PUB_ANH_VT_PAGE_KEY, PUB_ANH_VT_LS_PAGE_KEY] } },
    select: { pageKey: true, contentValue: true },
  });
  let g: GhiDeAnh | null = null;
  for (const d of dong) {
    const ung =
      d.pageKey === PUB_ANH_LS_PAGE_KEY || d.pageKey === PUB_ANH_VT_LS_PAGE_KEY
        ? phanTichLichSu(d.contentValue, hosts).flatMap((b) => (b.loai === "anh" ? [b.anh] : []))
        : [phanTichGhiDe(d.contentValue, hosts)].filter((x): x is GhiDeAnh => x !== null);
    g = ung.find((a) => a.url === p.data.url) ?? null;
    if (g) break;
  }
  if (!g) return { ok: false, error: "Ảnh này không có trong kho ảnh đã dùng" };
  const k = khungCua(v);
  if (!tiLeKhop(k.w, k.h, g.w, g.h)) return { ok: false, error: "Tỉ lệ ảnh không khớp khung của vị trí" };
  await ghiNhap(c, v.vt, { loai: "anh", anh: { url: g.url, w: g.w, h: g.h } });
  await audit(c, v.vt, "pub-anh-vt.draft-saved", { newValues: { nhap: g.url, dungLai: true } });
  revalidatePath(DUONG_ADMIN);
  return { ok: true };
}

/**
 * «Theo ảnh chung» của vị trí lúc này có phải ẢNH GỐC chưa duyệt nguồn không (Owner 05/12 mục 4): mã thuộc 4 ảnh nghi VÀ mã chưa bị thay
 * (không có bản chạy `pub-anh` hợp lệ) ⇒ ảnh chung chính là ảnh gốc nghi ⇒ không cho vị trí quay về đó.
 */
async function anhChungLaAnhNghi(db: { sitePageContent: Tx["sitePageContent"] }, ma: string, hosts: readonly string[]): Promise<boolean> {
  if (!ANH_NGHI_CHUA_DUYET.has(ma)) return false;
  const d = await db.sitePageContent.findUnique({ where: khoa(PUB_ANH_PAGE_KEY, ma), select: { contentValue: true } });
  return !(d && phanTichGhiDe(d.contentValue, hosts));
}

/** Nháp «THEO ẢNH CHUNG»: xuất bản thì gỡ ảnh riêng, vị trí lại theo ảnh của mã (dùng chung). */
export async function nhapTheoAnhChungViTriAction(input: unknown): Promise<KetQua> {
  const c = await cong();
  if (!c.ok) return c;
  const p = oSchema.safeParse(input);
  const v = p.success ? layViTri(p.data.vt) : null;
  if (!v) return { ok: false, error: KHONG_CO_VI_TRI };
  if (await c.sdb.$transaction((tx) => anhChungLaAnhNghi(tx, v.ma, hostChoPhep(process.env.R2_PUBLIC_URL)))) return { ok: false, error: LOI_ANH_NGHI };
  await ghiNhap(c, v.vt, { loai: "mac-dinh" });
  await audit(c, v.vt, "pub-anh-vt.draft-saved", { newValues: { nhap: "theo ảnh chung" } });
  revalidatePath(DUONG_ADMIN);
  return { ok: true };
}

/** Bỏ nháp của vị trí. Không có nháp vẫn `ok`, không ghi audit rỗng. */
export async function boNhapAnhViTriAction(input: unknown): Promise<KetQua> {
  const c = await cong();
  if (!c.ok) return c;
  const p = oSchema.safeParse(input);
  const v = p.success ? layViTri(p.data.vt) : null;
  if (!v) return { ok: false, error: KHONG_CO_VI_TRI };
  const xoa = await ghiNhap(c, v.vt, null);
  if (xoa) await audit(c, v.vt, "pub-anh-vt.draft-discarded");
  revalidatePath(DUONG_ADMIN);
  return { ok: true };
}

type Tx = Parameters<Parameters<ReturnType<typeof scopedDb>["$transaction"]>[0]>[0];

async function docChay(tx: Tx, vt: string, hosts: readonly string[]): Promise<BanAnh> {
  const d = await tx.sitePageContent.findUnique({ where: khoa(PUB_ANH_VT_PAGE_KEY, vt), select: { contentValue: true } });
  const g = d ? phanTichGhiDe(d.contentValue, hosts) : null;
  return g ? { loai: "anh", anh: g } : { loai: "mac-dinh" };
}

async function ghiLichSu(tx: Tx, vt: string, v: string, uid: string) {
  await tx.sitePageContent.upsert({
    where: khoa(PUB_ANH_VT_LS_PAGE_KEY, vt),
    update: { contentValue: v, updatedById: uid },
    create: { pageKey: PUB_ANH_VT_LS_PAGE_KEY, contentKey: vt, contentValue: v, updatedById: uid },
  });
}

async function ghiBanChay(tx: Tx, vt: string, b: BanAnh, uid: string) {
  if (b.loai === "mac-dinh") {
    await tx.sitePageContent.deleteMany({ where: { pageKey: PUB_ANH_VT_PAGE_KEY, contentKey: vt } });
    return;
  }
  const v = dongGoiBan(b);
  await tx.sitePageContent.upsert({
    where: khoa(PUB_ANH_VT_PAGE_KEY, vt),
    update: { contentValue: v, updatedById: uid },
    create: { pageKey: PUB_ANH_VT_PAGE_KEY, contentKey: vt, contentValue: v, updatedById: uid },
  });
}

/**
 * XUẤT BẢN nháp của ĐÚNG một vị trí, một giao dịch: bản đang chạy (kể cả «theo ảnh chung») vào đầu lịch sử (≤ 10) → nháp thành bản chạy
 * → xoá nháp. Từ chối = `throw` trong giao dịch, trước phép ghi đầu.
 */
export async function xuatBanAnhViTriAction(input: unknown): Promise<KetQua> {
  const c = await cong();
  if (!c.ok) return c;
  const p = oSchema.safeParse(input);
  const v = p.success ? layViTri(p.data.vt) : null;
  if (!v) return { ok: false, error: KHONG_CO_VI_TRI };
  const vt = v.vt;
  const hosts = hostChoPhep(process.env.R2_PUBLIC_URL);
  const luc = new Date().toISOString();
  let cu: BanAnh | null = null;
  let moi: BanAnh | null = null;
  // Nháp là tệp RIÊNG TƯ ⇒ đẩy lên bucket công khai TRƯỚC giao dịch (R2 không nằm trong giao dịch DB); giao dịch hỏng ⇒ gỡ lại.
  const truoc = await c.sdb.sitePageContent.findUnique({ where: khoa(PUB_ANH_VT_NHAP_PAGE_KEY, vt), select: { contentValue: true } });
  const nhapTruoc = truoc ? phanTichNhap(truoc.contentValue, hosts) : null;
  if (!truoc || !nhapTruoc) return { ok: false, error: "Vị trí này chưa có bản nháp để xuất bản" };
  const laTep = nhapTruoc.loai === "anh" && maTepNhap(nhapTruoc.anh.url) !== null;
  const day = laTep && nhapTruoc.loai === "anh" ? await dayTepNhapLenKho(c.sdb, nhapTruoc.anh.url, v.ma) : null;
  if (laTep && !day) return { ok: false, error: "Ảnh nháp đã hết hạn — hãy chọn lại ảnh" };
  try {
    await c.sdb.$transaction(async (tx) => {
      const dongNhap = await tx.sitePageContent.findUnique({ where: khoa(PUB_ANH_VT_NHAP_PAGE_KEY, vt), select: { contentValue: true } });
      if (!dongNhap) throw new Error("KHONG_CO_NHAP");
      if (dongNhap.contentValue !== truoc.contentValue) throw new Error("NHAP_VUA_DOI");
      const nhap: BanAnh = nhapTruoc.loai === "anh" && day ? { loai: "anh", anh: { ...nhapTruoc.anh, url: day.url } } : nhapTruoc;
      if (nhap.loai === "anh" && !laAnhChayHopLe(nhap.anh.url, hosts)) throw new Error("URL_CHAY_SAI");
      if (nhap.loai === "mac-dinh" && (await anhChungLaAnhNghi(tx, v.ma, hosts))) throw new Error("ANH_NGHI");
      const chay = await docChay(tx, vt, hosts);
      const dongLs = await tx.sitePageContent.findUnique({ where: khoa(PUB_ANH_VT_LS_PAGE_KEY, vt), select: { contentValue: true } });
      await ghiLichSu(tx, vt, dongGoiLichSu(dayVaoLichSu(phanTichLichSu(dongLs?.contentValue, hosts), chay, luc)), c.uid);
      await ghiBanChay(tx, vt, nhap, c.uid);
      await tx.sitePageContent.deleteMany({ where: { pageKey: PUB_ANH_VT_NHAP_PAGE_KEY, contentKey: vt } });
      await xoaTepCuaNhapCu(tx, dongNhap.contentValue, null);
      cu = chay;
      moi = nhap;
    });
  } catch (e) {
    if (day) await goDoiTuongKho(day.khoa);
    if (e instanceof Error && e.message === "KHONG_CO_NHAP") return { ok: false, error: "Vị trí này chưa có bản nháp để xuất bản" };
    if (e instanceof Error && e.message === "NHAP_VUA_DOI") return { ok: false, error: "Bản nháp vừa được người khác đổi — hãy tải lại trang rồi xuất bản" };
    if (e instanceof Error && e.message === "ANH_NGHI") return { ok: false, error: LOI_ANH_NGHI };
    throw e;
  }
  await audit(c, vt, "pub-anh-vt.published", { oldValues: { anh: nhanBan(cu) }, newValues: { anh: nhanBan(moi), trang: v.trang } });
  revalidatePath("/", "layout");
  revalidatePath(DUONG_ADMIN);
  return { ok: true };
}

/** KHÔI PHỤC bản thứ `chiSo` của lịch sử vị trí; bản đang chạy vào đầu lịch sử. */
export async function khoiPhucAnhViTriAction(input: unknown): Promise<KetQua> {
  const c = await cong();
  if (!c.ok) return c;
  const p = khoiPhucSchema.safeParse(input);
  const v = p.success ? layViTri(p.data.vt) : null;
  if (!p.success || !v) return { ok: false, error: KHONG_CO_VI_TRI };
  const vt = v.vt;
  const { chiSo } = p.data;
  const hosts = hostChoPhep(process.env.R2_PUBLIC_URL);
  const luc = new Date().toISOString();
  let cu: BanAnh | null = null;
  let moi: BanAnh | null = null;
  try {
    await c.sdb.$transaction(async (tx) => {
      const dongLs = await tx.sitePageContent.findUnique({ where: khoa(PUB_ANH_VT_LS_PAGE_KEY, vt), select: { contentValue: true } });
      const chay = await docChay(tx, vt, hosts);
      const kq = khoiPhucTuLichSu(phanTichLichSu(dongLs?.contentValue, hosts), chiSo, chay, luc);
      if (!kq) throw new Error("KHONG_CO_BAN");
      if (kq.chay.loai === "mac-dinh" && (await anhChungLaAnhNghi(tx, v.ma, hosts))) throw new Error("ANH_NGHI");
      await ghiLichSu(tx, vt, dongGoiLichSu(kq.lichSu), c.uid);
      await ghiBanChay(tx, vt, kq.chay, c.uid);
      cu = chay;
      moi = kq.chay;
    });
  } catch (e) {
    if (e instanceof Error && e.message === "KHONG_CO_BAN") return { ok: false, error: "Không còn bản này trong lịch sử" };
    if (e instanceof Error && e.message === "ANH_NGHI") return { ok: false, error: LOI_ANH_NGHI };
    throw e;
  }
  await audit(c, vt, "pub-anh-vt.restored", { oldValues: { anh: nhanBan(cu) }, newValues: { anh: nhanBan(moi), trang: v.trang } });
  revalidatePath("/", "layout");
  revalidatePath(DUONG_ADMIN);
  return { ok: true };
}

/** Ảnh khung bài viết nằm ở MỌI trang `/tin-tuc/<slug>` ⇒ xem trước trên bài đã đăng mới nhất; chưa có bài (hoặc slug lạ) ⇒ `/tin-tuc`. */
async function trangBaiMoiNhat(sdb: ReturnType<typeof scopedDb>): Promise<string> {
  let bai: { slug: string } | null = null;
  try {
    bai = await sdb.news.findFirst({ where: { isPublished: true }, orderBy: { publishedAt: "desc" }, select: { slug: true } });
  } catch {
    // không đọc được bài ⇒ giữ null ⇒ mở /tin-tuc (xem trước vẫn mở được)
  }
  const duong = bai ? `/tin-tuc/${bai.slug}` : "/tin-tuc";
  return duongXemTruocAnToan(duong) === duong ? duong : "/tin-tuc";
}

/** Link XEM TRƯỚC: mở đúng trang có vị trí (vé HMAC 30 phút, cùng route `/api/pub-anh/xem-truoc` với ảnh theo mã). */
export async function taoLinkXemTruocViTriAction(input: unknown): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const c = await cong();
  if (!c.ok) return c;
  const p = oSchema.safeParse(input);
  const v = p.success ? layViTri(p.data.vt) : null;
  if (!v) return { ok: false, error: KHONG_CO_VI_TRI };
  const ve = taoVe(getSigningSecret(), Date.now(), { uid: c.uid, tv: c.tv }); // vé gắn người phát (Owner 05/12 mục 4)
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "").toLowerCase();
  const goc = host === "admin.satarobo.vn" ? "https://satarobo.vn" : "";
  const q = new URLSearchParams({ ve, p: v.trang === TRANG_BAI_MOI_NHAT ? await trangBaiMoiNhat(c.sdb) : v.trang });
  return { ok: true, url: `${goc}/api/pub-anh/xem-truoc?${q.toString()}` };
}

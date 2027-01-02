"use server";

/**
 * TRANG /nhuong-quyen — nháp → DUYỆT (Owner 10/12/2026 «Hoàn thiện Public Site V3» mục C: số liệu thương mại chỉ lên trang khi SUPER_ADMIN duyệt).
 *
 *  - Lưu / bỏ nháp / đưa bản cũ vào nháp: `site-content:edit` (Marketing HO soạn).
 *  - DUYỆT & XUẤT BẢN: `franchise:approve` (v1 + v2 chỉ SUPER_ADMIN). Đây là đường DUY NHẤT ghi bản chạy `nhuong-quyen` — cửa JSON thô
 *    `saveSiteContentAction` từ chối pageKey này.
 *  - Mỗi mục kiểm lại bằng CHÍNH schema của trang công khai (`kiemNoiDungJson`) ở cả lưu nháp lẫn lúc duyệt.
 *  - Duyệt kèm bản nháp người duyệt đang nhìn: nháp vừa đổi ⇒ từ chối (không duyệt thứ chưa xem).
 *  - Giao dịch từ chối = `throw` trước phép ghi đầu; AuditLog `NhuongQuyenNoiDung`.
 */
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireLiveSession } from "@/lib/auth/live-session";
import { resolveActor } from "@/lib/auth/actor";
import { assertPermission } from "@/lib/auth/check-permission";
import { scopedDb } from "@/lib/db-scope";
import { writeAudit } from "@/lib/audit/audit-log";
import { kiemNoiDungJson } from "@/lib/public-site/noi-dung-trang";
import {
  MUC_NQ,
  NQ_KHOA_NHAP,
  NQ_LS,
  NQ_NHAP,
  NQ_TRANG,
  NHAN_MUC_NQ,
  banTuDongChay,
  dayVaoLichSuNq,
  dongGoiBanNq,
  mucKhacNhau,
  phanTichBanNq,
  phanTichLichSuNq,
  type BanTrangNq,
} from "@/lib/doi-tac-nhuong-quyen/noi-dung-thuan";

type KetQua = { ok: true } | { ok: false; error: string };

const DUONG_ADMIN = "/site-content/nhuong-quyen";
const TRAN_NHAP = 400_000;

const mucObj = z.record(z.string(), z.unknown()).nullable();
const luuNhapSchema = z.strictObject({ ban: z.strictObject(Object.fromEntries(MUC_NQ.map((m) => [m, mucObj])) as Record<(typeof MUC_NQ)[number], typeof mucObj>) });
const duyetSchema = z.strictObject({ nhapDaXem: z.string().max(TRAN_NHAP) });
const lichSuSchema = z.strictObject({ chiSo: z.number().int().min(0).max(20) });

type Sdb = ReturnType<typeof scopedDb>;
type Tx = Parameters<Parameters<Sdb["$transaction"]>[0]>[0];
type Cong = { ok: true; uid: string; ten: string; sdb: Sdb } | { ok: false; error: string };

async function cong(quyen: "site-content:edit" | "franchise:approve"): Promise<Cong> {
  const session = await requireLiveSession();
  if (!session?.user) return { ok: false, error: "Chưa đăng nhập hoặc phiên đã hết hiệu lực — hãy đăng nhập lại" };
  try {
    await assertPermission(quyen);
  } catch {
    return { ok: false, error: quyen === "franchise:approve" ? "Chỉ Quản trị tối cao được duyệt nội dung trang nhượng quyền" : "Không có quyền" };
  }
  return { ok: true, uid: session.user.id, ten: session.user.name ?? session.user.email ?? "Người dùng", sdb: scopedDb(await resolveActor(session.user.id)) };
}

function audit(c: { uid: string; ten: string }, action: string, newValues: Record<string, unknown>) {
  return writeAudit({ actor: { id: c.uid, name: c.ten }, module: "site-content", entityType: "NhuongQuyenNoiDung", entityId: NQ_TRANG, action, newValues }).catch(() => {});
}

/** Kiểm cả trang bằng schema công khai. Trả lỗi ĐẦU TIÊN kèm tên mục (để người sửa biết chỗ). */
function loiBan(b: BanTrangNq): string | null {
  for (const m of MUC_NQ) {
    const v = b[m];
    if (v === null) continue;
    const kq = kiemNoiDungJson(NQ_TRANG, m, JSON.stringify(v));
    if (!kq.ok) return `${NHAN_MUC_NQ[m]}: ${kq.error}`;
  }
  return null;
}

const khoaNhap = (pageKey: string) => ({ pageKey_contentKey: { pageKey, contentKey: NQ_KHOA_NHAP } });

async function ghiNhap(tx: Tx, v: string, uid: string) {
  await tx.sitePageContent.upsert({ where: khoaNhap(NQ_NHAP), update: { contentValue: v, updatedById: uid }, create: { pageKey: NQ_NHAP, contentKey: NQ_KHOA_NHAP, contentValue: v, updatedById: uid } });
}

async function docChay(tx: Tx): Promise<BanTrangNq> {
  const dong = await tx.sitePageContent.findMany({ where: { pageKey: NQ_TRANG }, select: { contentKey: true, contentValue: true } });
  return banTuDongChay(dong);
}

/** LƯU NHÁP cả trang (form). Sai schema ở mục nào ⇒ báo mục đó, KHÔNG ghi. */
export async function luuNhapNqAction(input: unknown): Promise<KetQua> {
  const c = await cong("site-content:edit");
  if (!c.ok) return c;
  const p = luuNhapSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "Dữ liệu gửi lên không hợp lệ" };
  const ban = p.data.ban as BanTrangNq;
  const loi = loiBan(ban);
  if (loi) return { ok: false, error: loi };
  const chuoi = dongGoiBanNq(ban);
  if (chuoi.length > TRAN_NHAP) return { ok: false, error: "Nội dung quá dài" };
  await c.sdb.$transaction(async (tx) => ghiNhap(tx, chuoi, c.uid));
  await audit(c, "nq-noi-dung.draft-saved", { mucCoNoiDung: MUC_NQ.filter((m) => ban[m] !== null) });
  revalidatePath(DUONG_ADMIN);
  return { ok: true };
}

export async function boNhapNqAction(): Promise<KetQua> {
  const c = await cong("site-content:edit");
  if (!c.ok) return c;
  await c.sdb.sitePageContent.deleteMany({ where: { pageKey: NQ_NHAP, contentKey: NQ_KHOA_NHAP } });
  await audit(c, "nq-noi-dung.draft-discarded", {});
  revalidatePath(DUONG_ADMIN);
  return { ok: true };
}

/** Đưa bản thứ `chiSo` của lịch sử vào NHÁP (vẫn phải duyệt mới lên trang — khôi phục không phải cửa vòng qua duyệt). */
export async function nhapTuLichSuNqAction(input: unknown): Promise<KetQua> {
  const c = await cong("site-content:edit");
  if (!c.ok) return c;
  const p = lichSuSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "Không còn bản này trong lịch sử" };
  try {
    await c.sdb.$transaction(async (tx) => {
      const ls = await tx.sitePageContent.findUnique({ where: khoaNhap(NQ_LS), select: { contentValue: true } });
      const muc = phanTichLichSuNq(ls?.contentValue)[p.data.chiSo];
      if (!muc) throw new Error("KHONG_CO_BAN");
      await ghiNhap(tx, dongGoiBanNq(muc.ban), c.uid);
    });
  } catch (e) {
    if (e instanceof Error && e.message === "KHONG_CO_BAN") return { ok: false, error: "Không còn bản này trong lịch sử" };
    throw e;
  }
  await audit(c, "nq-noi-dung.draft-from-history", { chiSo: p.data.chiSo });
  revalidatePath(DUONG_ADMIN);
  return { ok: true };
}

/** DUYỆT & XUẤT BẢN, một giao dịch: bản chạy vào đầu lịch sử (≤ 10) → nháp thành bản chạy (mục null = xoá dòng) → xoá nháp. */
export async function duyetXuatBanNqAction(input: unknown): Promise<KetQua> {
  const c = await cong("franchise:approve");
  if (!c.ok) return c;
  const p = duyetSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "Yêu cầu không hợp lệ" };
  let khac: string[] = [];
  try {
    await c.sdb.$transaction(async (tx) => {
      const dongNhap = await tx.sitePageContent.findUnique({ where: khoaNhap(NQ_NHAP), select: { contentValue: true } });
      if (!dongNhap) throw new Error("KHONG_CO_NHAP");
      if (dongNhap.contentValue !== p.data.nhapDaXem) throw new Error("NHAP_VUA_DOI");
      const nhap = phanTichBanNq(dongNhap.contentValue);
      if (!nhap || loiBan(nhap)) throw new Error("NHAP_HONG");
      const chay = await docChay(tx);
      khac = mucKhacNhau(chay, nhap);
      const ls = await tx.sitePageContent.findUnique({ where: khoaNhap(NQ_LS), select: { contentValue: true } });
      const lsMoi = JSON.stringify(dayVaoLichSuNq(phanTichLichSuNq(ls?.contentValue), { luc: new Date().toISOString(), boi: c.ten, ban: chay }));
      await tx.sitePageContent.upsert({ where: khoaNhap(NQ_LS), update: { contentValue: lsMoi, updatedById: c.uid }, create: { pageKey: NQ_LS, contentKey: NQ_KHOA_NHAP, contentValue: lsMoi, updatedById: c.uid } });
      for (const m of MUC_NQ) {
        const v = nhap[m];
        if (v === null) {
          await tx.sitePageContent.deleteMany({ where: { pageKey: NQ_TRANG, contentKey: m } });
        } else {
          const s = JSON.stringify(v);
          await tx.sitePageContent.upsert({
            where: { pageKey_contentKey: { pageKey: NQ_TRANG, contentKey: m } },
            update: { contentValue: s, updatedById: c.uid },
            create: { pageKey: NQ_TRANG, contentKey: m, contentValue: s, updatedById: c.uid },
          });
        }
      }
      await tx.sitePageContent.deleteMany({ where: { pageKey: NQ_NHAP, contentKey: NQ_KHOA_NHAP } });
    });
  } catch (e) {
    if (e instanceof Error && e.message === "KHONG_CO_NHAP") return { ok: false, error: "Chưa có bản nháp để duyệt" };
    if (e instanceof Error && e.message === "NHAP_VUA_DOI") return { ok: false, error: "Bản nháp vừa được sửa — hãy tải lại trang, xem lại rồi duyệt" };
    if (e instanceof Error && e.message === "NHAP_HONG") return { ok: false, error: "Bản nháp không hợp lệ — người soạn cần lưu nháp lại" };
    throw e;
  }
  await audit(c, "nq-noi-dung.approved", { mucThayDoi: khac });
  revalidatePath("/nhuong-quyen");
  revalidatePath(DUONG_ADMIN);
  return { ok: true };
}

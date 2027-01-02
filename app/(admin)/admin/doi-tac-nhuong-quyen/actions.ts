"use server";

/**
 * ĐỐI TÁC NHƯỢNG QUYỀN — xử lý hồ sơ (Owner 10/12/2026 «Hoàn thiện Public Site V3» mục C).
 *
 *  - Đổi giai đoạn / giao người / ghi chú: `franchise:edit` (SUPER_ADMIN + HO_SALE). Luật chuyển giai đoạn ở `lib/doi-tac-nhuong-quyen/thuan.ts`
 *    (nguồn duy nhất); từ chối bắt buộc lý do. Đổi giai đoạn chỉ ăn khi hồ sơ CÒN ở giai đoạn người bấm đang nhìn (hai người bấm cùng lúc ⇒ người sau bị từ chối).
 *  - Giấy tờ: CHỈ `franchise:docs` (SUPER_ADMIN). Người được giao hồ sơ KHÔNG còn ngoại lệ (hotfix 17/12/2026): `giaoNguoiAction` chỉ đòi
 *    `franchise:edit` nên người có `edit` tự giao hồ sơ cho chính mình rồi đọc / tải giấy tờ — `franchise:docs` mất tác dụng. Kho riêng tư `R2_FRANCHISE_BUCKET_NAME`;
 *    chưa cấu hình ⇒ báo «chưa cấu hình kho», KHÔNG lùi về bucket công khai.
 *  - Mọi thay đổi: một dòng `FranchiseProspectLog` (dòng thời gian của hồ sơ) trong CÙNG giao dịch + AuditLog `FranchiseProspect` sau commit.
 *  - Hồ sơ toàn cục Hội sở (không thuộc SCOPED_MODELS) ⇒ `scopedDb` pass-through; rào = quyền.
 */
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireLiveSession } from "@/lib/auth/live-session";
import { resolveActor } from "@/lib/auth/actor";
import { assertPermission, checkPermission } from "@/lib/auth/check-permission";
import { scopedDb } from "@/lib/db-scope";
import { writeAudit } from "@/lib/audit/audit-log";
import { nguoiCoQuyen } from "@/lib/ai-lead/dich-vu/thong-bao";
import { chuyenHopLe, doiGiaiDoanSchema, ghiChuSchema, giaoNguoiSchema, laGiaiDoanMo } from "@/lib/doi-tac-nhuong-quyen/thuan";
import { LOAI_TEP_DOI_TAC, MIME_TEP_DOI_TAC, TIEN_TO_TEP_DOI_TAC, TRAN_CO_TEP_DOI_TAC, laKhoaTepDoiTac, taoKhoaTepDoiTac, tenTepAnToan } from "@/lib/doi-tac-nhuong-quyen/tep";
import { khoDoiTacDaCauHinh, kyUrlTaiLenDoiTac, xacMinhTepDoiTac } from "@/lib/doi-tac-nhuong-quyen/kho-tep";

type KetQua = { ok: true } | { ok: false; error: string };

const DUONG = "/doi-tac-nhuong-quyen";
const TTL_TAI_LEN = 300;
const KHO_CHUA_CAU_HINH = "Kho giấy tờ đối tác chưa cấu hình (R2_FRANCHISE_BUCKET_NAME) — báo người vận hành. Không tải lên được.";

type Sdb = ReturnType<typeof scopedDb>;
type Cong = { ok: true; uid: string; ten: string; sdb: Sdb } | { ok: false; error: string };

async function cong(quyen: "franchise:edit" | "franchise:view"): Promise<Cong> {
  const session = await requireLiveSession();
  if (!session?.user) return { ok: false, error: "Chưa đăng nhập hoặc phiên đã hết hiệu lực — hãy đăng nhập lại" };
  try {
    await assertPermission(quyen);
  } catch {
    return { ok: false, error: "Không có quyền" };
  }
  return { ok: true, uid: session.user.id, ten: session.user.name ?? session.user.email ?? "Người dùng", sdb: scopedDb(await resolveActor(session.user.id)) };
}

function audit(c: { uid: string; ten: string }, id: string, action: string, newValues: Record<string, unknown>, oldValues?: Record<string, unknown>) {
  return writeAudit({ actor: { id: c.uid, name: c.ten }, module: "crm", entityType: "FranchiseProspect", entityId: id, action, newValues, oldValues }).catch(() => {});
}

const loiTheoMa: Record<string, string> = {
  KHONG_THAY: "Không tìm thấy hồ sơ",
  SAI_CHUYEN: "Không chuyển được sang giai đoạn này từ giai đoạn hiện tại",
  VUA_DOI: "Hồ sơ vừa được người khác đổi giai đoạn — tải lại trang rồi thử lại",
  DA_DONG: "Hồ sơ đã đóng (đã ký / từ chối) — mở lại trước khi giao người",
};
function maLoi(e: unknown): string | null {
  return e instanceof Error && Object.prototype.hasOwnProperty.call(loiTheoMa, e.message) ? loiTheoMa[e.message]! : null;
}

export async function doiGiaiDoanAction(input: unknown): Promise<KetQua> {
  const c = await cong("franchise:edit");
  if (!c.ok) return c;
  const p = doiGiaiDoanSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  const { id, den, lyDo } = p.data;
  let tu = "";
  try {
    await c.sdb.$transaction(async (tx) => {
      const hs = await tx.franchiseProspect.findFirst({ where: { id, deletedAt: null }, select: { stage: true } });
      if (!hs) throw new Error("KHONG_THAY");
      if (!chuyenHopLe(hs.stage, den)) throw new Error("SAI_CHUYEN");
      const r = await tx.franchiseProspect.updateMany({
        where: { id, stage: hs.stage, deletedAt: null },
        data: { stage: den, stageChangedAt: new Date(), lyDoTuChoi: den === "TU_CHOI" ? lyDo : null },
      });
      if (r.count !== 1) throw new Error("VUA_DOI");
      await tx.franchiseProspectLog.create({
        data: { prospectId: id, loai: "DOI_GIAI_DOAN", tuGiaiDoan: hs.stage, denGiaiDoan: den, noiDung: den === "TU_CHOI" ? lyDo : null, actorId: c.uid, actorName: c.ten },
      });
      tu = hs.stage;
    });
  } catch (e) {
    const m = maLoi(e);
    if (m) return { ok: false, error: m };
    throw e;
  }
  await audit(c, id, "franchise.stage-changed", { stage: den }, { stage: tu });
  revalidatePath(DUONG);
  revalidatePath(`${DUONG}/${id}`);
  return { ok: true };
}

/** Người nhận được giao = người có `franchise:edit` qua vai còn hiệu lực (nguồn quyền RBAC v2), tài khoản còn hoạt động. */
export async function giaoNguoiAction(input: unknown): Promise<KetQua> {
  const c = await cong("franchise:edit");
  if (!c.ok) return c;
  const p = giaoNguoiSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "Dữ liệu không hợp lệ" };
  const { id, nguoiId } = p.data;
  let tenMoi: string | null = null;
  if (nguoiId) {
    const duocGiao = await nguoiCoQuyen("franchise:edit", new Date());
    if (!duocGiao.includes(nguoiId)) return { ok: false, error: "Người này không có quyền xử lý hồ sơ đối tác" };
    const u = await c.sdb.user.findFirst({ where: { id: nguoiId, isActive: true, deletedAt: null }, select: { name: true, email: true } });
    if (!u) return { ok: false, error: "Không tìm thấy người được giao" };
    tenMoi = u.name ?? u.email ?? nguoiId;
  }
  let cu: string | null = null;
  try {
    await c.sdb.$transaction(async (tx) => {
      const hs = await tx.franchiseProspect.findFirst({ where: { id, deletedAt: null }, select: { stage: true, assignedToId: true } });
      if (!hs) throw new Error("KHONG_THAY");
      if (!laGiaiDoanMo(hs.stage)) throw new Error("DA_DONG");
      await tx.franchiseProspect.update({ where: { id }, data: { assignedToId: nguoiId, assignedToName: tenMoi } });
      await tx.franchiseProspectLog.create({
        data: { prospectId: id, loai: "GIAO", noiDung: tenMoi ? `Giao cho ${tenMoi}` : "Bỏ giao", actorId: c.uid, actorName: c.ten, duLieu: { tu: hs.assignedToId, den: nguoiId } },
      });
      cu = hs.assignedToId;
    });
  } catch (e) {
    const m = maLoi(e);
    if (m) return { ok: false, error: m };
    throw e;
  }
  await audit(c, id, "franchise.assigned", { assignedToId: nguoiId }, { assignedToId: cu });
  revalidatePath(DUONG);
  revalidatePath(`${DUONG}/${id}`);
  return { ok: true };
}

export async function ghiChuAction(input: unknown): Promise<KetQua> {
  const c = await cong("franchise:edit");
  if (!c.ok) return c;
  const p = ghiChuSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "Ghi chú trống hoặc quá dài (≤ 2000 ký tự)" };
  const { id, noiDung } = p.data;
  try {
    await c.sdb.$transaction(async (tx) => {
      const hs = await tx.franchiseProspect.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
      if (!hs) throw new Error("KHONG_THAY");
      await tx.franchiseProspectLog.create({ data: { prospectId: id, loai: "GHI_CHU", noiDung, actorId: c.uid, actorName: c.ten } });
      await tx.franchiseProspect.update({ where: { id }, data: { updatedAt: new Date() } });
    });
  } catch (e) {
    const m = maLoi(e);
    if (m) return { ok: false, error: m };
    throw e;
  }
  // Không chép nội dung ghi chú vào AuditLog (nhiều người đọc hơn hồ sơ).
  await audit(c, id, "franchise.note-added", { doDai: noiDung.length });
  revalidatePath(`${DUONG}/${id}`);
  return { ok: true };
}

// ── Giấy tờ ──────────────────────────────────────────────────────────────────

type CongTep = { ok: true; uid: string; ten: string; sdb: Sdb } | { ok: false; error: string };

/** Cổng giấy tờ theo HỒ SƠ (gọi SAU `cong("franchise:view")` + parse): CHỈ `franchise:docs` — KHÔNG có ngoại lệ người được giao. Không thấy / không đủ quyền ⇒ cùng một câu (không lộ tồn tại). */
async function congTep(c: { uid: string; ten: string; sdb: Sdb }, prospectId: string): Promise<CongTep> {
  const hs = await c.sdb.franchiseProspect.findFirst({ where: { id: prospectId, deletedAt: null }, select: { id: true } });
  if (!hs) return { ok: false, error: "Không tìm thấy hồ sơ hoặc không có quyền với giấy tờ của hồ sơ này" };
  if (!(await checkPermission("franchise:docs"))) return { ok: false, error: "Không tìm thấy hồ sơ hoặc không có quyền với giấy tờ của hồ sơ này" };
  return { ok: true, ...c };
}

const xinTaiLenSchema = z.strictObject({
  id: z.string().min(1).max(40),
  tenTep: z.string().min(1).max(300),
  loai: z.enum(LOAI_TEP_DOI_TAC),
  kichThuoc: z.number().int().min(1).max(TRAN_CO_TEP_DOI_TAC),
});

/** Bước 1 tải lên: cấp URL PUT ký sẵn 5 phút cho một khoá do MÁY CHỦ sinh. */
export async function xinTaiLenTepAction(input: unknown): Promise<{ ok: true; url: string; khoa: string; mime: string } | { ok: false; error: string }> {
  const c0 = await cong("franchise:view");
  if (!c0.ok) return c0;
  const p = xinTaiLenSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "Tệp không hợp lệ (PDF / JPG / PNG / DOCX, tối đa 15 MB)" };
  const c = await congTep(c0, p.data.id);
  if (!c.ok) return c;
  if (!khoDoiTacDaCauHinh()) return { ok: false, error: KHO_CHUA_CAU_HINH };
  const khoa = taoKhoaTepDoiTac(p.data.id, p.data.loai, randomBytes(16).toString("hex"));
  const url = await kyUrlTaiLenDoiTac(khoa, p.data.loai, TTL_TAI_LEN);
  return { ok: true, url, khoa, mime: MIME_TEP_DOI_TAC[p.data.loai] };
}

const xacNhanSchema = z.strictObject({ id: z.string().min(1).max(40), khoa: z.string().max(200), tenTep: z.string().min(1).max(300), loai: z.enum(LOAI_TEP_DOI_TAC) });

/** Bước 2: xác minh tệp thật trên kho (cỡ + byte đầu) rồi mới ghi hồ sơ. Khoá phải thuộc ĐÚNG hồ sơ này. */
export async function xacNhanTaiLenTepAction(input: unknown): Promise<KetQua> {
  const c0 = await cong("franchise:view");
  if (!c0.ok) return c0;
  const p = xacNhanSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "Yêu cầu không hợp lệ" };
  const c = await congTep(c0, p.data.id);
  if (!c.ok) return c;
  if (!khoDoiTacDaCauHinh()) return { ok: false, error: KHO_CHUA_CAU_HINH };
  const { id, khoa, loai } = p.data;
  if (!laKhoaTepDoiTac(khoa) || !khoa.startsWith(`${TIEN_TO_TEP_DOI_TAC}${id}/`) || !khoa.endsWith(`.${loai}`)) return { ok: false, error: "Khoá tệp không thuộc hồ sơ này" };
  const kq = await xacMinhTepDoiTac(khoa, loai);
  if (!kq.ok) return { ok: false, error: kq.thongDiep };
  const tenTep = tenTepAnToan(p.data.tenTep);
  let tepId = "";
  try {
    await c.sdb.$transaction(async (tx) => {
      const hs = await tx.franchiseProspect.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
      if (!hs) throw new Error("KHONG_THAY");
      const t = await tx.franchiseDocument.create({
        data: { prospectId: id, khoaTep: khoa, tenTep, mime: MIME_TEP_DOI_TAC[loai], kichThuoc: kq.co, uploadedById: c.uid, uploadedByName: c.ten },
        select: { id: true },
      });
      await tx.franchiseProspectLog.create({ data: { prospectId: id, loai: "TAI_LEN_TEP", noiDung: tenTep, actorId: c.uid, actorName: c.ten, duLieu: { tepId: t.id } } });
      tepId = t.id;
    });
  } catch (e) {
    const m = maLoi(e);
    if (m) return { ok: false, error: m };
    throw e;
  }
  await audit(c, id, "franchise.doc-uploaded", { tepId, loai, kichThuoc: kq.co });
  revalidatePath(`${DUONG}/${id}`);
  return { ok: true };
}

const xoaTepSchema = z.strictObject({ id: z.string().min(1).max(40), tepId: z.string().min(1).max(40) });

/** Gỡ giấy tờ khỏi hồ sơ = XOÁ MỀM (đánh dấu `deletedAt`); tệp trên kho giữ nguyên để truy vết. */
export async function xoaTepAction(input: unknown): Promise<KetQua> {
  const c0 = await cong("franchise:view");
  if (!c0.ok) return c0;
  const p = xoaTepSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "Yêu cầu không hợp lệ" };
  const c = await congTep(c0, p.data.id);
  if (!c.ok) return c;
  const { id, tepId } = p.data;
  try {
    await c.sdb.$transaction(async (tx) => {
      const t = await tx.franchiseDocument.findFirst({ where: { id: tepId, prospectId: id, deletedAt: null }, select: { tenTep: true } });
      if (!t) throw new Error("KHONG_THAY");
      await tx.franchiseDocument.update({ where: { id: tepId }, data: { deletedAt: new Date() } });
      await tx.franchiseProspectLog.create({ data: { prospectId: id, loai: "XOA_TEP", noiDung: t.tenTep, actorId: c.uid, actorName: c.ten, duLieu: { tepId } } });
    });
  } catch (e) {
    if (e instanceof Error && e.message === "KHONG_THAY") return { ok: false, error: "Không tìm thấy giấy tờ" };
    throw e;
  }
  await audit(c, id, "franchise.doc-removed", { tepId });
  revalidatePath(`${DUONG}/${id}`);
  return { ok: true };
}

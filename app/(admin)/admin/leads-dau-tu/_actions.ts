"use server";

/**
 * LEADS ĐẦU TƯ — thao tác ghi. Xem = `investor-leads:view`, ghi = `investor-leads:edit` (chỉ SUPER_ADMIN).
 * Nhật ký AuditLog CHỈ ghi id + hành động, không ghi họ tên / SĐT / email.
 */
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireLiveSession } from "@/lib/auth/live-session";
import { resolveActor } from "@/lib/auth/actor";
import { assertPermission } from "@/lib/auth/check-permission";
import { scopedDb } from "@/lib/db-scope";
import { writeAudit } from "@/lib/audit/audit-log";
import { COOKIE_LOC } from "@/lib/dau-tu/loc";
import { TRANG_THAI } from "@/lib/dau-tu/thuan";
import { guiHoSoChiTiet, moiKyBaoMat } from "@/lib/dau-tu/bao-mat";
import { datDangDung } from "@/lib/dau-tu/tai-lieu";

const DUONG = "/leads-dau-tu";

async function cong(quyen: "investor-leads:view" | "investor-leads:edit") {
  const session = await requireLiveSession();
  if (!session?.user) throw new Error("Chưa đăng nhập hoặc phiên đã hết hiệu lực");
  await assertPermission(quyen);
  return { uid: session.user.id, ten: session.user.name ?? "Người dùng", sdb: scopedDb(await resolveActor(session.user.id)) };
}
const audit = (c: { uid: string; ten: string }, id: string, action: string) =>
  writeAudit({ actor: { id: c.uid, name: c.ten }, module: "crm", entityType: "InvestorLead", entityId: id, action }).catch(() => {});

const chu = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/** Bộ lọc: tên + SĐT vào cookie (không đưa dữ liệu cá nhân lên URL), phần còn lại lên URL. */
export async function locAction(fd: FormData): Promise<void> {
  await cong("investor-leads:view");
  const kho = await cookies();
  const ten = chu(fd, "ten").slice(0, 80);
  const sdt = chu(fd, "sdt").slice(0, 30);
  if (ten || sdt) kho.set(COOKIE_LOC, JSON.stringify({ ten, sdt }), { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 8 * 3600 });
  else kho.delete(COOKIE_LOC);
  const q = new URLSearchParams();
  for (const k of ["tab", "tu", "den", "tt", "dkTu", "dkDen", "sx"]) if (chu(fd, k)) q.set(k, chu(fd, k));
  const tinh = fd.getAll("tinh").map(String).filter(Boolean);
  if (tinh.length) q.set("tinh", tinh.join(","));
  redirect(`${DUONG}?${q.toString()}`);
}

export async function xoaLocAction(fd: FormData): Promise<void> {
  await cong("investor-leads:view");
  (await cookies()).delete(COOKIE_LOC);
  redirect(`${DUONG}?tab=${chu(fd, "tab") === "nhuong-quyen" ? "nhuong-quyen" : "funding"}`);
}

const idSchema = z.string().min(1).max(40);

export async function doiTrangThaiAction(fd: FormData): Promise<void> {
  const c = await cong("investor-leads:edit");
  const p = z.object({ id: idSchema, den: z.enum(TRANG_THAI) }).parse({ id: chu(fd, "id"), den: chu(fd, "den") });
  await c.sdb.$transaction(async (tx) => {
    const hs = await tx.investorLead.findUniqueOrThrow({ where: { id: p.id }, select: { trangThai: true } });
    if (hs.trangThai === p.den) return;
    await tx.investorLead.update({ where: { id: p.id }, data: { trangThai: p.den } });
    await tx.investorLeadLog.create({ data: { leadId: p.id, loai: "DOI_TRANG_THAI", actorId: c.uid, actorName: c.ten, duLieu: { tu: hs.trangThai, den: p.den } } });
  });
  await audit(c, p.id, "DOI_TRANG_THAI");
  revalidatePath(`${DUONG}/${p.id}`);
}

export async function ghiChuAction(fd: FormData): Promise<void> {
  const c = await cong("investor-leads:edit");
  const p = z.object({ id: idSchema, noiDung: z.string().min(1).max(2000) }).safeParse({ id: chu(fd, "id"), noiDung: chu(fd, "noiDung") });
  if (!p.success) return;
  await c.sdb.investorLeadLog.create({ data: { leadId: p.data.id, loai: "GHI_CHU", noiDung: p.data.noiDung, actorId: c.uid, actorName: c.ten } });
  await audit(c, p.data.id, "GHI_CHU");
  revalidatePath(`${DUONG}/${p.data.id}`);
}

/** Xoá hẳn theo yêu cầu của người đăng ký (nhật ký kèm theo cũng xoá). Bắt buộc đánh dấu xác nhận. */
export async function xoaHoSoAction(fd: FormData): Promise<void> {
  const c = await cong("investor-leads:edit");
  const id = idSchema.parse(chu(fd, "id"));
  if (chu(fd, "xacNhan") !== "co") return;
  await c.sdb.investorLead.delete({ where: { id } });
  await audit(c, id, "XOA");
  redirect(`${DUONG}?tab=funding`);
}

export async function moiBaoMatAction(fd: FormData): Promise<void> {
  const c = await cong("investor-leads:edit");
  const id = idSchema.parse(chu(fd, "id"));
  const r = await moiKyBaoMat(id, { id: c.uid, ten: c.ten });
  await audit(c, id, "MOI_BAO_MAT");
  redirect(`${DUONG}/${id}?tb=${encodeURIComponent(r.ok ? "Đã gửi thư mời ký bảo mật." : r.error)}`);
}

export async function guiLaiHoSoAction(fd: FormData): Promise<void> {
  const c = await cong("investor-leads:edit");
  const id = idSchema.parse(chu(fd, "id"));
  const nda = await c.sdb.investorNda.findFirst({ where: { leadId: id, dongYLuc: { not: null } }, orderBy: { dongYLuc: "desc" }, select: { id: true } });
  const loi = nda ? await guiHoSoChiTiet(nda.id) : "Chưa có xác nhận bảo mật";
  await audit(c, id, "GUI_HO_SO");
  redirect(`${DUONG}/${id}?tb=${encodeURIComponent(loi ?? "Đã gửi hồ sơ chi tiết.")}`);
}

export async function dungBanNayAction(fd: FormData): Promise<void> {
  const c = await cong("investor-leads:edit");
  const id = idSchema.parse(chu(fd, "id"));
  await datDangDung(id);
  await writeAudit({ actor: { id: c.uid, name: c.ten }, module: "crm", entityType: "InvestorDocument", entityId: id, action: "DUNG_BAN_NAY" }).catch(() => {});
  revalidatePath(`${DUONG}/tai-lieu`);
}

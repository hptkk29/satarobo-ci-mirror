"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { checkPermission } from "@/lib/auth/check-permission";
import { rateLimit } from "@/lib/rate-limit";
import { hopThuSchema, LOAI_HOP, zaloSchema } from "@/lib/agent-caidat/cau-hinh";
import { docCauHinh, ghiCauHinh } from "@/lib/agent-caidat/kho";
import { coKhoa, maHoaMatKhau } from "@/lib/agent-caidat/khoa";
import { guiThuTuHop } from "@/lib/agent-caidat/gui-thu";
import { guiZaloNguoiNhan, layNickZalo, timThreadNguoiNhan } from "@/lib/agent-caidat/gui-zalo";

export type KetQua = { ok: boolean; loi?: string; ghiChu?: string };

/** Mọi action ghi/gửi đều đòi settings:edit (chỉ Quản trị tối cao). */
async function nguoiSua(): Promise<{ id: string; name: string } | null> {
  const session = await auth();
  if (!session?.user) return null;
  if (!(await checkPermission("settings:edit"))) return null;
  return { id: session.user.id, name: session.user.name ?? "" };
}
const CAM: KetQua = { ok: false, loi: "Không có quyền" };
const loiZod = (e: z.ZodError): KetQua => ({ ok: false, loi: e.issues[0]?.message ?? "Dữ liệu không hợp lệ" });

const luuHopSchema = z.object({
  loai: z.enum(LOAI_HOP),
  hop: hopThuSchema.omit({ matKhauMaHoa: true }),
  matKhauMoi: z.string().max(200),
});

export async function luuHopThu(input: unknown): Promise<KetQua> {
  const nguoi = await nguoiSua();
  if (!nguoi) return CAM;
  const p = luuHopSchema.safeParse(input);
  if (!p.success) return loiZod(p.error);
  const { loai, hop, matKhauMoi } = p.data;
  if (matKhauMoi && !coKhoa()) return { ok: false, loi: "Máy chủ chưa đặt AGENT_KHOA_BI_MAT (≥ 32 ký tự) — chưa lưu được mật khẩu." };

  const c = await docCauHinh();
  const cu = c.hop[loai];
  // Đổi địa chỉ mà không nhập mật khẩu mới ⇒ bỏ mật khẩu cũ.
  const giuDuoc = cu.diaChi === hop.diaChi;
  c.hop[loai] = { ...hop, matKhauMaHoa: matKhauMoi ? maHoaMatKhau(loai, matKhauMoi) : giuDuoc ? cu.matKhauMaHoa : undefined };
  await ghiCauHinh(c, nguoi);
  revalidatePath("/admin/cai-dat-agent");
  return { ok: true, ghiChu: "Đã lưu." };
}

export async function luuZalo(input: unknown): Promise<KetQua> {
  const nguoi = await nguoiSua();
  if (!nguoi) return CAM;
  const p = zaloSchema.safeParse(input);
  if (!p.success) return loiZod(p.error);
  const c = await docCauHinh();
  c.zalo = p.data;
  await ghiCauHinh(c, nguoi);
  revalidatePath("/admin/cai-dat-agent");
  return { ok: true, ghiChu: "Đã lưu." };
}

const thuSchema = z.object({
  loai: z.enum(LOAI_HOP),
  den: z.email("Email người nhận không hợp lệ"),
  tieuDe: z.string().trim().min(1, "Thiếu tiêu đề").max(200),
  noiDung: z.string().trim().min(1, "Thiếu nội dung").max(20_000),
});

export async function guiThu(input: unknown): Promise<KetQua> {
  const nguoi = await nguoiSua();
  if (!nguoi) return CAM;
  const p = thuSchema.safeParse(input);
  if (!p.success) return loiZod(p.error);
  const rl = await rateLimit({ key: `agent-mail:${nguoi.id}`, max: 30, windowMs: 3_600_000 });
  if (!rl.success) return { ok: false, loi: "Đã gửi quá nhiều thư trong một giờ." };
  const { loai, ...thu } = p.data;
  const kq = await guiThuTuHop(loai, thu, nguoi);
  return kq.ok ? { ok: true, ghiChu: kq.ghiChu ?? "Máy chủ mail đã nhận thư." } : kq;
}

export async function guiZalo(noiDung: string): Promise<KetQua> {
  const nguoi = await nguoiSua();
  if (!nguoi) return CAM;
  const rl = await rateLimit({ key: `agent-zalo:${nguoi.id}`, max: 10, windowMs: 3_600_000 });
  if (!rl.success) return { ok: false, loi: "Đã gửi quá nhiều tin trong một giờ." };
  return guiZaloNguoiNhan(String(noiDung ?? "").slice(0, 2000));
}

export async function xemNick(orgCode: string): Promise<KetQua> {
  if (!(await nguoiSua())) return CAM;
  const kq = await layNickZalo(orgCode);
  if (!kq.ok) return kq;
  return { ok: true, ghiChu: kq.nick.map((n) => `${n.displayName ?? "(không tên)"} · ${n.status ?? "?"} · ${n.zcrmAccountId}`).join("\n") || "Không có nick nào." };
}

export async function timHoiThoai(input: { orgCode: string; so: string; nickId: string }): Promise<KetQua & { threadId?: string; nickId?: string }> {
  if (!(await nguoiSua())) return CAM;
  const kq = await timThreadNguoiNhan(input.orgCode, input.so, input.nickId);
  return kq.ok ? { ok: true, threadId: kq.threadId, nickId: kq.nickId, ghiChu: "Đã tìm thấy hội thoại — bấm Lưu để giữ." } : kq;
}

"use server";

/** Cửa công khai: không đăng nhập — quyền duy nhất là mã liên kết dùng một lần (lib/dau-tu/bao-mat.ts kiểm cờ, hạn, đã dùng). */
import { redirect } from "next/navigation";
import { after } from "next/server";
import { getRequestMetadata } from "@/lib/audit/headers";
import { guiHoSoChiTiet, xacNhanBaoMat } from "@/lib/dau-tu/bao-mat";

export async function xacNhanAction(fd: FormData): Promise<void> {
  const ma = String(fd.get("ma") ?? "").slice(0, 80);
  const { ip, userAgent } = await getRequestMetadata();
  const r = await xacNhanBaoMat({ ma, vanBanHash: String(fd.get("vanBanHash") ?? ""), hoTenKy: String(fd.get("hoTenKy") ?? ""), dongY: fd.get("dongY") === "co", ip: ip ?? null, userAgent: userAgent ?? null });
  const duong = `/dau-tu/bao-mat/${encodeURIComponent(ma)}`;
  if (!r.ok) redirect(r.loi === "het-han" ? duong : `${duong}?kq=${r.loi}`);
  after(async () => {
    await guiHoSoChiTiet(r.ndaId).catch(() => {});
  });
  redirect(`${duong}?kq=xong`);
}

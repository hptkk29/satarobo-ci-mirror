import "server-only";

/**
 * Tệp gửi nhà đầu tư, lưu trong DB riêng tư (bảng InvestorDocument). Đổi phiên bản = tải tệp mới ở admin, không cần phát hành web.
 * Mỗi loại chỉ một bản «đang dùng».
 */
import { createHash } from "node:crypto";
import { db } from "@/lib/db";

export const LOAI_TAI_LIEU = ["GIOI_THIEU", "HO_SO"] as const;
export type LoaiTaiLieu = (typeof LOAI_TAI_LIEU)[number];
export const NHAN_LOAI_TAI_LIEU: Record<LoaiTaiLieu, string> = {
  GIOI_THIEU: "Bản giới thiệu 1 trang (gửi kèm thư cảm ơn)",
  HO_SO: "Hồ sơ chi tiết (chỉ gửi sau khi xác nhận bảo mật)",
};
export const TRAN_CO_TAI_LIEU = 5 * 1024 * 1024;

export type TepGui = { filename: string; content: Buffer };

const TEN_GUI: Record<LoaiTaiLieu, string> = { GIOI_THIEU: "Sata-Robo-gioi-thieu", HO_SO: "Sata-Robo-ho-so-chi-tiet" };

export async function tepDangDung(loai: LoaiTaiLieu): Promise<(TepGui & { id: string }) | null> {
  const d = await db.investorDocument.findFirst({ where: { loai, dangDung: true }, orderBy: { createdAt: "desc" }, select: { id: true, phienBan: true, noiDung: true } });
  return d ? { id: d.id, filename: `${TEN_GUI[loai]}-${d.phienBan.replace(/[^\w.-]+/g, "-")}.pdf`, content: Buffer.from(d.noiDung) } : null;
}

export function kiemTepPdf(noiDung: Buffer): string | null {
  if (noiDung.length === 0) return "Tệp rỗng";
  if (noiDung.length > TRAN_CO_TAI_LIEU) return "Tệp quá lớn (tối đa 5 MB)";
  if (noiDung.subarray(0, 5).toString("latin1") !== "%PDF-") return "Chỉ nhận tệp PDF";
  return null;
}

/** Lưu phiên bản mới và đặt làm bản đang dùng. */
export async function luuTaiLieu(p: { loai: LoaiTaiLieu; phienBan: string; tenTep: string; noiDung: Buffer; nguoi: { id: string; ten: string } }): Promise<string> {
  return db.$transaction(async (tx) => {
    await tx.investorDocument.updateMany({ where: { loai: p.loai }, data: { dangDung: false } });
    const d = await tx.investorDocument.create({
      data: {
        loai: p.loai, phienBan: p.phienBan, tenTep: p.tenTep.slice(0, 200), sha256: createHash("sha256").update(p.noiDung).digest("hex"),
        kichThuoc: p.noiDung.length, noiDung: p.noiDung, dangDung: true, uploadedById: p.nguoi.id, uploadedByName: p.nguoi.ten,
      },
      select: { id: true },
    });
    return d.id;
  });
}

export async function datDangDung(id: string): Promise<void> {
  await db.$transaction(async (tx) => {
    const d = await tx.investorDocument.findUniqueOrThrow({ where: { id }, select: { loai: true } });
    await tx.investorDocument.updateMany({ where: { loai: d.loai }, data: { dangDung: false } });
    await tx.investorDocument.update({ where: { id }, data: { dangDung: true } });
  });
}

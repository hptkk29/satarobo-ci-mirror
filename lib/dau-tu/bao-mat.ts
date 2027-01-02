import "server-only";

/**
 * Xác nhận bảo mật → gửi hồ sơ chi tiết.
 * Tổng Giám đốc bấm mời → thư có liên kết riêng (chỉ lưu BĂM của mã, dùng một lần, hết hạn) → người nhận gõ tên + tích ô → hồ sơ gửi
 * tới ĐÚNG email đã đăng ký (không hiện tệp trên trang: ai cầm liên kết cũng không lấy được hồ sơ).
 */
import { createHash, randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { isDauTuNdaEnabled } from "@/lib/flags";
import { NDA, PHIEN_BAN_NDA, vanBanNda } from "./bao-mat-noi-dung";
import { guiTuHopIr } from "./gui-thu";
import { tepDangDung } from "./tai-lieu";
import { thuHoSo, thuMoiBaoMat } from "./thu-noi-dung";

export const SO_NGAY_HAN = 7;
const bam = (s: string) => createHash("sha256").update(s).digest("hex");
const ngu = (s: string): "vi" | "en" => (s === "en" ? "en" : "vi");
const diaChiWeb = () => (process.env.DAU_TU_SITE_URL || "https://satarobo.vn").replace(/\/$/, "");

export async function moiKyBaoMat(leadId: string, nguoi: { id: string; ten: string }): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isDauTuNdaEnabled()) return { ok: false, error: "Bước bảo mật đang tắt (DAU_TU_NDA_ENABLED)." };
  const h = await db.investorLead.findUnique({ where: { id: leadId }, select: { hoTen: true, email: true, ngonNgu: true } });
  if (!h) return { ok: false, error: "Không thấy hồ sơ." };
  if (!(await tepDangDung("HO_SO"))) return { ok: false, error: "Chưa tải hồ sơ chi tiết ở «Tài liệu gửi nhà đầu tư»." };
  const ma = randomBytes(32).toString("base64url");
  const ngonNgu = ngu(h.ngonNgu);
  // Mời lại ⇒ liên kết cũ chưa dùng hết hiệu lực.
  await db.investorNda.updateMany({ where: { leadId, dongYLuc: null }, data: { hetHan: new Date() } });
  const moi = await db.investorNda.create({
    data: {
      leadId, emailMoi: h.email, tokenHash: bam(ma), hetHan: new Date(Date.now() + SO_NGAY_HAN * 86_400_000), ndaPhienBan: PHIEN_BAN_NDA, ndaHash: bam(vanBanNda(ngonNgu)),
      createdById: nguoi.id, createdByName: nguoi.ten,
    },
    select: { id: true },
  });
  const loi = await guiTuHopIr(h.email, thuMoiBaoMat({ hoTen: h.hoTen, ngonNgu }, `${diaChiWeb()}/dau-tu/bao-mat/${ma}`, SO_NGAY_HAN), `dau-tu-moi-${moi.id}`);
  if (loi) await db.investorNda.update({ where: { id: moi.id }, data: { loiGui: loi, hetHan: new Date() } });
  await db.investorLeadLog.create({
    data: { leadId, loai: "GHI_CHU", noiDung: loi ? `Mời ký bảo mật: gửi thư lỗi (${loi})` : "Đã gửi thư mời ký bảo mật", actorId: nguoi.id, actorName: nguoi.ten },
  });
  return loi ? { ok: false, error: loi } : { ok: true };
}

/** Chỉ ĐỌC — mở liên kết (kể cả máy quét thư) không làm thay đổi gì. */
export async function docLoiMoi(ma: string): Promise<{ ngonNgu: "vi" | "en"; hoTen: string; vanBanHash: string } | null> {
  if (!isDauTuNdaEnabled() || !/^[\w-]{40,60}$/.test(ma)) return null;
  const n = await db.investorNda.findUnique({ where: { tokenHash: bam(ma) }, select: { dongYLuc: true, hetHan: true, lead: { select: { ngonNgu: true, hoTen: true } } } });
  if (!n || n.dongYLuc || n.hetHan <= new Date()) return null;
  const ngonNgu = ngu(n.lead.ngonNgu);
  return { ngonNgu, hoTen: n.lead.hoTen, vanBanHash: bam(vanBanNda(ngonNgu)) };
}

export async function xacNhanBaoMat(p: { ma: string; vanBanHash: string; hoTenKy: string; dongY: boolean; ip: string | null; userAgent: string | null }): Promise<{ ok: true; ndaId: string } | { ok: false; loi: "thieu" | "het-han" | "doi-van-ban" }> {
  const ten = p.hoTenKy.trim();
  if (!p.dongY || ten.length < 2 || ten.length > 80) return { ok: false, loi: "thieu" };
  const moi = await docLoiMoi(p.ma);
  if (!moi) return { ok: false, loi: "het-han" };
  // Văn bản (hoặc ngôn ngữ) đổi sau khi mở trang ⇒ người ký chưa đọc bản sẽ lưu — bắt đọc lại.
  if (p.vanBanHash !== moi.vanBanHash) return { ok: false, loi: "doi-van-ban" };
  const tokenHash = bam(p.ma);
  // Điều kiện nằm trong chính câu cập nhật ⇒ hai lần bấm song song chỉ một lần thắng (dùng một lần).
  const r = await db.investorNda.updateMany({
    where: { tokenHash, dongYLuc: null, hetHan: { gt: new Date() } },
    data: { dongYLuc: new Date(), ndaPhienBan: PHIEN_BAN_NDA, ndaHash: moi.vanBanHash, hoTenKy: ten, ip: p.ip, userAgent: p.userAgent?.slice(0, 300) ?? null },
  });
  if (r.count !== 1) return { ok: false, loi: "het-han" };
  const n = await db.investorNda.findUniqueOrThrow({ where: { tokenHash }, select: { id: true, leadId: true, ndaPhienBan: true } });
  await db.investorLead.updateMany({ where: { id: n.leadId, trangThai: { in: ["MOI", "DA_LIEN_HE", "DA_HEN", "DA_GAP"] } }, data: { trangThai: "DA_KY_BAO_MAT" } });
  await db.investorLeadLog.create({ data: { leadId: n.leadId, loai: "GHI_CHU", noiDung: `Đã xác nhận thoả thuận bảo mật (${n.ndaPhienBan})` } });
  return { ok: true, ndaId: n.id };
}

/** Gửi (hoặc gửi lại) hồ sơ chi tiết — CHỈ cho lời mời đã xác nhận. */
export async function guiHoSoChiTiet(ndaId: string): Promise<string | null> {
  const n = await db.investorNda.findUnique({ where: { id: ndaId }, select: { dongYLuc: true, emailMoi: true, lead: { select: { hoTen: true, ngonNgu: true } } } });
  if (!n?.dongYLuc) return "Chưa có xác nhận bảo mật";
  if (!n.emailMoi) return "Lời mời không có email nhận — hãy mời lại";
  const tep = await tepDangDung("HO_SO");
  const loi = tep
    ? await guiTuHopIr(n.emailMoi, thuHoSo({ hoTen: n.lead.hoTen, ngonNgu: ngu(n.lead.ngonNgu) }, n.dongYLuc.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })), `dau-tu-ho-so-${ndaId}-${Date.now()}`, tep)
    : "Chưa tải hồ sơ chi tiết";
  await db.investorNda.update({ where: { id: ndaId }, data: loi ? { loiGui: loi } : { loiGui: null, guiHoSoLuc: new Date(), documentId: tep!.id } });
  return loi;
}

export { NDA };

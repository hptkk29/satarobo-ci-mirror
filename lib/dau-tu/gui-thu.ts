import "server-only";

/**
 * Tự động sau đăng ký Funding: báo Tổng Giám đốc, thư cảm ơn (cờ), điểm nối Zalo (mặc định tắt).
 * Gửi THẲNG qua Resend, KHÔNG qua `sendEmail`: bảng EmailLog lưu người nhận / tiêu đề / nội dung và nhiều vai xem được ở /email-logs,
 * trong khi hồ sơ nhà đầu tư chỉ Tổng Giám đốc được xem. Kết quả ghi trên chính hồ sơ (`daBaoCeoLuc` · `daGuiThuLuc` · `loiGui`).
 * Không log họ tên / SĐT / email.
 */
import { createHmac } from "node:crypto";
import { db } from "@/lib/db";
import { getResendClient, getFromEmail } from "@/lib/email/resend";
import { isGuiThuCamOnEnabled } from "@/lib/flags";
import { tepDangDung, type TepGui } from "./tai-lieu";
import { thuBaoCeo, thuCamOn, type HoSoThu } from "./thu-noi-dung";

const CEO_MAC_DINH = "hodacphuc.sr@satarobo.vn";

export function duongDanHoSo(id: string): string {
  return `${(process.env.DAU_TU_ADMIN_URL || "https://admin.satarobo.vn").replace(/\/$/, "")}/leads-dau-tu/${id}`;
}

export async function guiResend(p: { from: string; to: string; subject: string; text: string; html: string; replyTo?: string; tep?: { filename: string; content: Buffer }; khoa: string }): Promise<string | null> {
  const client = getResendClient();
  if (!client) return "Chưa cấu hình dịch vụ thư (RESEND_API_KEY)";
  try {
    const r = await client.emails.send(
      { from: p.from, to: p.to, subject: p.subject, text: p.text, html: p.html, ...(p.replyTo ? { replyTo: p.replyTo } : {}), ...(p.tep ? { attachments: [p.tep] } : {}) },
      { idempotencyKey: p.khoa },
    );
    // Chỉ giữ TÊN lỗi: câu lỗi của nhà cung cấp có thể chứa địa chỉ người nhận.
    return r.error ? `Dịch vụ thư từ chối (${r.error.name})` : null;
  } catch {
    return "Không gọi được dịch vụ thư";
  }
}

/**
 * Điểm nối Agent CEO (nhắn Zalo cho Tổng Giám đốc): chỉ chạy khi có `DAU_TU_ZALO_WEBHOOK` + `DAU_TU_WEBHOOK_BI_MAT`.
 * Ký HMAC-SHA256 trên «thời điểm.nội dung»; không gửi SĐT / email ra ngoài.
 */
export async function baoZaloCeo(h: Pick<HoSoThu, "id" | "hoTen" | "ngayGap" | "khungGio">, eventId: string): Promise<string | null> {
  const url = process.env.DAU_TU_ZALO_WEBHOOK;
  if (!url) return null;
  const biMat = process.env.DAU_TU_WEBHOOK_BI_MAT;
  if (!biMat) return "Chưa đặt khoá ký webhook";
  const body = JSON.stringify({ loai: "dau-tu", eventId, id: h.id, hoTen: h.hoTen, ngayGap: h.ngayGap, khungGio: h.khungGio, duongDan: duongDanHoSo(h.id) });
  const ts = String(Math.floor(Date.now() / 1000));
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-sata-timestamp": ts, "x-sata-signature": createHmac("sha256", biMat).update(`${ts}.${body}`).digest("hex") },
      body,
      signal: AbortSignal.timeout(5000),
    });
    return r.ok ? null : `Webhook trả ${r.status}`;
  } catch {
    return "Không gọi được webhook";
  }
}

/** Gửi một thư cho nhà đầu tư từ hộp `ir@`, trả câu lỗi hoặc null. */
export async function guiTuHopIr(to: string, t: { subject: string; text: string; html: string; tenGui: string }, khoa: string, tep?: TepGui): Promise<string | null> {
  const diaChi = process.env.DAU_TU_THU_TU;
  if (!diaChi) return "Chưa cấu hình địa chỉ gửi (DAU_TU_THU_TU)";
  return guiResend({ from: `${t.tenGui} <${diaChi}>`, to, subject: t.subject, text: t.text, html: t.html, replyTo: diaChi, ...(tep ? { tep } : {}), khoa });
}

async function guiCamOn(h: HoSoThu): Promise<string | null> {
  const tep = await tepDangDung("GIOI_THIEU");
  if (!tep) return "Chưa tải bản giới thiệu 1 trang ở «Tài liệu gửi nhà đầu tư»";
  return guiTuHopIr(h.email, thuCamOn(h), `dau-tu-cam-on-${h.id}`, tep);
}

/** Chạy sau khi đã trả lời người gửi; không bao giờ ném — lỗi ghi vào `loiGui` để hiện trên dòng hồ sơ. */
export async function xuLySauDangKy(h: HoSoThu, o: { moi: boolean; eventId: string }): Promise<void> {
  const ceo = thuBaoCeo(h, duongDanHoSo(h.id), !o.moi);
  const loiCeo = await guiResend({ from: getFromEmail(), to: process.env.DAU_TU_EMAIL_BAO || CEO_MAC_DINH, ...ceo, khoa: `dau-tu-bao-${h.id}-${o.eventId}` });
  const loiZalo = await baoZaloCeo(h, o.eventId);
  // Thư cảm ơn chỉ gửi cho hồ sơ MỚI: gửi lại biểu mẫu không được thành công cụ dội thư vào hộp người khác.
  const canCamOn = o.moi && isGuiThuCamOnEnabled();
  const loiCamOn = canCamOn ? await guiCamOn(h) : null;
  const loi = [loiCeo && `Báo Tổng Giám đốc: ${loiCeo}`, loiZalo, loiCamOn && `Thư cảm ơn: ${loiCamOn}`].filter(Boolean).join(" · ");
  await db.investorLead
    .update({ where: { id: h.id }, data: { loiGui: loi || null, ...(loiCeo ? {} : { daBaoCeoLuc: new Date() }), ...(canCamOn && !loiCamOn ? { daGuiThuLuc: new Date() } : {}) } })
    .catch(() => {});
}

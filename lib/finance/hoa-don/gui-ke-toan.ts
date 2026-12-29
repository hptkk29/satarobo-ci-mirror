import "server-only";
import { db } from "@/lib/db";
import { enqueueEmail } from "@/lib/email/queue";
import { NGU_CANH_EMAIL_HOA_DON_KE_TOAN } from "@/lib/email/chan-gui-hoa-don";
import { docEmailKeToanCoSo } from "./feature";
import { noiDungThuKeToan } from "./noi-dung-email";

// lib/finance/hoa-don/gui-ke-toan.ts — bản sao hoá đơn về hộp KẾ TOÁN CƠ SỞ (kế toán yêu cầu 17/12/2026).
//
//   sự kiện `hoa-don.da-xuat` (MỌI đường xác nhận) ─► xepThuKeToan ─► EmailQueue (ngữ cảnh RIÊNG)
//   worker hàng đợi ─► đọc LẠI hoá đơn, ký URL tệp, gửi. Cờ hoá đơn + chặn môi trường test áp như thư khách.
//
// Độc lập với thư khách: khách không có email / kế toán bỏ tick gửi thì bản này vẫn đi, và nó hỏng cũng
// không đánh dấu gì lên `HoaDonGuiEmail`. Vào thư mục HDBH là việc của bộ lọc trong hộp nhận (bám `[HDBH]`).
//
// Sự kiện có thể chạy lại (handler khác cùng loại lỗi) ⇒ đã có dòng hàng đợi cho hoá đơn thì thôi.

export type KetQuaXepThuKeToan = "da-xep" | "da-co" | "khong-dia-chi" | "bo-qua";

export async function xepThuKeToan(hoaDonId: string): Promise<KetQuaXepThuKeToan> {
  const hd = await db.hoaDonDienTu.findUnique({
    where: { id: hoaDonId },
    select: {
      trangThai: true,
      nguonPhatHanh: true,
      centerId: true,
      kyHieu: true,
      soHoaDon: true,
      ngayPhatHanh: true,
      tongTien: true,
      nguoiMuaTen: true,
      nguoiMuaDonVi: true,
      tepXmlKey: true,
      order: { select: { code: true } },
    },
  });
  // Bản mô phỏng không có giá trị pháp lý — không đưa vào hộp hoá đơn của kế toán.
  if (!hd || hd.trangThai !== "DA_XAC_NHAN" || hd.nguonPhatHanh === "MISA_GIA_LAP") return "bo-qua";

  const toi = await docEmailKeToanCoSo(hd.centerId);
  if (!toi) return "khong-dia-chi";

  const coSo = await db.center.findUnique({ where: { id: hd.centerId }, select: { code: true } });
  const maCoSo = coSo?.code?.trim() || "?";
  const nd = noiDungThuKeToan({
    maCoSo,
    tenNguoiMua: hd.nguoiMuaDonVi || hd.nguoiMuaTen,
    kyHieu: hd.kyHieu,
    soHoaDon: hd.soHoaDon,
    ngayPhatHanh: hd.ngayPhatHanh ? hd.ngayPhatHanh.toISOString().slice(0, 10) : null,
    tongTien: hd.tongTien,
    maDon: hd.order.code,
    coXml: Boolean(hd.tepXmlKey),
  });

  return db.$transaction(async (tx) => {
    const co = await tx.emailQueue.findFirst({
      where: { contextType: NGU_CANH_EMAIL_HOA_DON_KE_TOAN, contextId: hoaDonId },
      select: { id: true },
    });
    if (co) return "da-co";
    const q = await enqueueEmail({
      tx,
      to: toi,
      toName: `Kế toán ${maCoSo}`,
      subject: nd.subject,
      bodyText: nd.bodyText,
      bodyHtml: nd.bodyHtml,
      context: { type: NGU_CANH_EMAIL_HOA_DON_KE_TOAN, id: hoaDonId },
    });
    if (!q.ok) throw new Error(`Không xếp được thư kế toán cho hoá đơn ${hoaDonId}`);
    return "da-xep";
  });
}

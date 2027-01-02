import "server-only";
/**
 * CẦU NỐI TIỀN → QUYỀN HỌC cho đơn khoá online (`Order.type = ONLINE_COURSE`). Gọi từ `hichCapQuyenHocChoDon` (lib/entitlements/hich.ts) —
 * hàm mà MỌI đường tiền vào đều gọi: webhook SePay/payOS (`payos-ingest`), phiếu gộp (`phieu-gop.da-chia`), kế toán xác nhận
 * (`payment.confirmed`). Một điểm cắm ⇒ không đường nào bị sót.
 *
 * Chỉ chạy khi đơn THU ĐỦ. Khi đó, theo thứ tự:
 *   1. Tài khoản phụ huynh theo SĐT của đơn — `ensureParentAccountForOrder` (tạo `PENDING_ACTIVATION` + báo ZNS kích hoạt; đã có thì dùng lại).
 *      Tài khoản đó PHẢI là phụ huynh, và nếu là tài khoản gia đình chưa xác minh SĐT thì KHÔNG gắn con (cùng cổng FA W4 B1 với đường cũ):
 *      đơn vẫn đã thu tiền, quyền học chờ người xử lý tay — không đoán.
 *   2. Học viên: đơn đã có `studentId` ⇒ dùng; không thì tìm con CÙNG TÊN dưới tài khoản đó, không có thì TẠO học viên ở cơ sở của đơn
 *      (Hội sở) với mã `HO-26-xxxxxx` (`genStudentCodeV2ChoCoSo` — lối sinh mã duy nhất). Dưới khoá tư vấn theo đơn ⇒ hai lượt hích song
 *      song không đẻ hai học viên.
 *   3. `capQuyenHoc({ loai: "MUA", idempotencyKey: onl-mua:<orderItemId>, orderId, orderItemId, daKiemCongBanLucDatDon: Order.createdAt })`
 *      cho từng dòng — idempotent theo dòng đơn, nên hích lại bao nhiêu lần cũng chỉ cấp một lần.
 *
 * KHÔNG BAO GIỜ NÉM ra ngoài (người gọi bọc try, nhưng hàm cũng tự trả kết quả thay vì ném cho các ca nghiệp vụ). Chiều ngược (hoàn tiền /
 * huỷ) KHÔNG thu hồi tự động — Owner B6 25/11: quản trị bấm thu hồi tay, bắt buộc lý do.
 */
import { db } from "@/lib/db";
import { canonicalPhone } from "@/lib/phone";
import { genStudentCodeV2ChoCoSo } from "@/lib/codegen";
import { capQuyenHoc } from "@/lib/elearning-online/quyen-hoc-db";
import { khoaDonTrongTx } from "@/lib/finance/ghi-tien-don";
import { tkFaChuaXacMinhSdtTheoId } from "@/lib/parents/dau-fa";
import { ensureParentAccountForOrder } from "@/lib/parents/provision";
import { logStudentAudit } from "@/lib/audit/log";
import type { MetaDongOnline } from "./dat-don";
import { chuanTen } from "./lap-don";

export type KetQuaHoanTat =
  | { trangThai: "BO_QUA"; lyDo: "KHONG_PHAI_DON_ONLINE" | "CHUA_THU_DU" }
  | { trangThai: "CHO_XU_LY_TAY"; lyDo: string }
  | { trangThai: "XONG"; studentId: string; hocVienMoi: boolean; daCap: number; loi: { orderItemId: string; ma: string; thongBao: string }[] };

type PhieuDeXet = { status: string; amountDue: number; allocations: { amount: number; roundingWaived: number }[] };

/** Đơn thu đủ = đã chốt (CONFIRMED/COMPLETED), HOẶC mọi phiếu còn sống đều PAID / đã được phân bổ đủ. Không có phiếu nào ⇒ CHƯA (không cấp mù). */
export function donDaThuDu(status: string, phieu: readonly PhieuDeXet[]): boolean {
  if (status === "CONFIRMED" || status === "COMPLETED") return true;
  if (status !== "PENDING_PAYMENT") return false;
  const song = phieu.filter((p) => p.status !== "VOID");
  if (song.length === 0) return false;
  return song.every((p) => p.status === "PAID" || p.allocations.reduce((s, a) => s + a.amount + a.roundingWaived, 0) >= p.amountDue);
}

export async function hoanTatDonKhoaOnline(orderId: string, now: Date): Promise<KetQuaHoanTat> {
  const order = await db.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      code: true,
      type: true,
      status: true,
      createdAt: true,
      studentId: true,
      centerId: true,
      customerName: true,
      customerPhone: true,
      items: { select: { id: true, type: true, onlCourseId: true, metadata: true } },
      paymentRequests: { select: { status: true, amountDue: true, allocations: { select: { amount: true, roundingWaived: true } } } },
    },
  });
  if (!order || order.type !== "ONLINE_COURSE") return { trangThai: "BO_QUA", lyDo: "KHONG_PHAI_DON_ONLINE" };
  if (!donDaThuDu(order.status, order.paymentRequests)) return { trangThai: "BO_QUA", lyDo: "CHUA_THU_DU" };

  const dong = order.items.filter((i) => i.type === "ONLINE_COURSE" && i.onlCourseId);
  if (dong.length === 0) return { trangThai: "BO_QUA", lyDo: "KHONG_PHAI_DON_ONLINE" }; // không có dòng khoá ⇒ không tạo tài khoản / học viên
  const meta = (dong[0]?.metadata ?? null) as Partial<MetaDongOnline> | null;

  let studentId = order.studentId;
  let hocVienMoi = false;
  if (!studentId) {
    const tk = await ensureParentAccountForOrder(order.id);
    if (!tk.ok) return { trangThai: "CHO_XU_LY_TAY", lyDo: `Không cấp được tài khoản phụ huynh: ${tk.reason}` };
    const u = await db.user.findUnique({ where: { id: tk.userId }, select: { role: true, roles: true, deletedAt: true, phone: true } });
    if (!u || u.deletedAt || !(u.role === "PARENT" || u.roles.includes("PARENT"))) {
      return { trangThai: "CHO_XU_LY_TAY", lyDo: "SĐT/email của đơn trùng một tài khoản KHÔNG phải phụ huynh — gắn học viên bằng tay" };
    }
    // Đơn online không ghi `customerEmail` (dat-don.ts) nên hàm cấp chỉ khớp theo SĐT; vẫn kiểm lại: tài khoản nhận con PHẢI mang đúng SĐT của đơn.
    if (!u.phone || canonicalPhone(u.phone) !== canonicalPhone(order.customerPhone)) {
      return { trangThai: "CHO_XU_LY_TAY", lyDo: "Email của đơn trùng một tài khoản phụ huynh có SĐT KHÁC — gắn học viên bằng tay" };
    }
    if (await tkFaChuaXacMinhSdtTheoId(db, tk.userId)) {
      return { trangThai: "CHO_XU_LY_TAY", lyDo: "Tài khoản gia đình theo SĐT này chưa xác minh SĐT — không tự gắn học viên" };
    }
    const tenCon = (meta?.tenCon ?? "").trim();
    if (tenCon.length < 2) return { trangThai: "CHO_XU_LY_TAY", lyDo: "Đơn không có tên học viên" };

    const kq = await db.$transaction(async (tx) => {
      await khoaDonTrongTx(tx, order.id);
      const lai = await tx.order.findUnique({ where: { id: order.id }, select: { studentId: true } });
      if (lai?.studentId) return { id: lai.studentId, moi: false };
      const con = await tx.student.findMany({ where: { parentUserId: tk.userId, deletedAt: null }, select: { id: true, name: true } });
      const trung = con.find((c) => chuanTen(c.name) === chuanTen(tenCon));
      let id: string;
      let moi = false;
      if (trung) id = trung.id;
      else {
        const hv = await tx.student.create({
          data: {
            name: tenCon,
            centerId: order.centerId,
            parentUserId: tk.userId,
            parentName: order.customerName,
            parentPhone: order.customerPhone,
            parentEmail: meta?.email ?? null,
            currentGrade: meta?.lopCon ?? null,
            studentCode: await genStudentCodeV2ChoCoSo(order.centerId, tx),
          },
          select: { id: true },
        });
        id = hv.id;
        moi = true;
        // 16/12/2026 (P1 UAT) — học viên do HỆ THỐNG tạo khi đơn online thu đủ: vết nhật ký CÙNG giao dịch (có học viên ⇔ có vết).
        // Không ghi tên con / SĐT (PII tối thiểu) — tra theo studentId + orderId.
        await logStudentAudit({
          studentId: hv.id,
          action: "CREATE",
          actorId: null,
          actorName: "Hệ thống (mua khoá online)",
          newValues: { centerId: order.centerId, parentUserId: tk.userId, nguon: "DON_KHOA_ONLINE", orderId: order.id },
          reason: `Tự tạo học viên khi đơn khoá online ${order.code} thu đủ`,
          tx,
        });
      }
      await tx.order.updateMany({ where: { id: order.id, studentId: null }, data: { studentId: id } });
      await tx.orderItem.updateMany({ where: { orderId: order.id, studentId: null }, data: { studentId: id } });
      return { id, moi };
    });
    studentId = kq.id;
    hocVienMoi = kq.moi;
  }

  let daCap = 0;
  const loi: { orderItemId: string; ma: string; thongBao: string }[] = [];
  for (const d of dong) {
    const r = await capQuyenHoc(db, {
      studentId,
      courseId: d.onlCourseId!,
      loai: "MUA",
      idempotencyKey: `onl-mua:${d.id}`,
      orderId: order.id,
      orderItemId: d.id,
      daKiemCongBanLucDatDon: order.createdAt,
      reason: `Mua khoá online — đơn ${order.code}`,
      now,
    });
    if (r.ok) daCap += r.daXuLyTruocDo ? 0 : 1;
    else loi.push({ orderItemId: d.id, ma: r.ma, thongBao: r.thongBao });
  }
  return { trangThai: "XONG", studentId, hocVienMoi, daCap, loi };
}

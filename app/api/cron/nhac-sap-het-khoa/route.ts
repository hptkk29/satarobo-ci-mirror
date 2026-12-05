import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { notifyStaff } from "@/lib/notifications/notify";
import { quanLyCoSo } from "@/lib/notifications/nguoi-nhan-phia-sale";
import { verifyCronAuth } from "@/lib/cron/auth";
import { getNearingEndEnrollments, NGUONG_GAP } from "@/lib/students/renewal";

export const dynamic = "force-dynamic";

// ─────────────────────────────────────────────────────────────────────────────
// Mỗi sáng nhắc học viên SẮP HẾT KHOÁ để chăm sóc tái tục — HAI nhóm người nhận:
//   1) SALE PHỤ TRÁCH (`Enrollment.saleId`) — chỉ học viên của chính mình (12/11/2026);
//   2) QUẢN LÝ CƠ SỞ của lớp — chuông riêng, thấy cả học viên chưa có sale (03/12/2026).
// Ngưỡng = setting `student.nearEndThreshold` (mặc định 2, chỉnh ở màn Cấu hình vận hành, có thể riêng từng cơ sở).
// Cùng hàm với tab «Sắp hết khoá» của admin (`getNearingEndEnrollments`); cổng phụ huynh giữ ngưỡng riêng (4).
//
// ⚠️ Cron này KHÔNG GHI gì ngoài thông báo. Chống bắn trùng bằng `dedupeKey` khoá theo ĐỢT, không theo ngày: mỗi ghi
// danh nhận TỐI ĐA hai tin mỗi người — «sắp hết» và «gấp» (còn ≤ NGUONG_GAP buổi). Khoá theo ngày sẽ nhắn mỗi sáng về
// cùng một em suốt cả tháng; người nhận học cách bỏ qua chuông, và đó là lúc tin thật bị bỏ lỡ.
// Ghi danh không có Sale (saleId rỗng) được ĐẾM và in ra, không lặng lẽ bỏ — quản lý cơ sở vẫn nhận.
// ─────────────────────────────────────────────────────────────────────────────

export async function GET(req: NextRequest) {
  if (!verifyCronAuth(req)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const items = await getNearingEndEnrollments();
  const stats = { sapHet: items.length, daNhacSale: 0, daNhacQuanLy: 0, khongCoSale: 0, khongCoQuanLy: 0 };
  if (items.length === 0) {
    console.log("[cron] nhac-sap-het-khoa:", stats);
    return NextResponse.json({ ok: true, stats });
  }

  const rows = await db.enrollment.findMany({
    where: { id: { in: items.map((i) => i.enrollmentId) } },
    select: { id: true, saleId: true, sale: { select: { name: true } } },
  });
  const saleCua = new Map(rows.map((r) => [r.id, r]));

  // Quản lý cơ sở theo từng cơ sở — tra MỘT lần cho mỗi cơ sở, không phải mỗi ghi danh.
  const quanLyTheoCoSo = new Map<string, string[]>();
  for (const centerId of new Set(items.map((i) => i.centerId).filter((x): x is string => !!x))) {
    quanLyTheoCoSo.set(centerId, await quanLyCoSo(centerId));
  }

  for (const it of items) {
    const sale = saleCua.get(it.enrollmentId);
    const gap = it.remaining <= NGUONG_GAP;
    const tang = gap ? "gap" : "sap";
    const tieuDe = `${gap ? "Gấp: " : ""}${it.studentName} sắp hết khoá`;
    const conLai = `${it.studentName} (${it.className}) còn ${it.remaining}/${it.total} buổi.`;

    if (sale?.saleId) {
      await notifyStaff({
        userIds: [sale.saleId],
        dedupeKey: `renewal:sap-het:${it.enrollmentId}:${tang}`,
        title: tieuDe,
        body: `${conLai} Liên hệ phụ huynh tư vấn gia hạn khoá.`,
        href: "/enrollments?tab=sap-het-khoa",
        entityId: it.enrollmentId,
      });
      stats.daNhacSale++;
    } else {
      stats.khongCoSale++;
    }

    const quanLy = it.centerId ? (quanLyTheoCoSo.get(it.centerId) ?? []) : [];
    if (quanLy.length === 0) {
      stats.khongCoQuanLy++;
      continue;
    }
    await notifyStaff({
      userIds: quanLy,
      dedupeKey: `renewal:sap-het-ql:${it.enrollmentId}:${tang}`,
      title: tieuDe,
      body: `${conLai} Sale phụ trách: ${sale?.sale?.name ?? "chưa có"}.`,
      href: "/enrollments?tab=sap-het-khoa",
      entityId: it.enrollmentId,
    });
    stats.daNhacQuanLy++;
  }

  console.log("[cron] nhac-sap-het-khoa:", stats);
  return NextResponse.json({ ok: true, stats });
}

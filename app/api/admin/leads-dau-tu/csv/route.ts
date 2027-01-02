/** Xuất CSV «Leads đầu tư» theo bộ lọc đang chọn — chỉ `investor-leads:view` (Tổng Giám đốc). Có ghi AuditLog (không kèm dữ liệu). */
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { requireLiveSession } from "@/lib/auth/live-session";
import { resolveActor } from "@/lib/auth/actor";
import { checkPermission } from "@/lib/auth/check-permission";
import { scopedDb } from "@/lib/db-scope";
import { writeAudit } from "@/lib/audit/audit-log";
import { COOKIE_LOC, docCookieLoc, docLoc, locNhuongQuyen, whereFunding } from "@/lib/dau-tu/loc";
import { docLeadNhuongQuyen } from "@/lib/dau-tu/nhuong-quyen";
import { NHAN_HINH_THUC, NHAN_KHUNG_GIO, NHAN_HUONG_DONG_HANH, NHAN_TRANG_THAI, oCsv, sdtNoiDia } from "@/lib/dau-tu/thuan";

export const dynamic = "force-dynamic";
const TRAN = 5000;

export async function GET(req: NextRequest) {
  const session = await requireLiveSession();
  if (!session?.user) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (!(await checkPermission("investor-leads:view"))) return NextResponse.json({ error: "Không có quyền" }, { status: 403 });

  const loc = docLoc(Object.fromEntries(req.nextUrl.searchParams), docCookieLoc((await cookies()).get(COOKIE_LOC)?.value));
  const sdb = scopedDb(await resolveActor(session.user.id));
  const dau = ["Đăng ký lúc", "Họ tên", "Số điện thoại", "Email", "Tỉnh/thành", "Ngày gặp", "Khung giờ", "Hình thức", "Mức vốn", "Đơn vị", "Nội dung", "Trạng thái"];
  const dong =
    loc.tab === "funding"
      ? (await sdb.investorLead.findMany({ where: whereFunding(loc), orderBy: { createdAt: "desc" }, take: TRAN })).map((h) => [
          h.createdAt.toISOString(), h.hoTen, sdtNoiDia(h.phone), h.email, h.tinhTen, h.ngayGap.toISOString().slice(0, 10),
          NHAN_KHUNG_GIO[h.khungGio as keyof typeof NHAN_KHUNG_GIO], NHAN_HINH_THUC[h.hinhThuc as keyof typeof NHAN_HINH_THUC],
          h.huongDongHanh ? NHAN_HUONG_DONG_HANH[h.huongDongHanh as keyof typeof NHAN_HUONG_DONG_HANH] : "", h.donVi, h.noiDung, NHAN_TRANG_THAI[h.trangThai],
        ])
      : locNhuongQuyen(await docLeadNhuongQuyen(sdb), loc).map((h) => [
          h.taoLuc.toISOString(), h.hoTen, sdtNoiDia(h.phone), h.email, h.tinh, h.ngayGap ?? "", "", "", "", "", "", h.trangThai,
        ]);

  await writeAudit({ actor: { id: session.user.id, name: session.user.name ?? "Người dùng" }, module: "crm", entityType: "InvestorLead", entityId: `csv-${loc.tab}`, action: "XUAT_CSV", newValues: { soDong: dong.length } }).catch(() => {});
  const csv = "﻿" + [dau, ...dong].map((r) => r.map(oCsv).join(",")).join("\r\n");
  return new NextResponse(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="leads-dau-tu-${loc.tab}.csv"`, "Cache-Control": "no-store" },
  });
}

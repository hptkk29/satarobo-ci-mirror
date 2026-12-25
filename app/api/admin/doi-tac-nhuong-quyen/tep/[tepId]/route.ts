// GET /api/admin/doi-tac-nhuong-quyen/tep/<tepId> — tải giấy tờ đối tác nhượng quyền (Owner 10/12/2026 mục C).
//
// Khuôn `app/api/admin/bao-luu/tep/[reserveId]/route.ts`. Thứ tự: đăng nhập → `franchise:view` → giấy tờ + hồ sơ còn sống →
// `franchise:docs` (CHỈ quyền này — người được giao hồ sơ KHÔNG còn ngoại lệ, hotfix 17/12/2026: `franchise:edit` tự giao được hồ sơ
// cho chính mình nên ngoại lệ đó biến `franchise:docs` thành vô nghĩa) → khoá HỢP LỆ → kho cấu hình (503) → AUDIT (ném ⇒ 503, KHÔNG ký) → ký GET 120 giây → 302 no-store.
// Không đủ quyền với hồ sơ ⇒ 404 (không lộ tồn tại). Kho chưa cấu hình ⇒ 503 «chưa cấu hình kho», KHÔNG lùi về bucket công khai.
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { checkPermission } from "@/lib/auth/check-permission";
import { resolveActor } from "@/lib/auth/actor";
import { scopedDb } from "@/lib/db-scope";
import { writeAudit } from "@/lib/audit/audit-log";
import { khoDoiTacDaCauHinh, kyUrlTaiVeDoiTac } from "@/lib/doi-tac-nhuong-quyen/kho-tep";
import { laKhoaTepDoiTac } from "@/lib/doi-tac-nhuong-quyen/tep";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const TTL_GIAY = 120;

const loi = (status: number, thongDiep: string) => NextResponse.json({ error: thongDiep }, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(_req: Request, { params }: { params: Promise<{ tepId: string }> }) {
  const session = await auth();
  if (!session?.user) return loi(401, "Chưa đăng nhập");
  if (!(await checkPermission("franchise:view"))) return loi(403, "Không có quyền xem hồ sơ đối tác");

  const { tepId } = await params;
  const sdb = scopedDb(await resolveActor(session.user.id));
  const tep = await sdb.franchiseDocument.findFirst({
    where: { id: tepId, deletedAt: null, prospect: { deletedAt: null } },
    select: { id: true, khoaTep: true, tenTep: true, prospectId: true },
  });
  if (!tep) return loi(404, "Không tìm thấy giấy tờ");
  if (!(await checkPermission("franchise:docs"))) return loi(404, "Không tìm thấy giấy tờ");
  if (!laKhoaTepDoiTac(tep.khoaTep)) {
    console.error("[doi-tac] khoá tệp KHÔNG đúng hình dạng — từ chối ký:", tep.id);
    return loi(404, "Tệp không hợp lệ");
  }
  if (!khoDoiTacDaCauHinh()) return loi(503, "Kho giấy tờ đối tác chưa cấu hình — báo người vận hành");

  try {
    await writeAudit({
      actor: { id: session.user.id, name: session.user.name ?? session.user.email ?? session.user.id },
      module: "crm",
      entityType: "FranchiseProspect",
      entityId: tep.prospectId,
      action: "franchise.doc-downloaded",
      // KHÔNG chép khoá tệp hay URL.
      newValues: { tepId: tep.id },
    });
  } catch (err) {
    console.error("[doi-tac] KHÔNG ghi được AuditLog — từ chối cấp liên kết tải:", err);
    return loi(503, "Không ghi được nhật ký nên chưa tải được tệp. Vui lòng thử lại.");
  }

  let url: string;
  try {
    url = await kyUrlTaiVeDoiTac(tep.khoaTep, tep.tenTep, TTL_GIAY);
  } catch (err) {
    console.error("[doi-tac] ký URL tải thất bại:", err);
    return loi(503, "Kho giấy tờ đang lỗi. Vui lòng thử lại.");
  }
  const res = NextResponse.redirect(url, 302);
  res.headers.set("Cache-Control", "no-store");
  return res;
}

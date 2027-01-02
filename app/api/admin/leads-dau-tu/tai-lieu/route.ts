// Tải lên (POST) / tải về (GET) tài liệu gửi nhà đầu tư. Quyền kiểm ở máy chủ; tệp không bao giờ có đường dẫn công khai.
import { NextResponse, type NextRequest } from "next/server";
import { requireLiveSession } from "@/lib/auth/live-session";
import { checkPermission } from "@/lib/auth/check-permission";
import { resolveActor } from "@/lib/auth/actor";
import { scopedDb } from "@/lib/db-scope";
import { writeAudit } from "@/lib/audit/audit-log";
import { lyDoKhongCungNguon } from "@/lib/security/cung-nguon";
import { kiemTepPdf, LOAI_TAI_LIEU, luuTaiLieu, TRAN_CO_TAI_LIEU, type LoaiTaiLieu } from "@/lib/dau-tu/tai-lieu";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const tuChoi = (status: number, error: string) => NextResponse.json({ error }, { status });

async function cong(quyen: "investor-leads:view" | "investor-leads:edit") {
  const session = await requireLiveSession();
  if (!session?.user) return { loi: tuChoi(401, "Chưa đăng nhập") };
  if (!(await checkPermission(quyen))) return { loi: tuChoi(403, "Không có quyền") };
  return { uid: session.user.id, ten: session.user.name ?? "Người dùng" };
}

export async function GET(req: NextRequest) {
  const c = await cong("investor-leads:view");
  if (c.loi) return c.loi;
  const sdb = scopedDb(await resolveActor(c.uid));
  const d = await sdb.investorDocument.findUnique({ where: { id: req.nextUrl.searchParams.get("id") ?? "" } });
  if (!d) return tuChoi(404, "Không thấy tệp");
  await writeAudit({ actor: { id: c.uid, name: c.ten }, module: "crm", entityType: "InvestorDocument", entityId: d.id, action: "TAI_VE" }).catch(() => {});
  return new NextResponse(new Uint8Array(d.noiDung), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(d.tenTep)}`, "Cache-Control": "private, no-store" },
  });
}

export async function POST(req: NextRequest) {
  // Chống gửi chéo trang (hàm dùng chung của dự án).
  if (lyDoKhongCungNguon(req.headers)) return tuChoi(403, "Nguồn yêu cầu không hợp lệ");
  const c = await cong("investor-leads:edit");
  if (c.loi) return c.loi;
  const ve = (q: string) => new NextResponse(null, { status: 303, headers: { Location: `/leads-dau-tu/tai-lieu?${q}` } });
  const baoLoi = (s: string) => ve(`loi=${encodeURIComponent(s)}`);
  if (Number(req.headers.get("content-length") ?? 0) > TRAN_CO_TAI_LIEU + 100_000) return baoLoi("Tệp quá lớn (tối đa 5 MB)");
  const fd = await req.formData();
  const loai = String(fd.get("loai")) as LoaiTaiLieu;
  const phienBan = String(fd.get("phienBan") ?? "").trim().slice(0, 20);
  const tep = fd.get("tep");
  if (!LOAI_TAI_LIEU.includes(loai) || !phienBan || !(tep instanceof File)) return baoLoi("Thiếu thông tin");
  const noiDung = Buffer.from(await tep.arrayBuffer());
  const loi = kiemTepPdf(noiDung);
  if (loi) return baoLoi(loi);
  const id = await luuTaiLieu({ loai, phienBan, tenTep: tep.name, noiDung, nguoi: { id: c.uid, ten: c.ten } });
  await writeAudit({ actor: { id: c.uid, name: c.ten }, module: "crm", entityType: "InvestorDocument", entityId: id, action: "TAI_LEN" }).catch(() => {});
  return ve("ok=1");
}

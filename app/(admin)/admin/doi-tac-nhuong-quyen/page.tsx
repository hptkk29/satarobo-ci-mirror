import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { resolveActor } from "@/lib/auth/actor";
import { checkAnyPermission } from "@/lib/auth/check-permission";
import { PAGE_GATES } from "@/lib/auth/page-gates";
import { scopedDb } from "@/lib/db-scope";
import { PageHelp } from "@/components/admin/ui/page-help";
import { PhanTrangBang } from "@/components/ui/phan-trang-bang";
import { GIAI_DOAN, NHAN_GIAI_DOAN, cheSdt, laGiaiDoanMo, type GiaiDoan } from "@/lib/doi-tac-nhuong-quyen/thuan";

export const metadata = { title: "Đối tác nhượng quyền | Admin" };
export const dynamic = "force-dynamic";

const TRAN_DONG = 500;
const NGAY_DUNG_LAU = 14;

/**
 * Đối tác nhượng quyền (Owner 10/12/2026 mục C): dashboard theo giai đoạn + danh sách hồ sơ. Hồ sơ TOÀN CỤC Hội sở, đến từ form /nhuong-quyen
 * (không phải Lead tuyển sinh). Xem = `franchise:view`; mọi nút ghi ở trang chi tiết, action tự gác `franchise:edit`.
 */
export default async function DoiTacNhuongQuyenPage({ searchParams }: { searchParams: Promise<{ gd?: string; q?: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!(await checkAnyPermission(PAGE_GATES["/doi-tac-nhuong-quyen"]))) redirect("/dashboard");

  const sp = await searchParams;
  const gd = (GIAI_DOAN as readonly string[]).includes(sp.gd ?? "") ? (sp.gd as GiaiDoan) : null;
  const q = (sp.q ?? "").trim().slice(0, 100);
  // SĐT lưu dạng chuẩn 84… ⇒ người gõ «0905…» tìm theo phần sau số 0.
  const soGo = q.replace(/\D/g, "");
  const so = soGo.startsWith("0") ? soGo.slice(1) : soGo;

  const sdb = scopedDb(await resolveActor(session.user.id));
  const bay = new Date();
  const moc7 = new Date(bay.getTime() - 7 * 86_400_000);
  const mocLau = new Date(bay.getTime() - NGAY_DUNG_LAU * 86_400_000);
  const MO = { notIn: ["DA_KY", "TU_CHOI"] as GiaiDoan[] };

  const [theoGd, moi7, chuaGiao, dungLau, ds] = await Promise.all([
    sdb.franchiseProspect.groupBy({ by: ["stage"], where: { deletedAt: null }, _count: { _all: true } }),
    sdb.franchiseProspect.count({ where: { deletedAt: null, createdAt: { gte: moc7 } } }),
    sdb.franchiseProspect.count({ where: { deletedAt: null, stage: MO, assignedToId: null } }),
    sdb.franchiseProspect.count({ where: { deletedAt: null, stage: MO, stageChangedAt: { lt: mocLau } } }),
    sdb.franchiseProspect.findMany({
      where: {
        deletedAt: null,
        ...(gd ? { stage: gd } : {}),
        ...(q ? { OR: [{ hoTen: { contains: q, mode: "insensitive" as const } }, ...(so.length >= 3 ? [{ phone: { contains: so } }] : [])] } : {}),
      },
      orderBy: [{ lanGuiCuoi: "desc" }],
      take: TRAN_DONG,
      select: { id: true, hoTen: true, phone: true, tinh: true, stage: true, stageChangedAt: true, assignedToName: true, soLanGui: true, lanGuiCuoi: true },
    }),
  ]);
  const dem = Object.fromEntries(GIAI_DOAN.map((g) => [g, theoGd.find((r) => r.stage === g)?._count._all ?? 0])) as Record<GiaiDoan, number>;
  const tongMo = GIAI_DOAN.filter(laGiaiDoanMo).reduce((s, g) => s + dem[g], 0);
  const ngay = (d: Date) => d.toLocaleDateString("vi-VN");

  return (
    <div className="max-w-6xl">
      <h1 className="text-2xl font-bold text-foreground">Đối tác nhượng quyền</h1>
      <p className="mt-1 text-sm text-muted-foreground">Hồ sơ gửi từ trang /nhuong-quyen — quản lý riêng, không lẫn vào lead tuyển sinh.</p>
      <PageHelp>
        <p>
          Quy trình: Mới → Xác minh → Đánh giá → Trao đổi → Đàm phán → Đã ký (hoặc Từ chối, bắt buộc lý do). Cùng SĐT gửi lại khi hồ sơ còn mở được gộp vào hồ sơ cũ
          (tăng «số lần gửi»). Nội dung & số liệu của trang /nhuong-quyen sửa ở{" "}
          <Link href="/site-content/nhuong-quyen" className="text-primary hover:underline">
            Trang nhượng quyền
          </Link>
          .
        </p>
      </PageHelp>

      <section aria-label="Tổng quan" className="mt-4 grid gap-3 sm:grid-cols-4">
        <The nhan="Đang mở" so={tongMo} />
        <The nhan="Mới 7 ngày" so={moi7} />
        <The nhan="Chưa giao người" so={chuaGiao} canhBao={chuaGiao > 0} />
        <The nhan={`Đứng yên > ${NGAY_DUNG_LAU} ngày`} so={dungLau} canhBao={dungLau > 0} />
      </section>

      <nav aria-label="Lọc theo giai đoạn" className="mt-4 flex flex-wrap gap-2 text-sm">
        <Link href={{ pathname: "/doi-tac-nhuong-quyen", query: q ? { q } : {} }} aria-current={gd === null ? "page" : undefined} className={`rounded-full border px-3 py-1 ${gd === null ? "border-primary bg-primary-soft" : "border-border"}`}>
          Tất cả
        </Link>
        {GIAI_DOAN.map((g) => (
          <Link
            key={g}
            href={{ pathname: "/doi-tac-nhuong-quyen", query: { gd: g, ...(q ? { q } : {}) } }}
            aria-current={gd === g ? "page" : undefined}
            className={`rounded-full border px-3 py-1 ${gd === g ? "border-primary bg-primary-soft" : "border-border"}`}
          >
            {NHAN_GIAI_DOAN[g]} · {dem[g]}
          </Link>
        ))}
      </nav>

      <form className="mt-3 flex gap-2" action="/doi-tac-nhuong-quyen">
        {gd ? <input type="hidden" name="gd" value={gd} /> : null}
        <input name="q" defaultValue={q} placeholder="Tìm theo họ tên hoặc SĐT" aria-label="Tìm theo họ tên hoặc SĐT" className="h-9 w-72 rounded-md border border-border bg-background px-3 text-sm" />
        <button type="submit" className="h-9 rounded-md border border-border px-3 text-sm hover:bg-muted">
          Tìm
        </button>
      </form>

      <div className="mt-3 overflow-hidden rounded-xl border border-border bg-card">
        <PhanTrangBang cuonNgang tenDonVi="hồ sơ">
          <table className="w-full text-sm">
            <thead className="bg-muted text-left">
              <tr>
                <th className="px-3 py-2">Họ tên</th>
                <th className="px-3 py-2">SĐT</th>
                <th className="px-3 py-2">Tỉnh/thành</th>
                <th className="px-3 py-2">Giai đoạn</th>
                <th className="px-3 py-2">Phụ trách</th>
                <th className="px-3 py-2">Lần gửi</th>
                <th className="px-3 py-2">Gửi gần nhất</th>
              </tr>
            </thead>
            <tbody>
              {ds.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-center text-muted-foreground">
                    Chưa có hồ sơ{gd || q ? " khớp bộ lọc" : ""}.
                  </td>
                </tr>
              ) : (
                ds.map((h) => (
                  <tr key={h.id} className="border-t border-border">
                    <td className="px-3 py-2">
                      <Link href={`/doi-tac-nhuong-quyen/${h.id}`} className="font-medium text-primary hover:underline">
                        {h.hoTen}
                      </Link>
                    </td>
                    <td className="px-3 py-2 tabular-nums">{cheSdt(h.phone)}</td>
                    <td className="px-3 py-2">{h.tinh ?? "—"}</td>
                    <td className="px-3 py-2">
                      {NHAN_GIAI_DOAN[h.stage]}
                      {laGiaiDoanMo(h.stage) && h.stageChangedAt < mocLau ? <span className="ml-1 text-xs text-state-warning-ink">(đứng yên)</span> : null}
                    </td>
                    <td className="px-3 py-2">{h.assignedToName ?? <span className="text-muted-foreground">Chưa giao</span>}</td>
                    <td className="px-3 py-2 tabular-nums">{h.soLanGui}</td>
                    <td className="px-3 py-2">{ngay(h.lanGuiCuoi)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </PhanTrangBang>
      </div>
      {ds.length === TRAN_DONG ? <p className="mt-2 text-xs text-muted-foreground">Hiện {TRAN_DONG} hồ sơ gần nhất — dùng bộ lọc / tìm kiếm để thu hẹp.</p> : null}
    </div>
  );
}

function The({ nhan, so, canhBao }: { nhan: string; so: number; canhBao?: boolean }) {
  return (
    <div className={`rounded-xl border p-3 ${canhBao ? "border-state-warning bg-state-warning-soft" : "border-border bg-card"}`}>
      <div className="text-xs text-muted-foreground">{nhan}</div>
      <div className="text-2xl font-bold tabular-nums">{so}</div>
    </div>
  );
}

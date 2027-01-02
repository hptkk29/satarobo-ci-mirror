import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { resolveActor } from "@/lib/auth/actor";
import { checkAnyPermission, checkPermission } from "@/lib/auth/check-permission";
import { PAGE_GATES } from "@/lib/auth/page-gates";
import { scopedDb } from "@/lib/db-scope";
import { NHAN_HINH_THUC, NHAN_KHUNG_GIO, NHAN_HUONG_DONG_HANH, NHAN_TRANG_THAI, ngayHienThi, sdtNoiDia, TRANG_THAI, type TrangThai } from "@/lib/dau-tu/thuan";
import { isDauTuNdaEnabled } from "@/lib/flags";
import { doiTrangThaiAction, ghiChuAction, guiLaiHoSoAction, moiBaoMatAction, xoaHoSoAction } from "../_actions";

export const metadata = { title: "Hồ sơ đầu tư | Admin" };
export const dynamic = "force-dynamic";

const gio = (d: Date) => d.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });

export default async function ChiTietLeadDauTu({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tb?: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!(await checkAnyPermission(PAGE_GATES["/leads-dau-tu"]))) redirect("/dashboard");
  const sdb = scopedDb(await resolveActor(session.user.id));
  const h = await sdb.investorLead.findUnique({ where: { id: (await params).id }, include: { nhatKy: { orderBy: { createdAt: "desc" } }, baoMat: { orderBy: { createdAt: "desc" }, take: 1 } } });
  if (!h) notFound();
  const duocSua = await checkPermission("investor-leads:edit");
  const { tb } = await searchParams;
  const bm = h.baoMat[0];

  const truong: [string, string][] = [
    ["Số điện thoại", sdtNoiDia(h.phone)],
    ["Email", h.email],
    ["Tỉnh, thành phố", h.tinhTen],
    ["Đơn vị, lĩnh vực", h.donVi ?? "—"],
    ["Lịch gặp", `${ngayHienThi(h.ngayGap.toISOString().slice(0, 10))} · ${NHAN_KHUNG_GIO[h.khungGio as keyof typeof NHAN_KHUNG_GIO]} · ${NHAN_HINH_THUC[h.hinhThuc as keyof typeof NHAN_HINH_THUC]}`],
    ["Hướng đồng hành", h.huongDongHanh ? NHAN_HUONG_DONG_HANH[h.huongDongHanh as keyof typeof NHAN_HUONG_DONG_HANH] : "—"],
    ["Muốn trao đổi", h.noiDung ?? "—"],
    ["Ngôn ngữ nhận thư", h.ngonNgu === "en" ? "English" : "Tiếng Việt"],
    ["Đồng ý liên hệ lúc", gio(h.dongYLuc)],
    ["Báo Tổng Giám đốc", h.daBaoCeoLuc ? gio(h.daBaoCeoLuc) : "Chưa gửi"],
    ["Thư cảm ơn", h.daGuiThuLuc ? gio(h.daGuiThuLuc) : "Chưa gửi"],
  ];

  return (
    <div className="max-w-3xl space-y-4">
      <Link href="/leads-dau-tu?tab=funding" className="text-sm text-primary hover:underline">← Danh sách</Link>
      <h1 className="text-2xl font-bold text-foreground">{h.hoTen}</h1>
      {h.loiGui ? <p className="rounded-md border border-state-warning bg-state-warning-soft p-3 text-sm">Lỗi gửi tin: {h.loiGui}</p> : null}
      <dl className="grid gap-2 rounded-xl border border-border bg-card p-4 text-sm sm:grid-cols-[12rem_1fr]">
        {truong.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="whitespace-pre-wrap break-words">{v}</dd>
          </div>
        ))}
      </dl>

      {tb ? <p role="status" className="rounded-md border border-border p-3 text-sm">{tb}</p> : null}
      <section className="space-y-2 rounded-xl border border-border bg-card p-4 text-sm">
        <h2 className="font-semibold">Bảo mật và hồ sơ chi tiết</h2>
        <p>
          {!bm ? "Chưa gửi thư mời." : bm.dongYLuc ? `${bm.hoTenKy} xác nhận lúc ${gio(bm.dongYLuc)} (${bm.ndaPhienBan}).` : bm.hetHan > new Date() ? `Đã mời, chờ xác nhận đến ${gio(bm.hetHan)}.` : "Lời mời đã hết hạn."}
          {bm?.guiHoSoLuc ? ` Đã gửi hồ sơ lúc ${gio(bm.guiHoSoLuc)}.` : ""}
          {bm?.loiGui ? ` Lỗi gửi: ${bm.loiGui}` : ""}
        </p>
        {duocSua && isDauTuNdaEnabled() ? (
          <form action={bm?.dongYLuc ? guiLaiHoSoAction : moiBaoMatAction}>
            <input type="hidden" name="id" value={h.id} />
            <button type="submit" className="h-9 rounded-md border border-border px-3">{bm?.dongYLuc ? "Gửi lại hồ sơ chi tiết" : "Gửi thư mời ký bảo mật"}</button>
          </form>
        ) : (
          <p className="text-muted-foreground">Bước này đang tắt tới khi thoả thuận bảo mật được duyệt.</p>
        )}
      </section>

      {duocSua ? (
        <section className="space-y-3 rounded-xl border border-border bg-card p-4 text-sm">
          <form action={doiTrangThaiAction} className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="id" value={h.id} />
            <label htmlFor="den">Trạng thái</label>
            <select id="den" name="den" defaultValue={h.trangThai} className="h-9 rounded-md border border-border bg-background px-3">
              {TRANG_THAI.map((t) => (
                <option key={t} value={t}>{NHAN_TRANG_THAI[t]}</option>
              ))}
            </select>
            <button type="submit" className="h-9 rounded-md border border-border px-3">Lưu</button>
          </form>
          <form action={ghiChuAction} className="space-y-2">
            <input type="hidden" name="id" value={h.id} />
            <label htmlFor="noiDung" className="block">Ghi chú của Tổng Giám đốc</label>
            <textarea id="noiDung" name="noiDung" rows={3} maxLength={2000} required className="w-full rounded-md border border-border bg-background p-2" />
            <button type="submit" className="h-9 rounded-md border border-border px-3">Thêm ghi chú</button>
          </form>
        </section>
      ) : null}

      <section className="rounded-xl border border-border bg-card p-4 text-sm">
        <h2 className="font-semibold">Lịch sử</h2>
        <ul className="mt-2 space-y-2">
          {h.nhatKy.map((n) => {
            const d = (n.duLieu ?? {}) as { tu?: TrangThai; den?: TrangThai };
            return (
              <li key={n.id} className="border-t border-border pt-2">
                <span className="text-muted-foreground">{gio(n.createdAt)}{n.actorName ? ` · ${n.actorName}` : ""}</span>
                <div className="whitespace-pre-wrap">
                  {n.loai === "DOI_TRANG_THAI" && d.tu && d.den ? `${NHAN_TRANG_THAI[d.tu]} → ${NHAN_TRANG_THAI[d.den]}` : n.noiDung}
                </div>
                {n.loai === "GUI_LAI" ? (
                  <pre className="mt-1 overflow-x-auto text-xs text-muted-foreground">{JSON.stringify(n.duLieu, null, 1)}</pre>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>

      {duocSua ? (
        <details className="rounded-xl border border-border p-4 text-sm">
          <summary>Xoá hồ sơ theo yêu cầu của người đăng ký</summary>
          <form action={xoaHoSoAction} className="mt-2 space-y-2">
            <input type="hidden" name="id" value={h.id} />
            <label className="flex gap-2">
              <input type="checkbox" name="xacNhan" value="co" required /> Tôi xác nhận xoá vĩnh viễn hồ sơ này và toàn bộ lịch sử.
            </label>
            <button type="submit" className="h-9 rounded-md border border-border px-3">Xoá vĩnh viễn</button>
          </form>
        </details>
      ) : null}
    </div>
  );
}

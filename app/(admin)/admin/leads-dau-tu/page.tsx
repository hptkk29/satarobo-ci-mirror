import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { resolveActor } from "@/lib/auth/actor";
import { checkAnyPermission } from "@/lib/auth/check-permission";
import { PAGE_GATES } from "@/lib/auth/page-gates";
import { scopedDb } from "@/lib/db-scope";
import { COOKIE_LOC, docCookieLoc, docLoc, khoangNhanh, locNhuongQuyen, locThanhQuery, SO_DONG_TRANG, whereFunding, type Loc } from "@/lib/dau-tu/loc";
import { docLeadNhuongQuyen } from "@/lib/dau-tu/nhuong-quyen";
import { TINH_THANH } from "@/lib/dau-tu/tinh";
import { NHAN_HINH_THUC, NHAN_KHUNG_GIO, NHAN_HUONG_DONG_HANH, NHAN_TRANG_THAI, ngayHienThi, sdtNoiDia, TRANG_THAI } from "@/lib/dau-tu/thuan";
import { locAction, xoaLocAction } from "./_actions";

export const metadata = { title: "Leads đầu tư | Admin" };
export const dynamic = "force-dynamic";

const O_NHAP = "h-9 rounded-md border border-border bg-background px-3 text-sm";
const gio = (d: Date) => d.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short" });

export default async function LeadsDauTuPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!(await checkAnyPermission(PAGE_GATES["/leads-dau-tu"]))) redirect("/dashboard");

  const loc = docLoc(await searchParams, docCookieLoc((await cookies()).get(COOKIE_LOC)?.value));
  const sdb = scopedDb(await resolveActor(session.user.id));
  const where = whereFunding(loc);
  const [moiFunding, moiNhuongQuyen] = await Promise.all([
    sdb.investorLead.count({ where: { trangThai: "MOI" } }),
    sdb.franchiseProspect.count({ where: { deletedAt: null, stage: "MOI" } }),
  ]);

  const the = (tab: Loc["tab"], nhan: string, so: number) => (
    <Link
      href={`/leads-dau-tu?${locThanhQuery(loc, { tab, trang: 1 })}`}
      aria-current={loc.tab === tab ? "page" : undefined}
      className={`rounded-full border px-4 py-1.5 text-sm ${loc.tab === tab ? "border-primary bg-primary-soft font-semibold" : "border-border"}`}
    >
      {nhan} · {so} mới
    </Link>
  );

  let tong: number;
  let dong: React.ReactNode[];
  if (loc.tab === "funding") {
    const [n, ds] = await Promise.all([
      sdb.investorLead.count({ where }),
      sdb.investorLead.findMany({
        where,
        orderBy: loc.sapXep === "lich" ? [{ ngayGap: "asc" }, { createdAt: "desc" }] : [{ createdAt: "desc" }],
        skip: (loc.trang - 1) * SO_DONG_TRANG,
        take: SO_DONG_TRANG,
      }),
    ]);
    tong = n;
    dong = ds.map((h) => (
      <tr key={h.id} className="border-t border-border align-top">
        <td className="px-3 py-2 whitespace-nowrap">{gio(h.createdAt)}</td>
        <td className="px-3 py-2">
          <Link href={`/leads-dau-tu/${h.id}`} className="font-medium text-primary hover:underline">
            {h.hoTen}
          </Link>
          {h.loiGui ? <div className="text-xs text-state-warning-ink">⚠ Lỗi gửi tin</div> : null}
        </td>
        <td className="px-3 py-2 whitespace-nowrap">
          <a href={`tel:${sdtNoiDia(h.phone)}`} className="hover:underline">{sdtNoiDia(h.phone)}</a> ·{" "}
          <a href={`https://zalo.me/${sdtNoiDia(h.phone)}`} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Zalo</a>
        </td>
        <td className="px-3 py-2">{h.email}</td>
        <td className="px-3 py-2">{h.tinhTen}</td>
        <td className="px-3 py-2">
          {ngayHienThi(h.ngayGap.toISOString().slice(0, 10))}
          <div className="text-xs text-muted-foreground">
            {NHAN_KHUNG_GIO[h.khungGio as keyof typeof NHAN_KHUNG_GIO]} · {NHAN_HINH_THUC[h.hinhThuc as keyof typeof NHAN_HINH_THUC]}
          </div>
        </td>
        <td className="px-3 py-2">{h.huongDongHanh ? NHAN_HUONG_DONG_HANH[h.huongDongHanh as keyof typeof NHAN_HUONG_DONG_HANH] : "—"}</td>
        <td className="px-3 py-2">{NHAN_TRANG_THAI[h.trangThai]}</td>
      </tr>
    ));
  } else {
    const ds = locNhuongQuyen(await docLeadNhuongQuyen(sdb), loc);
    tong = ds.length;
    dong = ds.slice((loc.trang - 1) * SO_DONG_TRANG, loc.trang * SO_DONG_TRANG).map((h) => (
      <tr key={`${h.nguonKho}-${h.id}`} className="border-t border-border">
        <td className="px-3 py-2 whitespace-nowrap">{gio(h.taoLuc)}</td>
        <td className="px-3 py-2">
          <Link href={h.nguonKho === "ho-so" ? `/doi-tac-nhuong-quyen/${h.id}` : `/leads/${h.id}`} className="font-medium text-primary hover:underline">
            {h.hoTen}
          </Link>
        </td>
        <td className="px-3 py-2 whitespace-nowrap">
          <a href={`tel:${sdtNoiDia(h.phone)}`} className="hover:underline">{sdtNoiDia(h.phone)}</a>
        </td>
        <td className="px-3 py-2">{h.email ?? "—"}</td>
        <td className="px-3 py-2">{h.tinh ?? "—"}</td>
        <td className="px-3 py-2">{h.ngayGap ? ngayHienThi(h.ngayGap) : "—"}</td>
        <td className="px-3 py-2">—</td>
        <td className="px-3 py-2">{h.trangThai}</td>
      </tr>
    ));
  }
  const soTrang = Math.max(1, Math.ceil(tong / SO_DONG_TRANG));
  const coLoc = loc.ten || loc.sdt || loc.tinh.length || loc.tu || loc.den || loc.trangThai || loc.dkTu || loc.dkDen;

  return (
    <div className="max-w-7xl">
      <a href="/leads-dau-tu/tai-lieu" className="text-sm text-primary hover:underline">Tài liệu gửi nhà đầu tư</a>
      <h1 className="text-2xl font-bold text-foreground">Leads đầu tư</h1>
      <p className="mt-1 text-sm text-muted-foreground">Đăng ký từ trang /dau-tu và /nhuong-quyen. Chỉ Tổng Giám đốc xem được.</p>
      <nav aria-label="Loại lead" className="mt-4 flex flex-wrap gap-2">
        {the("nhuong-quyen", "Leads nhượng quyền", moiNhuongQuyen)}
        {the("funding", "Leads Funding", moiFunding)}
      </nav>

      <form action={locAction} className="mt-4 grid gap-3 rounded-xl border border-border bg-card p-3 sm:grid-cols-2 lg:grid-cols-4">
        <input type="hidden" name="tab" value={loc.tab} />
        <Nhan nhan="Tên"><input name="ten" defaultValue={loc.ten} className={O_NHAP} placeholder="Một phần tên, không cần dấu" /></Nhan>
        <Nhan nhan="Số điện thoại"><input name="sdt" defaultValue={loc.sdt} className={O_NHAP} inputMode="tel" placeholder="Một phần số" /></Nhan>
        <Nhan nhan="Ngày hẹn gặp: từ"><input type="date" name="tu" defaultValue={loc.tu} className={O_NHAP} /></Nhan>
        <Nhan nhan="Ngày hẹn gặp: đến"><input type="date" name="den" defaultValue={loc.den} className={O_NHAP} /></Nhan>
        <Nhan nhan="Tỉnh, thành phố (chọn nhiều được)">
          <select name="tinh" multiple defaultValue={loc.tinh} className="h-24 rounded-md border border-border bg-background px-3 text-sm">
            {TINH_THANH.map((t) => (
              <option key={t.ma} value={t.ma}>{t.ten}</option>
            ))}
          </select>
        </Nhan>
        {loc.tab === "funding" ? (
          <Nhan nhan="Trạng thái">
            <select name="tt" defaultValue={loc.trangThai} className={O_NHAP}>
              <option value="">Tất cả</option>
              {TRANG_THAI.map((t) => (
                <option key={t} value={t}>{NHAN_TRANG_THAI[t]}</option>
              ))}
            </select>
          </Nhan>
        ) : null}
        <Nhan nhan="Đăng ký: từ"><input type="date" name="dkTu" defaultValue={loc.dkTu} className={O_NHAP} /></Nhan>
        <Nhan nhan="Đăng ký: đến"><input type="date" name="dkDen" defaultValue={loc.dkDen} className={O_NHAP} /></Nhan>
        <Nhan nhan="Sắp xếp">
          <select name="sx" defaultValue={loc.sapXep === "lich" ? "lich" : ""} className={O_NHAP}>
            <option value="">Mới đăng ký trước</option>
            <option value="lich">Theo lịch gặp</option>
          </select>
        </Nhan>
        <div className="flex items-end gap-2">
          <button type="submit" className="h-9 rounded-md border border-primary bg-primary-soft px-4 text-sm font-semibold">Lọc</button>
          {coLoc ? (
            <button type="submit" formAction={xoaLocAction} className="h-9 rounded-md border border-border px-4 text-sm">Xoá lọc</button>
          ) : null}
        </div>
      </form>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted-foreground">Lịch gặp:</span>
        {khoangNhanh().map((k) => (
          <Link key={k.nhan} href={`/leads-dau-tu?${locThanhQuery(loc, { tu: k.tu, den: k.den, trang: 1 })}`} className="rounded-full border border-border px-3 py-1">
            {k.nhan}
          </Link>
        ))}
        <span className="ml-auto font-medium tabular-nums">{tong} hồ sơ</span>
        <a href={`/api/admin/leads-dau-tu/csv?${locThanhQuery(loc, { trang: 1 })}`} className="rounded-md border border-border px-3 py-1">Xuất CSV</a>
      </div>
      {loc.tab === "nhuong-quyen" && (loc.tu || loc.den) ? (
        <p className="mt-2 text-sm text-state-warning-ink">Đăng ký nhượng quyền cũ chưa có lịch hẹn, nên không hiện khi lọc theo ngày hẹn.</p>
      ) : null}

      <div className="mt-3 overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left">
            <tr>
              {["Đăng ký lúc", "Họ tên", "Số điện thoại", "Email", "Tỉnh/thành", "Lịch gặp 1-1", loc.tab === "funding" ? "Hướng đồng hành" : "Ngân sách", "Trạng thái"].map((c) => (
                <th key={c} className="px-3 py-2">{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {dong.length ? dong : (
              <tr>
                <td colSpan={8} className="px-3 py-6 text-center text-muted-foreground">Chưa có hồ sơ{coLoc ? " khớp bộ lọc" : ""}.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {soTrang > 1 ? (
        <nav aria-label="Phân trang" className="mt-3 flex items-center gap-3 text-sm">
          {loc.trang > 1 ? <Link href={`/leads-dau-tu?${locThanhQuery(loc, { trang: loc.trang - 1 })}`}>← Trước</Link> : null}
          <span className="tabular-nums">Trang {loc.trang}/{soTrang}</span>
          {loc.trang < soTrang ? <Link href={`/leads-dau-tu?${locThanhQuery(loc, { trang: loc.trang + 1 })}`}>Sau →</Link> : null}
        </nav>
      ) : null}
    </div>
  );
}

function Nhan({ nhan, children }: { nhan: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-muted-foreground">
      {nhan}
      {children}
    </label>
  );
}

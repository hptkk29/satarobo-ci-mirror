import Link from "next/link";
import { Info, ListOrdered, Plus, Shapes } from "lucide-react";
import { EmptyState } from "@/components/admin/ui/states";
import { TieuDeTrang as PageHeader } from "@/app/(elearning)/elearning/_components/ui/tieu-de-trang";
import { Khoi, TrangQuanTri } from "../_components/ui/trang";
import { NUT_CHINH, NUT_PHU, O_CHON_GOC, O_NHAP_GOC, NHAN_O } from "../_components/ui/dieu-khien";
import { can } from "@/lib/auth/can";
import { docDanhMuc, docDanhSachKhoa } from "@/lib/elearning-online/doc";
import { NHAN_BAN } from "@/lib/elearning-online/hien-thi";
import { BangKhoaOnline } from "./_components/bang-khoa-online";
import { vaoTrangOnline } from "./_lib/vao";

/**
 * QoKhoa — DANH SÁCH KHOÁ ONLINE (thiết kế `3-e-learning/nguon/QoKhoa`). Tách bạch khỏi "Khoá học" nội bộ.
 * Quyền xem: `onl:course:view` (Marketing chỉ đọc). Nút tạo/danh mục/sắp thứ tự chỉ vẽ khi có `onl:course:manage`.
 */
export const dynamic = "force-dynamic";
export const metadata = { title: "Khoá online | Sata Robo", robots: { index: false, follow: false } };

type SP = Record<string, string | string[] | undefined>;
const mot = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const CO_TRANG = 10;

export default async function Page({ searchParams }: { searchParams: Promise<SP> }) {
  const v = await vaoTrangOnline("onl:course:view", "Khoá online");
  if ("chan" in v) return v.chan;
  const quanLy = can(v.actor, "onl:course:manage");
  const sp = await searchParams;
  const q = mot(sp.q);
  const dm = mot(sp.dm);
  const ban = mot(sp.ban);
  const trang = Math.max(1, Number(mot(sp.trang)) || 1);

  const [kq, danhMuc] = await Promise.all([docDanhSachKhoa({ q, categoryId: dm || undefined, saleStatus: ban || undefined, trang, coTrang: CO_TRANG }), docDanhMuc()]);
  const tongTrang = Math.max(1, Math.ceil(kq.tong / CO_TRANG));
  const href = (t: number) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (dm) p.set("dm", dm);
    if (ban) p.set("ban", ban);
    if (t > 1) p.set("trang", String(t));
    const s = p.toString();
    return `/elearning/online${s ? `?${s}` : ""}`;
  };

  return (
    <TrangQuanTri rong="rong">
      <PageHeader
        title="Khoá online"
        subtitle="Khoá bán cho học viên. Tách khỏi khoá nội bộ của nhân viên và lớp ở trung tâm."
        actions={
          quanLy ? (
            <>
              <Link href="/elearning/online/danh-muc" className={NUT_PHU}>
                <Shapes className="h-4 w-4" aria-hidden />
                Danh mục
              </Link>
              <Link href="/elearning/online/sap-xep" className={NUT_PHU}>
                <ListOrdered className="h-4 w-4" aria-hidden />
                Sắp thứ tự hiển thị
              </Link>
              <Link href="/elearning/online/tao" className={NUT_CHINH}>
                <Plus className="h-4 w-4" aria-hidden />
                Tạo khoá online
              </Link>
            </>
          ) : null
        }
      />

      <form method="get" className="grid gap-3 sm:grid-cols-[1fr_200px_200px_auto] sm:items-end" role="search" aria-label="Lọc khoá online">
        <div>
          <label className={NHAN_O} htmlFor="q">
            Tìm khoá
          </label>
          <input id="q" name="q" defaultValue={q} placeholder="Tên hoặc mã khoá" className={`${O_NHAP_GOC} w-full`} />
        </div>
        <div>
          <label className={NHAN_O} htmlFor="dm">
            Danh mục
          </label>
          <select id="dm" name="dm" defaultValue={dm} className={`${O_CHON_GOC} w-full`}>
            <option value="">Mọi danh mục</option>
            {danhMuc.map((d) => (
              <option key={d.id} value={d.id}>
                {d.parentId ? `— ${d.name}` : d.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={NHAN_O} htmlFor="ban">
            Bán
          </label>
          <select id="ban" name="ban" defaultValue={ban} className={`${O_CHON_GOC} w-full`}>
            <option value="">Mọi trạng thái</option>
            {Object.entries(NHAN_BAN).map(([k, x]) => (
              <option key={k} value={k}>
                {x.nhan}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className={NUT_PHU}>
          Lọc
        </button>
      </form>

      <p role="note" className="flex items-center gap-3 rounded-xl bg-state-info-soft px-4 py-3 text-sm text-state-info-ink">
        <Info className="size-[18px] shrink-0" aria-hidden />
        <span>STT là thứ tự khoá trên trang Khoá học online của public site. Đổi STT bằng nút “Sắp thứ tự hiển thị”, không kéo thả trong bảng.</span>
      </p>

      <Khoi sat>
        {kq.dong.length === 0 ? (
          <EmptyState
            title={q || dm || ban ? "Không có khoá nào khớp bộ lọc" : "Chưa có khoá online nào"}
            description={quanLy && !(q || dm || ban) ? "Bấm “Tạo khoá online” để bắt đầu." : undefined}
          />
        ) : (
          <BangKhoaOnline dong={kq.dong} batDauStt={(trang - 1) * CO_TRANG} />
        )}
      </Khoi>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          {kq.tong} khoá · trang {Math.min(trang, tongTrang)}/{tongTrang}
        </span>
        <nav aria-label="Phân trang" className="flex gap-2">
          {trang > 1 ? (
            <Link className={NUT_PHU} href={href(trang - 1)}>
              Trước
            </Link>
          ) : null}
          {trang < tongTrang ? (
            <Link className={NUT_PHU} href={href(trang + 1)}>
              Sau
            </Link>
          ) : null}
        </nav>
      </div>
    </TrangQuanTri>
  );
}

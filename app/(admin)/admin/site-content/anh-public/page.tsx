import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { resolveActor } from "@/lib/auth/actor";
import { checkAnyPermission, checkPermission } from "@/lib/auth/check-permission";
import { PAGE_GATES } from "@/lib/auth/page-gates";
import { scopedDb } from "@/lib/db-scope";
import { PageHelp } from "@/components/admin/ui/page-help";
import { THU_TU_NHOM_TRANG, moiOAnh } from "@/lib/pub-anh/danh-muc";
import { PUB_ANH_PAGE_KEY, hostChoPhep, phanTichGhiDe } from "@/lib/pub-anh/ghi-de-thuan";
import { PUB_ANH_LS_PAGE_KEY, PUB_ANH_NHAP_PAGE_KEY, phanTichLichSu } from "@/lib/pub-anh/nhap-thuan";
import { phanTichNhap } from "@/lib/pub-anh/tep-nhap-thuan";
import { PUB_ANH_VT_LS_PAGE_KEY, PUB_ANH_VT_NHAP_PAGE_KEY, PUB_ANH_VT_PAGE_KEY, cauXacNhanPhamVi, phamViXuatBanTheoMa } from "@/lib/pub-anh/vi-tri-thuan";
import { TRANG_DUNG_ANH } from "@/lib/pub-anh/trang-dung";
import { soViTri } from "@/lib/pub-anh/vi-tri";
import { AnhPublicClient, type OAnhView } from "./client";
import { AnhViTriClient, type AnhTrongKho, type ViTriView } from "./client-vi-tri";

export const metadata = { title: "Ảnh giao diện public | Admin" };
export const dynamic = "force-dynamic";

export default async function AnhPublicPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  // Cùng cổng với "Nội dung website" (/site-content): xem = site-content:view, sửa = site-content:edit.
  if (!(await checkAnyPermission(PAGE_GATES["/site-content"]))) redirect("/dashboard");
  const coQuyenSua = await checkPermission("site-content:edit");

  const actor = await resolveActor(session.user.id);
  const dong = await scopedDb(actor).sitePageContent.findMany({
    where: { pageKey: { in: [PUB_ANH_PAGE_KEY, PUB_ANH_NHAP_PAGE_KEY, PUB_ANH_LS_PAGE_KEY, PUB_ANH_VT_PAGE_KEY, PUB_ANH_VT_NHAP_PAGE_KEY, PUB_ANH_VT_LS_PAGE_KEY] } },
    select: { pageKey: true, contentKey: true, contentValue: true },
  });
  const hosts = hostChoPhep(process.env.R2_PUBLIC_URL);
  // Theo mã (dùng chung) và theo vị trí (D2) đọc cùng một câu; `kho` = mọi ảnh đã từng chạy (đang chạy + lịch sử) để «Dùng lại ảnh có sẵn».
  const daThay = new Map<string, string>();
  const nhap = new Map<string, OAnhView["nhap"]>();
  const lichSu = new Map<string, OAnhView["lichSu"]>();
  const rieng = new Map<string, string>();
  const nhapVt = new Map<string, ViTriView["nhap"]>();
  const lichSuVt = new Map<string, ViTriView["lichSu"]>();
  const kho = new Map<string, AnhTrongKho>();
  for (const d of dong) {
    const laChay = d.pageKey === PUB_ANH_PAGE_KEY || d.pageKey === PUB_ANH_VT_PAGE_KEY;
    const laNhap = d.pageKey === PUB_ANH_NHAP_PAGE_KEY || d.pageKey === PUB_ANH_VT_NHAP_PAGE_KEY;
    const theoViTri = d.pageKey === PUB_ANH_VT_PAGE_KEY || d.pageKey === PUB_ANH_VT_NHAP_PAGE_KEY || d.pageKey === PUB_ANH_VT_LS_PAGE_KEY;
    if (laChay) {
      const g = phanTichGhiDe(d.contentValue, hosts);
      if (!g) continue;
      (theoViTri ? rieng : daThay).set(d.contentKey, g.url);
      kho.set(g.url, { url: g.url, w: g.w, h: g.h });
    } else if (laNhap) {
      const b = phanTichNhap(d.contentValue, hosts);
      if (b) (theoViTri ? nhapVt : nhap).set(d.contentKey, b.loai === "mac-dinh" ? { macDinh: true } : { url: b.anh.url });
    } else {
      const ls = phanTichLichSu(d.contentValue, hosts);
      for (const b of ls) if (b.loai === "anh") kho.set(b.anh.url, { url: b.anh.url, w: b.anh.w, h: b.anh.h });
      (theoViTri ? lichSuVt : lichSu).set(
        d.contentKey,
        ls.map((b) => ({ url: b.loai === "mac-dinh" ? null : b.anh.url, luc: b.luc })),
      );
    }
  }

  const oAnh: OAnhView[] = moiOAnh().map((o) => ({
    id: o.id,
    w: o.w,
    h: o.h,
    macDinh: o.macDinh,
    nhomTrang: [...o.nhomTrang],
    daThay: daThay.get(o.id) ?? null,
    nhap: nhap.get(o.id) ?? null,
    lichSu: lichSu.get(o.id) ?? [],
  }));
  const coNhom = new Set(oAnh.flatMap((o) => o.nhomTrang));

  // D2 — vị trí: ảnh chung = ảnh đang chạy theo mã (đã thay hoặc gốc). Phạm vi ảnh hưởng khi xuất bản ảnh theo mã đang có nháp.
  const so = soViTri();
  const theoMa = new Map(oAnh.map((o) => [o.id, o]));
  const soCungMa = new Map<string, number>();
  for (const v of so) soCungMa.set(v.ma, (soCungMa.get(v.ma) ?? 0) + 1);
  const viTri: ViTriView[] = so.map((v) => {
    const o = theoMa.get(v.ma);
    return {
      ...v,
      w: o?.w ?? 1,
      h: o?.h ?? 1,
      anhChung: o ? (o.daThay ?? o.macDinh) : "",
      soCungMa: soCungMa.get(v.ma) ?? 1,
      rieng: rieng.get(v.vt) ?? null,
      nhap: nhapVt.get(v.vt) ?? null,
      lichSu: lichSuVt.get(v.vt) ?? [],
    };
  });
  const coAnhRieng = new Set(rieng.keys());
  const phamVi: Record<string, string> = {};
  // Mọi mã (không chỉ mã đang có nháp): hộp KHÔI PHỤC theo mã cũng phải nêu phạm vi (Owner 05/12 mục 1 — thay ảnh toàn cục).
  for (const o of oAnh)
    phamVi[o.id] = cauXacNhanPhamVi(phamViXuatBanTheoMa(o.id, so, coAnhRieng), 12, { route: TRANG_DUNG_ANH[o.id] ?? [], nhom: o.nhomTrang, ma: o.id });
  const nhom = THU_TU_NHOM_TRANG.filter((n) => coNhom.has(n));

  return (
    <div className="max-w-6xl">
      <div className="mb-6">
        <nav aria-label="Đường dẫn" className="mb-1 text-sm text-muted-foreground">
          <Link href="/site-content" className="hover:underline">
            Hình ảnh & nội dung trang
          </Link>{" "}
          / Ảnh giao diện public
        </nav>
        <h1 className="text-2xl font-bold text-foreground">Ảnh giao diện public</h1>
        <p className="mt-1 text-sm text-muted-foreground">Thay ảnh trên website satarobo.vn (ảnh chụp lớp học, học viên, linh vật, ảnh minh hoạ khoá học…) mà không cần nhờ lập trình viên.</p>
      </div>

      <PageHelp>
        <p>
          Bấm <b>Đổi ảnh</b> ở ảnh cần thay, chọn ảnh mới từ máy. Hệ thống tự cắt đúng khung của trang (bạn kéo thanh để chọn phần giữ lại), nén gọn rồi lưu thành <b>bản nháp</b> — khách chưa thấy.
          Bấm <b>Xem trước</b> để mở trang công khai với ảnh nháp (link dùng được 30 phút), rồi <b>Xuất bản</b> để đưa lên thật; trang công khai cập nhật trong vòng ít phút.
          <b> Khôi phục</b> đưa lại một bản đã từng chạy (giữ 10 bản gần nhất). <b>Về ảnh gốc</b> tạo nháp trả ảnh về bản gốc.
          Mục <b>Ảnh dùng chung</b> đổi ảnh ở MỌI chỗ dùng ảnh đó; mục <b>Theo vị trí</b> (cuối trang) đổi ảnh cho ĐÚNG một chỗ — <b>Đổi ảnh riêng</b>, <b>Dùng lại ảnh có sẵn</b>,
          hoặc <b>Theo ảnh chung</b> để bỏ ảnh riêng. Với ảnh chụp, hãy chọn ảnh gốc từ điện thoại/máy ảnh (cạnh dài từ 1600px) để ảnh nét trên màn hình sắc nét. Linh vật nền trong suốt nên dùng PNG hoặc WebP có nền trong suốt.
        </p>
      </PageHelp>

      {!coQuyenSua && <p className="mb-4 rounded-lg border border-border bg-muted p-3 text-sm text-muted-foreground">Bạn chỉ có quyền xem. Cần quyền sửa nội dung website để đổi ảnh.</p>}

      <h2 className="mb-1 text-xl font-bold text-foreground">Ảnh dùng chung (theo mã ảnh)</h2>
      <p className="mb-3 text-sm text-muted-foreground">Đổi ảnh ở đây thì MỌI chỗ đang dùng ảnh này cùng đổi (trừ chỗ đã có ảnh riêng ở mục «Theo vị trí»). Trước khi xuất bản, hệ thống liệt kê các chỗ sẽ đổi.</p>
      <AnhPublicClient oAnh={oAnh} nhom={nhom} coQuyenSua={coQuyenSua} phamVi={phamVi} />

      <AnhViTriClient viTri={viTri} khoAnh={[...kho.values()]} coQuyenSua={coQuyenSua} />
    </div>
  );
}

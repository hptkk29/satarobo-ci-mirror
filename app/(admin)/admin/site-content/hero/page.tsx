import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { resolveActor } from "@/lib/auth/actor";
import { checkAnyPermission, checkPermission } from "@/lib/auth/check-permission";
import { PAGE_GATES } from "@/lib/auth/page-gates";
import { scopedDb } from "@/lib/db-scope";
import { PageHelp } from "@/components/admin/ui/page-help";
import { layOAnh } from "@/lib/pub-anh/danh-muc";
import { PUB_ANH_PAGE_KEY, hostChoPhep, phanTichGhiDe } from "@/lib/pub-anh/ghi-de-thuan";
import { PUB_ANH_VT_PAGE_KEY } from "@/lib/pub-anh/vi-tri-thuan";
import {
  HERO_TRANG_CHU,
  HERO_VT,
  PUB_HERO_LS_PAGE_KEY,
  PUB_HERO_NHAP_PAGE_KEY,
  PUB_HERO_PAGE_KEY,
  phanTichBanHero,
  phanTichLichSuHero,
  type CauHinhHero,
} from "@/lib/pub-anh/hero-thuan";
import { cauHinhTuGoc, slidesGoc } from "@/components/public/v3/sections/trang-chu/hero/ap-cau-hinh";
import { HERO_TRANG_CHU_GOC } from "@/components/public/v3/trang/trang-chu-hero";
import { HeroAdminClient, type OHeroView } from "./client";

export const metadata = { title: "Hero trang chủ | Admin" };
export const dynamic = "force-dynamic";

/**
 * Hero trang chủ (Owner 10/12 «Hoàn thiện Public Site V3» mục 2): sửa chữ / nút / thứ tự slide / alt / chú thích / điểm lấy nét,
 * xem trước khung máy tính + điện thoại, nháp → xuất bản → khôi phục. Ảnh của từng slide đổi ở «Ảnh giao diện public» (theo vị trí).
 * Cùng cổng với /site-content: xem = site-content:view, sửa = site-content:edit (action tự kiểm lại).
 */
export default async function HeroAdminPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!(await checkAnyPermission(PAGE_GATES["/site-content"]))) redirect("/dashboard");
  const coQuyenSua = await checkPermission("site-content:edit");

  const goc = slidesGoc(HERO_TRANG_CHU_GOC);
  const sdb = scopedDb(await resolveActor(session.user.id));
  const maAnh = goc.map((s) => s.id);
  const dong = await sdb.sitePageContent.findMany({
    where: {
      OR: [
        { pageKey: { in: [PUB_HERO_PAGE_KEY, PUB_HERO_NHAP_PAGE_KEY, PUB_HERO_LS_PAGE_KEY] }, contentKey: HERO_TRANG_CHU },
        { pageKey: PUB_ANH_VT_PAGE_KEY, contentKey: { in: [...HERO_VT] } },
        { pageKey: PUB_ANH_PAGE_KEY, contentKey: { in: maAnh } },
      ],
    },
    select: { pageKey: true, contentKey: true, contentValue: true, updatedAt: true },
  });
  const lay = (pageKey: string, contentKey: string) => dong.find((d) => d.pageKey === pageKey && d.contentKey === contentKey);

  // Ảnh đang chạy của từng ô = ảnh riêng của vị trí ?? ảnh đã thay theo mã ?? ảnh gốc (đúng thứ tự trang công khai đọc).
  const hosts = hostChoPhep(process.env.R2_PUBLIC_URL);
  const oAnh: OHeroView[] = goc
    .filter((s): s is typeof s & { vt: (typeof HERO_VT)[number] } => !!s.vt && (HERO_VT as readonly string[]).includes(s.vt))
    .map((s) => {
      const rieng = lay(PUB_ANH_VT_PAGE_KEY, s.vt);
      const chung = lay(PUB_ANH_PAGE_KEY, s.id);
      const url = (rieng && phanTichGhiDe(rieng.contentValue, hosts)?.url) || (chung && phanTichGhiDe(chung.contentValue, hosts)?.url) || layOAnh(s.id)?.macDinh || "";
      return { vt: s.vt, url };
    });

  const macDinh = cauHinhTuGoc(HERO_TRANG_CHU_GOC, HERO_VT);
  const dongChay = lay(PUB_HERO_PAGE_KEY, HERO_TRANG_CHU);
  const banChay = dongChay ? phanTichBanHero(dongChay.contentValue) : null;
  const chay: CauHinhHero | null = banChay?.loai === "cau-hinh" ? banChay.cauHinh : null;
  const dongNhap = lay(PUB_HERO_NHAP_PAGE_KEY, HERO_TRANG_CHU);
  const banNhap = dongNhap ? phanTichBanHero(dongNhap.contentValue) : null;
  const lichSu = phanTichLichSuHero(lay(PUB_HERO_LS_PAGE_KEY, HERO_TRANG_CHU)?.contentValue).map((b) => ({
    luc: b.luc,
    tomTat: b.loai === "mac-dinh" ? "Cấu hình gốc" : `${b.cauHinh.tieuDe.join(" ")} · ${b.cauHinh.slides.length} ảnh`,
  }));

  return (
    <div className="max-w-6xl">
      <div className="mb-6">
        <nav aria-label="Đường dẫn" className="mb-1 text-sm text-muted-foreground">
          <Link href="/site-content" className="hover:underline">
            Hình ảnh & nội dung trang
          </Link>{" "}
          / Hero trang chủ
        </nav>
        <h1 className="text-2xl font-bold text-foreground">Hero trang chủ</h1>
        <p className="mt-1 text-sm text-muted-foreground">Khối ảnh lớn đầu trang chủ satarobo.vn: chữ, nút, thứ tự ảnh, chú thích và điểm lấy nét trên máy tính / điện thoại.</p>
      </div>

      <PageHelp>
        <p>
          Sửa nội dung rồi bấm <b>Lưu nháp</b> — khách chưa thấy. <b>Xem trước trên trang thật</b> mở trang chủ với bản nháp (link dùng được 30 phút).
          <b> Xuất bản</b> đưa bản nháp lên trang thật (cập nhật trong vòng ít phút); bản đang chạy được giữ lại trong <b>Lịch sử</b> để <b>Khôi phục</b> (10 bản gần nhất).
          <b> Về cấu hình gốc</b> tạo nháp trả hero về như lúc đầu. Muốn đổi TỆP ảnh của một slide, dùng <b>Đổi ảnh</b> ở trang{" "}
          <Link href="/site-content/anh-public" className="text-primary underline">
            Ảnh giao diện public
          </Link>{" "}
          (mục «Theo vị trí», nhóm Trang chủ / hero).
        </p>
      </PageHelp>

      {!coQuyenSua && <p className="mb-4 rounded-lg border border-border bg-muted p-3 text-sm text-muted-foreground">Bạn chỉ có quyền xem. Cần quyền sửa nội dung website để đổi hero.</p>}

      <HeroAdminClient
        // Khoá theo trạng thái máy chủ: sau xuất bản / khôi phục / bỏ nháp form nạp lại đúng bản mới (useState chỉ đọc props lần đầu).
        key={`${dongNhap?.contentValue ?? "-"}|${dongChay?.contentValue ?? "goc"}`}
        coQuyenSua={coQuyenSua}
        oAnh={oAnh}
        macDinh={macDinh}
        chay={chay}
        chayLuc={chay && dongChay ? dongChay.updatedAt.toISOString() : null}
        nhap={banNhap ? (banNhap.loai === "mac-dinh" ? { macDinh: true } : { cauHinh: banNhap.cauHinh }) : null}
        nhapGoc={dongNhap?.contentValue ?? null}
        lichSu={lichSu}
      />
    </div>
  );
}

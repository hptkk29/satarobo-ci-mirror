import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { danhSachRouteV3, isGocGiaDinhV2Enabled, isTuSachEnabled, routeV3DuocGoiTen } from "@/lib/flags";
import { daChuyenV3 } from "@/lib/public-site/cutover";
import { VoGgdV3 } from "@/components/public/goc-gia-dinh/v3/vo-v3";
import { boQuaDeMoiVaCapMoi } from "@/lib/goc-gia-dinh/cau-hinh";
import { boKhacDangBat, hubQuaDangMo } from "@/components/public/goc-gia-dinh/bo-khac-dang-bat";
import { TuSachV2 } from "@/components/public/tu-sach/v2/tu-sach-v2";
import { daMoKhoa } from "@/lib/cong-thong-tin/doc-the";
import { breadcrumbJsonLd, jsonLdScript } from "@/lib/seo/jsonld";
import { TuSachTrang } from "@/components/public/tu-sach/tu-sach-trang";
import { voiAnhChiaSe } from "@/lib/seo/anh-chia-se";
// Thứ tự nạp theo quy ước pub-design: phần dùng chung trước, rồi phần riêng của trang.
import "@/app/(public)/pub-design/cong-thong-tin.css";
import "@/app/(public)/pub-design/tu-sach.css";
import "@/app/(public)/pub-design/tu-sach-v2.css";

// ⚠️ Cờ đọc từ env lúc CHẠY, không bake vào bản dựng: trang PHẢI động (bài học sự cố /kich-hoat 08/11/2026), và còn đọc cookie thẻ mở khoá.
export const dynamic = "force-dynamic";

const BASE_URL = "https://satarobo.vn";

const METADATA_HIEN_HANH: Metadata = {
  title: "Tủ sách gia đình — 20 ebook và sách giáo khoa lớp 1–12",
  description:
    "20 ebook do Ban Đào tạo Sata Robo biên soạn cho phụ huynh (tư duy, kỹ năng sống, gia đình, học tập, STEM) cùng sách giáo khoa lớp 1–12. Đọc trực tuyến, không cần đăng nhập.",
  alternates: { canonical: `${BASE_URL}/tu-sach` },
  openGraph: voiAnhChiaSe({
    title: "Tủ sách gia đình — Sata Robo",
    description: "20 ebook cho ba mẹ và sách giáo khoa lớp 1–12. Đọc ngay trên điện thoại hay máy tính.",
    url: `${BASE_URL}/tu-sach`,
    siteName: "Sata Robo",
    type: "website",
  }),
};

const TIEU_DE_V2 = "Tủ sách gia đình — tìm sách lớp 1–12, ebook và trò chơi lập trình Robot";
const MO_TA_V2 =
  "Tìm sách giáo khoa lớp 1–12 (mở tại trang NXBGD) và 20 ebook của Sata Robo. Cùng con chơi «Đưa Robot về trạm năng lượng» và giải câu đố, không cần đăng nhập.";

export function generateMetadata(): Metadata {
  if (!isGocGiaDinhV2Enabled()) return METADATA_HIEN_HANH;
  return {
    ...METADATA_HIEN_HANH,
    title: TIEU_DE_V2,
    description: MO_TA_V2,
    openGraph: voiAnhChiaSe({ ...METADATA_HIEN_HANH.openGraph, title: "Tủ sách gia đình — Sata Robo", description: MO_TA_V2 }),
  };
}

export default async function TuSachPage() {
  if (!isTuSachEnabled()) notFound();
  const moKhoa = await daMoKhoa();
  // Vỏ V3 (Owner 18/12/2026): chỉ khi danh sách route V3 GỌI TÊN trang này — `*` không bật, để bản V3 không tự lan sang môi trường đang để `*`.
  const v3 = isGocGiaDinhV2Enabled() && daChuyenV3("tu-sach", danhSachRouteV3()) && routeV3DuocGoiTen("tu-sach");
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(breadcrumbJsonLd([{ name: "Trang chủ", url: BASE_URL }, { name: "Tủ sách gia đình", url: `${BASE_URL}/tu-sach` }])) }} />
      {isGocGiaDinhV2Enabled() ? (
        v3 ? (
          <VoGgdV3 trang="tu-sach">
            <TuSachV2 daMoKhoa={moKhoa} boQua={await boQuaDeMoiVaCapMoi("tu-sach")} dsKhac={await boKhacDangBat("tu-sach")} hubMo={hubQuaDangMo()} />
          </VoGgdV3>
        ) : (
          <TuSachV2 daMoKhoa={moKhoa} boQua={await boQuaDeMoiVaCapMoi("tu-sach")} dsKhac={await boKhacDangBat("tu-sach")} hubMo={hubQuaDangMo()} />
        )
      ) : (
        <TuSachTrang daMoKhoa={moKhoa} />
      )}
    </>
  );
}

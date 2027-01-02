import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { danhSachRouteV3, isGocGiaDinhV2Enabled, isSucKhoeBaoCaoMoiEnabled, isSucKhoeEnabled, isSucKhoeLuuMayChuEnabled, routeV3DuocGoiTen } from "@/lib/flags";
import { daChuyenV3 } from "@/lib/public-site/cutover";
import { VoGgdV3 } from "@/components/public/goc-gia-dinh/v3/vo-v3";
import { daMoKhoa } from "@/lib/cong-thong-tin/doc-the";
import { breadcrumbJsonLd, jsonLdScript } from "@/lib/seo/jsonld";
import { SucKhoeTrang } from "@/components/public/suc-khoe/suc-khoe-trang";
import { CongCuHaySo } from "@/components/public/suc-khoe/v2/cong-cu-hay-so";
import { CongCuHaySo as CongCuHaySoCu } from "@/components/public/suc-khoe/v2/ban-cu/cong-cu-hay-so";
import { boQuaDeMoiVaCapMoi } from "@/lib/goc-gia-dinh/cau-hinh";
// Thứ tự nạp theo quy ước pub-design: phần dùng chung trước, rồi phần riêng của trang.
import "@/app/(public)/pub-design/cong-thong-tin.css";
import "@/app/(public)/pub-design/suc-khoe.css";
import "@/app/(public)/pub-design/suc-khoe-v2.css";
import "@/app/(public)/pub-design/suc-khoe-trang-dau.css";
import "@/app/(public)/pub-design/suc-khoe-trang-dau-cu.css";
import "@/app/(public)/pub-design/suc-khoe-cong-cu.css";
import "@/app/(public)/pub-design/suc-khoe-so.css";
import { voiAnhChiaSe } from "@/lib/seo/anh-chia-se";

// ⚠️ Cờ đọc từ env lúc CHẠY, không bake vào bản dựng: trang PHẢI động (bài học sự cố /kich-hoat 08/11/2026), và còn đọc cookie thẻ mở khoá.
export const dynamic = "force-dynamic";

const BASE_URL = "https://satarobo.vn";

const metadataCu: Metadata = {
  title: "Sức khỏe cả nhà — thăm dò cho từng thành viên",
  description:
    "Thăm dò sức khỏe cơ bản cho từng thành viên trong gia đình (ăn uống, vận động, giấc ngủ, tinh thần), nhận gợi ý chăm sóc bản thân có ghi nguồn. Câu trả lời ở lại trên máy của ba mẹ. Thông tin tham khảo, không thay thế bác sĩ.",
  alternates: { canonical: `${BASE_URL}/suc-khoe` },
  openGraph: voiAnhChiaSe({
    title: "Sức khỏe cả nhà — Sata Robo",
    description: "Thăm dò sức khỏe cho cả nhà, nhận gợi ý chăm sóc có ghi nguồn. Dữ liệu ở lại trên máy của ba mẹ.",
    url: `${BASE_URL}/suc-khoe`,
    siteName: "Sata Robo",
    type: "website",
  }),
};

const MO_TA_V2 = "Xem báo cáo minh họa của hai hồ sơ mẫu 9 tuổi: so sánh theo tuổi, môn thể thao hợp sở thích, món Việt dễ nấu, việc cả nhà cùng làm. Miễn phí. Thông tin tham khảo, không thay thế bác sĩ.";

const MO_TA_V2_CU = "Công cụ nhỏ cho cả nhà: giấc ngủ, màn hình, vận động, dinh dưỡng, BMI và chiều cao theo tuổi. Dùng ngay, không đăng nhập, câu trả lời không gửi đi đâu. Thông tin tham khảo, không thay thế bác sĩ.";
/** Khi cờ báo cáo mới tắt. */
const metadataV2Cu: Metadata = {
  title: "Sức khỏe cả nhà: công cụ giấc ngủ, vận động, dinh dưỡng",
  description: MO_TA_V2_CU,
  alternates: { canonical: `${BASE_URL}/suc-khoe` },
  openGraph: voiAnhChiaSe({ title: "Sức khỏe cả nhà | Sata Robo", description: MO_TA_V2_CU, url: `${BASE_URL}/suc-khoe`, siteName: "Sata Robo", type: "website" }),
};

const metadataV2: Metadata = {
  title: "Báo cáo sức khỏe riêng cho từng người trong nhà",
  description: MO_TA_V2,
  alternates: { canonical: `${BASE_URL}/suc-khoe` },
  openGraph: voiAnhChiaSe({ title: "Sức khỏe cả nhà | Sata Robo", description: MO_TA_V2, url: `${BASE_URL}/suc-khoe`, siteName: "Sata Robo", type: "website" }),
};

export function generateMetadata(): Metadata {
  if (!isGocGiaDinhV2Enabled()) return metadataCu;
  return isSucKhoeBaoCaoMoiEnabled() ? metadataV2 : metadataV2Cu;
}

export default async function SucKhoePage() {
  if (!isSucKhoeEnabled()) notFound();
  const jsonLd = <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(breadcrumbJsonLd([{ name: "Trang chủ", url: BASE_URL }, { name: "Sức khỏe cả nhà", url: `${BASE_URL}/suc-khoe` }])) }} />;
  if (isGocGiaDinhV2Enabled()) {
    const boQua = await boQuaDeMoiVaCapMoi("suc-khoe");
    // Vỏ V3 (Owner 18/12/2026): chỉ khi danh sách route V3 GỌI TÊN trang này — `*` không bật, để bản V3 không tự lan sang môi trường đang để `*`.
    const v3 = daChuyenV3("suc-khoe", danhSachRouteV3()) && routeV3DuocGoiTen("suc-khoe");
    // `?mo=so-gia-dinh` (Sổ gia đình) chọn ở trình duyệt — xem `CongCuHaySo`.
    const than = isSucKhoeBaoCaoMoiEnabled() ? <CongCuHaySo boQua={boQua} luuTaiKhoan={isSucKhoeLuuMayChuEnabled()} /> : <CongCuHaySoCu boQua={boQua} />;
    return (
      <>
        {jsonLd}
        {v3 ? <VoGgdV3 trang="suc-khoe">{than}</VoGgdV3> : than}
      </>
    );
  }
  const moKhoa = await daMoKhoa();
  return (
    <>
      {jsonLd}
      <SucKhoeTrang daMoKhoa={moKhoa} />
    </>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isGocGiaDinhV2Enabled, isSucKhoeEnabled } from "@/lib/flags";
import { daMoKhoa } from "@/lib/cong-thong-tin/doc-the";
import { breadcrumbJsonLd, jsonLdScript } from "@/lib/seo/jsonld";
import { SucKhoeTrang } from "@/components/public/suc-khoe/suc-khoe-trang";
import { TrangCongCu } from "@/components/public/suc-khoe/v2/trang-cong-cu";
import { SoGiaDinh } from "@/components/public/suc-khoe/v2/so-gia-dinh";
import { LA_SO_GIA_DINH, THAM_SO_MO } from "@/components/public/suc-khoe/v2/duong-dan";
import { boQuaDeMoiVaCapMoi } from "@/lib/goc-gia-dinh/cau-hinh";
// Thứ tự nạp theo quy ước pub-design: phần dùng chung trước, rồi phần riêng của trang.
import "@/app/(public)/pub-design/cong-thong-tin.css";
import "@/app/(public)/pub-design/suc-khoe.css";
import "@/app/(public)/pub-design/suc-khoe-v2.css";
import "@/app/(public)/pub-design/suc-khoe-trang-dau.css";
import "@/app/(public)/pub-design/suc-khoe-cong-cu.css";
import "@/app/(public)/pub-design/suc-khoe-so.css";
import { voiAnhChiaSe } from "@/lib/seo/anh-chia-se";

// ⚠️ Cờ đọc từ env lúc CHẠY, không bake vào bản dựng: trang PHẢI động (bài học sự cố /kich-hoat 08/11/2026), và còn đọc cookie thẻ mở khoá.
export const dynamic = "force-dynamic";

const BASE_URL = "https://satarobo.vn";

const metadataCu: Metadata = {
  title: "Sức khỏe cả nhà — thăm dò miễn phí cho từng thành viên | Sata Robo",
  description:
    "Thăm dò sức khỏe cơ bản cho từng thành viên trong gia đình (ăn uống, vận động, giấc ngủ, tinh thần), nhận gợi ý chăm sóc bản thân có ghi nguồn. Câu trả lời ở lại trên máy của ba mẹ. Thông tin tham khảo, không thay thế bác sĩ.",
  alternates: { canonical: `${BASE_URL}/suc-khoe` },
  openGraph: voiAnhChiaSe({
    title: "Sức khỏe cả nhà — Sata Robo",
    description: "Thăm dò sức khỏe cho cả nhà, nhận gợi ý chăm sóc có ghi nguồn. Miễn phí, dữ liệu ở lại trên máy của ba mẹ.",
    url: `${BASE_URL}/suc-khoe`,
    siteName: "Sata Robo",
    type: "website",
  }),
};

const MO_TA_V2 = "Công cụ nhỏ cho cả nhà: giấc ngủ, màn hình, vận động, dinh dưỡng, BMI và chiều cao theo tuổi. Dùng ngay, không đăng nhập, câu trả lời không gửi đi đâu. Thông tin tham khảo, không thay thế bác sĩ.";

const metadataV2: Metadata = {
  title: "Sức khỏe cả nhà: công cụ giấc ngủ, vận động, dinh dưỡng | Sata Robo",
  description: MO_TA_V2,
  alternates: { canonical: `${BASE_URL}/suc-khoe` },
  openGraph: voiAnhChiaSe({ title: "Sức khỏe cả nhà | Sata Robo", description: MO_TA_V2, url: `${BASE_URL}/suc-khoe`, siteName: "Sata Robo", type: "website" }),
};

export function generateMetadata(): Metadata {
  return isGocGiaDinhV2Enabled() ? metadataV2 : metadataCu;
}

export default async function SucKhoePage({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  if (!isSucKhoeEnabled()) notFound();
  const jsonLd = <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(breadcrumbJsonLd([{ name: "Trang chủ", url: BASE_URL }, { name: "Sức khỏe cả nhà", url: `${BASE_URL}/suc-khoe` }])) }} />;
  if (isGocGiaDinhV2Enabled()) {
    const moSo = (await searchParams)?.[THAM_SO_MO] === LA_SO_GIA_DINH;
    const boQua = await boQuaDeMoiVaCapMoi("suc-khoe");
    return (
      <>
        {jsonLd}
        {moSo ? <SoGiaDinh boQua={boQua} /> : <TrangCongCu boQua={boQua} />}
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

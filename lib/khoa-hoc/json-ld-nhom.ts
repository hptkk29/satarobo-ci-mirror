// JSON-LD của hai trang nhóm — đúng cấu trúc V2 (`components/public/khoa-hoc/trang-nhom.tsx`), dùng cho thân V3 (PS-v3 B2). Lưới `zz-head` (cờ TẮT == BẬT) canh hai bên không lệch.
import { BASE_URL } from "./khoa-hoc-thuan";
import { CAU_HOI_LAP_TRINH, CAU_HOI_ONLINE, DAN_LAP_TRINH, DAN_ONLINE } from "./noi-dung-nhom";

const org = { "@type": "EducationalOrganization", "@id": `${BASE_URL}/#org`, name: "Sata Robo", url: `${BASE_URL}/` };
const faq = (ds: [string, string][]) => ({
  "@type": "FAQPage",
  mainEntity: ds.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
});
const crumb = (ten: string, url: string) => ({
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Trang chủ", item: `${BASE_URL}/` },
    { "@type": "ListItem", position: 2, name: "Khoá học", item: `${BASE_URL}/khoa-hoc` },
    { "@type": "ListItem", position: 3, name: ten, item: url },
  ],
});

export function jsonLdLapTrinhRobot() {
  const url = `${BASE_URL}/khoa-hoc/laptrinhrobot`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      org,
      {
        "@type": "Course",
        name: "Lập trình Robot – Lộ trình 5 năm",
        description: DAN_LAP_TRINH,
        provider: { "@id": `${BASE_URL}/#org` },
        inLanguage: "vi-VN",
        educationalLevel: "Lớp 1–8",
        hasCourseInstance: { "@type": "CourseInstance", courseMode: "onsite" },
      },
      faq(CAU_HOI_LAP_TRINH),
      crumb("Lập trình Robot", url),
    ],
  };
}

/** `giaThap` = giá bảng thấp nhất (số VND) hoặc null ⇒ Course không có `offers` (như V2). */
export function jsonLdLuyenThiOnline(giaThap: number | null) {
  const url = `${BASE_URL}/khoa-hoc/luyenthirobosim`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      org,
      {
        "@type": "Course",
        name: "Online · SataWorld – Luyện thi RoboSim Bảng R1 & R2",
        description: DAN_ONLINE,
        provider: { "@id": `${BASE_URL}/#org` },
        inLanguage: "vi-VN",
        educationalLevel: "R1: lớp 3–5 · R2: lớp 6–9",
        ...(giaThap ? { offers: { "@type": "Offer", price: String(giaThap), priceCurrency: "VND", category: "Paid", url } } : {}),
        hasCourseInstance: { "@type": "CourseInstance", courseMode: "online" },
      },
      faq(CAU_HOI_ONLINE),
      crumb("Online · SataWorld", url),
    ],
  };
}

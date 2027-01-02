/**
 * Dựng payload `POST /api/leads` của form «Đặt buổi học thử 1-1» — hàm THUẦN dùng chung cho form V2 (`components/public/lien-he-form.tsx`) và form V3.
 * (PS-v3 N-5a, ADR-PS-02 §7.3.) Tách NGUYÊN VĂN từ `onSubmit` của form V2: hành vi V2 không đổi (lưới `[PUB3-LP-V2]` chụp trước khi tách).
 *
 * THUẦN = mọi đầu vào không tất định đi vào bằng ĐỐI SỐ: thời gian (`timeOnPage`), ngẫu nhiên/giờ (`eventId`), URL (`searchParams`, `landingPage`, `referrer`),
 * nguồn đã lưu (`attribution`), cookie (`fbp`, `fbc`), biến thể form (`bien`), mã cơ sở (`centerCode`). File này KHÔNG đọc `window`/`document`/`Date`/`Math.random`.
 * Client-safe (không `server-only`, không DB): được import từ component `'use client'`.
 *
 * PII: hàm chỉ chuyển giá trị người dùng đã nhập vào body — KHÔNG log, KHÔNG ghi đâu khác. Hợp đồng phía server là `leadCreateSchema` (`lib/validators/lead.ts`,
 * dùng chung với Mobile App, PS-SCOPE-01) — KHÔNG sửa ở đây; lưới `lib/lead/payload-lien-he.test.ts` kiểm payload qua `leadCreateSchema.safeParse`.
 */
import { canonicalPhone } from "@/lib/phone";
import type { Attribution } from "@/lib/marketing/attribution";

/**
 * Biến thể form: `page` = trang /lien-he; `home` = khối trang chủ; `popup` = popup đặt học thử.
 * `nhuong-quyen` / `nha-dau-tu` = form NGƯỜI LỚN của hai trang hợp tác (PS-v3 B1): họ tên + SĐT + tỉnh/thành quan tâm (+ ghi chú); KHÔNG có tên con, KHÔNG có «đăng ký học thử»,
 * `source` theo mã trang (hai mã đã khai ở `NGUON_CONG_KHAI_DA_BIET`), `consentMarketing = false` (yêu cầu hợp tác không phải đồng ý nhận tin ưu đãi).
 */
export type BienTheFormLienHe = "page" | "home" | "popup" | "nhuong-quyen" | "nha-dau-tu";

/** Hai biến thể người lớn. */
export const laBienTheNguoiLon = (b: BienTheFormLienHe): b is "nhuong-quyen" | "nha-dau-tu" => b === "nhuong-quyen" || b === "nha-dau-tu";

/** Giá trị người dùng đã nhập (đã qua zod của form). Ô không bắt buộc có thể vắng. */
export type GiaTriFormLienHe = {
  /** Tên con (form học thử). Biến thể người lớn không dùng. */
  hoTenCon?: string;
  sdt: string;
  coSo?: string;
  hoTenPh?: string;
  email?: string;
  truong?: string;
  lop?: string;
  tinh?: string;
  website?: string;
  dongYCsbm: boolean;
  /** Chỉ biến thể người lớn: lời nhắn tự do (≤ 300 ký tự), ghép vào `note`. */
  ghiChu?: string;
};

export type DauVaoPayloadLienHe = {
  giaTri: GiaTriFormLienHe;
  bien: BienTheFormLienHe;
  /** Query của URL HIỆN TẠI. */
  searchParams: URLSearchParams;
  /** Nguồn đã lưu từ lúc khách vào site (`readAttribution()`). */
  attribution: Attribution;
  /** Mã cơ sở thật (`Center.code`) quy từ nhãn khách chọn; `undefined` khi không chọn/không tìm thấy. */
  centerCode: string | undefined;
  eventId: string;
  /** Giây khách ở trên trang (đã làm tròn xuống). */
  timeOnPage: number;
  /** `window.location.href`; `undefined` khi không có trình duyệt. */
  landingPage: string | undefined;
  /** `document.referrer` đã đổi chuỗi rỗng thành `undefined`. */
  referrer: string | undefined;
  /** Giá trị cookie `_fbp` / `_fbc` (chuỗi rỗng khi không có). */
  fbp: string;
  fbc: string;
  /**
   * TUỲ CHỌN (PS-v3 B2): nguồn `Lead.source` ghi đè. Vắng ⇒ theo biến thể: «lien-he» cho page/home/popup (đúng hành vi của /lien-he, được lưới `[PUB3-LP-V2]` + `[PUB3-LP-01c]` canh), mã riêng cho `nhuong-quyen` / `nha-dau-tu`.
   * Popup «Đặt buổi học thử» của trang khoá học dùng nó để GIỮ nguồn theo slug khoá như V2 (đổi `Lead.source` là đổi hành vi CRM, crm.md CRM-04).
   */
  nguon?: string;
  /** TUỲ CHỌN (PS-v3 B2): ghi chú dựng sẵn thay cho `dungGhiChuLienHe` (popup khoá học giữ nguyên văn «[ĐĂNG KÝ HỌC THỬ TỪ TRANG …] / Khóa quan tâm: …» của V2). Cắt 500 ký tự. */
  ghiChu?: string;
};

/** Tham số URL → chuỗi (vắng ⇒ ''). */
export function layThamSoUrl(search: URLSearchParams, key: string): string {
  return search.get(key) ?? "";
}

/** Dòng ghi chú gộp (Lead không có cột riêng cho cơ sở/trường/lớp/tỉnh/chủ đề/sản phẩm). Cắt 500 ký tự. */
export function dungGhiChuLienHe(d: Pick<DauVaoPayloadLienHe, "giaTri" | "bien" | "searchParams">): string {
  const { giaTri: values, bien, searchParams } = d;
  if (laBienTheNguoiLon(bien)) {
    // Người lớn: không «đăng ký học thử», không cơ sở/trường/lớp. Chỉ tỉnh/thành quan tâm + lời nhắn + nhãn trang.
    return [
      bien === "nhuong-quyen" ? "Trang: Nhượng quyền" : "Trang: Nhà đầu tư",
      values.tinh?.trim() ? `Tỉnh/TP quan tâm: ${values.tinh.trim()}` : "",
      values.ghiChu?.trim() ? `Ghi chú: ${values.ghiChu.trim()}` : "",
    ]
      .filter(Boolean)
      .join(" | ")
      .slice(0, 500);
  }
  const product = searchParams.get("product");
  // Popup và khối trang chủ CHÍNH LÀ "đặt buổi học thử 1-1"; trang /lien-he chỉ khi có ?free-trial=true.
  const isFreeTrial = bien !== "page" || searchParams.get("free-trial") === "true";
  // `?subject=` vẫn còn được dùng (`/hoc-cu` → `?subject=tu-van-hoc-cu`); không được đánh rơi.
  const subject = searchParams.get("subject");
  return [
    values.coSo ? `Cơ sở: ${values.coSo}` : "",
    values.truong?.trim() ? `Trường: ${values.truong.trim()}` : "",
    values.lop?.trim() ? `Lớp: ${values.lop.trim()}` : "",
    values.tinh?.trim() ? `Tỉnh/TP: ${values.tinh.trim()}` : "",
    subject ? `Chủ đề: ${subject}` : "",
    product ? `Quan tâm: ${product}` : "",
    isFreeTrial ? "Đăng ký buổi học thử 1-1 miễn phí" : "",
  ]
    .filter(Boolean)
    .join(" | ")
    .slice(0, 500);
}

/**
 * Phiếu của `POST /api/leads` có phải ĐĂNG KÝ HỌC THỬ không (khác hỏi tư vấn, nhượng quyền, chatbot). Lead không có cột riêng; dấu duy nhất là câu cố định
 * các form tự ghép vào ghi chú: `dungGhiChuLienHe` ở trên và popup trang khoá học.
 */
export const laPhieuHocThu = (note: string | undefined): boolean => /^\[ĐĂNG KÝ HỌC THỬ TỪ TRANG |(?:^| \| )Đăng ký buổi học thử 1-1 miễn phí$/.test(note ?? "");

export function dungPayloadLienHe(d: DauVaoPayloadLienHe) {
  const { giaTri: values, searchParams, attribution } = d;
  const nguoiLon = laBienTheNguoiLon(d.bien);
  const childName = nguoiLon ? undefined : (values.hoTenCon ?? "").trim();
  // Server bắt `parentName` min 2 ký tự — bỏ trống là 400 và lead bốc hơi. Người lớn: họ tên người gửi nằm ở `hoTenPh`.
  const parentName = nguoiLon ? (values.hoTenPh ?? "").trim() : values.hoTenPh?.trim() || `PH của ${childName}`;
  // `d.ghiChu` (PS-v3 B2): ghi chú dựng sẵn của popup khoá học thay cho `dungGhiChuLienHe`; vắng ⇒ dựng như cũ (gồm nhánh người lớn).
  const note = d.ghiChu !== undefined ? d.ghiChu.slice(0, 500) : dungGhiChuLienHe(d);

  return {
    parentName,
    childName,
    // Chuẩn hoá TRƯỚC khi gửi — số gõ có khoảng trắng gửi thô sẽ bị 400.
    phone: canonicalPhone(values.sdt) ?? values.sdt.trim(),
    email: values.email?.trim() || undefined,
    // `d.nguon` (PS-v3 B2): popup khoá học giữ nguồn theo slug như V2; vắng ⇒ theo biến thể (người lớn có mã riêng, còn lại «lien-he»).
    source: d.nguon ?? (d.bien === "nhuong-quyen" ? "nhuong-quyen" : d.bien === "nha-dau-tu" ? "nha-dau-tu" : "lien-he"),
    centerCode: nguoiLon ? undefined : d.centerCode,
    note,
    eventId: d.eventId,
    timeOnPage: d.timeOnPage,
    website: values.website ?? "",
    // BLĐ chốt 22/09/2026 — khách đồng ý MỘT LƯỢT: tích ô Chính sách bảo mật là đồng ý cả việc
    // nhận tin tư vấn/ưu đãi (đã ghi vào mục 3 của Chính sách bảo mật).
    consentMarketing: nguoiLon ? false : values.dongYCsbm,
    dongYChinhSachBaoMat: values.dongYCsbm,
    landingPage: d.landingPage,
    referrer: d.referrer,
    // Tham số trên URL HIỆN TẠI ưu tiên; thiếu thì lấy bản đã giữ từ lúc khách vào site (khách vào
    // `/?ref=X&utm_source=fb` rồi mới sang /lien-he thì URL ở đây đã sạch).
    utmSource: layThamSoUrl(searchParams, "utm_source") || attribution.utmSource,
    utmMedium: layThamSoUrl(searchParams, "utm_medium") || attribution.utmMedium,
    utmCampaign: layThamSoUrl(searchParams, "utm_campaign") || attribution.utmCampaign,
    utmTerm: layThamSoUrl(searchParams, "utm_term") || attribution.utmTerm,
    utmContent: layThamSoUrl(searchParams, "utm_content") || attribution.utmContent,
    fbclid: layThamSoUrl(searchParams, "fbclid") || attribution.fbclid,
    gclid: layThamSoUrl(searchParams, "gclid") || attribution.gclid,
    // `ref` là FIRST-TOUCH (09/10/2026): `attribution.ref` đã gộp CẢ ref trên URL hiện tại (AttributionCapture chạy lúc tải trang) theo luật
    // "giữ ref đầu còn hạn 90 ngày" — nên nó đứng TRƯỚC. Đảo thứ tự cũ (URL trước) là để link giới thiệu thứ hai đè link thứ nhất ngay lúc submit,
    // phá hết công của cookie. URL chỉ còn là đường lùi khi cookie không ghi được (trình duyệt chặn).
    ref: attribution.ref || layThamSoUrl(searchParams, "ref"),
    // AFF-P1 (audit XI·L2): link giới thiệu Affiliate /r/<token> chuyển tới trang đích kèm ?aff=&clk=. LAST-TOUCH như UTM: URL hiện tại trước, rồi bản đã giữ trong cookie nguồn.
    // CẶP (token + lượt bấm của chính token đó): URL có `aff` thì dùng cặp trên URL (`clk` có thể trống), không ghép `clk` cũ trong cookie với `aff` mới. Cắt 40 ký tự như cookie — validator từ chối dài hơn và khách mất lead.
    ...(layThamSoUrl(searchParams, "aff")
      ? { aff: layThamSoUrl(searchParams, "aff").slice(0, 40), clk: layThamSoUrl(searchParams, "clk").slice(0, 40) || undefined }
      : { aff: attribution.aff, clk: attribution.clk }),
    fbp: d.fbp || undefined,
    fbc: d.fbc || undefined,
  };
}

/** Kiểu payload — dùng cho test hợp đồng và form V3. */
export type PayloadLienHe = ReturnType<typeof dungPayloadLienHe>;

/**
 * Văn bản thoả thuận bảo mật cho nhà đầu tư — BẢN NHÁP chờ luật sư duyệt (cờ DAU_TU_NDA_ENABLED tắt tới khi duyệt).
 * Sửa câu chữ ⇒ đổi PHIEN_BAN_NDA: mỗi xác nhận lưu phiên bản và mã băm đúng văn bản người đó đã đọc.
 */
export const PHIEN_BAN_NDA = "ndt-2027-01-nhap";

export const NDA = {
  vi: {
    tieuDe: "Thoả thuận bảo mật thông tin",
    moDau: "Giữa Công ty cổ phần Công nghệ Giáo dục Sata Robo, mã số 0402301783, 211 Nguyễn Hữu Thọ, Phường Hoà Cường, TP Đà Nẵng (Bên cung cấp) và người xác nhận dưới đây (Bên nhận).",
    dieu: [
      "Thông tin mật gồm mọi tài liệu, số liệu, kế hoạch, mô hình tài chính, thông tin khách hàng, đối tác, công nghệ và điều kiện hợp tác mà Bên cung cấp chuyển cho Bên nhận, dưới bất kỳ hình thức nào.",
      "Bên nhận chỉ dùng thông tin mật để xem xét khả năng hợp tác đầu tư với Bên cung cấp.",
      "Bên nhận không sao chép, công bố, chuyển tiếp thông tin mật cho bên thứ ba, trừ cố vấn pháp lý, tài chính của mình đã cam kết giữ bí mật tương đương; Bên nhận chịu trách nhiệm về việc làm của họ.",
      "Không coi là thông tin mật: thông tin đã công khai không do lỗi của Bên nhận, đã biết hợp pháp từ trước, hoặc phải cung cấp theo yêu cầu của cơ quan có thẩm quyền.",
      "Khi Bên cung cấp yêu cầu, Bên nhận xoá hoặc trả lại toàn bộ tài liệu đã nhận.",
      "Nghĩa vụ bảo mật có hiệu lực 3 năm kể từ ngày xác nhận. Bên vi phạm bồi thường thiệt hại thực tế theo quy định của pháp luật.",
      "Thoả thuận này không phải cam kết góp vốn, mua cổ phần hay chào bán chứng khoán của bất kỳ bên nào.",
      "Áp dụng pháp luật Việt Nam. Tranh chấp được thương lượng trước, không thành thì do toà án có thẩm quyền tại Đà Nẵng giải quyết.",
    ],
    dongY: "Tôi đã đọc, hiểu và đồng ý với toàn bộ thoả thuận trên; xác nhận điện tử này có giá trị ràng buộc tôi.",
    nhanTen: "Họ và tên của người xác nhận",
    nut: "Xác nhận và nhận hồ sơ",
  },
  en: {
    tieuDe: "Non-disclosure agreement",
    moDau: "Between Sata Robo Education Technology Joint Stock Company, business code 0402301783, 211 Nguyen Huu Tho Street, Hoa Cuong Ward, Da Nang City (the Discloser) and the person confirming below (the Recipient).",
    dieu: [
      "Confidential information means all documents, figures, plans, financial models, customer, partner and technology information and terms of cooperation that the Discloser provides, in any form.",
      "The Recipient uses it only to evaluate a possible investment cooperation with the Discloser.",
      "The Recipient will not copy, publish or forward it to third parties, except own legal and financial advisers bound by an equivalent duty; the Recipient is responsible for their acts.",
      "Excluded: information already public through no fault of the Recipient, lawfully known beforehand, or required by a competent authority.",
      "On request, the Recipient deletes or returns all materials received.",
      "The duty lasts 3 years from confirmation. A breaching party compensates actual damage as provided by law.",
      "This agreement is not a commitment to contribute capital, buy shares or offer securities by either party.",
      "Vietnamese law applies. Disputes are negotiated first, then settled by the competent court in Da Nang.",
    ],
    dongY: "I have read, understood and agree to the whole agreement; this electronic confirmation binds me.",
    nhanTen: "Your full name",
    nut: "Confirm and receive the file",
  },
} as const;

export function vanBanNda(ngonNgu: "vi" | "en"): string {
  const n = NDA[ngonNgu];
  return [n.tieuDe, n.moDau, ...n.dieu, n.dongY].join("\n");
}

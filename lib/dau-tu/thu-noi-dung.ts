/** Nội dung thư — mẫu CỐ ĐỊNH, không sinh bằng AI. Thư cảm ơn chép nguyên văn bản Tổng Giám đốc đưa; đổi câu chữ phải được duyệt. */
import { NHAN_HINH_THUC, NHAN_KHUNG_GIO, NHAN_HUONG_DONG_HANH, ngayHienThi, sdtNoiDia } from "./thuan";

export type HoSoThu = {
  id: string;
  hoTen: string;
  phone: string;
  email: string;
  tinhTen: string;
  donVi: string | null;
  ngayGap: string;
  khungGio: keyof typeof NHAN_KHUNG_GIO;
  hinhThuc: keyof typeof NHAN_HINH_THUC;
  huongDongHanh: keyof typeof NHAN_HUONG_DONG_HANH | null;
  noiDung: string | null;
  ngonNgu: "vi" | "en";
};

const KHUNG_EN = { sang: "morning (8:30–11:30)", chieu: "afternoon (14:00–17:00)", toi: "evening (19:00–21:00)" } as const;

export function thoatHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
const thanhHtml = (text: string) =>
  `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6">${text.split("\n\n").map((d) => `<p>${thoatHtml(d).replace(/\n/g, "<br>")}</p>`).join("")}</div>`;

export function thuBaoCeo(h: HoSoThu, duongDan: string, capNhat: boolean) {
  const subject = `${capNhat ? "Cập nhật đăng ký" : "Nhà đầu tư mới đăng ký gặp 1-1"}: ${h.hoTen} · ${ngayHienThi(h.ngayGap)}`.replace(/[\r\n]+/g, " ");
  const text = [
    `Họ tên: ${h.hoTen}`,
    `Số điện thoại: ${sdtNoiDia(h.phone)}`,
    `Email: ${h.email}`,
    `Tỉnh, thành phố: ${h.tinhTen}`,
    `Đơn vị, lĩnh vực: ${h.donVi ?? "—"}`,
    `Lịch gặp: ${ngayHienThi(h.ngayGap)} · ${NHAN_KHUNG_GIO[h.khungGio]} · ${NHAN_HINH_THUC[h.hinhThuc]}`,
    `Hướng đồng hành: ${h.huongDongHanh ? NHAN_HUONG_DONG_HANH[h.huongDongHanh] : "—"}`,
    `Muốn trao đổi: ${h.noiDung ?? "—"}`,
    `Ngôn ngữ nhận thư: ${h.ngonNgu === "en" ? "English" : "Tiếng Việt"}`,
    `Mở hồ sơ: ${duongDan}`,
  ].join("\n");
  return { subject, text, html: thanhHtml(text) };
}

const CHU_KY_VI = `Trân trọng,

Hồ Đắc Phúc
Nhà sáng lập · Tổng Giám đốc
Công ty cổ phần Công nghệ Giáo dục Sata Robo
211 Nguyễn Hữu Thọ, Phường Hoà Cường, TP Đà Nẵng
Zalo: https://zalo.me/0919016399
Email: ir@satarobo.vn · Website: https://satarobo.vn

Thư này để kết nối và trao đổi, không phải lời chào bán cổ phần hay chứng khoán ra công chúng. Anh/chị nhận thư này vì đã đăng ký kết nối đầu tư với Sata Robo; muốn ngừng nhận thư, chỉ cần trả lời "Dừng".`;

const CHU_KY_EN = `Kind regards,

Ho Dac Phuc
Founder & Chief Executive Officer
Sata Robo Education Technology Joint Stock Company
211 Nguyen Huu Tho Street, Hoa Cuong Ward, Da Nang City, Vietnam
Zalo: https://zalo.me/0919016399
Email: ir@satarobo.vn · Website: https://satarobo.vn

This message is for introduction and discussion only; it is not a public offer of shares or securities. You are receiving this email because you registered to connect with Sata Robo about investment; to stop receiving emails, simply reply "Stop".`;

export function thuCamOn(h: HoSoThu, coTep = true) {
  const en = h.ngonNgu === "en";
  const subject = en ? "Thank you for connecting with the Sata ecosystem" : "Cảm ơn anh/chị đã quan tâm kết nối đầu tư vào hệ sinh thái Sata";
  const lich = en ? ` (${ngayHienThi(h.ngayGap)}, ${KHUNG_EN[h.khungGio]})` : ` (${ngayHienThi(h.ngayGap)}, ${NHAN_KHUNG_GIO[h.khungGio]})`;
  const kem = coTep ? (en ? "A one-page introduction is attached for a quick overview (in Vietnamese)." : "Bản giới thiệu một trang được gửi kèm thư này để anh/chị xem nhanh.") : "";
  const text = (en
    ? `Dear ${h.hoTen},

Thank you for your interest in connecting with the Sata ecosystem. We have received your registration.

What Sata Robo does

Sata Robo teaches Robotics and AI to school students and is implementing the Digital School project in Da Nang, Vietnam. Starting from one entry point into schools, we are building an ecosystem of seven business lines: learning-centre franchising, digital classrooms, SataEdu school-management software, the Edulio school marketplace, SataGo learning trips, SATA media AI, and BOSIVA advisory.

- 2 centres in operation, 132 active students
- The Digital School project has started with 55 pilot schools in Da Nang

${kem}

Next steps

Our Founder and CEO, Mr. Ho Dac Phuc, will contact you at the time you selected${lich} to meet and answer your questions in person. Detailed information is shared after you have agreed to a non-disclosure agreement.

${CHU_KY_EN}`
    : `Kính chào anh/chị ${h.hoTen},

Cảm ơn anh/chị đã quan tâm kết nối đầu tư vào hệ sinh thái Sata. Chúng tôi đã nhận được thông tin đăng ký của anh/chị.

Sata Robo đang làm gì

Sata Robo đào tạo Robotics và AI cho học sinh, đồng thời triển khai dự án Trường học số tại Đà Nẵng. Từ một cánh cửa vào nhà trường, chúng tôi xây một hệ sinh thái gồm bảy trụ: nhượng quyền trung tâm, phòng học số, phần mềm SataEdu, siêu thị học đường Edulio, trải nghiệm SataGo, SATA media AI và tư vấn quản trị BOSIVA.

- 2 cơ sở đang vận hành, 132 học viên đang học
- Dự án Trường học số đã khởi động với 55 trường thí điểm tại Đà Nẵng

${kem}

Bước tiếp theo

Tổng Giám đốc Hồ Đắc Phúc sẽ liên hệ với anh/chị theo khung giờ anh/chị đã chọn${lich} để gặp và trao đổi trực tiếp. Thông tin chi tiết được gửi sau khi anh/chị xác nhận thoả thuận bảo mật.

${CHU_KY_VI}`).replace(/\n{3,}/g, "\n\n");
  return { subject, text, html: thanhHtml(text), tenGui: tenGui(en) };
}

const tenGui = (en: boolean) => (en ? "Sata Robo · Investor Relations" : "Sata Robo · Quan hệ nhà đầu tư");

/** Thư mời đọc và xác nhận thoả thuận bảo mật (liên kết riêng, dùng một lần, có hạn). */
export function thuMoiBaoMat(h: Pick<HoSoThu, "hoTen" | "ngonNgu">, lienKet: string, soNgay: number) {
  const en = h.ngonNgu === "en";
  const subject = en ? "Sata Robo: please review the non-disclosure agreement" : "Sata Robo: mời anh/chị xem và xác nhận thoả thuận bảo mật";
  const text = en
    ? `Dear ${h.hoTen},

To receive the detailed information, please read and accept the non-disclosure agreement at the private link below. The link works once and expires in ${soNgay} days. Please do not forward it.

${lienKet}

${CHU_KY_EN}`
    : `Kính chào anh/chị ${h.hoTen},

Để nhận hồ sơ chi tiết, mời anh/chị đọc và xác nhận thoả thuận bảo mật tại liên kết riêng dưới đây. Liên kết dùng một lần, hết hạn sau ${soNgay} ngày; vui lòng không chuyển tiếp.

${lienKet}

${CHU_KY_VI}`;
  return { subject, text, html: thanhHtml(text), tenGui: tenGui(en) };
}

/** Thư gửi hồ sơ chi tiết sau khi đã xác nhận bảo mật. */
export function thuHoSo(h: Pick<HoSoThu, "hoTen" | "ngonNgu">, xacNhanLuc: string) {
  const en = h.ngonNgu === "en";
  const subject = en ? "Sata Robo: detailed file (confidential)" : "Sata Robo: hồ sơ chi tiết (tài liệu mật)";
  const text = en
    ? `Dear ${h.hoTen},

You accepted the non-disclosure agreement on ${xacNhanLuc}. The detailed file is attached (in Vietnamese). It is confidential: please do not copy or forward it.

${CHU_KY_EN}`
    : `Kính chào anh/chị ${h.hoTen},

Anh/chị đã xác nhận thoả thuận bảo mật lúc ${xacNhanLuc}. Hồ sơ chi tiết được gửi kèm thư này. Đây là tài liệu mật: vui lòng không sao chép, không chuyển cho bên thứ ba.

${CHU_KY_VI}`;
  return { subject, text, html: thanhHtml(text), tenGui: tenGui(en) };
}

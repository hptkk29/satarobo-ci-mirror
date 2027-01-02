// lib/email/mau-goc-gia-dinh/khoi-cong-hoc-vien.ts — KHỐI «CỔNG HỌC VIÊN» DÙNG CHUNG cho mọi thư kết quả Góc gia đình (FA, Owner 03/12 §4). THUẦN: không DB, không đồng hồ, không env.
//
// W1 SỞ HỮU; W2/W3 chỉ GỌI `khoiCongHocVien`. Ba biến thể theo `TaiKhoanEmail`:
//   · `moi`   — tài khoản vừa được cấp: website, tên đăng nhập, mật khẩu khởi tạo DÙNG MỘT LẦN (+ hạn), hướng dẫn đăng nhập và đổi mật khẩu.
//   · `da-co` — PH đã có tài khoản: KHÔNG mật khẩu; chỉ hướng dẫn đăng nhập/khôi phục theo luồng hiện hữu.
//   · `khong` — không cấp/không nhắc tài khoản: chỉ tiêu đề + quyền lợi + CTA «Khám phá bộ quà tặng».
// Mật khẩu khởi tạo chỉ đi vào HTML/text của CHÍNH thư gửi tới email ĐÃ XÁC MINH — bên gọi phải chặn ở cổng gửi; bản LƯU log phải che (xem `cheMatKhauKhoiTao`).
// Ca cảnh báo nghiêm trọng (Sức khỏe): KHÔNG gọi hàm này — kiểu tham số của mẫu cảnh báo không có ô quà/tài khoản.
import { MAU_THUONG_HIEU, thoatHtml } from "../khung-thuong-hieu";
import { CAU_QUA_TANG, NUT_QUA_TANG, TIEU_QUA_TANG, doan, dongLienKetDuPhong, nutBam, tenNguoi, urlHttpsTuyetDoi } from "./thanh-phan";

const m = MAU_THUONG_HIEU;
const FONT = "'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

/** Hợp đồng dùng chung (fa-chung.md). `hanDung` ĐÃ định dạng sẵn (vd. `dinhDangHanVn(hetHan)`). */
export type TaiKhoanEmail = { loai: "moi"; tenDangNhap: string; matKhauKhoiTao: string; hanDung: string } | { loai: "da-co" } | { loai: "khong" };

/** Website cổng học viên in trong thư (Owner §4). */
export const WEBSITE_CONG_HOC_VIEN = "hocvien.satarobo.vn";

/** Năm quyền lợi THỰC TẾ Owner liệt kê (§4). Chỉ nêu những gì có thật theo chính sách hiện hữu. */
export const QUYEN_LOI_CONG: readonly string[] = [
  "DISC mở rộng cho cả nhà",
  "Tiện ích Sức khỏe",
  "Tủ sách và hoạt động STEM",
  "Kho quà để in và chơi tại nhà",
  "Một buổi trải nghiệm thực tế tại trung tâm theo chính sách hiện hữu",
];

export type ThamSoKhoiCong = {
  taiKhoan: TaiKhoanEmail;
  /** CTA «Khám phá bộ quà tặng» — tạo bằng `urlCongPhuHuynh(Tu Goc)(…, "/qua-tang")`. Bắt buộc (null ⇒ không dựng khối: bên gọi ẩn nguyên khối, không link giả). */
  urlQuaTang: string;
  /** Trang đăng nhập cổng (chỉ dùng cho `moi`/`da-co`); bỏ trống ⇒ không nút đăng nhập, chỉ chữ website. */
  urlDangNhap?: string;
};

/** Chuỗi dài (URL, mật khẩu, tên đăng nhập) phải tự xuống dòng — không để ô giãn theo nội dung và đẩy bảng ra ngoài khung 375px. */
const CAT_DONG = "word-break:break-word;overflow-wrap:anywhere;";
const BANG_DAY = "width:100%;max-width:100%;table-layout:fixed;";

const o = (html: string) => `<tr><td style="${CAT_DONG}padding:0 0 6px 0;font-family:${FONT};font-size:14.5px;line-height:1.6;color:${m.chu};">${html}</td></tr>`;

function bangThongTin(dong: ReadonlyArray<readonly [string, string, boolean?]>): string {
  const hang = dong
    .map(([nhan, giaTri, dam]) => `<tr><td style="width:38%;padding:3px 10px 3px 0;font-family:${FONT};font-size:14px;line-height:1.5;color:${m.chuPhu};vertical-align:top;${CAT_DONG}">${thoatHtml(nhan)}</td><td style="${CAT_DONG}padding:3px 0;font-family:${dam ? "'Courier New',monospace" : FONT};font-size:${dam ? 16 : 14.5}px;line-height:1.5;font-weight:700;color:${m.chu};">${thoatHtml(giaTri)}</td></tr>`)
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="${BANG_DAY}margin:4px 0 10px 0;">${hang}</table>`;
}

/** Gói thông tin TÀI KHOẢN của biến thể `moi`/`da-co` (không gồm tiêu đề quà). */
function phanTaiKhoan(t: Exclude<TaiKhoanEmail, { loai: "khong" }>, urlDangNhap?: string): { html: string; text: string[] } {
  const nutDn = urlDangNhap ? urlHttpsTuyetDoi(urlDangNhap, "urlDangNhap") : null;
  if (t.loai === "da-co") {
    const huongDan = "Gia đình mình đã có tài khoản tại Sata Robo nên chúng tôi không cấp tài khoản mới và không thay đổi mật khẩu hiện tại. Hãy đăng nhập bằng tên đăng nhập và mật khẩu của bạn; nếu quên mật khẩu, dùng chức năng khôi phục mật khẩu ở trang đăng nhập.";
    return {
      html: [
        `<p style="margin:14px 0 6px 0;font-family:${FONT};font-size:15px;line-height:1.5;font-weight:700;color:${m.chu};">Đăng nhập Cổng học viên</p>`,
        doan(thoatHtml(huongDan), "font-size:14px;"),
        bangThongTin([["Website", WEBSITE_CONG_HOC_VIEN]]),
        ...(nutDn ? [nutBam(nutDn, "Đăng nhập", "chinh")] : []),
      ].join(""),
      text: ["", "ĐĂNG NHẬP CỔNG HỌC VIÊN", huongDan, `Website: ${WEBSITE_CONG_HOC_VIEN}`, ...(nutDn ? [`Đăng nhập: ${nutDn}`] : [])],
    };
  }
  const tenDn = tenNguoi(t.tenDangNhap, "", 64);
  const mk = tenNguoi(t.matKhauKhoiTao, "", 64);
  const han = tenNguoi(t.hanDung, "", 80);
  if (!tenDn || !mk || !han) throw new Error("[email-ggd] khối cổng: thiếu tenDangNhap/matKhauKhoiTao/hanDung cho tài khoản mới");
  const luuY = `Mật khẩu khởi tạo chỉ dùng MỘT LẦN và hết hạn lúc ${han}. Khi đăng nhập lần đầu, hệ thống sẽ yêu cầu bạn đổi mật khẩu; sau khi đổi, mật khẩu này không còn hiệu lực. Không chia sẻ mật khẩu này và không chuyển tiếp thư.`;
  return {
    html: [
      `<p style="margin:14px 0 6px 0;font-family:${FONT};font-size:15px;line-height:1.5;font-weight:700;color:${m.chu};">Tài khoản Cổng học viên của gia đình</p>`,
      bangThongTin([
        ["Website", WEBSITE_CONG_HOC_VIEN],
        ["Tên đăng nhập", tenDn],
        ["Mật khẩu khởi tạo", mk, true],
      ]),
      `<p style="margin:0 0 10px 0;${CAT_DONG}font-family:${FONT};font-size:13px;line-height:1.6;color:${m.chuPhu};">${thoatHtml(luuY)}</p>`,
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="${BANG_DAY}margin:0 0 10px 0;">${o("<b>1.</b> Mở website và đăng nhập bằng tên đăng nhập, mật khẩu khởi tạo ở trên.")}${o("<b>2.</b> Đặt mật khẩu mới của riêng bạn (bắt buộc ở lần đăng nhập đầu).")}${o("<b>3.</b> Hoàn thiện hồ sơ gia đình rồi mở kho quà.")}</table>`,
      ...(nutDn ? [nutBam(nutDn, "Đăng nhập lần đầu", "chinh")] : []),
    ].join(""),
    text: [
      "",
      "TÀI KHOẢN CỔNG HỌC VIÊN CỦA GIA ĐÌNH",
      `Website: ${WEBSITE_CONG_HOC_VIEN}`,
      `Tên đăng nhập: ${tenDn}`,
      `Mật khẩu khởi tạo: ${mk}`,
      luuY,
      "1. Mở website và đăng nhập bằng tên đăng nhập, mật khẩu khởi tạo ở trên.",
      "2. Đặt mật khẩu mới của riêng bạn (bắt buộc ở lần đăng nhập đầu).",
      "3. Hoàn thiện hồ sơ gia đình rồi mở kho quà.",
      ...(nutDn ? [`Đăng nhập lần đầu: ${nutDn}`] : []),
    ],
  };
}

/** Khối cuối thư: tiêu đề quà + quyền lợi + CTA «Khám phá bộ quà tặng» (+ phần tài khoản theo biến thể). */
export function khoiCongHocVien(p: ThamSoKhoiCong): { html: string; text: string[] } {
  const qua = urlHttpsTuyetDoi(p.urlQuaTang, "urlQuaTang");
  const tk = p.taiKhoan.loai === "khong" ? null : phanTaiKhoan(p.taiKhoan, p.urlDangNhap);
  const ds = `<ul style="margin:0 auto 12px auto;padding:0 0 0 20px;width:auto;max-width:100%;text-align:left;${CAT_DONG}font-family:${FONT};font-size:14.5px;line-height:1.7;color:${m.chu};">${QUYEN_LOI_CONG.map((q) => `<li>${thoatHtml(q)}</li>`).join("")}</ul>`;
  const html = [
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="${BANG_DAY}margin:22px 0 0 0;"><tr><td bgcolor="${m.camNhat}" style="background:${m.camNhat};border:1px solid ${m.vien};border-radius:10px;padding:18px 16px 10px 16px;">`,
    `<p style="margin:0 0 6px 0;font-family:${FONT};font-size:17px;line-height:1.4;font-weight:700;color:${m.chu};text-align:center;">${thoatHtml(TIEU_QUA_TANG)}</p>`,
    `<p style="margin:0 0 10px 0;font-family:${FONT};font-size:15px;line-height:1.6;color:${m.chu};text-align:center;">${thoatHtml(CAU_QUA_TANG)}</p>`,
    ds,
    nutBam(qua, NUT_QUA_TANG, "phu"),
    dongLienKetDuPhong(qua),
    `</td></tr></table>`,
    ...(tk ? [`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="${BANG_DAY}margin:14px 0 0 0;"><tr><td style="${CAT_DONG}border:1px solid ${m.vien};border-radius:10px;padding:4px 16px 8px 16px;">${tk.html}</td></tr></table>`] : []),
  ].join("");
  return {
    html,
    text: ["", TIEU_QUA_TANG, CAU_QUA_TANG, ...QUYEN_LOI_CONG.map((q) => `- ${q}`), `${NUT_QUA_TANG}: ${qua}`, ...(tk ? tk.text : [])],
  };
}

/**
 * Che mật khẩu khởi tạo trong BẢN LƯU (log/queue/CRM — Owner §3: không plaintext). Thay đúng chuỗi mật khẩu bằng chấm; bên gọi dùng cho `mauLog`.
 * Trả chuỗi đã che; nếu `matKhau` rỗng thì trả nguyên.
 */
export function cheMatKhauKhoiTao(noiDung: string, matKhau: string): string {
  return matKhau ? noiDung.split(matKhau).join("••••••••") : noiDung;
}

/**
 * FA W4 — NỘI DUNG ba thư của luồng cấp tài khoản gia đình. THUẦN (không DB/env). Mỗi thư trả bản GỬI và bản LƯU `EmailLog` (đã che bí mật):
 *   · `xac-nhan` — chỉ có liên kết bearer một lần (token ở fragment). Không tên/kết quả/dữ liệu trẻ. Bản lưu che token.
 *   · `da-co`    — KHÔNG có mật khẩu, KHÔNG dữ liệu: chỉ hướng dẫn đăng nhập / «Quên mật khẩu». Không nhắc SĐT.
 *   · `mat-khau` — website + tên đăng nhập + mật khẩu khởi tạo (dùng một lần, có hạn) + hướng dẫn đổi mật khẩu. Bản lưu che mật khẩu.
 * Khối «tài khoản mới» theo hợp đồng `TaiKhoanEmail` của W1 (`loai: "moi" | "da-co" | "khong"`); khi W1 đưa renderer chung thì thay thân ở ĐÂY, giữ nguyên chữ ký.
 */
export const MA_CHE_BI_MAT = "••••••••";
export const WEBSITE_CONG_HOC_VIEN = "hocvien.satarobo.vn";
const MAU_NEN = "#0b3d91";

export type MauThu = { tieuDe: string; text: string; html: string };
export type MauThuCoLog = { gui: MauThu; log: MauThu };

const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function khung(tieuDe: string, noiDungHtml: string): string {
  return `<!doctype html><html lang="vi"><body style="margin:0;background:#f4f6fb;font-family:Arial,Helvetica,sans-serif;color:#1f2937"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px"><tr><td style="background:${MAU_NEN};color:#ffffff;padding:16px 20px;font-size:18px;font-weight:bold;border-radius:12px 12px 0 0">Sata Robo</td></tr><tr><td style="padding:20px;font-size:15px;line-height:1.6"><h1 style="margin:0 0 12px;font-size:18px">${esc(tieuDe)}</h1>${noiDungHtml}</td></tr><tr><td style="padding:12px 20px;font-size:12px;color:#6b7280">Đây là thư tự động từ Sata Robo. Đừng chuyển tiếp thư này cho người khác.</td></tr></table></td></tr></table></body></html>`;
}

const nut = (href: string, nhan: string): string =>
  `<p style="margin:16px 0"><a href="${esc(href)}" style="background:${MAU_NEN};color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;display:inline-block;font-weight:bold">${esc(nhan)}</a></p>`;

/** SĐT canonical `84…` → dạng người đọc quen `0…` (đăng nhập nhận cả hai dạng). */
export const sdtHienThi = (canonical: string): string => (canonical.startsWith("84") ? `0${canonical.slice(2)}` : canonical);

/** L5-2 — 4 số cuối của SĐT (`…1234`) để người nhận biết tài khoản sẽ tạo cho SỐ NÀO; KHÔNG hiện cả số. */
export const sdtBonSoCuoi = (canonical: string): string => {
  const so = canonical.replace(/\D/g, "");
  return so.length >= 4 ? `…${so.slice(-4)}` : "";
};

/** `lienKet(token)` dựng URL đầy đủ; bản lưu log gọi với `MA_CHE_BI_MAT` ⇒ KHÔNG bao giờ chứa token thật. */
export function mauThuXacNhan(p: { lienKet: (token: string) => string; token: string; sdtCuoi?: string }): MauThuCoLog {
  const tieuDe = "Xác nhận email để tạo tài khoản gia đình Sata Robo";
  const soDong = p.sdtCuoi ? `Tài khoản sẽ được tạo cho số điện thoại kết thúc bằng ${p.sdtCuoi}. Nếu đó KHÔNG phải số của bạn, đừng xác nhận — hãy bỏ qua thư này.` : "";
  const dung = (lk: string): MauThu => ({
    tieuDe,
    text: `Bạn (hoặc ai đó) vừa yêu cầu tạo tài khoản gia đình Sata Robo bằng email này.\n${soDong ? `\n${soDong}\n` : ""}\nĐể tiếp tục, mở liên kết dưới đây rồi bấm «Xác nhận»:\n${lk}\n\nLiên kết dùng một lần và hết hạn sau 60 phút. Nếu không phải bạn, hãy bỏ qua thư này — không có tài khoản nào được tạo.`,
    html: khung(
      tieuDe,
      `<p>Bạn (hoặc ai đó) vừa yêu cầu tạo tài khoản gia đình Sata Robo bằng email này.</p>${soDong ? `<p><b>${esc(soDong)}</b></p>` : ""}<p>Để tiếp tục, bấm nút dưới đây rồi chọn «Xác nhận».</p>${nut(lk, "Xác nhận email")}<p style="font-size:13px;color:#6b7280">Liên kết dùng một lần và hết hạn sau 60 phút. Nếu không phải bạn, hãy bỏ qua thư này — không có tài khoản nào được tạo.</p>`,
    ),
  });
  return { gui: dung(p.lienKet(p.token)), log: dung(p.lienKet(MA_CHE_BI_MAT)) };
}

/** L5-2 — thông báo gửi tới email CŨ khi chủ số lấy lại tài khoản (F6). KHÔNG mật khẩu, KHÔNG dữ liệu, KHÔNG nhắc SĐT. */
export function mauThuBaoTiepQuan(): MauThuCoLog {
  const tieuDe = "Tài khoản gia đình Sata Robo đã được chủ số điện thoại lấy lại";
  const m: MauThu = {
    tieuDe,
    text: "Tài khoản gia đình Sata Robo từng tạo bằng email này vừa được chủ số điện thoại của tài khoản lấy lại (xác minh bằng mã gửi qua Zalo). Email này đã được gỡ khỏi tài khoản và không còn dùng để đăng nhập.\n\nNếu bạn đã gõ nhầm số điện thoại khi tạo tài khoản, hãy tạo lại tài khoản với đúng số của bạn. Nếu cần hỗ trợ, liên hệ trung tâm Sata Robo.",
    html: khung(
      tieuDe,
      '<p>Tài khoản gia đình Sata Robo từng tạo bằng email này vừa được <b>chủ số điện thoại</b> của tài khoản lấy lại (xác minh bằng mã gửi qua Zalo). Email này đã được gỡ khỏi tài khoản và không còn dùng để đăng nhập.</p><p style="font-size:13px;color:#6b7280">Nếu bạn đã gõ nhầm số điện thoại khi tạo tài khoản, hãy tạo lại tài khoản với đúng số của bạn. Nếu cần hỗ trợ, liên hệ trung tâm Sata Robo.</p>',
    ),
  };
  return { gui: m, log: m };
}

export function mauThuDaCo(): MauThuCoLog {
  const tieuDe = "Tài khoản Sata Robo của bạn đã sẵn sàng";
  const m: MauThu = {
    tieuDe,
    text: `Số điện thoại này đã có tài khoản Sata Robo, nên chúng tôi không tạo tài khoản mới và không thay đổi mật khẩu của bạn.\n\nĐăng nhập tại https://${WEBSITE_CONG_HOC_VIEN} bằng số điện thoại đã đăng ký. Nếu quên mật khẩu, chọn «Quên mật khẩu» trên trang đăng nhập.`,
    html: khung(
      tieuDe,
      `<p>Số điện thoại này đã có tài khoản Sata Robo, nên chúng tôi <b>không tạo tài khoản mới</b> và <b>không thay đổi mật khẩu</b> của bạn.</p>${nut(`https://${WEBSITE_CONG_HOC_VIEN}`, "Đăng nhập")}<p style="font-size:13px;color:#6b7280">Đăng nhập bằng số điện thoại đã đăng ký. Nếu quên mật khẩu, chọn «Quên mật khẩu» trên trang đăng nhập.</p>`,
    ),
  };
  return { gui: m, log: m };
}

export function mauThuMatKhau(p: { tenDangNhap: string; matKhau: string; hanDungHienThi: string }): MauThuCoLog {
  const tieuDe = "Thông tin đăng nhập tài khoản gia đình Sata Robo";
  const dung = (mk: string): MauThu => ({
    tieuDe,
    text: `Tài khoản gia đình của bạn đã được tạo.\n\nWebsite: https://${WEBSITE_CONG_HOC_VIEN}\nTên đăng nhập: ${p.tenDangNhap}\nMật khẩu khởi tạo (dùng MỘT lần, hết hạn ${p.hanDungHienThi}): ${mk}\n\nĐăng nhập bằng thông tin trên, hệ thống sẽ yêu cầu bạn đặt mật khẩu mới ngay. Sau khi đổi mật khẩu hoặc quá hạn, mật khẩu khởi tạo không còn dùng được. Nếu bạn không yêu cầu việc này, hãy bỏ qua thư.`,
    html: khung(
      tieuDe,
      `<p>Tài khoản gia đình của bạn đã được tạo.</p><table role="presentation" cellpadding="0" cellspacing="0" style="font-size:15px;margin:8px 0"><tr><td style="padding:4px 12px 4px 0;color:#6b7280">Website</td><td><b>${esc(WEBSITE_CONG_HOC_VIEN)}</b></td></tr><tr><td style="padding:4px 12px 4px 0;color:#6b7280">Tên đăng nhập</td><td><b>${esc(p.tenDangNhap)}</b></td></tr><tr><td style="padding:4px 12px 4px 0;color:#6b7280">Mật khẩu khởi tạo</td><td><b style="font-family:Consolas,monospace;letter-spacing:1px">${esc(mk)}</b></td></tr></table><p style="font-size:13px;color:#6b7280">Dùng MỘT lần, hết hạn ${esc(p.hanDungHienThi)}. Đăng nhập xong, hệ thống yêu cầu bạn đặt mật khẩu mới ngay; sau khi đổi hoặc quá hạn, mật khẩu khởi tạo không còn dùng được.</p>${nut(`https://${WEBSITE_CONG_HOC_VIEN}`, "Đăng nhập")}<p style="font-size:13px;color:#6b7280">Nếu bạn không yêu cầu việc này, hãy bỏ qua thư.</p>`,
    ),
  });
  return { gui: dung(p.matKhau), log: dung(MA_CHE_BI_MAT) };
}

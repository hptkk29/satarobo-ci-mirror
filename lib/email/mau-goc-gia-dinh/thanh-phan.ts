// lib/email/mau-goc-gia-dinh/thanh-phan.ts — BỘ LINH KIỆN dùng chung cho các mẫu email Góc gia đình (E01–E05). THUẦN: không DB, không đồng hồ, không env.
//
// Đặt NGOÀI `khung-thuong-hieu.ts` có chủ đích: khung đang phục vụ email hoá đơn, nên linh kiện mới nằm riêng ở đây, khung giữ nguyên.
// Luật viết (xem đầu `khung-thuong-hieu.ts`): bảng + style INLINE, không JS, không CSS biến, không font web, `color-scheme: light`.
//
// Hợp đồng escape: `khungEmailSataRobo` tự escape `tieuDe`/`preheader` nhưng KHÔNG escape `noiDungHtml`. Mọi hàm ở đây nhận chữ THÔ và tự `thoatHtml`
// ngay chỗ in ra; hàm trả về HTML đã an toàn để ghép vào `noiDungHtml`.
import { MAU_THUONG_HIEU, URL_WEBSITE, chanThuChu, khungEmailSataRobo, thoatHtml } from "../khung-thuong-hieu";

const m = MAU_THUONG_HIEU;
const FONT = "'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

/** Kết quả của MỘT mẫu — `tieuDe` là dòng chủ đề THÔ (không escape; là header thư, không phải HTML). */
export type MauEmail = { tieuDe: string; preheader: string; html: string; text: string };

/**
 * Ảnh CHÍNH THỨC dùng trong thư — đo `curl -I` trả 200 ngày 01/12/2026 (xem báo cáo W3). Chỉ dùng JPG/PNG: WebP không hiện ở Outlook bản máy tính.
 * Khung đã có logo (`URL_LOGO`). Robot: `public/portal/mascot.jpg` (560×560, nền trắng).
 */
export const URL_ROBOT = `${URL_WEBSITE}/portal/mascot.jpg`;
const ROBOT_CANH = 140;

/**
 * URL truyền vào từ bên gọi (liên kết bảo mật, trang quà…): CHỈ chấp nhận `https:` tuyệt đối, không tên đăng nhập, không khoảng trắng/ký tự điều khiển/`<>"`.
 * `thoatHtml` chỉ chặn chèn thuộc tính, KHÔNG chặn `javascript:` — nên phải kiểm giao thức ở đây. Sai ⇒ ném lỗi (thà không gửi thư còn hơn gửi nút hỏng).
 * Trả lại CHÍNH chuỗi gốc (không chuẩn hoá) để token trong URL không bị đổi.
 */
export function urlHttpsTuyetDoi(url: string, ten: string): string {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    throw new Error(`[email-ggd] ${ten}: không phải URL tuyệt đối`);
  }
  // eslint-disable-next-line no-control-regex
  if (u.protocol !== "https:" || u.username || u.password || !u.hostname || url.length > 2048 || /[\s\u0000-\u001f<>"'`\\]/.test(url)) {
    throw new Error(`[email-ggd] ${ten}: chỉ nhận https tuyệt đối, sạch ký tự lạ`);
  }
  return url;
}

/** Chữ do người gõ có thể rỗng ⇒ rơi về `macDinh`. Xuống dòng/tab bị gộp thành khoảng trắng, cắt tối đa `toiDa` ký tự (mặc định 80). */
export function tenNguoi(ten: string | null | undefined, macDinh: string, toiDa = 80): string {
  const s = (ten ?? "").replace(/\s+/g, " ").trim().slice(0, toiDa);
  return s || macDinh;
}

/** Ngày giờ theo giờ Việt Nam (UTC+7 cố định, không phụ thuộc múi giờ máy) — vd. «23:59 ngày 08/12/2026». Dùng để in hạn liên kết. */
export function dinhDangHanVn(d: Date): string {
  const v = new Date(d.getTime() + 7 * 3600_000);
  const hai = (n: number) => String(n).padStart(2, "0");
  return `${hai(v.getUTCHours())}:${hai(v.getUTCMinutes())} ngày ${hai(v.getUTCDate())}/${hai(v.getUTCMonth() + 1)}/${v.getUTCFullYear()}`;
}

/** Đoạn văn thân thư. `html` ĐÃ an toàn (dùng `thoatHtml` cho chữ thô trước khi ghép). */
export const doan = (html: string, kieu = ""): string => `<p style="margin:0 0 14px 0;font-family:${FONT};font-size:15px;line-height:1.65;color:${m.chu};${kieu}">${html}</p>`;

export const tieuDeLon = (chu: string): string => `<h1 style="margin:0 0 12px 0;font-family:${FONT};font-size:22px;line-height:1.3;font-weight:700;color:${m.chu};">${thoatHtml(chu)}</h1>`;

/** Robot chính thức, giữa thư. `alt` mô tả đủ để người không thấy ảnh vẫn hiểu. */
export const anhRobot = (): string =>
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto 8px auto;"><tr><td align="center"><img src="${URL_ROBOT}" width="${ROBOT_CANH}" height="${ROBOT_CANH}" alt="Robot Sata Robo, linh vật của Góc gia đình Sata Robo, đang giơ cúp và vẫy tay" style="display:block;border:0;outline:none;text-decoration:none;width:${ROBOT_CANH}px;height:${ROBOT_CANH}px;"></td></tr></table>`;

/**
 * Nút bấm "bulletproof" dạng BẢNG (chạy được ở Outlook bản máy tính): nền đặt bằng `bgcolor` + `background` trên <td>, đệm ở <td> chứ không ở <a>
 * (Outlook bỏ qua `padding` của <a>). Chữ trắng trên `camDam` #C2410C (≈5,2:1) / `tim` #7C3AED (≈5,7:1) — đạt AA; KHÔNG dùng trắng trên cam #F97316 (≈2,8:1).
 */
export function nutBam(url: string, chu: string, mau: "chinh" | "phu" = "chinh"): string {
  const href = thoatHtml(urlHttpsTuyetDoi(url, `nút «${chu}»`));
  const nen = mau === "chinh" ? m.camDam : m.tim;
  return [
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:6px auto 10px auto;"><tr>`,
    `<td align="center" bgcolor="${nen}" style="background:${nen};border-radius:8px;padding:14px 28px;">`,
    `<a href="${href}" target="_blank" style="display:block;font-family:${FONT};font-size:16px;line-height:20px;font-weight:700;color:#ffffff;text-decoration:none;">${thoatHtml(chu)}</a>`,
    `</td></tr></table>`,
  ].join("");
}

/** Dòng "nút không bấm được thì chép liên kết này" — hộp thư chặn nút/ảnh vẫn dùng được. */
export function dongLienKetDuPhong(url: string): string {
  const href = urlHttpsTuyetDoi(url, "liên kết dự phòng");
  return `<p style="margin:0 0 16px 0;font-family:${FONT};font-size:12.5px;line-height:1.6;color:${m.chuPhu};text-align:center;">Nếu nút không bấm được, hãy chép liên kết này vào trình duyệt:<br><a href="${thoatHtml(href)}" style="color:${m.tim};word-break:break-all;">${thoatHtml(href)}</a></p>`;
}

/** Hộp chú thích nhỏ (lý do nhận thư, lưu ý bảo mật, hạn liên kết). Nền nhạt, KHÔNG phải quảng cáo. */
export const hopLuuY = (html: string): string =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 14px 0;"><tr><td bgcolor="${m.timNhat}" style="background:${m.timNhat};border-radius:8px;padding:12px 16px;font-family:${FONT};font-size:13px;line-height:1.6;color:${m.chuPhu};">${html}</td></tr></table>`;

export const TIEU_QUA_TANG = "Niềm vui chưa dừng lại ở đây!";
export const CAU_QUA_TANG = "Rất nhiều món quà khác đang đợi gia đình mình tại Sata Robo.";
/** [ĐẢO 19/12/2026] trước là «Khám phá bộ quà tặng» (vào Cổng PH); nay về `/goc-gia-dinh` của Public Site — cùng chữ với nút trên web. */
export const NUT_QUA_TANG = "Xem các bộ quà khác";

/** Khối cuối thư «món quà khác» + nút. CHỈ các mẫu không phải cảnh báo mới gọi hàm này. `urlQuaTang` do bên gọi truyền (không hardcode miền TEST/PROD). */
export function khoiQuaTang(urlQuaTang: string, tenQuaKhac: readonly string[] = []): { html: string; text: string[] } {
  const url = urlHttpsTuyetDoi(urlQuaTang, "urlQuaTang");
  // Chỉ liệt kê quà THẬT bên gọi truyền (đang bật, đã áp cờ). Rỗng ⇒ không vẽ danh sách, không hứa quà nào. Tối đa 6 tên, mỗi tên ≤ 60 ký tự.
  const ten = tenQuaKhac.map((t) => tenNguoi(t, "", 60)).filter(Boolean).slice(0, 6);
  const ds = ten.length
    ? `<ul style="margin:0 auto 12px auto;padding:0 0 0 20px;max-width:360px;text-align:left;font-family:${FONT};font-size:14.5px;line-height:1.7;color:${m.chu};">${ten.map((t) => `<li>${thoatHtml(t)}</li>`).join("")}</ul>`
    : "";
  return {
    html: [
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 0 0;"><tr><td bgcolor="${m.camNhat}" style="background:${m.camNhat};border:1px solid ${m.vien};border-radius:10px;padding:18px 16px 10px 16px;">`,
      `<p style="margin:0 0 6px 0;font-family:${FONT};font-size:17px;line-height:1.4;font-weight:700;color:${m.chu};text-align:center;">${thoatHtml(TIEU_QUA_TANG)}</p>`,
      `<p style="margin:0 0 10px 0;font-family:${FONT};font-size:15px;line-height:1.6;color:${m.chu};text-align:center;">${thoatHtml(CAU_QUA_TANG)}</p>`,
      ds,
      nutBam(url, NUT_QUA_TANG, "phu"),
      `</td></tr></table>`,
    ].join(""),
    text: ["", TIEU_QUA_TANG, CAU_QUA_TANG, ...ten.map((t) => `- ${t}`), `${NUT_QUA_TANG}: ${url}`],
  };
}

/** Ghép khung thương hiệu + bản text thuần. `thanHtml` đã an toàn; `dongText` là các dòng chữ thuần (đã gồm liên kết). */
export function dungMau(i: { tieuDe: string; preheader: string; thanHtml: string[]; dongText: string[] }): MauEmail {
  return {
    tieuDe: i.tieuDe,
    preheader: i.preheader,
    html: khungEmailSataRobo({ tieuDe: i.tieuDe, preheader: i.preheader, noiDungHtml: i.thanHtml.join("\n") }),
    text: [...i.dongText, "", chanThuChu()].join("\n"),
  };
}

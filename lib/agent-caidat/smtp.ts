// lib/agent-caidat/smtp.ts — trình gửi SMTP tối giản qua TLS cổng 465, theo cách Agent CEO đang gửi thư @satarobo.vn
// (AGENT_ADMIN/ung-dung/mail/smtp.mjs). Không thêm thư viện. KHÔNG log mật khẩu hay lệnh AUTH.

import { randomBytes } from "node:crypto";
import type { Duplex } from "node:stream";
import tls from "node:tls";

export type ThuGui = { tu: string; tenTu: string; den: string; tieuDe: string; noiDung: string };
export type TaiKhoanSmtp = { mayChu: string; taiKhoan: string; matKhau: string };
export type KetQuaSmtp = { ok: true; messageId: string } | { ok: false; loi: string };

const CONG = 465;
const HAN_MS = 20_000;

const motDong = (s: string) => s.replace(/[\r\n]+/g, " ").trim();
const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64");

/** RFC 2047, cắt theo nguyên ký tự UTF-8. */
export function maHoaTieuDe(s: string): string {
  const sach = motDong(s);
  if (/^[\x20-\x7e]*$/.test(sach)) return sach;
  const tu: string[] = [];
  let cur = "";
  for (const ch of sach) {
    if (Buffer.byteLength(cur + ch) > 45) {
      tu.push(cur);
      cur = "";
    }
    cur += ch;
  }
  if (cur) tu.push(cur);
  return tu.map((t) => `=?UTF-8?B?${b64(t)}?=`).join("\r\n ");
}

/** Tên ASCII phải đặt trong ngoặc kép (dấu phẩy sẽ tách thành hai địa chỉ). */
function tenNguoiGui(s: string): string {
  const ma = maHoaTieuDe(s);
  return ma.startsWith("=?") ? ma : `"${ma.replace(/["\\]/g, "")}"`;
}

export function taoThu(thu: ThuGui, ngay = new Date()): { noiDung: string; messageId: string } {
  const messageId = `<${ngay.getTime().toString(36)}.${randomBytes(8).toString("hex")}@${thu.tu.split("@")[1]}>`;
  const than = (b64(thu.noiDung.replace(/\r?\n/g, "\r\n")).match(/.{1,76}/g) ?? []).join("\r\n");
  const dau = [
    `From: ${tenNguoiGui(thu.tenTu)} <${motDong(thu.tu)}>`,
    `To: <${motDong(thu.den)}>`,
    `Subject: ${maHoaTieuDe(thu.tieuDe)}`,
    `Date: ${ngay.toUTCString().replace("GMT", "+0000")}`,
    `Message-ID: ${messageId}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: base64",
  ];
  return { noiDung: `${dau.join("\r\n")}\r\n\r\n${than}`, messageId };
}

class LoiSmtp extends Error {}

/** `moKetNoi` chỉ để test thay bằng máy chủ giả; mặc định là TLS có kiểm chứng chỉ. */
export async function guiSmtp(
  tk: TaiKhoanSmtp,
  thu: ThuGui,
  moKetNoi: () => Duplex = () => tls.connect({ host: tk.mayChu, port: CONG, servername: tk.mayChu }),
): Promise<KetQuaSmtp> {
  if (/[\r\n<>]/.test(thu.tu + thu.den)) return { ok: false, loi: "Địa chỉ email không hợp lệ." };
  const ket = moKetNoi();
  let dem = "";
  let cho: ((dong: string) => void) | null = null;
  let hong: ((e: Error) => void) | null = null;
  let loiKetNoi: Error | null = null;

  const xuLy = () => {
    if (!cho) return;
    // Phản hồi hoàn chỉnh kết thúc bằng dòng «NNN <chữ>» (dòng nối dùng «NNN-»).
    const m = dem.match(/^(?:\d{3}-[^\n]*\n)*\d{3}(?: [^\n]*)?\n/);
    if (!m) return;
    dem = dem.slice(m[0].length);
    const xong = cho;
    cho = null;
    xong(m[0]);
  };
  const vo = (e: Error) => {
    loiKetNoi = e;
    hong?.(e);
  };
  ket.on("data", (d: Buffer) => {
    dem += d.toString("utf8");
    xuLy();
  });
  ket.on("error", () => vo(new LoiSmtp("Không kết nối được máy chủ mail.")));
  ket.on("close", () => vo(new LoiSmtp("Máy chủ mail đóng kết nối.")));
  const hetGio = setTimeout(() => vo(new LoiSmtp("Máy chủ mail không phản hồi kịp.")), HAN_MS);

  const doc = () =>
    new Promise<string>((ok, ko) => {
      if (loiKetNoi) return ko(loiKetNoi);
      cho = ok;
      hong = ko;
      xuLy();
    });
  const buoc = async (lenh: string | null, maDung: string, loi: string) => {
    if (lenh !== null) ket.write(`${lenh}\r\n`);
    const tra = await doc();
    if (!tra.startsWith(maDung)) throw new LoiSmtp(`${loi} (mã ${tra.slice(0, 3)})`);
  };

  let daGuiThan = false;
  try {
    const { noiDung, messageId } = taoThu(thu);
    await buoc(null, "220", "Máy chủ mail từ chối kết nối");
    await buoc(`EHLO ${MIEN_EHLO}`, "250", "Máy chủ mail từ chối chào hỏi");
    await buoc(`AUTH PLAIN ${b64(`\0${tk.taiKhoan}\0${tk.matKhau}`)}`, "235", "Sai tài khoản hoặc mật khẩu hộp thư");
    await buoc(`MAIL FROM:<${thu.tu}>`, "250", "Máy chủ từ chối địa chỉ gửi");
    await buoc(`RCPT TO:<${thu.den}>`, "250", "Máy chủ từ chối người nhận");
    await buoc("DATA", "354", "Máy chủ không nhận nội dung");
    daGuiThan = true;
    await buoc(`${noiDung.replace(/\r\n\./g, "\r\n..")}\r\n.`, "250", "Máy chủ không nhận thư");
    ket.write("QUIT\r\n");
    return { ok: true, messageId };
  } catch (e) {
    // Mất phản hồi SAU khi đã đẩy nội dung: không khẳng định là thất bại.
    if (daGuiThan && loiKetNoi) return { ok: false, loi: "Chưa rõ thư đã đi hay chưa — kiểm tra hộp thư trước khi gửi lại." };
    return { ok: false, loi: e instanceof LoiSmtp ? e.message : "Gửi thư thất bại." };
  } finally {
    clearTimeout(hetGio);
    ket.end();
  }
}

const MIEN_EHLO = "satarobo.vn";

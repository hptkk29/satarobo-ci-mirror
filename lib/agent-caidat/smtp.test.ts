import { Duplex } from "node:stream";
import { describe, expect, it } from "vitest";
import { guiSmtp, maHoaTieuDe } from "./smtp";

/** Máy chủ SMTP giả: trả lời theo từng lệnh nhận được. */
function mayChuGia(maAuth = "235") {
  const lenh: string[] = [];
  const ket = new Duplex({
    read() {},
    write(chunk, _enc, done) {
      const s = chunk.toString("utf8");
      lenh.push(s);
      const tra = s.startsWith("EHLO") ? "250-gia\r\n250 AUTH PLAIN\r\n"
        : s.startsWith("AUTH") ? `${maAuth} x\r\n`
        : s.startsWith("DATA") ? "354 x\r\n"
        : s.startsWith("QUIT") ? "221 x\r\n"
        : "250 ok\r\n";
      setImmediate(() => this.push(tra));
      done();
    },
  });
  setImmediate(() => ket.push("220 san sang\r\n"));
  return { ket, lenh };
}

const tk = { mayChu: "mail.satarobo.vn", taiKhoan: "ir@satarobo.vn", matKhau: "mk-gia" };
const thu = { tu: "ir@satarobo.vn", tenTu: "Quan hệ Nhà đầu tư", den: "a@example.test", tieuDe: "Chào", noiDung: "Dòng 1\n.dòng chấm" };

describe("guiSmtp", () => {
  it("đi đủ phiên và nhận messageId", async () => {
    const m = mayChuGia();
    const kq = await guiSmtp(tk, thu, () => m.ket);
    expect(kq.ok).toBe(true);
    expect(m.lenh.map((l) => l.split(/[ :\r]/)[0])).toEqual(["EHLO", "AUTH", "MAIL", "RCPT", "DATA", expect.any(String), "QUIT"]);
    expect(m.lenh[5]).toContain("From: =?UTF-8?B?");
    expect(m.lenh[5]?.endsWith("\r\n.\r\n")).toBe(true);
  });

  it("sai mật khẩu: lỗi không lộ mật khẩu", async () => {
    const m = mayChuGia("535");
    const kq = await guiSmtp(tk, thu, () => m.ket);
    expect(kq).toEqual({ ok: false, loi: "Sai tài khoản hoặc mật khẩu hộp thư (mã 535)" });
  });

  it("chặn chèn lệnh qua địa chỉ", async () => {
    const kq = await guiSmtp(tk, { ...thu, den: "a@b.vn>\r\nRCPT TO:<x@y.vn" }, () => mayChuGia().ket);
    expect(kq.ok).toBe(false);
  });

  it("tiêu đề tiếng Việt được mã hoá, không xuống dòng tuỳ ý", () => {
    expect(maHoaTieuDe("Báo cáo\r\nBcc: x")).not.toContain("\nBcc");
  });
});

// @vitest-environment node
// Ca [EGD-DISC-E01] — thư E01 DISC hiển thị kết quả thật, báo cáo giới hạn trung thực, ba biến thể tài khoản, không JS/SVG/dữ liệu trẻ trong URL ảnh.
import { describe, expect, it } from "vitest";
import { dungBoXemTruoc } from "./dang-ky-xem-truoc";
import { cheMatKhauKhoiTao } from "./khoi-cong-hoc-vien";
import { KQ_DISC_GIA_DAY_DU, KQ_DISC_GIA_GIOI_HAN } from "./kq-disc-gia";
import { mauE01KetQuaDisc } from "./mau-disc";
import { TAI_KHOAN_GIA, URL_DANG_NHAP_XEM_TRUOC, URL_QUA_TANG_XEM_TRUOC } from "./xem-truoc-kieu";

const dung = (ketQua: typeof KQ_DISC_GIA_DAY_DU | null, loai: keyof typeof TAI_KHOAN_GIA, emailDaXacMinh = true) =>
  mauE01KetQuaDisc({ ketQua, emailDaXacMinh, taiKhoan: TAI_KHOAN_GIA[loai], urlQuaTang: URL_QUA_TANG_XEM_TRUOC, urlDangNhap: URL_DANG_NHAP_XEM_TRUOC });

describe("[EGD-DISC-E01] báo cáo đầy đủ", () => {
  const m = dung(KQ_DISC_GIA_DAY_DU, "khong");
  it("hiển thị điểm thật của cả hai người, Robot, diễn giải, gợi ý giao tiếp", () => {
    for (const s of ["72/100", "58/100", "34/100", "41/100", "68/100", "74/100", "30/100", "36/100"]) expect(m.html, s).toContain(s);
    expect(m.text).toContain("Chủ động (Rô Xung Phong): 72/100");
    expect(m.text).toContain("Robot tính cách:");
    expect(m.html).toContain("Gợi ý giao tiếp với con");
    expect(m.html).toContain("Khi ba/mẹ căng thẳng");
    expect(m.html).toContain("Điểm giống và khác");
  });
  it("thanh điểm là bảng (td width %), không SVG/script/JS", () => {
    expect(m.html).toContain('width="72%"');
    expect(m.html).toContain('width="28%"');
    expect(m.html).not.toMatch(/<svg|<script|javascript:|onclick|<canvas/i);
  });
  it("mọi ảnh là ảnh chung thương hiệu, URL không có query/dữ liệu của trẻ", () => {
    const anh = [...m.html.matchAll(/<img[^>]+src="([^"]+)"/g)].map((x) => x[1]!);
    expect(anh.length).toBeGreaterThan(0);
    for (const u of anh) expect(u).toMatch(/^https:\/\/satarobo\.vn\/[\w/.-]+\.(png|jpg|webp)$/);
  });
});

describe("[EGD-DISC-E01] báo cáo giới hạn trung thực", () => {
  const m = dung(KQ_DISC_GIA_GIOI_HAN, "khong");
  it("không điểm, không Robot, nói thẳng giới hạn", () => {
    expect(m.html).not.toMatch(/\/100|Robot tính cách:/);
    expect(m.text).toContain("báo cáo giới hạn");
    expect(m.html).toContain("chưa đủ khác biệt");
  });
});

describe("[EGD-DISC-E01] an toàn", () => {
  it("thiếu kết quả ⇒ ném lỗi (không dựng giả)", () => expect(() => dung(null, "khong")).toThrow(/thiếu kết quả/));
  it("email chưa xác minh ⇒ ném lỗi (không đưa dữ liệu trẻ)", () => expect(() => dung(KQ_DISC_GIA_DAY_DU, "khong", false)).toThrow(/chưa xác minh/));
  it("không chèn HTML từ chữ kết quả", () => {
    const kq = structuredClone(KQ_DISC_GIA_DAY_DU);
    if (!kq.hocSinh.ok) throw new Error("fixture");
    kq.hocSinh.trongNhuTheNao = "<img src=x onerror=alert(1)>";
    const m = dung(kq, "khong");
    expect(m.html).not.toContain("<img src=x");
    expect(m.html).toContain("&lt;img src=x");
  });
});

describe("[EGD-DISC-E01] ba biến thể tài khoản", () => {
  it("moi: website, tên đăng nhập, mật khẩu demo, hướng dẫn đổi; da-co: KHÔNG mật khẩu; khong: không phần tài khoản", () => {
    const moi = dung(KQ_DISC_GIA_DAY_DU, "moi");
    for (const s of ["hocvien.satarobo.vn", "09xxxxxxxx", "MK-XXXX-DEMO", "đổi mật khẩu"]) expect(moi.html + moi.text, s).toContain(s);
    const daCo = dung(KQ_DISC_GIA_DAY_DU, "da-co");
    expect(daCo.html + daCo.text).not.toMatch(/MK-XXXX|Mật khẩu khởi tạo/);
    expect(daCo.text).toContain("không cấp tài khoản mới");
    const khong = dung(KQ_DISC_GIA_DAY_DU, "khong");
    expect(khong.html + khong.text).not.toMatch(/Tên đăng nhập|Mật khẩu/);
    for (const x of [moi, daCo, khong]) {
      expect(x.html).toContain("Rất nhiều món quà khác đang đợi gia đình mình tại Sata Robo.");
      expect(x.html).toContain("Khám phá bộ quà tặng");
      expect(x.html).toContain(URL_QUA_TANG_XEM_TRUOC);
    }
  });
  it("cheMatKhauKhoiTao che mật khẩu trong bản lưu", () => {
    const moi = dung(KQ_DISC_GIA_DAY_DU, "moi");
    expect(cheMatKhauKhoiTao(moi.html, "MK-XXXX-DEMO")).not.toContain("MK-XXXX-DEMO");
    expect(cheMatKhauKhoiTao(moi.text, "MK-XXXX-DEMO")).not.toContain("MK-XXXX-DEMO");
  });
});

describe("[EGD-XT-DK] đăng ký xem trước", () => {
  const bo = dungBoXemTruoc();
  it("có đủ DISC đầy đủ/giới hạn, Sức khỏe công cụ/cảnh báo, Tủ sách; mã duy nhất", () => {
    const ma = bo.map((x) => x.ma);
    expect(new Set(ma).size).toBe(ma.length);
    for (const c of ["disc-day-du", "disc-gioi-han", "e02-giac-ngu", "e02-bmi-tre", "e02-canh-bao-co-do", "e02-canh-bao-gap-chuyen-gia", "tu-sach"]) expect(ma).toContain(c);
  });
  it("mọi biến thể: không script/SVG/placeholder kỹ thuật; cảnh báo nghiêm trọng KHÔNG có quà/tuyển sinh", () => {
    for (const x of bo) {
      for (const [bt, mau] of Object.entries(x.mau)) {
        expect(`${mau.tieuDe}\n${mau.html}\n${mau.text}`, `${x.ma}/${bt}`).not.toMatch(/<script|<svg|\{\{|undefined|\bnull\b|NaN|\[object/);
      }
    }
    for (const cb of bo.filter((x) => /^e02-canh-bao/.test(x.ma)))
    for (const mau of Object.values(cb.mau)) expect(mau.html + mau.text).not.toMatch(/quà|Khám phá bộ|trải nghiệm/i);
  });
  it("mẫu DISC ở biến thể mới có mật khẩu demo cố định, biến thể khác không", () => {
    const d = bo.find((x) => x.ma === "disc-day-du")!;
    expect(d.mau.moi.text).toContain("MK-XXXX-DEMO");
    expect(d.mau["da-co"].text).not.toContain("MK-XXXX-DEMO");
    expect(d.mau.khong.text).not.toContain("MK-XXXX-DEMO");
  });
});

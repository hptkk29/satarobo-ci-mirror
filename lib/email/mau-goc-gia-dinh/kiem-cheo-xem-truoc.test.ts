// @vitest-environment node
// [EGD-KC] KIỂM CHÉO TẤT CẢ mẫu email trong đăng ký xem trước (mọi nguồn: DISC · Sức khỏe · Tủ sách · E04/E05) × 3 biến thể tài khoản (FA, W1).
// Test tự đi theo `dungBoXemTruoc()` nên mẫu W2/W3 thêm sau khi gộp nhánh được soi MÀ KHÔNG phải sửa tệp này.
import { describe, expect, it } from "vitest";
import { dungBoXemTruoc } from "./dang-ky-xem-truoc";
import { TAI_KHOAN_GIA, type BienTheTaiKhoan } from "./xem-truoc-kieu";

const BO = dungBoXemTruoc();
const CA = BO.flatMap((x) => (Object.keys(x.mau) as BienTheTaiKhoan[]).map((bt) => ({ id: `${x.ma}/${bt}`, ma: x.ma, bt, coTaiKhoan: x.coTaiKhoan, m: x.mau[bt] })));
const MK_DEMO = (TAI_KHOAN_GIA.moi as { matKhauKhoiTao: string }).matKhauKhoiTao;
const GMAIL_CAT_BYTE = 102 * 1024;

describe("[EGD-KC] phủ đủ", () => {
  it("có đủ DISC đầy đủ/giới hạn, Sức khỏe (≥1 mẫu cảnh báo), Tủ sách, E04, E05; mỗi mẫu đủ 3 biến thể", () => {
    const ma = BO.map((x) => x.ma);
    for (const c of ["disc-day-du", "disc-gioi-han", "tu-sach", "e04", "e05"]) expect(ma).toContain(c);
    expect(BO.some((x) => x.nhom === "suc-khoe" && /canh-bao/.test(x.ma))).toBe(true);
    expect(BO.filter((x) => x.nhom === "suc-khoe").length).toBeGreaterThanOrEqual(2);
    for (const x of BO) expect(Object.keys(x.mau).sort(), x.ma).toEqual(["da-co", "khong", "moi"]);
  });
});

describe.each(CA)("[EGD-KC] $id", ({ id, m }) => {
  it("không <script>, không <svg>, không JS nội tuyến / javascript:", () => {
    expect(m.html, id).not.toMatch(/<script|<svg|<canvas|<iframe|<object|<embed|javascript:|\son[a-z]+\s*=/i);
  });
  it("mọi ảnh có alt không rỗng, URL https không tham số/mảnh (không dữ liệu riêng của trẻ)", () => {
    const tags = [...m.html.matchAll(/<img\b[^>]*>/gi)].map((x) => x[0]);
    for (const t of tags) {
      expect(t, id).toMatch(/\balt="[^"]+"/);
      const src = /\bsrc="([^"]*)"/.exec(t)?.[1] ?? "";
      expect(src, id).toMatch(/^https:\/\/[^?#\s]+$/);
    }
  });
  it("HTML < 100KB (Gmail cắt ~102KB)", () => {
    expect(Buffer.byteLength(m.html, "utf8"), id).toBeLessThan(100 * 1024);
    expect(Buffer.byteLength(m.html, "utf8")).toBeLessThan(GMAIL_CAT_BYTE);
  });
  it("escape: mọi `<` mở đầu một thẻ/chú thích hợp lệ; không còn `<` trần trong chữ", () => {
    expect(m.html, id).not.toMatch(/<(?![a-zA-Z/!])/);
    expect(m.html, id).not.toMatch(/\{\{|\}\}|\bundefined\b|\[object |\bNaN\b/);
  });
  it("có bản text thuần và chủ đề tĩnh (không chèn SĐT/email)", () => {
    expect(m.text.length, id).toBeGreaterThan(50);
    expect(m.tieuDe, id).not.toMatch(/\d{9,}|@/);
  });
});

describe("[EGD-KC] mật khẩu khởi tạo chỉ ở biến thể «moi» của mẫu có khối tài khoản", () => {
  for (const c of CA.filter((x) => x.bt !== "moi" || !x.coTaiKhoan)) {
    it(`${c.id}: KHÔNG chứa mật khẩu`, () => {
      const g = `${c.m.html}\n${c.m.text}`;
      expect(g, c.id).not.toContain(MK_DEMO);
      expect(g, c.id).not.toMatch(/Mật khẩu khởi tạo|mật khẩu khởi tạo/);
    });
  }
  it("biến thể «moi» của mẫu có khối tài khoản CÓ mật khẩu demo cố định (khối thật sự chạy)", () => {
    const co = CA.filter((x) => x.bt === "moi" && x.coTaiKhoan);
    expect(co.length).toBeGreaterThan(0);
    for (const c of co) expect(c.m.text, c.id).toContain(MK_DEMO);
  });
});

describe("[EGD-KC] ca cảnh báo nghiêm trọng (Sức khỏe): không CTA quà, không khối quà/tuyển sinh", () => {
  const CB = CA.filter((x) => /canh-bao/.test(x.ma));
  it("có ca cảnh báo để soi", () => expect(CB.length).toBeGreaterThanOrEqual(3));
  for (const c of CB) {
    it(`${c.id}: sạch quà/tuyển sinh/tài khoản`, () => {
      const g = `${c.m.html}\n${c.m.text}`;
      expect(g, c.id).not.toMatch(/Khám phá bộ quà|món quà|bộ quà|quà tặng|Niềm vui chưa dừng|trải nghiệm|tuyển sinh|khuyến mại|ưu đãi|đăng ký học/i);
      expect(g, c.id).not.toMatch(/qua-tang|callbackUrl|hocvien\.satarobo\.vn/i);
      expect(g, c.id).not.toMatch(/Tên đăng nhập|Mật khẩu/i);
    });
  }
});

// ── W6 (PR-A, mobile 375): khối «moi» làm thân thư rộng 376px ⇒ khối chung phải co theo khung, chuỗi dài tự xuống dòng ──
import { khoiCongHocVien } from "./khoi-cong-hoc-vien";
import { URL_DANG_NHAP_XEM_TRUOC, URL_QUA_TANG_XEM_TRUOC } from "./xem-truoc-kieu";

describe("[EGD-KC-375] khối Cổng học viên không tràn khung hẹp", () => {
  const dung = (loai: BienTheTaiKhoan) => khoiCongHocVien({ taiKhoan: TAI_KHOAN_GIA[loai], urlQuaTang: URL_QUA_TANG_XEM_TRUOC, urlDangNhap: URL_DANG_NHAP_XEM_TRUOC }).html;
  for (const loai of ["moi", "da-co", "khong"] as const) {
    it(`${loai}: không width cố định > 320px, mọi bảng width 100% + table-layout:fixed (trừ nút), chuỗi dài tự xuống dòng`, () => {
      const html = dung(loai);
      for (const x of html.matchAll(/(?:\bwidth="(\d+)"|(?<![-\w])width:(\d+(?:\.\d+)?)px)/g)) expect(Number(x[1] ?? x[2]), `${loai}: ${x[0]}`).toBeLessThanOrEqual(320);
      for (const x of html.matchAll(/max-width:(\d+)px/g)) expect(Number(x[1])).toBeLessThanOrEqual(320);
      expect(html).not.toMatch(/white-space:\s*nowrap/);
      expect(html).toMatch(/overflow-wrap:anywhere/);
      expect(html).toMatch(/word-break:break-word/);
      const bang = [...html.matchAll(/<table\b[^>]*>/g)].map((x) => x[0]).filter((t) => !/align="center"/.test(t)); // bảng nút căn giữa co theo chữ
      expect(bang.length).toBeGreaterThan(0);
      for (const t of bang) {
        expect(t).toMatch(/width="100%"/);
        expect(t).toMatch(/table-layout:fixed/);
      }
    });
  }
});

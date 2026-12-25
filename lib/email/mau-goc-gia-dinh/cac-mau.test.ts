// @vitest-environment node
//
// Ca [EGD-*] — năm mẫu email Góc gia đình (E01–E05): cấu trúc, không JS, liên kết https tuyệt đối, escape XSS, bản text đủ liên kết, mẫu cảnh báo sức khỏe KHÔNG có quà/tuyển sinh.
import { describe, expect, it } from "vitest";
import { dinhDangHanVn, mauE01HoSoRobot, mauE02CamNangSucKhoe, mauE03BoTaiLieuTuSach, mauE04XacNhanTaiKhoan, mauE05XacNhanTraiNghiem, URL_ROBOT, urlHttpsTuyetDoi, type MauEmail } from "./index";

const HO_SO = "https://ho-so.example.test/disc/xem?t=abc_DEF-123&l=1";
const QUA = "https://qua.example.test/goc-gia-dinh";
const CAM_NANG = "https://cam-nang.example.test/suc-khoe/xem?t=zzz";
const TAI_LIEU = "https://tai-lieu.example.test/tu-sach/xem?t=qqq";
const DANG_NHAP = "https://cong.example.test/dang-nhap";
const BAN_DO = "https://maps.example.test/?q=Sata+Robo";

const tatCa = (): Array<[string, MauEmail]> => [
  ["E01", mauE01HoSoRobot({ urlHoSo: HO_SO, hanLienKet: "23:59 ngày 08/12/2026", urlQuaTang: QUA })],
  ["E02 thường", mauE02CamNangSucKhoe({ loai: "THUONG", urlCamNang: CAM_NANG, urlQuaTang: QUA })],
  ["E02 cảnh báo", mauE02CamNangSucKhoe({ loai: "CANH_BAO_NGHIEM_TRONG", urlCamNang: CAM_NANG })],
  ["E03", mauE03BoTaiLieuTuSach({ urlTaiLieu: TAI_LIEU, urlQuaTang: QUA })],
  ["E04", mauE04XacNhanTaiKhoan({ tenPhuHuynh: "Chị Lan", tenCon: "Bé Bin", urlDangNhap: DANG_NHAP })],
  ["E05", mauE05XacNhanTraiNghiem({ tenPhuHuynh: "Chị Lan", thoiGian: "09:30, Thứ Bảy 06/12/2026", diaDiem: "Cơ sở 1 - 211 Nguyễn Hữu Thọ, Đà Nẵng", urlBanDo: BAN_DO })],
];

const hrefs = (html: string) => [...html.matchAll(/href="([^"]*)"/g)].map((x) => x[1]!.replace(/&amp;/g, "&"));
const srcs = (html: string) => [...html.matchAll(/<img [^>]*src="([^"]*)"/g)].map((x) => x[1]!);

describe("[EGD-01] cấu trúc chung của mọi mẫu", () => {
  it.each(tatCa())("%s: khung thương hiệu, UTF-8, light, không script/CSS biến/font web", (_t, m) => {
    expect(m.html.startsWith("<!doctype html>")).toBe(true);
    expect(m.html).toContain('<meta charset="utf-8">');
    expect(m.html).toContain('<meta name="color-scheme" content="light">');
    expect(m.html).toContain('<html lang="vi">');
    expect(m.html).toMatch(/<table role="presentation" width="600"[^>]*max-width:600px/);
    expect(m.html).not.toMatch(/<script/i);
    expect(m.html).not.toMatch(/\son[a-z]+\s*=\s*["']/i); // không trình xử lý sự kiện
    expect(m.html).not.toMatch(/var\(--|@font-face|@import|<link /i);
    expect(m.html).not.toMatch(/display:\s*(flex|grid)/i);
    expect(m.html).toContain("<title>");
    expect(m.tieuDe.length).toBeGreaterThan(5);
    expect(m.preheader.length).toBeGreaterThan(5);
  });

  it.each(tatCa())("%s: mọi ảnh có alt, width, height", (_t, m) => {
    const imgs = [...m.html.matchAll(/<img [^>]*>/g)].map((x) => x[0]);
    expect(imgs.length).toBeGreaterThanOrEqual(1); // ít nhất logo
    for (const i of imgs) {
      expect(i).toMatch(/alt="[^"]+"/);
      expect(i).toMatch(/width="\d+"/);
      expect(i).toMatch(/height="\d+"/);
    }
  });

  it("tiếng Việt giữ nguyên dấu (không ký tự thay thế, không mất dấu)", () => {
    for (const [, m] of tatCa()) {
      expect(m.html).not.toContain("�");
      expect(m.text).not.toContain("�");
    }
    expect(mauE01HoSoRobot({ urlHoSo: HO_SO, hanLienKet: "x", urlQuaTang: QUA }).html).toContain("Mở hồ sơ của gia đình");
  });

  it("dấu hiệu cấu trúc: liên kết & ảnh từng mẫu (snapshot cấu trúc)", () => {
    const tomTat = Object.fromEntries(tatCa().map(([t, m]) => [t, { hrefs: hrefs(m.html).filter((h) => !h.startsWith("tel:") && !h.startsWith("mailto:")), imgs: srcs(m.html) }]));
    expect(tomTat).toMatchInlineSnapshot(`
      {
        "E01": {
          "hrefs": [
            "https://satarobo.vn",
            "https://ho-so.example.test/disc/xem?t=abc_DEF-123&l=1",
            "https://ho-so.example.test/disc/xem?t=abc_DEF-123&l=1",
            "https://qua.example.test/goc-gia-dinh",
            "https://satarobo.vn",
          ],
          "imgs": [
            "https://satarobo.vn/brand/logo-satarobo.png",
            "https://satarobo.vn/portal/mascot.jpg",
          ],
        },
        "E02 cảnh báo": {
          "hrefs": [
            "https://satarobo.vn",
            "https://cam-nang.example.test/suc-khoe/xem?t=zzz",
            "https://cam-nang.example.test/suc-khoe/xem?t=zzz",
            "https://satarobo.vn",
          ],
          "imgs": [
            "https://satarobo.vn/brand/logo-satarobo.png",
          ],
        },
        "E02 thường": {
          "hrefs": [
            "https://satarobo.vn",
            "https://cam-nang.example.test/suc-khoe/xem?t=zzz",
            "https://cam-nang.example.test/suc-khoe/xem?t=zzz",
            "https://qua.example.test/goc-gia-dinh",
            "https://satarobo.vn",
          ],
          "imgs": [
            "https://satarobo.vn/brand/logo-satarobo.png",
            "https://satarobo.vn/portal/mascot.jpg",
          ],
        },
        "E03": {
          "hrefs": [
            "https://satarobo.vn",
            "https://tai-lieu.example.test/tu-sach/xem?t=qqq",
            "https://tai-lieu.example.test/tu-sach/xem?t=qqq",
            "https://qua.example.test/goc-gia-dinh",
            "https://satarobo.vn",
          ],
          "imgs": [
            "https://satarobo.vn/brand/logo-satarobo.png",
            "https://satarobo.vn/portal/mascot.jpg",
          ],
        },
        "E04": {
          "hrefs": [
            "https://satarobo.vn",
            "https://cong.example.test/dang-nhap",
            "https://cong.example.test/dang-nhap",
            "https://satarobo.vn",
          ],
          "imgs": [
            "https://satarobo.vn/brand/logo-satarobo.png",
            "https://satarobo.vn/portal/mascot.jpg",
          ],
        },
        "E05": {
          "hrefs": [
            "https://satarobo.vn",
            "https://maps.example.test/?q=Sata+Robo",
            "https://maps.example.test/?q=Sata+Robo",
            "https://satarobo.vn",
          ],
          "imgs": [
            "https://satarobo.vn/brand/logo-satarobo.png",
            "https://satarobo.vn/portal/mascot.jpg",
          ],
        },
      }
    `);
  });
});

describe("[EGD-02] liên kết: https tuyệt đối, đủ trong bản text", () => {
  it.each(tatCa())("%s: mọi href là https tuyệt đối (hoặc tel:/mailto: của chân thư)", (_t, m) => {
    for (const h of hrefs(m.html)) expect(h).toMatch(/^(https:\/\/[^\s]+|tel:\+?\d+|mailto:[^\s@]+@[^\s@]+)$/);
    for (const s of srcs(m.html)) expect(s).toMatch(/^https:\/\//);
  });

  it("ảnh chỉ là logo + robot chính thức (đã đo 200)", () => {
    for (const [, m] of tatCa()) for (const s of srcs(m.html)) expect(["https://satarobo.vn/brand/logo-satarobo.png", URL_ROBOT]).toContain(s);
    expect(URL_ROBOT).toBe("https://satarobo.vn/portal/mascot.jpg");
  });

  it("bản text chứa đủ các liên kết của nút", () => {
    expect(mauE01HoSoRobot({ urlHoSo: HO_SO, hanLienKet: "h", urlQuaTang: QUA }).text).toContain(HO_SO);
    expect(mauE01HoSoRobot({ urlHoSo: HO_SO, hanLienKet: "h", urlQuaTang: QUA }).text).toContain(QUA);
    expect(mauE02CamNangSucKhoe({ loai: "THUONG", urlCamNang: CAM_NANG }).text).toContain(CAM_NANG);
    expect(mauE02CamNangSucKhoe({ loai: "CANH_BAO_NGHIEM_TRONG", urlCamNang: CAM_NANG }).text).toContain(CAM_NANG);
    expect(mauE03BoTaiLieuTuSach({ urlTaiLieu: TAI_LIEU }).text).toContain(TAI_LIEU);
    expect(mauE04XacNhanTaiKhoan({ urlDangNhap: DANG_NHAP }).text).toContain(DANG_NHAP);
    expect(mauE05XacNhanTraiNghiem({ thoiGian: "t", diaDiem: "d", urlBanDo: BAN_DO }).text).toContain(BAN_DO);
  });

  it("bản text thuần: không thẻ HTML, có chân thư liên hệ", () => {
    for (const [, m] of tatCa()) {
      expect(m.text).not.toMatch(/<[a-z][^>]*>/i);
      expect(m.text).toContain("thongtin@satarobo.vn");
    }
  });

  it("URL không an toàn bị TỪ CHỐI (ném lỗi, không đóng gói nút hỏng)", () => {
    for (const bad of ["javascript:alert(1)", "http://x.test/a", "//x.test/a", "/tuong-doi", "https://u:p@x.test/", 'https://x.test/a" onclick="x', "https://x.test/a b", "data:text/html,<script>", "https://x.test/<b>", ""]) {
      expect(() => urlHttpsTuyetDoi(bad, "t"), bad).toThrow();
      expect(() => mauE03BoTaiLieuTuSach({ urlTaiLieu: bad }), bad).toThrow();
    }
    expect(() => mauE01HoSoRobot({ urlHoSo: HO_SO, hanLienKet: "h", urlQuaTang: "http://qua.test/" })).toThrow();
  });
});

describe("[EGD-03] escape XSS cho chữ do người gõ", () => {
  const xss = `<img src=x onerror=alert(1)><script>alert(2)</script>"'&`;
  it("E04: tên phụ huynh/con", () => {
    const m = mauE04XacNhanTaiKhoan({ tenPhuHuynh: xss, tenCon: xss, urlDangNhap: DANG_NHAP });
    expect(m.html).not.toMatch(/<script/i);
    expect(m.html).not.toContain("<img src=x");
    expect(m.html).toContain("&lt;script&gt;");
    expect(m.html).toContain("&quot;");
  });
  it("E05: tên, thời gian, địa điểm", () => {
    const m = mauE05XacNhanTraiNghiem({ tenPhuHuynh: xss, thoiGian: xss, diaDiem: xss });
    expect(m.html).not.toMatch(/<script/i);
    expect(m.html).not.toContain("<img src=x");
    expect(m.html.match(/&lt;script&gt;/g)!.length).toBeGreaterThanOrEqual(3);
  });
  it("E01: hạn liên kết", () => {
    const m = mauE01HoSoRobot({ urlHoSo: HO_SO, hanLienKet: xss, urlQuaTang: QUA });
    expect(m.html).not.toMatch(/<script/i);
    expect(m.html).not.toContain("<img src=x");
  });
  it("tên có xuống dòng bị gộp; chuỗi rỗng rơi về mặc định", () => {
    expect(mauE04XacNhanTaiKhoan({ tenPhuHuynh: "  \n ", urlDangNhap: DANG_NHAP }).text).toContain("Chào quý phụ huynh,");
    expect(mauE04XacNhanTaiKhoan({ tenPhuHuynh: "A\nB", urlDangNhap: DANG_NHAP }).text).toContain("Chào A B,");
  });
});

describe("[EGD-04] E01 — không dữ liệu trẻ, có hạn rõ, có khối quà", () => {
  const m = mauE01HoSoRobot({ urlHoSo: HO_SO, hanLienKet: dinhDangHanVn(new Date("2026-12-08T16:59:00Z")), urlQuaTang: QUA });
  it("nút + câu cuối thư + nút quà, đúng chữ Owner", () => {
    expect(m.html).toContain("Mở hồ sơ của gia đình");
    expect(m.html).toContain("Niềm vui chưa dừng lại ở đây!");
    expect(m.html).toContain("Rất nhiều món quà khác đang đợi gia đình mình tại Sata Robo.");
    expect(m.html).toContain("Xem các bộ quà khác");
    expect(m.text).toContain("Niềm vui chưa dừng lại ở đây!");
    expect(m.text).toContain("Rất nhiều món quà khác đang đợi gia đình mình tại Sata Robo.");
    expect(m.html + m.text).not.toContain("quà thú vị");
  });
  it("CTA chính (mở hồ sơ) đứng TRƯỚC CTA 2 (Xem các bộ quà khác), cả HTML lẫn text", () => {
    expect(m.html.indexOf("Mở hồ sơ của gia đình")).toBeGreaterThan(-1);
    expect(m.html.indexOf("Mở hồ sơ của gia đình")).toBeLessThan(m.html.indexOf("Xem các bộ quà khác"));
    expect(m.text.indexOf(HO_SO)).toBeGreaterThan(-1);
    expect(m.text.indexOf(HO_SO)).toBeLessThan(m.text.indexOf(QUA));
  });
  it("chỉ liệt kê quà THẬT bên gọi truyền; không truyền ⇒ không có danh sách; tên được escape", () => {
    expect(m.html).not.toContain("<ul");
    const co = mauE01HoSoRobot({ urlHoSo: HO_SO, hanLienKet: "h", urlQuaTang: QUA, tenQuaKhac: ["Bộ quà sức khỏe", "<b>x</b>"] });
    expect(co.html).toContain("<li>Bộ quà sức khỏe</li>");
    expect(co.html).toContain("<li>&lt;b&gt;x&lt;/b&gt;</li>");
    expect(co.text).toContain("- Bộ quà sức khỏe");
    expect(mauE01HoSoRobot({ urlHoSo: HO_SO, hanLienKet: "h", urlQuaTang: QUA, tenQuaKhac: ["", "  "] }).html).not.toContain("<ul");
  });
  it("hạn liên kết bằng chữ rõ (giờ VN cố định), cả HTML lẫn text", () => {
    expect(dinhDangHanVn(new Date("2026-12-08T16:59:00Z"))).toBe("23:59 ngày 08/12/2026");
    expect(m.html).toContain("Liên kết dùng được đến 23:59 ngày 08/12/2026");
    expect(m.text).toContain("Liên kết dùng được đến 23:59 ngày 08/12/2026");
  });
  it("thân thư không có từ khoá dữ liệu trẻ (tên/điểm/DISC/nhóm tính cách)", () => {
    expect(m.html + m.text).not.toMatch(/(?<!thời )điểm|nhóm tính cách|họ tên|năm sinh|sinh năm/i);
    expect(m.text).toContain("không chứa kết quả của con");
  });
  it("thiếu hạn liên kết ⇒ ném lỗi", () => {
    expect(() => mauE01HoSoRobot({ urlHoSo: HO_SO, hanLienKet: "  ", urlQuaTang: QUA })).toThrow();
  });
});

describe("[EGD-05] E02 cảnh báo nghiêm trọng — KHÔNG quà/tuyển sinh/khuyến mại", () => {
  const CAM = /quà|tuyển sinh|khuyến mại|khuyến mãi|ưu đãi|giảm giá|khoá học|khóa học|khoa hoc|trải nghiệm|đăng ký học|ghi danh|Khám phá bộ|voucher|miễn phí/i;
  const m = mauE02CamNangSucKhoe({ loai: "CANH_BAO_NGHIEM_TRONG", urlCamNang: CAM_NANG });
  const khongUrl = mauE02CamNangSucKhoe({ loai: "CANH_BAO_NGHIEM_TRONG" });
  it("HTML + text + chủ đề + preheader sạch", () => {
    for (const x of [m, khongUrl]) {
      expect(x.html).not.toMatch(CAM);
      expect(x.text).not.toMatch(CAM);
      expect(x.tieuDe).not.toMatch(CAM);
      expect(x.preheader).not.toMatch(CAM);
    }
  });
  it("có thông tin an toàn + liên hệ; không có ảnh Robot mừng vui; không có liên kết ngoài nút cẩm nang", () => {
    expect(m.html).toContain("cơ sở y tế gần nhất");
    expect(m.html).not.toContain("115"); // Owner 23/12/2026: bỏ «gọi 115» khỏi Sức khỏe
    expect(m.html).toContain("0837.312.860");
    expect(m.html).not.toContain(URL_ROBOT);
    expect(hrefs(khongUrl.html).filter((h) => h.startsWith("https://") && h !== "https://satarobo.vn" && !h.endsWith("/brand/logo-satarobo.png"))).toEqual([]);
  });
  it("kiểu dữ liệu không cho truyền quà ở nhánh cảnh báo", () => {
    // @ts-expect-error — nhánh CANH_BAO_NGHIEM_TRONG không có ô urlQuaTang
    const x = mauE02CamNangSucKhoe({ loai: "CANH_BAO_NGHIEM_TRONG", urlQuaTang: QUA });
    expect(x.html).not.toContain(QUA); // dù ai ép kiểu, mẫu vẫn không in
    expect(x.text).not.toContain(QUA);
  });
  it("mẫu E02 thường: không tự thêm khối quà khi không truyền", () => {
    const t = mauE02CamNangSucKhoe({ loai: "THUONG", urlCamNang: CAM_NANG });
    expect(t.html).not.toContain("Xem các bộ quà khác");
    expect(mauE02CamNangSucKhoe({ loai: "THUONG", urlCamNang: CAM_NANG, urlQuaTang: QUA }).html).toContain("Xem các bộ quà khác");
  });
});

describe("[EGD-06] E03 — không nâng thành marketing consent", () => {
  const m = mauE03BoTaiLieuTuSach({ urlTaiLieu: TAI_LIEU });
  it("có dòng giải thích lý do nhận thư; mặc định không có khối quà", () => {
    expect(m.html).toContain("Bạn nhận thư này vì đã yêu cầu tài liệu");
    expect(m.text).toContain("Bạn nhận thư này vì đã yêu cầu tài liệu");
    expect(m.html).toContain("không đăng ký bạn nhận tin quảng cáo");
    expect(m.html).not.toContain("Xem các bộ quà khác");
  });
});

describe("[EGD-07] E04/E05", () => {
  it("E04 giữ lời của ACCOUNT_ACTIVATED (cùng chủ đề, cùng câu)", () => {
    const m = mauE04XacNhanTaiKhoan({ tenPhuHuynh: "Lan", tenCon: "Bin", urlDangNhap: DANG_NHAP });
    expect(m.tieuDe).toBe("Tài khoản phụ huynh Sata Robo đã kích hoạt");
    expect(m.text).toContain("Chào Lan,");
    expect(m.text).toContain("Tài khoản theo dõi học tập của bé Bin đã được kích hoạt.");
    expect(mauE04XacNhanTaiKhoan({ urlDangNhap: DANG_NHAP }).text).toContain("Tài khoản theo dõi học tập đã được kích hoạt.");
  });
  it("E05 có thời gian + địa điểm; không có dữ liệu con; thiếu thông tin ⇒ lỗi", () => {
    const m = mauE05XacNhanTraiNghiem({ thoiGian: "09:30, Thứ Bảy 06/12/2026", diaDiem: "Cơ sở 1" });
    expect(m.html).toContain("09:30, Thứ Bảy 06/12/2026");
    expect(m.text).toContain("Địa điểm: Cơ sở 1");
    expect(() => mauE05XacNhanTraiNghiem({ thoiGian: "", diaDiem: "x" })).toThrow();
    expect(() => mauE05XacNhanTraiNghiem({ thoiGian: "x", diaDiem: " " })).toThrow();
  });
  it("E04 có CTA 2 «Xem các bộ quà khác» khi truyền urlQuaTang; không truyền ⇒ y nguyên như cũ (không khối quà)", () => {
    const co = mauE04XacNhanTaiKhoan({ tenPhuHuynh: "Lan", urlDangNhap: DANG_NHAP, urlQuaTang: QUA });
    expect(co.html).toContain("Xem các bộ quà khác");
    expect(co.html).toContain("Niềm vui chưa dừng lại ở đây!");
    expect(co.text).toContain(QUA);
    expect(co.html.indexOf(DANG_NHAP)).toBeLessThan(co.html.indexOf(QUA));
    const khong = mauE04XacNhanTaiKhoan({ tenPhuHuynh: "Lan", urlDangNhap: DANG_NHAP });
    expect(khong.html).not.toContain("Xem các bộ quà khác");
  });
  it("tieuDe tĩnh: không chèn tên người vào chủ đề", () => {
    expect(mauE04XacNhanTaiKhoan({ tenPhuHuynh: "Lan Đặc Biệt", urlDangNhap: DANG_NHAP }).tieuDe).not.toContain("Lan");
    expect(mauE05XacNhanTraiNghiem({ tenPhuHuynh: "Lan Đặc Biệt", thoiGian: "t", diaDiem: "d" }).tieuDe).not.toContain("Lan");
  });
});

describe("[EGD-08] nút bấm bulletproof (bảng, bgcolor, nền trên <td>)", () => {
  it("mỗi nút: <table> + <td bgcolor> + <a> block; chữ trắng trên nền tối đủ tương phản", () => {
    const m = mauE01HoSoRobot({ urlHoSo: HO_SO, hanLienKet: "h", urlQuaTang: QUA });
    const nut = [...m.html.matchAll(/<td align="center" bgcolor="(#[0-9A-Fa-f]{6})" style="[^"]*padding:14px 28px;"><a href="[^"]+" target="_blank" style="display:block;[^"]*color:#ffffff;/g)];
    expect(nut.map((x) => x[1])).toEqual(["#C2410C", "#7C3AED"]);
  });
});

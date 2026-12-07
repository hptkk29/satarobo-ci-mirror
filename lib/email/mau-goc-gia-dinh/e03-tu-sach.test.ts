/**
 * E03 «Tủ sách» theo lớp: nội dung THẬT từ nguồn Sata Robo trong repo, đúng nhóm tuổi của lớp, email dùng được ngay (không chỉ link), ca thiếu dữ liệu nói thật.
 * Bắt: thử thách sai nhóm tuổi, đề nói «hình bên» mà email không vẽ được, hoạt động không phủ nhóm, mất dòng an toàn / «cần người lớn», đáp án lẫn vào chỗ đề,
 * lớp ngoài bảng bị gán nhóm, thiếu lớp mà vẫn «bịa» theo lớp, tên/định danh của con lọt vào thư, SVG/script/ảnh WebP/URL R2, thư quá lớn (Gmail cắt ~102KB).
 */
import { describe, expect, it } from "vitest";
import { HOAT_DONG_STEM } from "@/lib/goc-gia-dinh/qua/tu-sach-stem";
import { THU_THACH, deBai, type NhomTuoi } from "@/lib/goc-gia-dinh/qua/tu-sach-thu-thach";
import { MAU_XEM_TRUOC_TU_SACH } from "./du-lieu-mau-tu-sach";
import { TAI_KHOAN_GIA } from "./xem-truoc-kieu";
import { NHOM_THEO_LOP, PREHEADER_E03, SO_HOAT_DONG, SO_THU_THACH_TOI_DA, TIEU_DE_E03, chonHoatDong, chonHoatDongChung, chonThuThach, docKhoangTuoi, mauE03TuSachTheoLop, phanLoaiLop, type KetQuaE03 } from "./e03-tu-sach";

const MK = (TAI_KHOAN_GIA.moi as { matKhauKhoiTao: string }).matKhauKhoiTao;
const QUA = "https://satarobo.vn/goc-gia-dinh/qua-tang";
/** Chuỗi không bao giờ được xuất hiện trong thư gửi phụ huynh (cùng bộ với `gui-thu-tai-lieu.test.ts`). */
const CAM: RegExp[] = [/\{\{|\}\}|\[\[|\]\]/, /\bundefined\b/i, /\bnull\b/, /\bNaN\b/, /\[object /, /\bTODO\b|\bFIXME\b|lorem ipsum/i, /localhost|127\.0\.0\.1/i, /\bplaceholder\b/i, /�/];
const NHOM: NhomTuoi[] = ["6-7", "8-9", "10-12"];
const dung = (bacHoc: string | number | null, them: { urlQuaTang?: string } = {}): KetQuaE03 => mauE03TuSachTheoLop({ bacHoc, emailDaXacMinh: true, ...them });

function thuNhom(kq: KetQuaE03): Extract<KetQuaE03, { kieu: "day-du" }> {
  if (kq.kieu !== "day-du") throw new Error(`mong thư đầy đủ, nhận ${kq.kieu}`);
  return kq;
}
function thuGioiHan(kq: KetQuaE03): Extract<KetQuaE03, { kieu: "gioi-han" }> {
  if (kq.kieu !== "gioi-han") throw new Error(`mong thư giới hạn, nhận ${kq.kieu}`);
  return kq;
}
/** Bỏ thẻ HTML + giải mã thực thể thường gặp ⇒ so khớp với văn bản thô. */
const chuThuan = (html: string): string => html.replace(/<[^>]+>/g, " ").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s+/g, " ");
const gon = (s: string): string => s.replace(/\s+/g, " ").trim();

describe("[E03-1] quy đổi lớp → nhóm tuổi", () => {
  it("lớp 1..7 vào đúng nhóm; lớp 8..12, MN và rác KHÔNG có nhóm", () => {
    expect(phanLoaiLop("1")).toMatchObject({ kieu: "nhom", nhom: "6-7" });
    expect(phanLoaiLop(2)).toMatchObject({ kieu: "nhom", nhom: "6-7" });
    expect(phanLoaiLop("3")).toMatchObject({ kieu: "nhom", nhom: "8-9" });
    expect(phanLoaiLop(4)).toMatchObject({ kieu: "nhom", nhom: "8-9" });
    for (const l of ["5", "6", "7"]) expect(phanLoaiLop(l)).toMatchObject({ kieu: "nhom", nhom: "10-12" });
    for (const l of ["8", "9", "10", "11", "12", "MN"]) expect(phanLoaiLop(l).kieu).toBe("ngoai-pham-vi");
    expect(Object.keys(NHOM_THEO_LOP).sort()).toEqual(["1", "2", "3", "4", "5", "6", "7"]);
  });
  it("giá trị không biết (null, 0, 13, 2.5, NaN, chữ lạ, rỗng) ⇒ thiếu lớp, không đoán", () => {
    for (const v of [null, undefined, 0, 13, 2.5, Number.NaN, "", "  ", "lớp ba", "3a", "-1", {}, [], true]) expect(phanLoaiLop(v).kieu).toBe("thieu-lop");
  });
});

describe("[E03-2] chọn món bằng dữ liệu", () => {
  it("mọi khoảng tuổi STEM đều đọc được (không hoạt động nào âm thầm rơi khỏi bộ lọc)", () => {
    for (const h of HOAT_DONG_STEM) expect(docKhoangTuoi(h.tuoi), h.id).not.toBeNull();
    expect(docKhoangTuoi("6–12 tuổi")).toEqual([6, 12]);
    expect(docKhoangTuoi("7-9 tuổi")).toEqual([7, 9]);
    expect(docKhoangTuoi("12–6 tuổi")).toBeNull();
    expect(docKhoangTuoi("khoảng chục tuổi")).toBeNull();
  });
  it.each(NHOM)("nhóm %s: đủ thử thách đúng nhóm, đề tự đủ bằng chữ, dễ → khó", (nhom) => {
    const ds = chonThuThach(nhom);
    expect(ds.length).toBeGreaterThanOrEqual(4);
    expect(ds.length).toBeLessThanOrEqual(SO_THU_THACH_TOI_DA);
    for (const t of ds) {
      expect(t.nhom).toBe(nhom);
      expect(deBai(t.du), t.id).not.toMatch(/hình bên|lưới bên|tấm bìa bên|bìa bên|khung bên|bảng bên|đồ thị bên/i);
    }
    const kho = ds.map((t) => t.doKho);
    expect(kho).toEqual([...kho].sort((a, b) => a - b));
    expect(new Set(ds.map((t) => t.id)).size).toBe(ds.length);
  });
  it.each(NHOM)("nhóm %s: có đủ hoạt động STEM mà khoảng tuổi phủ TOÀN nhóm", (nhom) => {
    const ds = chonHoatDong(nhom);
    expect(ds).toHaveLength(SO_HOAT_DONG);
    const [tu, den] = nhom === "6-7" ? [6, 7] : nhom === "8-9" ? [8, 9] : [10, 12];
    for (const h of ds) {
      const k = docKhoangTuoi(h.tuoi);
      expect(k, h.id).not.toBeNull();
      if (!k) continue;
      expect(k[0]).toBeLessThanOrEqual(tu);
      expect(k[1]).toBeGreaterThanOrEqual(den);
    }
  });
  it("hoạt động chung phủ cả dải 6–12", () => {
    const ds = chonHoatDongChung();
    expect(ds.length).toBeGreaterThanOrEqual(1);
    for (const h of ds) expect(docKhoangTuoi(h.tuoi)).toEqual([6, 12]);
  });
  it("còn thử thách nào dùng được trong email ở mỗi nhóm — nếu nguồn đổi hết dạng chữ thì test này đỏ", () => {
    for (const nhom of NHOM) expect(THU_THACH.filter((t) => t.nhom === nhom).length).toBeGreaterThan(0);
  });
});

describe.each(["1", "2", "3", "4", "5", "6", "7"])("[E03-3] thư đầy đủ cho lớp %s", (lop) => {
  const kq = thuNhom(dung(lop, { urlQuaTang: QUA }));
  const { mau } = kq;
  const thuan = gon(chuThuan(mau.html));
  const text = gon(mau.text);

  it("đúng nhóm tuổi của lớp và ghi rõ trong thư", () => {
    expect(kq.nhom).toBe(NHOM_THEO_LOP[lop]);
    expect(kq.lop).toBe(lop);
    expect(thuan).toContain(`lớp ${lop}`);
    expect(thuan).toContain(`nhóm ${kq.nhom.replace("-", "–")} tuổi`);
  });
  it("NỘI DUNG nằm trong thư: đề, bước làm, an toàn, đáp án — cả HTML lẫn text", () => {
    for (const t of chonThuThach(kq.nhom)) {
      expect(thuan, t.id).toContain(gon(deBai(t.du)));
      expect(text, t.id).toContain(gon(deBai(t.du)));
      expect(thuan, t.id).toContain(gon(t.giai));
      expect(text, t.id).toContain(gon(t.giai));
    }
    for (const h of chonHoatDong(kq.nhom)) {
      for (const x of [h.ten, h.mucTieu, h.viSao, h.anToan, ...h.vatLieu, ...h.buoc, ...h.hoi]) {
        expect(thuan, `${h.id}: ${x}`).toContain(gon(x));
        expect(text, `${h.id}: ${x}`).toContain(gon(x));
      }
    }
    expect(kq.soThuThach).toBe(chonThuThach(kq.nhom).length);
    expect(kq.soHoatDong).toBe(SO_HOAT_DONG);
  });
  it("hoạt động cần người lớn luôn nói «cần người lớn» + dòng an toàn (không bị cắt)", () => {
    for (const h of chonHoatDong(kq.nhom)) {
      expect(thuan).toContain("An toàn:");
      expect(text).toContain(`An toàn: ${h.anToan}`);
      if (h.canNguoiLon) {
        expect(thuan).toContain("CẦN người lớn cùng làm");
        expect(text).toContain("CẦN người lớn cùng làm");
      }
    }
  });
  it("đáp án nằm SAU mọi đề (không lộ đáp án cạnh đề)", () => {
    const viTriDapAn = mau.html.lastIndexOf("Đáp án và lời giải");
    expect(viTriDapAn).toBeGreaterThan(0);
    const deCuoi = mau.html.lastIndexOf(gon(deBai(chonThuThach(kq.nhom).at(-1)!.du)).slice(0, 20));
    expect(deCuoi).toBeGreaterThan(0);
    expect(deCuoi).toBeLessThan(viTriDapAn);
    for (const t of chonThuThach(kq.nhom)) expect(mau.html.indexOf(t.giai.slice(0, 25).replace(/&/g, "&amp;"))).toBeGreaterThan(viTriDapAn);
  });
  it("không SVG/script/WebP/R2, link đều https, không chuỗi cấm, không tên/định danh của con", () => {
    expect(mau.html).not.toMatch(/<svg|<script|<iframe|javascript:|\.webp/i);
    expect(mau.html + mau.text).not.toMatch(/r2\.|cloudflarestorage|\.r2\.dev|r2\.cloudflare/i);
    for (const loai of [mau.html, mau.text]) for (const re of CAM) expect(loai).not.toMatch(re);
    for (const u of mau.html.match(/(?:href|src)="([^"]+)"/g) ?? []) expect(u, u).toMatch(/="(https:\/\/|tel:|mailto:)/);
    expect(mau.tieuDe).toBe(TIEU_DE_E03);
    expect(mau.preheader).toBe(PREHEADER_E03);
    expect(mau.tieuDe + mau.preheader).not.toMatch(/\d/);
  });
  it("kích thước dưới ngưỡng Gmail cắt thư, có khối quà khi bên gọi truyền URL", () => {
    expect(Buffer.byteLength(mau.html)).toBeLessThan(90_000);
    expect(thuan).toContain("Rất nhiều món quà khác đang đợi gia đình mình tại Sata Robo.");
    expect(text).toContain("Khám phá bộ quà tặng");
  });
  it("khối nhóm KHÁC không lọt vào: chỉ có thử thách của đúng nhóm", () => {
    for (const t of THU_THACH.filter((x) => x.nhom !== kq.nhom)) expect(thuan, t.id).not.toContain(gon(deBai(t.du)));
  });
});

describe("[E03-4] ca thiếu / ngoài phạm vi: nói thật, không bịa theo lớp", () => {
  it.each([null, undefined, 0, 13, 2.5, Number.NaN, "", "lớp ba"])("lớp %s ⇒ thư giới hạn «thiếu lớp», chỉ hoạt động chung, không có khối thử thách", (v) => {
    const kq = thuGioiHan(dung(v as string | number | null));
    expect(kq.lyDo).toBe("thieu-lop");
    const thuan = gon(chuThuan(kq.mau.html));
    expect(thuan).toContain("chưa có thông tin lớp");
    expect(thuan).toContain("chưa chọn theo lớp");
    expect(thuan).not.toMatch(/Thử thách tư duy ·|Thử thách 1 ·|Đáp án và lời giải:/);
    for (const h of chonHoatDongChung()) expect(thuan).toContain(gon(h.ten));
    for (const t of THU_THACH) expect(thuan, t.id).not.toContain(gon(deBai(t.du)));
    for (const re of CAM) expect(kq.mau.html + kq.mau.text).not.toMatch(re);
  });
  it.each(["MN", "8", "9", "10", "11", "12"])("%s ⇒ «ngoài phạm vi»: nói chưa có bộ phù hợp, KHÔNG gửi bộ khác thay thế", (v) => {
    const kq = thuGioiHan(dung(v));
    expect(kq.lyDo).toBe("ngoai-pham-vi");
    const thuan = gon(chuThuan(kq.mau.html));
    expect(thuan).toContain("chưa có bộ phù hợp để gửi");
    expect(thuan).toContain(v === "MN" ? "mầm non" : `lớp ${v}`);
    for (const h of HOAT_DONG_STEM) expect(thuan, h.id).not.toContain(gon(h.ten));
    for (const t of THU_THACH) expect(thuan, t.id).not.toContain(gon(deBai(t.du)));
  });
});

describe("[E03-5] khối cuối do bên gọi dựng", () => {
  it("khoiCuoi thay khối quà mặc định (khe cho khối cổng học viên của khung chung)", () => {
    const kq = thuNhom(mauE03TuSachTheoLop({ bacHoc: "3", emailDaXacMinh: true, urlQuaTang: QUA, khoiCuoi: { html: "<p>KHOI-CONG-GIA</p>", text: ["KHOI-CONG-GIA"] } }));
    expect(kq.mau.html).toContain("KHOI-CONG-GIA");
    expect(kq.mau.text).toContain("KHOI-CONG-GIA");
    expect(kq.mau.html).not.toContain("Khám phá bộ quà tặng");
  });
  it("không truyền gì ⇒ không có khối quà", () => {
    const kq = thuNhom(dung("5"));
    expect(kq.mau.text).not.toContain("Khám phá bộ quà tặng");
  });
  it("URL quà không phải https ⇒ ném lỗi (không gửi nút hỏng)", () => {
    expect(() => dung("5", { urlQuaTang: "http://satarobo.vn/x" })).toThrow();
    expect(() => dung("5", { urlQuaTang: "javascript:alert(1)" })).toThrow();
  });
});

describe("[E03-6] cổng xác minh email (fail-closed) và khối cổng học viên", () => {
  const cong = (loai: "moi" | "da-co" | "khong") => ({ taiKhoan: TAI_KHOAN_GIA[loai], urlQuaTang: QUA, urlDangNhap: "https://hocvien.satarobo.vn" });
  it("không truyền / false ⇒ không lớp, không nội dung, không mật khẩu, không khối quà", () => {
    for (const them of [{}, { emailDaXacMinh: false }]) {
      const kq = thuGioiHan(mauE03TuSachTheoLop({ bacHoc: "3", cong: cong("moi"), urlQuaTang: QUA, ...them }));
      expect(kq.lyDo).toBe("chua-xac-minh");
      const g = `${kq.mau.html}
${kq.mau.text}`;
      expect(g).not.toContain(MK);
      expect(g).not.toMatch(/Mật khẩu|Tên đăng nhập|lớp 3|Khám phá bộ quà|qua-tang|hocvien\.satarobo\.vn/);
      for (const t of THU_THACH) expect(gon(chuThuan(kq.mau.html)), t.id).not.toContain(gon(deBai(t.du)));
    }
  });
  it("đã xác minh + tài khoản mới: có mật khẩu demo ở cả HTML và text; da-co/khong thì KHÔNG", () => {
    const moi = thuNhom(mauE03TuSachTheoLop({ bacHoc: "4", emailDaXacMinh: true, cong: cong("moi") })).mau;
    expect(moi.html).toContain(MK);
    expect(moi.text).toContain(MK);
    for (const l of ["da-co", "khong"] as const) {
      const m = thuNhom(mauE03TuSachTheoLop({ bacHoc: "4", emailDaXacMinh: true, cong: cong(l) })).mau;
      expect(m.html + m.text).not.toContain(MK);
      expect(m.text).toContain("Khám phá bộ quà tặng");
    }
  });
  it("ca giới hạn (thiếu lớp / ngoài phạm vi) vẫn mang khối cổng nhưng không lẫn nội dung theo lớp", () => {
    for (const v of [null, "9"]) {
      const m = thuGioiHan(mauE03TuSachTheoLop({ bacHoc: v, emailDaXacMinh: true, cong: cong("moi") })).mau;
      expect(m.text).toContain(MK);
    }
  });
});

describe("[E03-7] đăng ký xem trước (khung W1)", () => {
  it("có mã «tu-sach» (bắt buộc bởi kiểm chéo) và mã duy nhất, mẫu có khối tài khoản", () => {
    const ma = MAU_XEM_TRUOC_TU_SACH.map((x) => x.ma);
    expect(ma).toContain("tu-sach");
    expect(new Set(ma).size).toBe(ma.length);
    for (const x of MAU_XEM_TRUOC_TU_SACH) {
      expect(x.nhom).toBe("tu-sach");
      expect(x.coTaiKhoan).toBe(true);
    }
  });
  it("ba khối lớp ra ba nội dung KHÁC nhau; ca giới hạn khác ca đầy đủ; bản moi có mật khẩu demo, bản khong thì không", () => {
    const tim = (ma: string) => {
      const x = MAU_XEM_TRUOC_TU_SACH.find((y) => y.ma === ma);
      if (!x) throw new Error(`thiếu mẫu ${ma}`);
      return x;
    };
    const h = ["tu-sach", "tu-sach-lop4", "tu-sach-lop6"].map((ma) => tim(ma).dung(TAI_KHOAN_GIA.khong).html);
    expect(new Set(h).size).toBe(3);
    expect(tim("tu-sach-thieu-lop").dung(TAI_KHOAN_GIA.khong).html).not.toBe(h[0]);
    expect(tim("tu-sach-ngoai-pham-vi").dung(TAI_KHOAN_GIA.khong).html).toContain("lớp 9");
    expect(tim("tu-sach").dung(TAI_KHOAN_GIA.moi).text).toContain(MK);
    expect(tim("tu-sach").dung(TAI_KHOAN_GIA.khong).text).not.toContain(MK);
    for (const x of MAU_XEM_TRUOC_TU_SACH) for (const re of CAM) expect(x.dung(TAI_KHOAN_GIA.moi).html).not.toMatch(re);
  });
});

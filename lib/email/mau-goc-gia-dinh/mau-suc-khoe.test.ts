// [FA-SK-*] E02 Sức khỏe: mỗi công cụ một biến thể hiện KẾT QUẢ THẬT; ca nghiêm trọng KHÔNG có quà/CTA/tuyển sinh; thiếu dữ liệu ⇒ không bịa.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ketQuaCongCu, nsTuThang } from "@/lib/suc-khoe/cong-cu/adapter";
import { DANH_SACH_XEM_TRUOC_SUC_KHOE, DAU_VAO_XEM_TRUOC, HOM_NAY_XEM_TRUOC, boXemTruocSucKhoe, type MaXemTruocSucKhoe } from "./du-lieu-mau-suc-khoe";
import { mauE02KetQuaSucKhoe, type ThamSoSucKhoe } from "./mau-suc-khoe";

const QUA = "https://satarobo.vn/portal/qua-tang";
const CUOI = { html: "<table><tr><td>Xem các bộ quà khác — KHOI-CUOI-GIA</td></tr></table>", text: ["Xem các bộ quà khác: KHOI-CUOI-GIA"] } as const;
const dung = (p: ThamSoSucKhoe) => {
  const r = mauE02KetQuaSucKhoe(p);
  if (!r.ok) throw new Error(`không dựng được: ${r.lyDo}`);
  return r;
};
const CHU_QUANG_BA = /quà|Khám phá bộ|tuyển sinh|đăng ký học|học thử|hocvien\.satarobo|khuyến mại|ưu đãi/i;
const DOC = (p: string) => readFileSync(resolve(__dirname, p), "utf8");
const TAT_CA = DANH_SACH_XEM_TRUOC_SUC_KHOE.map((d) => d.ma);

describe("[FA-SK-01] chín ca xem trước: dựng được, mỗi ca một thư riêng, an toàn với hộp thư", () => {
  const bo = boXemTruocSucKhoe({ urlQuaTang: QUA });
  it("đủ chín mã, mỗi mã một thư khác nhau", () => {
    expect(TAT_CA).toHaveLength(9);
    expect(new Set(Object.values(bo).map((m) => m.html)).size).toBe(9);
  });
  it.each(TAT_CA)("%s: không JS, không SVG, ảnh chỉ là logo + robot chính thức", (ma) => {
    const { html } = bo[ma as MaXemTruocSucKhoe];
    expect(html).not.toMatch(/<script|<svg|<canvas|<iframe|javascript:|onclick=/i);
    for (const x of html.matchAll(/<img[^>]*src="([^"]+)"/g)) expect(x[1]).toMatch(/^https:\/\/satarobo\.vn\/(brand\/logo-satarobo\.png|portal\/mascot\.jpg)$/);
  });
  it("biểu đồ là bảng có width %, kèm chữ nói đủ (không chỉ màu)", () => {
    expect(bo["e02-giac-ngu"].html).toMatch(/width="\d+(\.\d+)?%"/);
    expect(bo["e02-giac-ngu"].text).toContain("Dải tô đậm là khuyến nghị 9–12 giờ");
    expect(bo["e02-van-dong"].text).toContain("3 trong 7 ngày");
  });
});

describe("[FA-SK-02] mỗi biến thể hiện đúng kết quả của ĐỘNG CƠ (không viết tay)", () => {
  it.each(TAT_CA)("%s: các dòng khuyến nghị và mức của thẻ có trong thư", (ma) => {
    const v = DAU_VAO_XEM_TRUOC[ma];
    const r = dung(v);
    const treTangTruong = v.ma === "chieu-cao" || (v.ma === "bmi" && v.thang < 216);
    const kq = ketQuaCongCu(v.ma, { ns: nsTuThang(v.thang, v.homNay), gt: treTangTruong ? v.gt : "", mt: false }, v.tl)!;
    if (r.loaiNghiemTrong === "co-do") {
      expect(kq.coDo).toBe(true);
      return;
    }
    for (const [noiDung] of kq.the?.dong ?? []) {
      if (v.ma === "bmi" && v.thang < 216) continue; // câu «chờ bảng chuẩn» được thay bằng khung WHO, như ở Public Site
      expect(r.mau.text).toContain(noiDung);
    }
    if (kq.the && kq.the.muc !== "chua") expect(r.mau.text).toMatch(/Ổn|Nên chú ý|Nên gặp chuyên gia/);
  });
  it("giấc ngủ: trẻ 9 tuổi nêu khuyến nghị 9–12 giờ của động cơ", () => {
    expect(dung(DAU_VAO_XEM_TRUOC["e02-giac-ngu"]).mau.text).toContain("9–12 giờ");
  });
  it("đổi đáp án ⇒ đổi thư (không phải một mẫu chung)", () => {
    const g = DAU_VAO_XEM_TRUOC["e02-giac-ngu"];
    const a = dung(g).mau.text;
    const b = dung({ ...g, tl: { ...g.tl, ngu_gio: 10, ngu_khoe: 0, ngu_dt: 0 } }).mau.text;
    expect(a).not.toBe(b);
  });
  it("BMI trẻ: có khung WHO (điểm z, phân vị, nguồn); BMI người lớn: không có khung WHO trẻ em", () => {
    const tre = dung(DAU_VAO_XEM_TRUOC["e02-bmi-tre"]).mau.text;
    expect(tre).toMatch(/điểm z/);
    expect(tre).toMatch(/phân vị/);
    expect(tre).toContain("WHO Growth Reference 2007");
    const nl = dung(DAU_VAO_XEM_TRUOC["e02-bmi-nguoi-lon"]).mau.text;
    expect(nl).not.toMatch(/điểm z|WHO Growth Reference/);
    expect(nl).toContain("châu Á");
  });
  it("người lớn không đọc câu viết cho «con»; trẻ thì có", () => {
    expect(dung(DAU_VAO_XEM_TRUOC["e02-bmi-nguoi-lon"]).mau.text).not.toMatch(/Nói với con/);
    expect(dung(DAU_VAO_XEM_TRUOC["e02-bmi-tre"]).mau.text).toMatch(/Nói với con/);
  });
});

describe("[FA-SK-03] ca nghiêm trọng: KHÔNG quà / CTA / tuyển sinh / cổng học viên", () => {
  const ca = ["e02-canh-bao-co-do", "e02-canh-bao-gap-chuyen-gia"] as const;
  it.each(ca)("%s: dù bên gọi cố truyền khối quà + URL quà thì html và text KHÔNG chứa chữ quà/CTA", (ma) => {
    const r = dung({ ...DAU_VAO_XEM_TRUOC[ma], urlQuaTang: QUA, tenQuaKhac: ["Khám phá DISC"], khoiCuoi: CUOI, urlXemLai: "https://satarobo.vn/goc-gia-dinh/suc-khoe" });
    expect(r.nghiemTrong).toBe(true);
    expect(r.mau.html).not.toMatch(CHU_QUANG_BA);
    expect(r.mau.text).not.toMatch(CHU_QUANG_BA);
    expect(r.mau.html + r.mau.text).not.toContain("KHOI-CUOI-GIA");
    expect(r.mau.html + r.mau.text).not.toContain(QUA);
    expect(r.mau.html).not.toContain("mascot.jpg"); // giọng nghiêm túc: không robot mừng vui
    expect(r.mau.html).not.toContain("DISC");
  });
  it("cờ đỏ: chỉ an toàn + đến cơ sở y tế (KHÔNG 115 — Owner 23/12/2026) + đi khám; KHÔNG kèm số liệu hay lời khuyên thường", () => {
    const r = dung(DAU_VAO_XEM_TRUOC["e02-canh-bao-co-do"]);
    expect(r.loaiNghiemTrong).toBe("co-do");
    expect(r.mau.text).toContain("Hãy đến cơ sở y tế gần nhất.");
    expect(r.mau.text + r.mau.html).not.toContain("115");
    expect(r.mau.text).not.toMatch(/Việc làm được ngay|Cả nhà cùng làm|Hiểu kết quả/);
    expect(r.mau.tieuDe).toBe("Thông tin an toàn quan trọng từ Sata Robo");
  });
  it("«nên gặp chuyên gia» (WHO khuyên bác sĩ): hiện kết quả thật + lời đi khám, vẫn không quà", () => {
    const r = dung(DAU_VAO_XEM_TRUOC["e02-canh-bao-gap-chuyen-gia"]);
    expect(r.loaiNghiemTrong).toBe("gap-chuyen-gia");
    expect(r.mau.text).toMatch(/NÊN GẶP CHUYÊN GIA/);
    expect(r.mau.text).toContain("béo phì");
    expect(r.mau.text).toContain("hãy đến cơ sở y tế gần nhất.");
    expect(r.mau.text + r.mau.html).not.toContain("115");
  });
  it("công cụ thường: dùng khối cuối do bên gọi truyền; không truyền ⇒ không tự thêm", () => {
    const co = dung({ ...DAU_VAO_XEM_TRUOC["e02-man-hinh"], khoiCuoi: CUOI });
    expect(co.nghiemTrong).toBe(false);
    expect(co.mau.html).toContain("KHOI-CUOI-GIA");
    expect(co.mau.text).toContain("KHOI-CUOI-GIA");
    expect(dung(DAU_VAO_XEM_TRUOC["e02-man-hinh"]).mau.html).not.toMatch(/quà tặng/);
    expect(dung({ ...DAU_VAO_XEM_TRUOC["e02-man-hinh"], urlQuaTang: QUA }).mau.html).toContain("Xem các bộ quà khác");
  });
  it("chữ nội dung công cụ (NOI_DUNG) không có từ quảng bá — nếu có thì ca nghiêm trọng sẽ lọt", () => {
    expect(DOC("../../../components/public/suc-khoe/v2/noi-dung.ts")).not.toMatch(/Khám phá bộ|tuyển sinh|học thử|quà/i);
  });
});

describe("[FA-SK-04] thiếu dữ liệu ⇒ KHÔNG bịa kết quả", () => {
  const nen = DAU_VAO_XEM_TRUOC["e02-giac-ngu"];
  it("thiếu câu trả lời bắt buộc", () => {
    expect(mauE02KetQuaSucKhoe({ ...nen, tl: {} })).toEqual({ ok: false, lyDo: "thieu-cau-tra-loi" });
    expect(mauE02KetQuaSucKhoe({ ...nen, tl: { ngu_gio: 8 } })).toEqual({ ok: false, lyDo: "thieu-cau-tra-loi" });
  });
  it("thiếu giới tính ở công cụ so bảng WHO", () => {
    expect(mauE02KetQuaSucKhoe({ ...DAU_VAO_XEM_TRUOC["e02-bmi-tre"], gt: "" })).toEqual({ ok: false, lyDo: "thieu-gioi-tinh" });
    expect(mauE02KetQuaSucKhoe({ ...DAU_VAO_XEM_TRUOC["e02-chieu-cao"], gt: "" })).toEqual({ ok: false, lyDo: "thieu-gioi-tinh" });
  });
  it("tuổi không hợp lệ cho công cụ", () => {
    expect(mauE02KetQuaSucKhoe({ ...DAU_VAO_XEM_TRUOC["e02-man-hinh"], thang: 300 })).toEqual({ ok: false, lyDo: "tuoi-khong-hop-le" });
    expect(mauE02KetQuaSucKhoe({ ...nen, thang: -1 })).toEqual({ ok: false, lyDo: "tuoi-khong-hop-le" });
    expect(mauE02KetQuaSucKhoe({ ...nen, thang: 12.5 })).toEqual({ ok: false, lyDo: "tuoi-khong-hop-le" });
  });
  it("chiều cao khi tắt chuẩn WHO", () => {
    expect(mauE02KetQuaSucKhoe({ ...DAU_VAO_XEM_TRUOC["e02-chieu-cao"], coWho: false })).toEqual({ ok: false, lyDo: "cong-cu-tat" });
  });
});

describe("[FA-SK-05] an toàn nội dung", () => {
  it("URL xem lại phải https tuyệt đối, URL xấu ⇒ ném lỗi", () => {
    expect(() => mauE02KetQuaSucKhoe({ ...DAU_VAO_XEM_TRUOC["e02-man-hinh"], urlXemLai: "javascript:alert(1)" })).toThrow();
    expect(() => mauE02KetQuaSucKhoe({ ...DAU_VAO_XEM_TRUOC["e02-canh-bao-co-do"], urlXemLai: "http://satarobo.vn/x" })).toThrow();
  });
  it("tiêu đề + preheader tĩnh theo công cụ, không chứa tuổi/số đo của trẻ", () => {
    for (const ma of TAT_CA) {
      const r = dung(DAU_VAO_XEM_TRUOC[ma]);
      expect(r.mau.tieuDe).not.toMatch(/\d/);
      expect(r.mau.preheader).not.toMatch(/\d/);
    }
  });
  it("nhắc chỉ gửi email đã xác minh + không chuyển tiếp", () => {
    expect(dung(DAU_VAO_XEM_TRUOC["e02-van-dong"]).mau.text).toContain("email đã được xác minh");
    expect(dung(DAU_VAO_XEM_TRUOC["e02-canh-bao-co-do"]).mau.text).toContain("email đã được xác minh");
  });
  it("câu chữ khung WHO trùng mã nguồn Public Site (chống lệch khi một bên đổi)", () => {
    const nguon = DOC("../../../components/public/suc-khoe/v2/hinh-ket-qua.tsx");
    for (const cau of [
      "Mức này không thuộc nhóm thừa cân, béo phì hay gầy mà trang WHO nêu.",
      "Mức này không thấp hơn mốc mà WHO dùng để định nghĩa thấp còi.",
      "Sata Robo chỉ đưa vị trí trên bảng, không xếp nhóm cho tuổi này vì chưa đối chiếu được quy ước xếp nhóm từ nguồn WHO.",
      "Số này nằm ngoài khoảng ±3 SD, nơi WHO không quy đổi ra phân vị.",
      "nên mang số đo đến bác sĩ",
    ]) {
      expect(nguon).toContain(cau);
    }
  });
  it("ngày xem trước cố định (không đọc đồng hồ)", () => {
    expect(HOM_NAY_XEM_TRUOC).toBe("2026-12-03");
  });
});

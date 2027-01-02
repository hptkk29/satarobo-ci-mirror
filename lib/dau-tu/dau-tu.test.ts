// Leads đầu tư — kiểm dữ liệu biểu mẫu · chuẩn hoá SĐT · bốn bộ lọc · quy đổi tỉnh · CSV.
import { describe, expect, it } from "vitest";
import { canonicalPhone } from "@/lib/phone";
import { boDau, cuaSoNgayHen, locNguon, oCsv, soDeTim, taoSchemaDauTu } from "./thuan";
import { docLoc, locNhuongQuyen, locThanhQuery, whereFunding, type DongNhuongQuyen } from "./loc";
import { maTinhTuTen, TINH_THANH } from "./tinh";
import { thuCamOn, type HoSoThu } from "./thu-noi-dung";

const BAY = new Date("2027-01-02T05:00:00Z");
const schema = taoSchemaDauTu(() => BAY);
const DUNG = {
  hoTen: "Nguyễn Văn Thử", sdt: "+84 905.123.456", email: "thu@example.com", tinh: "48", donVi: "", ngayGap: "2027-01-03",
  khungGio: "sang", hinhThuc: "truc-tiep", huongDongHanh: "", noiDung: "", ngonNgu: "vi", dongY: true, website: "",
};
const loi = (doi: Record<string, unknown>) => schema.safeParse({ ...DUNG, ...doi }).error?.issues.map((i) => i.path[0]) ?? [];

describe("biểu mẫu /dau-tu", () => {
  it("nhận bản hợp lệ", () => expect(schema.safeParse(DUNG).success).toBe(true));
  it("cửa sổ ngày hẹn: từ ngày mai đến 60 ngày", () => {
    expect(cuaSoNgayHen(BAY)).toEqual({ tu: "2027-01-03", den: "2027-03-03" });
    for (const ngayGap of ["2027-01-02", "2026-12-01", "2027-03-04", "2027-02-30", ""]) expect(loi({ ngayGap })).toContain("ngayGap");
    expect(loi({ ngayGap: "2027-03-03" })).toEqual([]);
  });
  it("thiếu ô bắt buộc / email sai / chưa đồng ý bị chặn đúng ô", () => {
    expect(loi({ hoTen: "A" })).toContain("hoTen");
    expect(loi({ email: "sai@" })).toContain("email");
    expect(loi({ sdt: "12345" })).toContain("sdt");
    expect(loi({ tinh: "" })).toContain("tinh");
    expect(loi({ khungGio: "" })).toContain("khungGio");
    expect(loi({ hinhThuc: "" })).toContain("hinhThuc");
    expect(loi({ dongY: false })).toContain("dongY");
    expect(loi({ noiDung: "a".repeat(1001) })).toContain("noiDung");
  });
  it("chuẩn hoá SĐT: khoảng trắng, dấu chấm, +84 và 0 ra cùng một số", () => {
    for (const s of ["+84 905.123.456", "0905 123 456", "84905123456"]) expect(canonicalPhone(s)).toBe("84905123456");
    for (const s of ["+84 905 123", "0905.123"]) expect(soDeTim(s)).toBe("905123");
  });
  it("nguồn truy cập bỏ phần truy vấn của URL", () => {
    expect(locNguon({ landingPage: "https://satarobo.vn/dau-tu?email=a@b.c", utm_source: "fb", la: "x" })).toEqual({ landingPage: "https://satarobo.vn/dau-tu", utm_source: "fb" });
  });
});

describe("bốn bộ lọc", () => {
  const rong = { ten: "", sdt: "" };
  it("tên không dấu, SĐT có khoảng trắng, tỉnh nhiều giá trị, khoảng ngày hẹn — kết hợp được", () => {
    const l = docLoc({ tinh: "48,01", tu: "2027-01-03", den: "2027-01-10" }, { ten: "PHÚC", sdt: "+84 905 12" });
    expect(whereFunding(l)).toMatchObject({
      hoTenKhongDau: { contains: "phuc" },
      phone: { contains: "90512" },
      tinhMa: { in: ["48", "01"] },
      ngayGap: { gte: new Date("2027-01-03T00:00:00Z"), lte: new Date("2027-01-10T00:00:00Z") },
    });
  });
  it("tên và SĐT không bao giờ nằm trên địa chỉ trang", () => {
    const q = locThanhQuery(docLoc({ tinh: "48" }, { ten: "Phúc", sdt: "0905" }));
    expect(q).toBe("tab=funding&tinh=48");
  });
  it("giá trị lạ trên URL bị bỏ", () => {
    expect(docLoc({ tu: "x", tt: "LA", tinh: "a,48", trang: "-3" }, rong)).toMatchObject({ tu: "", trangThai: "", tinh: ["48"], trang: 1 });
  });
  it("nhượng quyền: lọc tên không dấu, SĐT, tỉnh (kể cả tên cũ); lọc ngày hẹn thì rỗng", () => {
    const d: DongNhuongQuyen = { id: "1", nguonKho: "ho-so", ngayGap: null, taoLuc: BAY, hoTen: "Trần Phúc", phone: "84905123456", email: null, tinh: "Quảng Nam", tinhMa: maTinhTuTen("Quảng Nam"), trangThai: "Mới" };
    const daNang = maTinhTuTen("Đà Nẵng")!;
    expect(locNhuongQuyen([d], docLoc({ tinh: daNang }, { ten: "phuc", sdt: "0905 123" }))).toHaveLength(1);
    expect(locNhuongQuyen([d], docLoc({}, { ten: "khac", sdt: "" }))).toHaveLength(0);
    expect(locNhuongQuyen([d], docLoc({ tu: "2027-01-01" }, rong))).toHaveLength(0);
  });
});

describe("tỉnh thành", () => {
  it("đủ 34 đơn vị và mọi tên cũ quy về một mã", () => {
    expect(TINH_THANH).toHaveLength(34);
    for (const cu of ["Hải Dương", "Bình Dương", "Thừa Thiên Huế", "TP HCM", "Thành phố Đà Nẵng", "Bà Rịa - Vũng Tàu", "Kiên Giang"]) expect(maTinhTuTen(cu), cu).not.toBeNull();
    expect(maTinhTuTen("Xứ lạ")).toBeNull();
    expect(boDau("Đỗ  PHÚC")).toBe("do phuc");
  });
});

describe("CSV và thư", () => {
  it("chặn công thức trong ô CSV", () => {
    expect(oCsv("=1+1")).toBe(`"'=1+1"`);
    expect(oCsv('a"b')).toBe('"a""b"');
  });
  it("thư cảm ơn chọn đúng ngôn ngữ và thoát HTML của tên", () => {
    const h: HoSoThu = { id: "1", hoTen: "<b>Thử</b>", phone: "84905123456", email: "thu@example.com", tinhTen: "Đà Nẵng", donVi: null, ngayGap: "2027-01-05", khungGio: "toi", hinhThuc: "goi-dien", huongDongHanh: null, noiDung: null, ngonNgu: "en" };
    expect(thuCamOn(h).text).toContain("Dear <b>Thử</b>");
    expect(thuCamOn(h).html).not.toContain("<b>Thử</b>");
    expect(thuCamOn({ ...h, ngonNgu: "vi" }).subject).toContain("Cảm ơn");
  });
});

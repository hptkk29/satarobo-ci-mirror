// @vitest-environment node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { chuanTen, datDonSchema, lapDongDon, TOI_DA_KHOA_MOI_DON, type KhoaDeBan } from "./lap-don";
import { docMaTraDon, kyMaTraDon } from "./ma-tra-don";

const NOW = new Date("2026-12-13T08:00:00.000Z");
const k = (slug: string, p: Partial<KhoaDeBan> = {}): KhoaDeBan => ({
  id: `id-${slug}`,
  slug,
  name: `Khoá ${slug}`,
  salePrice: 890_000,
  saleStatus: "ON_SALE",
  saleOpensAt: null,
  publishedVersionId: "v1",
  deletedAt: null,
  ...p,
});

describe("[BKO-01] lapDongDon — giá lấy từ máy chủ, chỉ khoá đang bán", () => {
  it("tính tổng từ salePrice của DB, gộp slug trùng, không phân biệt hoa thường", () => {
    const kq = lapDongDon(["robot-a", "ROBOT-A", "robot-b"], [k("robot-a"), k("robot-b", { salePrice: 1_200_000 })], NOW);
    expect(kq).toEqual({
      ok: true,
      tong: 2_090_000,
      dong: [
        { onlCourseId: "id-robot-a", slug: "robot-a", ten: "Khoá robot-a", donGia: 890_000 },
        { onlCourseId: "id-robot-b", slug: "robot-b", ten: "Khoá robot-b", donGia: 1_200_000 },
      ],
    });
  });

  it("🔴 từ chối khoá không tồn tại / chưa phát hành / đã xoá / ngừng bán / chưa tới giờ mở bán", () => {
    const ca: KhoaDeBan[] = [
      k("nhap", { publishedVersionId: null }),
      k("xoa", { deletedAt: NOW }),
      k("ngung", { saleStatus: "NOT_ON_SALE" }),
      k("hen", { saleStatus: "SCHEDULED", saleOpensAt: new Date("2026-12-20T00:00:00Z") }),
    ];
    for (const slug of ["khong-co", "nhap", "xoa", "ngung", "hen"]) {
      const kq = lapDongDon([slug], ca, NOW);
      expect(kq.ok ? "ok" : kq.ma, slug).toBe("KHOA_KHONG_BAN");
    }
    // đối chứng dương: hẹn giờ đã tới ⇒ bán được
    expect(lapDongDon(["hen"], [k("hen", { saleStatus: "SCHEDULED", saleOpensAt: new Date("2026-12-01T00:00:00Z") })], NOW).ok).toBe(true);
  });

  it("🔴 khoá 0đ không đi qua thanh toán; giỏ rỗng / quá trần bị từ chối", () => {
    expect(lapDongDon(["mien-phi"], [k("mien-phi", { salePrice: 0 })], NOW)).toMatchObject({ ok: false, ma: "KHOA_MIEN_PHI" });
    expect(lapDongDon(["  "], [], NOW)).toMatchObject({ ok: false, ma: "GIO_RONG" });
    const nhieu = Array.from({ length: TOI_DA_KHOA_MOI_DON + 1 }, (_, i) => `k${i}`);
    expect(lapDongDon(nhieu, nhieu.map((s) => k(s)), NOW)).toMatchObject({ ok: false, ma: "QUA_NHIEU_KHOA" });
  });
});

describe("[BKO-02] datDonSchema — thông tin người mua", () => {
  const hopLe = { khoa: ["robot-a"], tenPhuHuynh: "Nguyễn Văn An", sdt: "+84 905 123 456", diaChi: "12 Lê Lợi, Hải Châu, Đà Nẵng", tenCon: "Nguyễn Minh Khôi", lopCon: "4", dongY: true };

  it("chuẩn hoá SĐT về dạng nội địa 0…, email trống ⇒ null, lớp ép số", () => {
    const r = datDonSchema.parse({ ...hopLe, email: "" });
    expect(r).toMatchObject({ sdt: "0905123456", email: null, lopCon: 4, tenCon: "Nguyễn Minh Khôi" });
  });

  it("🔴 từ chối: SĐT bàn, chưa đồng ý điều khoản, ô bẫy bot có giá trị, khoá lạ ngoài schema, tên có thẻ HTML", () => {
    expect(datDonSchema.safeParse({ ...hopLe, sdt: "02363123456" }).success).toBe(false);
    expect(datDonSchema.safeParse({ ...hopLe, dongY: false }).success).toBe(false);
    expect(datDonSchema.safeParse({ ...hopLe, website: "http://spam" }).success).toBe(false);
    expect(datDonSchema.safeParse({ ...hopLe, gia: 1000 }).success).toBe(false);
    expect(datDonSchema.safeParse({ ...hopLe, tenCon: "<script>" }).success).toBe(false);
  });

  it("🔴 [BKO-02b] địa chỉ BẮT BUỘC (hoá đơn điện tử theo pháp nhân Hội sở, 13/12/2026): thiếu / quá ngắn / có thẻ HTML ⇒ từ chối", () => {
    const { diaChi: _bo, ...thieu } = hopLe;
    expect(datDonSchema.safeParse(thieu).success).toBe(false);
    expect(datDonSchema.safeParse({ ...hopLe, diaChi: "   ab " }).success).toBe(false);
    expect(datDonSchema.safeParse({ ...hopLe, diaChi: "<b>12 Lê Lợi</b>" }).success).toBe(false);
    expect(datDonSchema.parse({ ...hopLe, diaChi: "  12 Lê Lợi, Đà Nẵng  " }).diaChi).toBe("12 Lê Lợi, Đà Nẵng");
  });

  it("chuanTen: bỏ khoảng trắng thừa, không phân biệt hoa thường, GIỮ dấu", () => {
    expect(chuanTen("  Nguyễn   Minh KHÔI ")).toBe(chuanTen("nguyễn minh khôi"));
    expect(chuanTen("Lan")).not.toBe(chuanTen("Lân"));
  });
});

describe("[BKO-03] mã tra đơn — HMAC, không đoán được mã của đơn khác", () => {
  const KHOA = "k".repeat(40);
  it("ký rồi đọc ra đúng orderId", () => {
    const ma = kyMaTraDon("cmtabc1234567890", KHOA);
    expect(docMaTraDon(ma, KHOA)).toBe("cmtabc1234567890");
  });
  it("🔴 sai chữ ký / ghép id khác / sai khoá / sai dạng ⇒ null", () => {
    const ma = kyMaTraDon("cmtabc1234567890", KHOA);
    const ky = ma.split(".")[1]!;
    expect(docMaTraDon(`cmtkhac123456789.${ky}`, KHOA)).toBeNull();
    expect(docMaTraDon(ma, "x".repeat(40))).toBeNull();
    expect(docMaTraDon(`${ma}.thua`, KHOA)).toBeNull();
    expect(docMaTraDon(ma.slice(0, -1), KHOA)).toBeNull();
    expect(docMaTraDon(undefined, KHOA)).toBeNull();
  });
});

// LƯỚI GHIM — đơn online ghi email người mua vào `invoiceEmail` (hoá đơn MISA, 14/12/2026) và CỐ Ý để `customerEmail = null`: email khách tự gõ
// không được thành tên đăng nhập (chống chiếm tài khoản, [BKO-DB-03]). An toàn đó chỉ đúng chừng nào đường cấp tài khoản phụ huynh KHÔNG đọc `invoiceEmail`.
describe("[BKO-W1] đường cấp tài khoản phụ huynh không đọc invoiceEmail; đơn online không ghi customerEmail", () => {
  const boChuThich = (x: string) => x.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const doc = (f: string) => boChuThich(readFileSync(resolve(process.cwd(), f), "utf8"));
  it("lib/parents/provision.ts không nhắc invoiceEmail", () => {
    expect(doc("lib/parents/provision.ts")).not.toMatch(/invoiceEmail/);
  });
  it("dat-don.ts: customerEmail luôn null, email đi vào invoiceEmail", () => {
    const src = doc("lib/ban-khoa-online/dat-don.ts");
    expect(src).toMatch(/customerEmail: null,/);
    expect(src).toMatch(/invoiceEmail: vao\.email,/);
  });
});

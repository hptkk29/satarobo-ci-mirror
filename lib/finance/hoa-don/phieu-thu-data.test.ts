// Ca [PTD-*] — MỘT công thức dữ liệu cho cả phiếu thu chính thức lẫn bản CHỜ XÁC NHẬN.
//
// Kế toán làm hoá đơn MISA theo bản chờ; tờ chính thức in sau (có số RCP) phải ra đúng dòng thu /
// thuế / người mua mà kế toán đã dựa vào. Hai công thức là đúng lớp lỗi sự cố nội dung CK 24/09.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { dongDonCuaKhoan, dungPhieuThuData, tenHocVienChoKhoan, type DongDonPhieuThu } from "./phieu-thu-data";
import { CAU_HINH_HOA_DON_MAC_DINH, phapNhanChoDon } from "./phap-nhan";
import { KIEU_GIA } from "./tinh-hoa-don";

const PN = phapNhanChoDon("CS1", CAU_HINH_HOA_DON_MAC_DINH)!;
const DON = {
  conChoNguoiMua: null,
  code: "ORD-1",
  type: "COURSE",
  customerName: "Nguyễn Văn A",
  customerPhone: "0905123456",
  customerEmail: null,
  customerAddress: "12 Lê Lợi",
  customerWard: null,
  customerCity: "Đà Nẵng",
  customerCccd: null,
  invoiceBuyerName: null,
  invoiceCompanyName: null,
  invoiceTaxCode: null,
  invoiceCustomerCode: null,
  invoiceEmail: null,
};
const vao = (maPhieu: string | null) =>
  dungPhieuThuData({
    maPhieu,
    ngayLap: "10/09/2026", ngayHoaDon: "2026-09-10",
    phapNhan: PN,
    cauHinh: CAU_HINH_HOA_DON_MAC_DINH,
    don: DON,
    soTien: 3_000_000,
    hinhThucThanhToan: "Chuyển khoản",
    cacDongKhoa: null,

    tenKhoa: "Sata 4",
    tenHocVien: "Bé Một",
    tenLop: "S4-A",
    nguoiThu: "Sale",
    // Đơn COURSE: dòng đơn KHÔNG đổi tên dòng phiếu (vẫn "Khoá học …") — [PTD-01] ghim.
    dongDon: [{ itemName: "Sata 4", type: "COURSE_ENROLLMENT", quantity: 1, totalPrice: 3_000_000, discountAmount: 0 }],
  });

describe("[PTD-01] bản chờ và bản chính thức chỉ khác ô số phiếu", () => {
  it("cùng đầu vào ⇒ cùng dòng, cùng tổng, cùng người mua", () => {
    const cho = vao(null);
    const that = vao("RCP-260910-0001");
    expect(cho.maPhieu).toBeNull();
    expect({ ...cho, maPhieu: "X" }).toEqual({ ...that, maPhieu: "X" });
    expect(cho.dong[0]!.ten).toBe("Khoá học Sata 4 — HV Bé Một (lớp S4-A)");
    expect(cho.tong.congTienThanhToan).toBe(3_000_000);
  });
});

describe("[THD-09] mức thuế theo `ngayHoaDon`, KHÔNG theo `ngayLap` (ngày thu in trên tờ)", () => {
  const dung = (ngayLap: string, ngayHoaDon: string) =>
    dungPhieuThuData({
      maPhieu: null, ngayLap, ngayHoaDon, phapNhan: PN, cauHinh: CAU_HINH_HOA_DON_MAC_DINH, don: DON,
      soTien: 4_320_000, hinhThucThanhToan: "Chuyển khoản", cacDongKhoa: null,
      tenKhoa: "Sata 4", tenHocVien: "Bé Một", tenLop: "S4-A", nguoiThu: null, dongDon: [],
    });
  it("thu 30/12/2026 nhưng hoá đơn lập 01/01/2027 ⇒ 10%; thu 02/01/2027 nhưng ngày hoá đơn 31/12/2026 ⇒ 8% (tờ mang dấu ngày đã tính)", () => {
    const a = dung("30/12/2026", "2027-01-01");
    expect(a.dong[0]!.thueSuat).toBe(10);
    expect(a.ngayTinhThue).toBe("2027-01-01");
    const b = dung("02/01/2027", "2026-12-31");
    expect(b.dong[0]!.thueSuat).toBe(8);
    expect(b.ngayTinhThue).toBe("2026-12-31");
  });
  it("tổng khách trả không đổi theo mức thuế (giá ĐÃ GỒM thuế): chỉ tách thuế khác", () => {
    expect(dung("30/12/2026", "2026-12-31").tong.congTienThanhToan).toBe(4_320_000);
    expect(dung("30/12/2026", "2027-01-01").tong.congTienThanhToan).toBe(4_320_000);
  });
  it("[THD-10] phiếu thu ĐÃ phát hành tính thuế theo NGÀY LẬP PHIẾU (`receipt.issuedAt`) — in lại phiếu 2026 trong năm 2027 vẫn 8%; không đọc đồng hồ", () => {
    const src = readFileSync(resolve(process.cwd(), "lib/pdf/phieu-thu-khoan.ts"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    expect(src).toMatch(/ngayHoaDon:\s*vnYmd\(receipt\.issuedAt\)/);
    expect(src).not.toMatch(/ngayHoaDon:\s*(?:ngayVN|vnYmd)\(new Date\(/);
  });
  it("[THD-11] MỌI nơi nạp trang phiếu chờ khai ngày từ ĐÚNG mốc `now` của lượt phát hành (không `new Date()` thứ hai riêng cho trang)", () => {
    const doc = (f: string) => readFileSync(resolve(process.cwd(), f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    expect(doc("lib/finance/hoa-don/xuat-lien/chay-xuat-lien.ts")).toMatch(/napTrangPhieuCho\(SYSTEM_ACTOR, d, ngayVN\(ctx\.now\)\)/);
    expect(doc("lib/finance/hoa-don/xuat-lo-dem/chay-lo-dem.ts")).toMatch(/napTrangPhieuCho\(SYSTEM_ACTOR, d, ngayVN\(input\.now\)\)/);
    expect(doc("lib/finance/hoa-don/xem-truoc-hoa-don.ts")).toMatch(/ngayVN\(i\.now\)/);
    const act = doc("app/(admin)/admin/payments/hoa-don/_actions.ts");
    expect(act.match(/napTrangPhieuCho\(cong\.actor, row, ngayVN\(bayGio\)/g)?.length ?? 0).toBe(4);
    expect(act).not.toMatch(/napTrangPhieuCho\([^)]*ngayVN\(new Date\(\)\)/);
  });
});

describe("[PTD-02] tên học viên theo KHOẢN, không theo đơn", () => {
  it("ghi danh → con trên đơn → học viên của đơn", () => {
    const don = { name: "Bé Của Đơn" };
    expect(tenHocVienChoKhoan({ enrollment: { student: { name: "Bé GD" } }, orderItem: { student: { name: "Bé Con" } } }, don)).toBe("Bé GD");
    expect(tenHocVienChoKhoan({ enrollment: null, orderItem: { student: { name: "Bé Con" } } }, don)).toBe("Bé Con");
    expect(tenHocVienChoKhoan({ enrollment: null, orderItem: null }, don)).toBe("Bé Của Đơn");
    expect(tenHocVienChoKhoan({ enrollment: null, orderItem: null }, null)).toBeNull();
  });
});

describe("[PTD-03] LƯỚI GHIM: hai route cùng đi qua dungPhieuThuData, không route nào tự dựng dòng", () => {
  // 30/09 — phần nạp + dựng trang của bản CHỜ dời sang `lib/finance/hoa-don/trang-phieu-cho.ts` để "Phát hành
  // qua MISA" dựng tờ từ CHÍNH dữ liệu ấy. Luật không đổi: một chỗ gọi `dungPhieuThuData` cho bản chờ, và
  // route chờ không tự dựng dòng (ca dưới ghim route → hàm dùng chung).
  // 12/11/2026 — phần dựng bản CHÍNH THỨC dời từ route kế toán sang `lib/pdf/phieu-thu-khoan.ts` (dùng chung với route của Sale ở trang đơn
  // và route phụ huynh); route chỉ còn quyền + nạp khoản + gọi `taoPdfPhieuThu`.
  const ROUTE = ["lib/pdf/phieu-thu-khoan.ts", "lib/finance/hoa-don/trang-phieu-cho.ts"];
  const boChuThich = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  for (const f of ROUTE) {
    it(f, () => {
      const src = boChuThich(readFileSync(resolve(process.cwd(), f), "utf8"));
      expect(src.match(/\bdungPhieuThuData\(/g)?.length ?? 0).toBe(1);
      expect(src.match(/\btenHocVienChoKhoan\(/g)?.length ?? 0).toBe(1);
      // 29/09/2026 — dòng đơn của khoản (tên + đơn vị tờ kit/thi) đi qua MỘT hàm cho cả hai route.
      expect(src.match(/\bdongDonCuaKhoan\(/g)?.length ?? 0).toBe(1);
      // Trước bản vá: route chính thức tự gọi tinhDongHoaDon + tongHoaDon + soTienBangChu.
      expect(src).not.toMatch(/\btinhDongHoaDon\(|\btongHoaDon\(|\bsoTienBangChu\(/);
    });
  }
  it("ba route tải phiếu chính thức đều đi qua `taoPdfPhieuThu`, không route nào tự dựng dòng", () => {
    for (const f of ["app/(admin)/admin/payments/[id]/phieu-thu/route.ts", "app/(admin)/admin/orders/[id]/phieu-thu/[paymentId]/route.ts"]) {
      const src = boChuThich(readFileSync(resolve(process.cwd(), f), "utf8"));
      expect(src.match(/\btaoPdfPhieuThu\(/g)?.length ?? 0, f).toBe(1);
      expect(src, f).not.toMatch(/\bdungPhieuThuData\(|\btinhDongHoaDon\(|\btongHoaDon\(|\bsoTienBangChu\(/);
    }
  });
  it("route phiếu CHỜ dựng trang bằng ĐÚNG hàm dùng chung (napTrangPhieuCho), không tự dựng", () => {
    const src = boChuThich(readFileSync(resolve(process.cwd(), "app/(admin)/admin/payments/hoa-don/phieu-cho/route.ts"), "utf8"));
    expect(src.match(/\bnapTrangPhieuCho\(/g)?.length ?? 0).toBe(1);
    expect(src).not.toMatch(/\bdungPhieuThuData\(|\btinhDongHoaDon\(|\btongHoaDon\(|\bsoTienBangChu\(/);
  });
});

describe("[PTD-04] đơn KIT / THI (PRODUCT · EXAM — không có ghi danh) ⇒ tờ dựng được, thuế rẽ theo LOẠI ĐƠN", () => {
  // Kế toán khai riêng dòng thuế cho kit (10%, chưa gồm thuế); thi không khai riêng ⇒ rơi về TAT_CA.
  const CAU_HINH = {
    ...CAU_HINH_HOA_DON_MAC_DINH,
    thue: [
      ...CAU_HINH_HOA_DON_MAC_DINH.thue,
      { loaiDon: "PRODUCT", thueSuat: 10, kieuGia: KIEU_GIA.CHUA_GOM_THUE, ghiChu: "" },
    ],
  };
  const tu = (type: string, dongDon: readonly DongDonPhieuThu[] = []) =>
    dungPhieuThuData({
      maPhieu: null,
      ngayLap: "10/09/2026", ngayHoaDon: "2026-09-10",
      phapNhan: PN,
      cauHinh: CAU_HINH,
      don: { ...DON, type },
      soTien: 1_100_000,
      hinhThucThanhToan: "Chuyển khoản",
      // Đơn kit/thi KHÔNG có ghi danh ⇒ route truyền null cho khoá + lớp (enrollment?.class?.course).
      cacDongKhoa: null,

      tenKhoa: null,
      tenHocVien: null,
      tenLop: null,
      nguoiThu: null,
      dongDon,
    });

  it("PRODUCT ⇒ đúng dòng thuế riêng của kit (10%, cộng thuế trên số tiền)", () => {
    const t = tu("PRODUCT");
    expect(t.dong).toHaveLength(1);
    expect(t.dong[0]).toMatchObject({ thueSuat: 10, soLuong: 1, thanhTien: 1_100_000, tienThue: 110_000 });
    expect(t.tong.congTienThanhToan).toBe(1_210_000);
    expect(t.nguoiMua.hoTen).toBe("Nguyễn Văn A");
  });

  it("EXAM (không khai riêng) ⇒ rơi về dòng TAT_CA — 8%, số khách trả ĐÃ GỒM thuế", () => {
    const t = tu("EXAM");
    expect(t.dong[0]).toMatchObject({ thueSuat: 8, congTien: 1_100_000 });
    expect(t.tong.congTienThanhToan).toBe(1_100_000);
  });

  it("thiếu khoá + học viên + lớp + KHÔNG dòng đơn (dữ liệu cũ) ⇒ nhãn theo loại đơn, không sập, không 'Học phí'", () => {
    for (const type of ["PRODUCT", "EXAM"]) {
      const d = tu(type).dong[0]!;
      expect(d.ten.trim().length, type).toBeGreaterThan(0);
      expect(d.ten, type).not.toMatch(/undefined|null|\(lớp|Học phí/);
    }
    expect(tu("PRODUCT").dong[0]).toMatchObject({ ten: "Bộ kit", donViTinh: "Bộ" });
    expect(tu("EXAM").dong[0]).toMatchObject({ ten: "Lệ phí thi", donViTinh: "Lần" });
  });
});

describe("[PTD-05] đơn KIT / THI ⇒ tên dòng lấy từ DÒNG ĐƠN, đơn vị theo loại dòng (29/09/2026)", () => {
  const dong = (itemName: string, type: string, o: Partial<DongDonPhieuThu> = {}): DongDonPhieuThu => ({
    itemName,
    type,
    quantity: 1,
    totalPrice: 1_100_000,
    discountAmount: 0,
    ...o,
  });
  const tu = (type: string, dongDon: readonly DongDonPhieuThu[], soTien = 1_100_000, tenHocVien: string | null = null) =>
    dungPhieuThuData({
      maPhieu: null,
      ngayLap: "10/09/2026", ngayHoaDon: "2026-09-10",
      phapNhan: PN,
      cauHinh: CAU_HINH_HOA_DON_MAC_DINH,
      don: { ...DON, type },
      soTien,
      hinhThucThanhToan: "Tiền mặt",
      cacDongKhoa: null,

      tenKhoa: null,
      tenHocVien,
      tenLop: null,
      nguoiThu: null,
      dongDon,
    }).dong[0]!;

  it("kit ⇒ 'Bộ kit Sata 4' · đơn vị 'Bộ'; thi ⇒ 'Lệ phí thi RoboSim' · đơn vị 'Lần'", () => {
    expect(tu("PRODUCT", [dong("Bộ kit Sata 4", "PRODUCT")])).toMatchObject({ ten: "Bộ kit Sata 4", donViTinh: "Bộ", soLuong: 1 });
    expect(tu("EXAM", [dong("Lệ phí thi RoboSim", "EXAM_REGISTRATION")])).toMatchObject({
      ten: "Lệ phí thi RoboSim",
      donViTinh: "Lần",
      soLuong: 1,
    });
  });

  it("có tên bé ⇒ nối sau tên dòng như tờ học phí", () => {
    expect(tu("PRODUCT", [dong("Bộ kit Sata 4", "PRODUCT")], 1_100_000, "Bé Một").ten).toBe("Bộ kit Sata 4 — HV Bé Một");
  });

  it("số lượng = quantity CHỈ khi thu TRỌN dòng (sau giảm); thu một phần ⇒ 1", () => {
    const hai = dong("Bộ kit Sata 4", "PRODUCT", { quantity: 2, totalPrice: 2_200_000, discountAmount: 200_000 });
    expect(tu("PRODUCT", [hai], 2_000_000).soLuong).toBe(2);
    expect(tu("PRODUCT", [hai], 1_000_000).soLuong).toBe(1);
  });

  it("khoản phủ NHIỀU dòng ⇒ nối tên các dòng, đơn vị 'Lần'", () => {
    expect(tu("PRODUCT", [dong("Bộ kit Sata 4", "PRODUCT"), dong("Cảm biến siêu âm", "PRODUCT")])).toMatchObject({
      ten: "Bộ kit Sata 4, Cảm biến siêu âm",
      donViTinh: "Lần",
    });
  });

  it("đối chứng: đơn COURSE cùng dòng đơn ⇒ vẫn 'Học phí' / 'Khoá học …', không lấy tên dòng", () => {
    expect(tu("COURSE", [dong("Bộ kit Sata 4", "PRODUCT")]).ten).toBe("Học phí");
  });

  it("[PTD-05o] khoá ONLINE (13/12/2026) ⇒ tên = tên khoá trên dòng đơn · đơn vị «Khoá» · thuế rơi về dòng TAT_CA", () => {
    const t = tu("ONLINE_COURSE", [dong("Lập trình Scratch cơ bản", "ONLINE_COURSE", { totalPrice: 990_000 })], 990_000, "Bé Online");
    expect(t).toMatchObject({ ten: "Lập trình Scratch cơ bản — HV Bé Online", donViTinh: "Khoá", soLuong: 1 });
    // Đối chứng: đơn KHÔNG có dòng nào (dữ liệu hỏng) ⇒ nhãn theo loại đơn, không rơi về «Bộ kit».
    expect(tu("ONLINE_COURSE", [])).toMatchObject({ ten: "Khoá học online", donViTinh: "Khoá" });
  });

  it("dongDonCuaKhoan: khoản đã gắn dòng ⇒ chỉ dòng đó; không gắn ⇒ mọi dòng của đơn", () => {
    const a = dong("A", "PRODUCT");
    const b = dong("B", "PRODUCT");
    expect(dongDonCuaKhoan({ orderItem: a }, [a, b])).toEqual([a]);
    expect(dongDonCuaKhoan({ orderItem: null }, [a, b])).toEqual([a, b]);
    expect(dongDonCuaKhoan({ orderItem: null }, undefined)).toEqual([]);
  });
});

describe("[NMC-06] phiếu thu / bản chờ khi người mua là CON — dòng hàng KHÔNG ghi «của …» (kế toán chốt lại 17/11)", () => {
  const cacDong = [{ tenKhoa: "Sata4", soBuoi: 48, tenHocVien: "Tên theo dòng đơn", thanhTienDong: 30_000_000 }];
  const dung = (don: Omit<typeof DON, "conChoNguoiMua"> & { conChoNguoiMua: { hoTen: string; cccd: string | null } | null }) =>
    dungPhieuThuData({
      maPhieu: null,
      ngayLap: "17/11/2026", ngayHoaDon: "2026-11-17",
      phapNhan: PN,
      cauHinh: CAU_HINH_HOA_DON_MAC_DINH,
      don,
      soTien: 30_000_000,
      hinhThucThanhToan: "Chuyển khoản",
      tenKhoa: "Sata4 — Robot",
      tenHocVien: "Tên theo khoản",
      tenLop: null,
      nguoiThu: null,
      dongDon: [],
      cacDongKhoa: cacDong,
    });

  it("con làm người mua ⇒ người mua = con (tên + CCCD của con), dòng hàng CHỈ «Học phí khoá Sata4 (48 buổi)»", () => {
    const d = dung({ ...DON, conChoNguoiMua: { hoTen: "Trần Nam Khôi", cccd: "064218014477" } });
    expect(d.nguoiMua).toMatchObject({ hoTen: "Trần Nam Khôi", cccd: "064218014477", theoCon: { tenPhuHuynh: "Nguyễn Văn A" } });
    expect(d.dong).toHaveLength(1);
    expect(d.dong[0]!.ten).toBe("Học phí khoá Sata4 (48 buổi)");
  });

  it("ĐỐI CHỨNG: ba/mẹ làm người mua ⇒ nội dung CŨ «… của <tên bé>» (chốt 08/11 không đổi)", () => {
    const d = dung({ ...DON, conChoNguoiMua: null });
    expect(d.nguoiMua.hoTen).toBe("Nguyễn Văn A");
    expect(d.dong[0]!.ten).toBe("Học phí khoá Sata4 (48 buổi) của Tên theo dòng đơn");
  });

  it("đường «Khoá học … — HV …» (không suy được dòng khoá): người mua là con ⇒ bỏ luôn «— HV …»", () => {
    const d = dungPhieuThuData({
      maPhieu: null, ngayLap: "17/11/2026", ngayHoaDon: "2026-11-17", phapNhan: PN, cauHinh: CAU_HINH_HOA_DON_MAC_DINH,
      don: { ...DON, conChoNguoiMua: { hoTen: "Con", cccd: null } },
      soTien: 1_000_000, hinhThucThanhToan: "Chuyển khoản", tenKhoa: "Sata4", tenHocVien: "Tên theo khoản", tenLop: null, nguoiThu: null, dongDon: [], cacDongKhoa: null,
    });
    expect(d.dong[0]!.ten).toBe("Khoá học Sata4");
  });
});

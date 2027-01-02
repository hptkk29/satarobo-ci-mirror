// Ca [PN-*] — pháp nhân phát hành + thuế theo loại đơn.
import { describe, it, expect } from "vitest";
import { KIEU_GIA } from "@/lib/finance/hoa-don/tinh-hoa-don";
import {
  CAU_HINH_HOA_DON_MAC_DINH,
  kiemCauHinhHoaDon,
  laPhapNhanMisa,
  NGAY_CUOI_THUE_8,
  NGAY_DAU_THUE_10,
  phapNhanChoDon,
  thueChoLoaiDon,
  type CauHinhHoaDon,
} from "@/lib/finance/hoa-don/phap-nhan";

const sao = (): CauHinhHoaDon =>
  JSON.parse(JSON.stringify(CAU_HINH_HOA_DON_MAC_DINH)) as CauHinhHoaDon;

describe("[PN-01] mặc định phải KHỚP hoá đơn thật", () => {
  it("hai pháp nhân, đúng tên và mã số thuế in trên giấy", () => {
    const c = CAU_HINH_HOA_DON_MAC_DINH;
    const sata = c.phapNhan.find((p) => p.ma === "SATA_ROBO");
    const nv = c.phapNhan.find((p) => p.ma === "NEW_VISION");
    expect(sata?.ten).toBe("CÔNG TY CỔ PHẦN CÔNG NGHỆ GIÁO DỤC SATA ROBO");
    expect(sata?.maSoThue).toBe("0402301783");
    expect(sata?.kyHieu).toBe("1C26TSR");
    expect(nv?.ten).toBe("CÔNG TY CỔ PHẦN CÔNG NGHỆ GIÁO DỤC NEW VISION");
    expect(nv?.maSoThue).toBe("0402341070");
    expect(nv?.kyHieu).toBe("1C26MNV");
  });

  it("bản mặc định TỰ NÓ phải hợp lệ — không giao hàng một cấu hình sai sẵn", () => {
    expect(kiemCauHinhHoaDon(CAU_HINH_HOA_DON_MAC_DINH)).toEqual([]);
  });

  it("ánh xạ cơ sở → pháp nhân là DỮ LIỆU KHAI, chỉ khai cơ sở đã có người quyết", () => {
    // ⚠️ CA NÀY ĐẢO TIỀN ĐỀ [15/09/2026]. Bản cũ ghim `macDinhTheoCoSo` phải RỖNG, với lý
    // lẽ "ba tờ mẫu không nói cơ sở nào phát hành qua pháp nhân nào — đoán là in sai mã số
    // thuế". Lý lẽ đó đúng với ĐOÁN, và vẫn đúng.
    //
    // Nhưng chủ dự án đã QUYẾT 15/09: *"cs1 là satarobo còn cs2 là new vision đấy nhé"*.
    // Đó không phải suy luận, đó là người biết nói ra. Giữ ô rỗng lúc này không còn là thận
    // trọng mà là bỏ một câu trả lời đã có: trong lúc rỗng, phiếu RCP-CS2-26-0011 của một
    // đơn CS2 đã in ra pháp nhân Sata Robo với MST 0402301783.
    //
    // ⚠️ ĐẢO LẦN THỨ HAI [22/09/2026] — Ban lãnh đạo, trong phiếu quyết định hồ sơ Bộ Công
    // Thương: *"Xuất hoá đơn Sata Robo"* cho giao dịch phát sinh qua website. Lý do: hồ sơ
    // đăng ký website đứng tên SATA ROBO, nên chứng từ của giao dịch trên website phải
    // cùng pháp nhân đó; để CS2 đứng tên New Vision là phụ huynh mua ở một nơi, nhận
    // chứng từ của một nơi khác.
    //
    // Pháp nhân NEW_VISION VẪN CÒN trong danh sách — hoá đơn cũ đã phát hành dưới tên đó,
    // xoá đi là mất đường tra ngược. Chỉ gỡ ánh xạ MẶC ĐỊNH.
    //
    // Luật còn lại: CHỈ khai cơ sở đã có người quyết. CS91/CS92/HO không nằm trong câu chốt
    // nên không được điền bừa — chúng rơi về `phapNhanMacDinh`, và đó là hành vi đúng.
    expect(CAU_HINH_HOA_DON_MAC_DINH.macDinhTheoCoSo).toEqual([
      { maCoSo: "CS1", maPhapNhan: "SATA_ROBO" },
      { maCoSo: "CS2", maPhapNhan: "SATA_ROBO" },
    ]);
  });
});

describe("[PN-02] thueChoLoaiDon", () => {
  it("dòng khai ĐÍCH DANH thắng dòng TAT_CA", () => {
    const c = sao();
    c.thue.push({
      loaiDon: "COURSE",
      thueSuat: 8,
      kieuGia: KIEU_GIA.CHUA_GOM_THUE,
    });
    // Đúng ca 1C26TSR-127: học phí tính thuế CỘNG THÊM, trong khi mặc định là đã-gồm.
    expect(thueChoLoaiDon("COURSE", c, "2026-11-01")).toEqual({
      thueSuat: 8,
      kieuGia: KIEU_GIA.CHUA_GOM_THUE,
    });
    expect(thueChoLoaiDon("PRODUCT", c, "2026-11-01")).toEqual({
      thueSuat: 8,
      kieuGia: KIEU_GIA.DA_GOM_THUE,
    });
  });

  it("không có dòng nào hiệu lực ⇒ NÉM, KHÔNG rơi về 8% (sau 01/01/2027 đó là in thuế cũ lên chứng từ)", () => {
    expect(() => thueChoLoaiDon("COURSE", { thue: [] }, "2026-11-01")).toThrow(/không có dòng thuế/);
    expect(() => thueChoLoaiDon("COURSE", { thue: [] }, "2027-01-01")).toThrow(/không có dòng thuế/);
  });
});

// ═══ THUẾ 8% → 10% TỪ 01/01/2027 (Owner 29/12/2026) — mức thuế KEY THEO NGÀY HOÁ ĐƠN ═══
describe("[THD] thuế theo ngày lập hoá đơn", () => {
  const goc = CAU_HINH_HOA_DON_MAC_DINH;

  it("[THD-01] ranh giới: 31/12/2026 ⇒ 8%, 01/01/2027 ⇒ 10% (cả hai đầu)", () => {
    expect(thueChoLoaiDon("COURSE", goc, "2026-12-31")).toEqual({ thueSuat: 8, kieuGia: KIEU_GIA.DA_GOM_THUE });
    expect(thueChoLoaiDon("COURSE", goc, "2027-01-01")).toEqual({ thueSuat: 10, kieuGia: KIEU_GIA.DA_GOM_THUE });
  });

  it("[THD-02] quá khứ giữ 8%, tương lai xa giữ 10% — mọi loại đơn rơi về dòng TAT_CA đúng ngày", () => {
    for (const loai of ["COURSE", "PACKAGE", "EXAM", "PRODUCT", "COMBO", "ONLINE_COURSE"]) {
      expect(thueChoLoaiDon(loai, goc, "2026-01-01").thueSuat).toBe(8);
      expect(thueChoLoaiDon(loai, goc, "2026-06-15").thueSuat).toBe(8);
      expect(thueChoLoaiDon(loai, goc, "2027-06-15").thueSuat).toBe(10);
      expect(thueChoLoaiDon(loai, goc, "2030-12-31").thueSuat).toBe(10);
    }
  });

  it("[THD-03] hai hằng ranh giới LIỀN KỀ (không hở ngày, không chồng ngày) và cấu hình mặc định hợp lệ", () => {
    expect(NGAY_CUOI_THUE_8).toBe("2026-12-31");
    expect(NGAY_DAU_THUE_10).toBe("2027-01-01");
    expect(new Date(`${NGAY_CUOI_THUE_8}T00:00:00Z`).getTime() + 86_400_000).toBe(new Date(`${NGAY_DAU_THUE_10}T00:00:00Z`).getTime());
    expect(kiemCauHinhHoaDon(goc)).toEqual([]);
  });

  it("[THD-04] PHỦ LIÊN TỤC: mỗi ngày từ 2026-01-01 đến 2028-12-31 đều ra đúng MỘT mức, không ngày nào ném", () => {
    for (let t = Date.UTC(2026, 0, 1); t <= Date.UTC(2028, 11, 31); t += 86_400_000) {
      const ngay = new Date(t).toISOString().slice(0, 10);
      const r = thueChoLoaiDon("COURSE", goc, ngay);
      expect(r.thueSuat, ngay).toBe(ngay <= "2026-12-31" ? 8 : 10);
    }
  });

  it("[THD-05] dòng ĐÍCH DANH hết hạn thì rơi về TAT_CA đúng ngày; còn hạn thì vẫn thắng", () => {
    const c: Pick<CauHinhHoaDon, "thue"> = {
      thue: [
        { loaiDon: "EXAM", thueSuat: 5, kieuGia: KIEU_GIA.CHUA_GOM_THUE, denNgay: "2026-12-31" },
        { loaiDon: "TAT_CA", thueSuat: 8, kieuGia: KIEU_GIA.DA_GOM_THUE, denNgay: "2026-12-31" },
        { loaiDon: "TAT_CA", thueSuat: 10, kieuGia: KIEU_GIA.DA_GOM_THUE, tuNgay: "2027-01-01" },
      ],
    };
    expect(thueChoLoaiDon("EXAM", c, "2026-12-31")).toEqual({ thueSuat: 5, kieuGia: KIEU_GIA.CHUA_GOM_THUE });
    expect(thueChoLoaiDon("EXAM", c, "2027-01-01")).toEqual({ thueSuat: 10, kieuGia: KIEU_GIA.DA_GOM_THUE });
  });

  it("[THD-06] ngày sai hình dạng ⇒ NÉM (không đoán ngày)", () => {
    for (const x of ["", "31/12/2026", "2026-13-01", "2026-02-30", "2026-1-1"]) {
      expect(() => thueChoLoaiDon("COURSE", goc, x), x).toThrow(/Ngày tính thuế không hợp lệ/);
    }
  });

  it("[THD-07] kiemCauHinhHoaDon: hai dòng CÙNG loại chồng ngày ⇒ lỗi; liền kề ⇒ hợp lệ; ngày sai/đảo ngược ⇒ lỗi", () => {
    const sao2 = (): CauHinhHoaDon => JSON.parse(JSON.stringify(goc)) as CauHinhHoaDon;
    const chong = sao2();
    chong.thue[0] = { ...chong.thue[0]!, denNgay: "2027-01-01" }; // chồng đúng 1 ngày với dòng 10%
    expect(kiemCauHinhHoaDon(chong).join(" ")).toContain("hai lần");
    const hoSach = sao2();
    hoSach.thue[0] = { ...hoSach.thue[0]!, denNgay: "2026-12-30" }; // HỞ ngày 31/12 — không phải lỗi cấu hình, nhưng thueChoLoaiDon sẽ ném đúng ngày đó
    expect(kiemCauHinhHoaDon(hoSach)).toEqual([]);
    expect(() => thueChoLoaiDon("COURSE", hoSach, "2026-12-31")).toThrow(/không có dòng thuế/);
    const sai = sao2();
    sai.thue[1] = { ...sai.thue[1]!, tuNgay: "01/01/2027" };
    expect(kiemCauHinhHoaDon(sai).join(" ")).toContain("không phải ngày");
    const dao = sao2();
    dao.thue[0] = { ...dao.thue[0]!, tuNgay: "2026-12-31", denNgay: "2026-01-01" };
    expect(kiemCauHinhHoaDon(dao).join(" ")).toContain("sau denNgay");
  });
});

describe("[PN-03] phapNhanChoDon", () => {
  it("theo cơ sở trước, rồi mặc định chung", () => {
    const c = sao();
    c.macDinhTheoCoSo = [{ maCoSo: "CS2", maPhapNhan: "NEW_VISION" }];
    expect(phapNhanChoDon("CS2", c)?.ma).toBe("NEW_VISION");
    expect(phapNhanChoDon("CS1", c)?.ma).toBe("SATA_ROBO");
    expect(phapNhanChoDon(null, c)?.ma).toBe("SATA_ROBO");
  });

  it("pháp nhân TẮT thì không được chọn, kể cả khi cơ sở trỏ đích danh vào nó", () => {
    const c = sao();
    c.macDinhTheoCoSo = [{ maCoSo: "CS2", maPhapNhan: "NEW_VISION" }];
    c.phapNhan = c.phapNhan.map((p) =>
      p.ma === "NEW_VISION" ? { ...p, bat: false } : p,
    );
    expect(phapNhanChoDon("CS2", c)?.ma).toBe("SATA_ROBO");
  });

  it("không còn pháp nhân nào bật ⇒ null, KHÔNG bịa ra một cái", () => {
    // Màn phải bắt chọn tay. Im lặng in một mã số thuế nào đó lên hoá đơn là sai pháp lý.
    const c = sao();
    c.phapNhan = c.phapNhan.map((p) => ({ ...p, bat: false }));
    expect(phapNhanChoDon("CS1", c)).toBeNull();
  });
});

describe("[PN-04] kiemCauHinhHoaDon — luật nghiệp vụ", () => {
  it("mã số thuế phải 10 hoặc 13 chữ số", () => {
    const c = sao();
    c.phapNhan[0].maSoThue = "04023017";
    expect(kiemCauHinhHoaDon(c).join(" ")).toContain("Mã số thuế");
    c.phapNhan[0].maSoThue = "0402301783-001";
    expect(kiemCauHinhHoaDon(c)).toEqual([]); // 13 số sau khi bỏ gạch
  });

  it("mã pháp nhân trùng nhau", () => {
    const c = sao();
    c.phapNhan[1].ma = c.phapNhan[0].ma;
    expect(kiemCauHinhHoaDon(c).join(" ")).toContain("bị trùng");
  });

  it("cơ sở trỏ tới pháp nhân không tồn tại", () => {
    const c = sao();
    c.macDinhTheoCoSo = [{ maCoSo: "CS9", maPhapNhan: "KHONG_CO" }];
    expect(kiemCauHinhHoaDon(c).join(" ")).toContain("không tồn tại");
  });

  it("thiếu dòng thuế TAT_CA", () => {
    const c = sao();
    c.thue = [];
    expect(kiemCauHinhHoaDon(c).join(" ")).toContain("TAT_CA");
  });

  it("khai thuế hai lần cho cùng một loại đơn", () => {
    const c = sao();
    c.thue.push({ loaiDon: "TAT_CA", thueSuat: 10, kieuGia: KIEU_GIA.DA_GOM_THUE });
    expect(kiemCauHinhHoaDon(c).join(" ")).toContain("hai lần");
  });

  it("tắt hết pháp nhân", () => {
    const c = sao();
    c.phapNhan = c.phapNhan.map((p) => ({ ...p, bat: false }));
    expect(kiemCauHinhHoaDon(c).join(" ")).toContain("đang bật");
  });

  it("KHÔNG chặn thuế suất lạ trong 0–100 — mức thuế là chính sách, không phải hằng", () => {
    const c = sao();
    c.thue[0].thueSuat = 2;
    expect(kiemCauHinhHoaDon(c)).toEqual([]);
    c.thue[0].thueSuat = 101;
    expect(kiemCauHinhHoaDon(c).join(" ")).toContain("0–100%");
  });
});

// ═══ ÁNH XẠ CƠ SỞ → PHÁP NHÂN, CHỐT 15/09/2026 ════════════════════════════════
//
// Chủ dự án: *"cs1 là satarobo còn cs2 là new vision đấy nhé"*.
//
// Ca [PN-03] ở trên tự khai `macDinhTheoCoSo` trong thân test nên nó KIỂM HÀM, không kiểm
// CẤU HÌNH MẶC ĐỊNH. Suốt thời gian ô đó còn rỗng, [PN-03] vẫn xanh — và phiếu
// RCP-CS2-26-0011 của một đơn CS2 in ra pháp nhân Sata Robo với mã số thuế 0402301783.
// Lưới dưới đây canh chính bộ mặc định.
describe("[PN-05] CẤU HÌNH MẶC ĐỊNH phải khai đủ CS1/CS2", () => {
  it("CS1 → Sata Robo (MST 0402301783)", () => {
    const p = phapNhanChoDon("CS1", CAU_HINH_HOA_DON_MAC_DINH);
    expect(p?.ma).toBe("SATA_ROBO");
    expect(p?.maSoThue).toBe("0402301783");
  });

  it("CS2 → Sata Robo (MST 0402301783) — ĐẢO 22/09/2026 theo quyết định BLĐ", () => {
    // Từ 15/09 đến 22/09 ô này là NEW_VISION (MST 0402341070). BLĐ đảo trong phiếu quyết
    // định hồ sơ Bộ Công Thương: giao dịch qua website đứng tên pháp nhân đăng ký hồ sơ.
    const p = phapNhanChoDon("CS2", CAU_HINH_HOA_DON_MAC_DINH);
    expect(p?.ma).toBe("SATA_ROBO");
    expect(p?.maSoThue).toBe("0402301783");
  });

  it("ô ánh xạ KHÔNG được để rỗng — rỗng là im lặng chọn pháp nhân mặc định", () => {
    const ma = CAU_HINH_HOA_DON_MAC_DINH.macDinhTheoCoSo.map((m) => m.maCoSo);
    expect(ma).toContain("CS1");
    expect(ma).toContain("CS2");
  });

  it("⚠️ khớp theo Center.CODE, không phải Center.id", () => {
    // `Order.centerId` giữ id dạng slug ("co-so-hoang-dieu"). Truyền id vào đây thì không
    // khớp dòng nào rồi ÂM THẦM rơi về mặc định — in sai mã số thuế mà không lỗi nào báo.
    //
    // ⚠️ Ca này KHÔNG dùng bộ mặc định được nữa: từ 22/09/2026 cả CS1 lẫn CS2 đều trỏ
    // SATA_ROBO, nên khoá đúng và khoá sai cho ra cùng một kết quả và lưới mất sức bắt.
    // Dựng một cấu hình riêng có hai pháp nhân KHÁC NHAU để phép so còn phân biệt được.
    const cauHinhHaiPhapNhan = {
      ...CAU_HINH_HOA_DON_MAC_DINH,
      macDinhTheoCoSo: [{ maCoSo: "CS2", maPhapNhan: "NEW_VISION" }],
    };
    expect(phapNhanChoDon("CS2", cauHinhHaiPhapNhan)?.ma).toBe("NEW_VISION");
    // Truyền Center.id (slug) → không khớp dòng nào → rơi về mặc định.
    expect(phapNhanChoDon("co-so-hoang-dieu", cauHinhHaiPhapNhan)?.ma).toBe("SATA_ROBO");
  });

  it("cơ sở KHÁC (HO, CS91…) rơi về mặc định — chưa ai khai thì không đoán", () => {
    expect(phapNhanChoDon("HO", CAU_HINH_HOA_DON_MAC_DINH)?.ma).toBe("SATA_ROBO");
    expect(phapNhanChoDon(null, CAU_HINH_HOA_DON_MAC_DINH)?.ma).toBe("SATA_ROBO");
  });
});

describe("[PN-3] pháp nhân thứ ba — STEM ROBOTICS & AI (24/10/2026)", () => {
  const p = CAU_HINH_HOA_DON_MAC_DINH.phapNhan.find((x) => x.ma === "STEM_ROBOTICS_AI");
  it("có đủ dữ liệu bắt buộc, MST hợp lệ, đang bật", () => {
    expect(p).toMatchObject({ maSoThue: "0402341056", bat: true, email: "ketoan.cs1@satarobo.vn" });
    expect(p!.ten).toMatch(/STEM ROBOTICS & AI/);
    expect(kiemCauHinhHoaDon(CAU_HINH_HOA_DON_MAC_DINH)).toEqual([]);
  });
  it("ba pháp nhân, ba MST khác nhau, ba mã khác nhau", () => {
    const ds = CAU_HINH_HOA_DON_MAC_DINH.phapNhan;
    expect(ds.map((x) => x.ma).sort()).toEqual(["NEW_VISION", "SATA_ROBO", "STEM_ROBOTICS_AI"]);
    expect(new Set(ds.map((x) => x.maSoThue)).size).toBe(3);
  });
  it("phần mềm phát hành = VIN HOADON (chủ dự án chốt 03/11/2026) ⇒ không phải MISA ⇒ không hiện nút phát hành qua MISA", () => {
    expect(laPhapNhanMisa(p)).toBe(false);
    expect(p!.phanMem).toBe("VIN HOADON");
  });
  it("thêm pháp nhân KHÔNG đổi ánh xạ phiếu thu: CS1/CS2 vẫn theo quyết định BLĐ 22/09 (SATA_ROBO)", () => {
    expect(phapNhanChoDon("CS1", CAU_HINH_HOA_DON_MAC_DINH)?.ma).toBe("SATA_ROBO");
    expect(phapNhanChoDon("CS2", CAU_HINH_HOA_DON_MAC_DINH)?.ma).toBe("SATA_ROBO");
  });
});

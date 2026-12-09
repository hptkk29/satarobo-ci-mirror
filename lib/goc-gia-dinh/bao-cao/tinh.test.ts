// [GGD-BC] Phép tính báo cáo + phân loại học thử + khối hiển thị trên lead.
import { describe, expect, it } from "vitest";
import { tinhBaoCao, type DongLeadBaoCao } from "./tinh";
import { laTrialLead, thongTinGocGiaDinh } from "./lead";

type Be = DongLeadBaoCao["children"][number];
const be = (p: Partial<Be> = {}): Be => ({ trialStatus: "NONE", trialEnrollments: [], trialHistory: [], ...p });
const dong = (p: Partial<DongLeadBaoCao> = {}): DongLeadBaoCao => ({
  familyGifts: ["disc"],
  familyConsentStage: "TAI_LIEU",
  convertedAt: null,
  status: "MOI",
  children: [],
  ...p,
});

describe("[GGD-BC-01] tinhBaoCao", () => {
  it("mỗi lead đúng MỘT cột mức đồng ý; bốn cột cộng lại bằng số lead được cấp quà", () => {
    const { tong } = tinhBaoCao([
      dong({ familyConsentStage: "TAI_LIEU" }),
      dong({ familyConsentStage: "NHAN_TIN" }),
      dong({ familyConsentStage: "TU_VAN" }),
      dong({ familyConsentStage: "TU_VAN" }),
      dong({ familyConsentStage: null }), // lead đã có từ trước rồi nhận quà
      dong({ familyConsentStage: "GIA_TRI_LA" }),
    ]);
    expect(tong).toMatchObject({ duocCapQua: 6, chiTaiLieu: 1, nhanNoiDung: 1, dongYTuVan: 2, khongGhiBac: 2 });
    expect(tong.chiTaiLieu + tong.nhanNoiDung + tong.dongYTuVan + tong.khongGhiBac).toBe(tong.duocCapQua);
  });

  it("lead nhận hai bộ được đếm ở CẢ HAI bộ, cột tổng đếm MỘT lần", () => {
    const kq = tinhBaoCao([dong({ familyGifts: ["disc", "tu-sach"], familyConsentStage: "TU_VAN", convertedAt: new Date("2026-11-01") })]);
    expect(kq.theoBo.disc).toMatchObject({ duocCapQua: 1, dongYTuVan: 1, daGhiDanh: 1 });
    expect(kq.theoBo["tu-sach"]).toMatchObject({ duocCapQua: 1, dongYTuVan: 1, daGhiDanh: 1 });
    expect(kq.theoBo["suc-khoe"].duocCapQua).toBe(0);
    expect(kq.tong).toMatchObject({ duocCapQua: 1, daGhiDanh: 1 });
  });

  it("dòng không có bộ quà nào (rỗng / NULL / mã lạ) không được đếm", () => {
    expect(tinhBaoCao([dong({ familyGifts: [] }), dong({ familyGifts: null }), dong({ familyGifts: ["bo-la"] })]).tong.duocCapQua).toBe(0);
  });

  it("học thử, ghi danh và hợp của hai thứ không đếm đôi", () => {
    const { tong } = tinhBaoCao([
      dong({ status: "DA_HEN_HOC_THU" }),
      dong({ children: [be({ trialHistory: [{ attendedCount: 2 }] })], convertedAt: new Date("2026-11-02") }),
      dong({ convertedAt: new Date("2026-11-03") }),
      // «Đã đăng ký» mà chưa chuyển đổi thì CHƯA tính là ghi danh.
      dong({ status: "DA_DANG_KY" }),
    ]);
    expect(tong).toMatchObject({ coHocThu: 2, daGhiDanh: 2, coHocThuHoacGhiDanh: 3 });
  });

  it("không có dòng nào ⇒ mọi số 0", () => {
    expect(Object.values(tinhBaoCao([]).tong).every((v) => v === 0)).toBe(true);
  });
});

describe("[GGD-BC-02] laTrialLead — dựa trên dữ liệu học thử đang có", () => {
  it("không dấu vết ⇒ false", () => {
    expect(laTrialLead({ status: "MOI", children: [be()] })).toBe(false);
    expect(laTrialLead({ status: "DANG_TU_VAN", children: [] })).toBe(false);
  });

  it.each(["DA_HEN_HOC_THU", "DANG_HOC_THU", "DA_HOC_THU"])("bậc %s ⇒ true", (status) => {
    expect(laTrialLead({ status, children: [] })).toBe(true);
  });

  it("bé đã xếp / đã học thử ⇒ true; lượt đã rút và lịch sử 0 buổi ⇒ false", () => {
    expect(laTrialLead({ status: "MOI", children: [be({ trialStatus: "SCHEDULED" })] })).toBe(true);
    expect(laTrialLead({ status: "MOI", children: [be({ trialEnrollments: [{ status: "COMPLETED" }] })] })).toBe(true);
    expect(laTrialLead({ status: "MOI", children: [be(), be({ trialHistory: [{ attendedCount: 1 }] })] })).toBe(true);
    expect(laTrialLead({ status: "MOI", children: [be({ trialEnrollments: [{ status: "WITHDRAWN" }], trialHistory: [{ attendedCount: 0 }] })] })).toBe(false);
  });
});

describe("[GGD-BC-03] khối hiển thị trên lead", () => {
  const cot = (familyConsentStage: string | null, familyGifts: string[] = []) => ({ familyConsentStage, familyGifts, familyConsultConsentAt: null });

  it("lead thường (NULL, chưa nhận quà) ⇒ không có khối, kể cả khi có học thử", () => {
    expect(thongTinGocGiaDinh(cot(null), true)).toBeNull();
  });

  it.each([
    ["TAI_LIEU", "Chỉ nhận tài liệu", true],
    ["NHAN_TIN", "Nhận nội dung", true],
    ["TU_VAN", "Đồng ý tư vấn", false],
  ] as const)("%s ⇒ nhãn «%s», cảnh báo không gọi mời học = %s", (ma, nhan, canhBao) => {
    const tt = thongTinGocGiaDinh(cot(ma, ["tu-sach", "disc"]), false)!;
    expect(tt.dongY).toEqual({ ma, nhan });
    expect(tt.canhBaoKhongMoiHoc).toBe(canhBao);
    expect(tt.nguon).toEqual(["disc", "tu-sach"]);
  });

  it("lead thường đã nhận quà ⇒ hiện nguồn, KHÔNG gắn nhãn đồng ý, KHÔNG cảnh báo", () => {
    const tt = thongTinGocGiaDinh(cot(null, ["suc-khoe"]), false)!;
    expect(tt).toMatchObject({ nguon: ["suc-khoe"], dongY: null, canhBaoKhongMoiHoc: false });
  });

  it("giá trị lạ trong cột ⇒ vẫn cảnh báo (đóng)", () => {
    expect(thongTinGocGiaDinh(cot("MOI_THEM"), false)!.canhBaoKhongMoiHoc).toBe(true);
  });

  it("thời điểm đồng ý tư vấn đi ra dạng ISO", () => {
    const tt = thongTinGocGiaDinh({ ...cot("TU_VAN"), familyConsultConsentAt: new Date("2026-11-29T03:00:00.000Z") }, false)!;
    expect(tt.tuVanLuc).toBe("2026-11-29T03:00:00.000Z");
  });
});

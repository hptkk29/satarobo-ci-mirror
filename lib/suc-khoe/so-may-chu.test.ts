/**
 * [SMC-*] Hợp đồng sổ sức khỏe trong tài khoản (thuần).
 *   01 trẻ dưới 18 không bao giờ bị coi là người lớn sớm khi chỉ biết tháng sinh · 02 tên gọi không chứa được số điện thoại / họ tên dài
 *   03 ba câu theo dõi trỏ đúng câu, lựa chọn đúng thứ tự · 04 ghim văn bản đồng ý + ngân hàng câu hỏi theo phiên bản
 *   05 schema không có chỗ cho kết quả, ghi chú, định danh · 06 câu trả lời kiểm theo ngân hàng thật
 */
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { NHOM_CAU, PHIEN_BAN_CAU_BAO_CAO } from "./bao-cao/cau-hoi";
import { laTre } from "./dong-co-goc";
import { KHAO_SAT_CONG } from "./khao-sat-cong";
import { baoCaoHopLe, boCauHopLe, CAU_THEO_DOI, docTraLoi, gonTraLoi, ngaySinhTuThang, nhomTuoiTai, PHIEN_BAN_CAU_HOI, PHIEN_BAN_DONG_Y, tenHopLe, traLoiHopLe, VAN_BAN_DONG_Y, VIEC_KHI_TAM_DUNG, yeuCauSoSchema } from "./so-may-chu";

const bam = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex").slice(0, 16);

describe("[SMC] hợp đồng sổ trong tài khoản", () => {
  it("[SMC-01] tháng sinh ⇒ ngày cuối tháng (kể cả năm nhuận): cả tháng đủ 18 vẫn là trẻ em, sang tháng sau mới là người lớn", () => {
    expect(ngaySinhTuThang("2008-02", "2026-11-08")).toBe("2008-02-29");
    expect(ngaySinhTuThang("2009-02", "2026-11-08")).toBe("2009-02-28");
    expect(ngaySinhTuThang("2008-12", "2026-11-08")).toBe("2008-12-31");
    // Bé sinh ngay trong tháng: không ra ngày tương lai (mất nhóm tuổi ⇒ bị coi là người lớn).
    expect(ngaySinhTuThang("2026-11", "2026-11-08")).toBe("2026-11-08");
    expect(boCauHopLe("2026-11", "2026-11-08")).toEqual(["tre"]);
    const tre = (ngay: string) => laTre(nhomTuoiTai(ngaySinhTuThang("2008-12", ngay), ngay));
    expect(tre("2026-12-01")).toBe(true);
    expect(tre("2026-12-30")).toBe(true);
    expect(tre("2027-01-01")).toBe(false);
    // Trong đúng tháng đủ 18, ngày sinh thật quyết định bộ câu nên máy chủ nhận cả hai; ngoài tháng đó chỉ một.
    expect([...boCauHopLe("2008-12", "2026-12-15")].sort()).toEqual(["lon", "tre"]);
    expect(new Set(boCauHopLe("2008-12", "2026-11-30"))).toEqual(new Set(["tre"]));
    expect(new Set(boCauHopLe("2008-12", "2027-01-01"))).toEqual(new Set(["lon"]));
  });

  it("[SMC-02] tên gọi: nhận tên ở nhà, từ chối số điện thoại, email, tên quá dài, rỗng", () => {
    for (const t of ["Bin", "Bé Na", "Mẹ", "Cu Tí 2"]) expect(tenHopLe(t), t).toBe(true);
    for (const t of ["", "   ", "0900000000", "Bin 0900", "a@b.vn", "<b>", "Nguyễn Thị Hoàng Bảo Anh Thư"]) expect(tenHopLe(t), t).toBe(false);
  });

  it("[SMC-03] ba câu theo dõi là ngủ / vận động / màn hình ở CẢ HAI bộ, chọn một, lựa chọn tăng dần theo lượng", () => {
    const doc = (["tre", "lon"] as const).map((bo) => CAU_THEO_DOI.map((c) => [c.ten, KHAO_SAT_CONG[bo][c.so]![0], KHAO_SAT_CONG[bo][c.so]![3]]));
    expect(doc).toEqual([doc[0], doc[0]]);
    expect(doc[0]).toEqual([["Giấc ngủ", "ngu-nghi", 1], ["Vận động", "van-dong", 1], ["Màn hình", "man-hinh", 1]]);
    // Số đầu tiên trong từng lựa chọn không giảm.
    for (const bo of ["tre", "lon"] as const)
      for (const c of CAU_THEO_DOI) {
        const so = KHAO_SAT_CONG[bo][c.so]![4].map((l) => (/^(Dưới|Không|Hầu như không)/.test(l) ? 0 : Number((/\d+/.exec(l) ?? ["999"])[0])));
        expect(so, `${bo} ${c.ten}`).toEqual([...so].sort((a, b) => a - b));
      }
  });

  it("[SMC-04] đổi một chữ trong văn bản đồng ý hay một câu hỏi ⇒ phải đổi phiên bản", () => {
    expect([PHIEN_BAN_DONG_Y, bam(VAN_BAN_DONG_Y)]).toEqual(["suc-khoe-tai-khoan/2026-12-30", "003a5e646bb3cb3a"]);
    expect([PHIEN_BAN_CAU_HOI, bam(KHAO_SAT_CONG)]).toEqual(["khao-sat-cong/2026-11-08", "ad3b6231280100e7"]);
    expect([PHIEN_BAN_CAU_BAO_CAO, bam(NHOM_CAU)]).toEqual(["cau-bao-cao/2026-12-30", "683bf32b30a7702f"]);
    // Đoạn đầu đúng từng chữ như đặc tả #1638: kể đủ những thứ thật sự được lưu.
    for (const x of ["câu trả lời để làm báo cáo cá nhân", "điều cần tránh khi vận động", "dị ứng", "giới tính dùng để so với bảng chiều cao", "có hay không việc cần hỏi bác sĩ trước"]) expect(VAN_BAN_DONG_Y.doan[0]).toContain(x);
  });

  it("[SMC-05] gửi kèm kết quả, ghi chú, định danh, vòng eo, giới tính, bệnh nền ⇒ bị từ chối", () => {
    const them = { viec: "them-do", nguoiId: "ck1234567890", lanDo: { khoa: "a", ngay: "2026-11-02", cao: 140, nang: 34 } };
    expect(yeuCauSoSchema.safeParse(them).success).toBe(true);
    for (const x of [{ bmi: 17 }, { eo: 60 }, { ghiChu: "x" }, { phanLoai: "x" }]) expect(yeuCauSoSchema.safeParse({ ...them, lanDo: { ...them.lanDo, ...x } }).success, JSON.stringify(x)).toBe(false);
    for (const x of [{ userId: "u" }, { studentId: "s" }, { sdt: "1" }]) expect(yeuCauSoSchema.safeParse({ ...them, ...x }).success, JSON.stringify(x)).toBe(false);
    const nguoi = { viec: "them-nguoi", khoa: "a", ten: "Bin", thangSinh: "2016-06", lanDo: them.lanDo };
    expect(yeuCauSoSchema.safeParse(nguoi).success).toBe(true);
    for (const x of [{ gt: "nu" }, { mt: true }, { benhNen: true }, { ns: "2016-06-01" }, { vt: "Con" }]) expect(yeuCauSoSchema.safeParse({ ...nguoi, ...x }).success, JSON.stringify(x)).toBe(false);
    expect(yeuCauSoSchema.safeParse({ ...nguoi, thangSinh: "2016-06-01" }).success).toBe(false);
    // Đồng ý phải là `true` tường minh, đúng phiên bản.
    expect(yeuCauSoSchema.safeParse({ viec: "bat", dongY: false, phienBan: PHIEN_BAN_DONG_Y, nhap: null }).success).toBe(false);
    expect(yeuCauSoSchema.safeParse({ viec: "bat", dongY: true, phienBan: "cu", nhap: null }).success).toBe(false);
  });

  it("[SMC-07] báo cáo: chỉ mã lựa chọn; kèm kết quả, ghi chú, tên bệnh, thuốc, định danh ⇒ từ chối; cờ tắt chỉ còn xoá", () => {
    const b = { khoa: "a", ngay: "2026-11-02", quyTac: "bao-cao/2026-12-30.2", phienBanCau: PHIEN_BAN_CAU_BAO_CAO, tl: { ngu: ["9"] }, gt: null, canHoiBacSi: null, doId: null };
    const hop = (o: object, ngoai: object = {}) => yeuCauSoSchema.safeParse({ viec: "them-bao-cao", nguoiId: "ck1234567890", baoCao: { ...b, ...o }, ...ngoai }).success;
    expect(hop({})).toBe(true);
    for (const x of [{ ketQua: {} }, { ghiChu: "x" }, { benh: "x" }, { thuoc: "x" }, { ten: "x" }, { gt: "khac" }, { canHoiBacSi: "co" }, { quyTac: "x" }, { phienBanCau: "cu" }, { tl: { ngu: "9" } }]) expect(hop(x), JSON.stringify(x)).toBe(false);
    for (const x of [{ userId: "u" }, { studentId: "s" }]) expect(hop({}, x)).toBe(false);
    expect(VIEC_KHI_TAM_DUNG).toContain("xoa-bao-cao");
    expect(VIEC_KHI_TAM_DUNG).not.toContain("them-bao-cao");
    expect(baoCaoHopLe("2016-06", b, "2026-11-08")).toBe(true);
    expect(baoCaoHopLe("2016-06", { ...b, tl: { vdTuan: ["duoi60"] } }, "2026-11-08")).toBe(false);
    expect(baoCaoHopLe("2016-06", { ...b, ngay: "2026-11-09" }, "2026-11-08")).toBe(false);
    expect(baoCaoHopLe("2026-12", b, "2026-12-08")).toBe(false);
  });

  it("[SMC-06] câu trả lời: chỉ số ngoài ngân hàng, sai kiểu, rỗng ⇒ từ chối; nhãn đọc từ ngân hàng thật; câu bỏ chọn hết được gọn đi", () => {
    expect(traLoiHopLe("tre", { "2": 1, "3": 2 })).toBe(true);
    for (const tl of [{}, { "999": 0 }, { "3": 99 }, { "3": -1 }, { "3": [1] }, { "3": 1.5 }]) expect(traLoiHopLe("tre", tl as never), JSON.stringify(tl)).toBe(false);
    expect(gonTraLoi({ "2": 1, "5": [] })).toEqual({ "2": 1 });
    const [d] = docTraLoi("tre", { "3": 0 }, "Bin");
    expect(d).toEqual({ so: 3, cau: KHAO_SAT_CONG.tre[3]![2].replaceAll("{ten}", "Bin"), traLoi: KHAO_SAT_CONG.tre[3]![4][0] });
  });
});

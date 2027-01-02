// @vitest-environment node
/**
 * [HOCON-THUAN-*] «Học online» của cổng phụ huynh — phần thuần: nhãn hạn, bài «học tiếp», câu chữ khi cổng chặn.
 * Không DB. Mã lỗi → cách trình bày bám đúng `HTTP_THEO_MA_LOI` (nguồn duy nhất của lõi).
 */
import { describe, expect, it } from "vitest";
import type { KhoaCuaHocVien } from "@/lib/elearning-online/hoc-tap";
import { baiKeTiep, baiTruoc, chonBaiTiepTuc, keTiepDieuHuong, nhanKhoaBaiKeTiep, dungChungNhanView, dungKetQuaBai, dungKhoaView, nhanLuot, nhomTheoChuong, laBaiDanhGia, nhanBaiKhongMo, nhanHanKhoa, ngayHienThi, xuLyMaLoi } from "./hoc-online-thuan";

const khoa = (o: Partial<KhoaCuaHocVien> = {}): KhoaCuaHocVien => ({
  courseId: "c1",
  code: "ROBO-01",
  name: "Robot cơ bản",
  slug: "robot-co-ban",
  coverImageKey: "online/cover/khoa-r2-bi-mat.png",
  trangThai: "CON_HAN",
  hetHan: new Date("2026-12-31T10:00:00Z"),
  conLaiNgay: 28,
  tienDo: { tongBaiBatBuoc: 10, daXongBatBuoc: 4, phanTram: 40, duBaiBatBuoc: false, coThiCuoi: false, thiCuoiDat: false, hoanThanh: false },
  choPhepGiaHan: true,
  ...o,
});

describe("[HOCON-THUAN-01] nhãn hạn khoá", () => {
  it("ngày hiển thị theo giờ VN, dạng dd/mm/yyyy", () => {
    expect(ngayHienThi(new Date("2026-12-30T20:00:00Z"))).toBe("31/12/2026"); // 03:00 ngày 31 ở VN
  });
  it("còn hạn", () => {
    expect(nhanHanKhoa(khoa({ trangThai: "CON_HAN" }))).toEqual({ nhan: "Còn hạn đến 31/12/2026", muc: "tot" });
  });
  it("sắp hết hạn: nói số ngày còn lại", () => {
    expect(nhanHanKhoa(khoa({ trangThai: "SAP_HET_HAN", conLaiNgay: 5 }))).toEqual({ nhan: "Còn 5 ngày (đến 31/12/2026)", muc: "sap" });
  });
  it("HẾT HẠN: nhãn nói rõ chỉ xem tiến độ/kết quả — không để tưởng vào học tiếp được", () => {
    const n = nhanHanKhoa(khoa({ trangThai: "HET_HAN", conLaiNgay: 0 }));
    expect(n.muc).toBe("het");
    expect(n.nhan).toContain("Đã hết hạn ngày 31/12/2026");
    expect(n.nhan).toContain("chỉ xem tiến độ và kết quả");
  });
  it("không hạn ⇒ không bịa ngày", () => {
    expect(nhanHanKhoa(khoa({ hetHan: null, conLaiNgay: null }))).toEqual({ nhan: "Không giới hạn thời gian", muc: "vo-han" });
  });
});

describe("[HOCON-THUAN-02] KhoaView — chỉ những gì màn cần", () => {
  it("KHÔNG mang khoá R2 của ảnh bìa (cũng không mang slug)", () => {
    const v = dungKhoaView(khoa());
    expect(JSON.stringify(v)).not.toContain("khoa-r2-bi-mat");
    expect(Object.keys(v)).not.toContain("coverImageKey");
  });
  it("hết hạn ⇒ hetHan=true; khoá chưa phát hành ⇒ tienDo=null (không thanh tiến độ giả)", () => {
    expect(dungKhoaView(khoa({ trangThai: "HET_HAN" })).hetHan).toBe(true);
    expect(dungKhoaView(khoa({ tienDo: null })).tienDo).toBeNull();
    expect(dungKhoaView(khoa()).tienDo).toEqual({ phanTram: 40, daXong: 4, tong: 10, hoanThanh: false });
  });
});

const bai = (stableId: string, trangThai: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED", mo: boolean) => ({
  stableId,
  trangThai,
  mo: mo ? ({ mo: true } as const) : ({ mo: false, lyDo: "BAI_TRUOC_CHUA_XONG" } as const),
});

describe("[HOCON-THUAN-03] bài «Tiếp tục học»", () => {
  it("ưu tiên bài đang học dở mà MỞ ĐƯỢC", () => {
    expect(chonBaiTiepTuc([bai("a", "COMPLETED", true), bai("b", "NOT_STARTED", true), bai("c", "IN_PROGRESS", true)])?.stableId).toBe("c");
  });
  it("không có bài dở ⇒ bài chưa xong đầu tiên mở được", () => {
    expect(chonBaiTiepTuc([bai("a", "COMPLETED", true), bai("b", "NOT_STARTED", false), bai("c", "NOT_STARTED", true)])?.stableId).toBe("c");
  });
  it("KHÔNG chọn bài đang khoá (link chết) — khoá hết hạn ⇒ không có bài nào để tiếp tục", () => {
    expect(chonBaiTiepTuc([bai("a", "IN_PROGRESS", false), bai("b", "NOT_STARTED", false)])).toBeNull();
  });
  it("học xong hết ⇒ null", () => {
    expect(chonBaiTiepTuc([bai("a", "COMPLETED", true)])).toBeNull();
    expect(chonBaiTiepTuc([])).toBeNull();
  });
});

describe("[HOCON-THUAN-04] mã lỗi → cách trình bày (theo HTTP_THEO_MA_LOI)", () => {
  it("404 (kể cả SAI_PHU_HUYNH, BAI_DA_AN) ⇒ không thấy — không phân biệt «không có» với «không phải của bạn»", () => {
    for (const ma of ["SAI_PHU_HUYNH", "BAI_KHONG_TON_TAI", "BAI_DA_AN", "KHOA_CHUA_PHAT_HANH", "LUOT_KHONG_TON_TAI"]) expect(xuLyMaLoi(ma)).toEqual({ loai: "khong-thay" });
  });
  it("hết hạn / chưa mở / khoá xem lại / thu hồi ⇒ màn chặn CÓ lý do (không 404)", () => {
    for (const ma of ["HET_HAN", "BAI_CHUA_MO", "DA_HOAN_THANH_KHONG_XEM_LAI", "DA_THU_HOI", "KHONG_CO_QUYEN"]) {
      const r = xuLyMaLoi(ma);
      expect(r.loai, ma).toBe("chan");
      expect("thongBao" in r && r.thongBao.length).toBeGreaterThan(20);
    }
    expect(xuLyMaLoi("HET_HAN")).toMatchObject({ thongBao: expect.stringContaining("hết hạn") });
  });
  it("cài đặt hỏng (503) và mã lạ ⇒ lỗi hệ thống, ĐÓNG — không bao giờ mở nội dung", () => {
    expect(xuLyMaLoi("CAI_DAT_KHONG_HOP_LE").loai).toBe("loi-he-thong");
    expect(xuLyMaLoi("MA_CHUA_AI_KHAI").loai).toBe("loi-he-thong");
  });
});

describe("[HOCON-THUAN-06] gom chương + bài kế tiếp", () => {
  const dsBai = [
    { stableId: "a", chapterTitle: "C1", mo: { mo: true } as const },
    { stableId: "b", chapterTitle: "C1", mo: { mo: true } as const },
    { stableId: "c", chapterTitle: "C2", mo: { mo: false, lyDo: "CHUONG_TRUOC_CHUA_XONG" } as const },
  ];
  it("gom theo chương, giữ thứ tự", () => {
    expect(nhomTheoChuong(dsBai).map((c) => [c.tieuDe, c.bai.map((b) => b.stableId)])).toEqual([["C1", ["a", "b"]], ["C2", ["c"]]]);
    expect(nhomTheoChuong([])).toEqual([]);
  });
  it("bài kế tiếp chỉ khi MỞ ĐƯỢC; bài cuối / bài lạ ⇒ null", () => {
    expect(baiKeTiep(dsBai, "a")?.stableId).toBe("b");
    expect(baiKeTiep(dsBai, "b")).toBeNull(); // bài sau đang khoá
    expect(baiKeTiep(dsBai, "c")).toBeNull();
    expect(baiKeTiep(dsBai, "khong-co")).toBeNull();
  });
});

describe("[HOCON-NAV-01] điều hướng bài trước / bài sau", () => {
  const ds = [
    { stableId: "a", mo: { mo: true } as const },
    { stableId: "b", mo: { mo: true } as const },
    { stableId: "c", mo: { mo: false, lyDo: "BAI_TRUOC_CHUA_XONG" } as const },
  ];
  it("bài trước: chỉ khi mở được; bài đầu / bài lạ ⇒ null", () => {
    expect(baiTruoc(ds, "b")?.stableId).toBe("a");
    expect(baiTruoc(ds, "a")).toBeNull();
    expect(baiTruoc(ds, "khong-co")).toBeNull();
    expect(baiTruoc([{ stableId: "x", mo: { mo: false, lyDo: "HET_HAN" } as const }, { stableId: "y", mo: { mo: true } as const }], "y")).toBeNull(); // bài trước đang khoá
  });
  it("bài sau KỂ CẢ khi khoá: trả lý do để màn nói rõ; bài cuối / bài lạ ⇒ null", () => {
    expect(keTiepDieuHuong(ds, "a")).toEqual({ bai: ds[1], mo: true });
    expect(keTiepDieuHuong(ds, "b")).toEqual({ bai: ds[2], mo: false, lyDo: "BAI_TRUOC_CHUA_XONG" });
    expect(keTiepDieuHuong(ds, "c")).toBeNull();
    expect(keTiepDieuHuong(ds, "khong-co")).toBeNull();
  });
  it("câu khoá nói theo góc nhìn bài ĐANG XEM", () => {
    expect(nhanKhoaBaiKeTiep("BAI_TRUOC_CHUA_XONG", false)).toBe("Hoàn thành bài này để mở bài tiếp theo");
    expect(nhanKhoaBaiKeTiep("CHUONG_TRUOC_CHUA_XONG", false)).toContain("chương tiếp theo");
    // bài này đã xong mà bài sau vẫn khoá ⇒ đừng bảo «hoàn thành bài này» (đã làm rồi): dùng nhãn chung
    expect(nhanKhoaBaiKeTiep("BAI_TRUOC_CHUA_XONG", true)).toBe(nhanBaiKhongMo("BAI_TRUOC_CHUA_XONG"));
    expect(nhanKhoaBaiKeTiep("HET_HAN", false)).toBe(nhanBaiKhongMo("HET_HAN"));
    expect(nhanKhoaBaiKeTiep("MA_LA", false)).toBe("Bài chưa mở");
  });
});

describe("[HOCON-THUAN-05] nhãn phụ", () => {
  it("lý do bài khoá có câu chữ thật; lý do lạ có nhãn dự phòng", () => {
    expect(nhanBaiKhongMo("BAI_TRUOC_CHUA_XONG")).toContain("bài trước");
    expect(nhanBaiKhongMo("HET_HAN")).toContain("hết hạn");
    expect(nhanBaiKhongMo("LA_HOAC")).toBe("Bài chưa mở");
  });
  it("bài có đề = QUIZ/ASSIGNMENT/FINAL_EXAM", () => {
    expect(["QUIZ", "ASSIGNMENT", "FINAL_EXAM"].every(laBaiDanhGia)).toBe(true);
    expect(laBaiDanhGia("READ") || laBaiDanhGia("VIDEO")).toBe(false);
  });
});

// ───────── W8-3 ─────────

const BAI = { stableId: "q1", title: "Quiz 1", chapterTitle: "Chương 1", kind: "QUIZ" };
const luot = (o: Record<string, unknown> = {}) => ({
  soLuot: 1,
  trangThai: "GRADED",
  nopLuc: new Date("2026-12-01T10:00:00Z"),
  ketQua: { scorePercent: 80, passed: true, daChamXong: true },
  ...o,
});

describe("[HOCON-THUAN-07] kết quả các lượt (D23)", () => {
  it("bài khoá xem lại (`chiDiem`: lõi KHÔNG trả chiTiết) ⇒ chỉ điểm + đạt, KHÔNG dòng đúng/sai", () => {
    const v = dungKetQuaBai(BAI, { ok: true, luot: [luot()] });
    expect(v.trangThai).toBe("co-luot");
    expect(v.luot[0]).toEqual({ soLuot: 1, nhan: "Đã chấm", nopLuc: "01/12/2026", diem: 80, dat: true, dungSai: null });
  });
  it("lõi cho xem đúng/sai ⇒ đếm đúng trên chính chiTiết lõi trả (không suy thêm)", () => {
    const v = dungKetQuaBai(BAI, { ok: true, luot: [luot({ ketQua: { scorePercent: 67, passed: false, daChamXong: true, chiTiet: [{ dung: true }, { dung: true }, { dung: false }, { dung: null }] } })] });
    expect(v.luot[0]).toMatchObject({ diem: 67, dat: false, dungSai: { dung: 2, tong: 4 } });
  });
  it("chờ giáo viên chấm ⇒ KHÔNG hiện điểm tạm; hết giờ / gián đoạn ⇒ nhãn «không tính điểm», không điểm", () => {
    const cho = dungKetQuaBai(BAI, { ok: true, luot: [luot({ trangThai: "SUBMITTED", ketQua: { scorePercent: 40, passed: null, daChamXong: false } })] });
    expect(cho.luot[0]).toMatchObject({ nhan: "Chờ giáo viên chấm", diem: null, dat: null });
    const het = dungKetQuaBai(BAI, { ok: true, luot: [luot({ trangThai: "EXPIRED", ketQua: null }), luot({ soLuot: 2, trangThai: "INTERRUPTED", ketQua: null })] });
    expect(het.luot.map((l) => [l.nhan, l.diem])).toEqual([["Hết giờ — không tính điểm", null], ["Bị gián đoạn — không tính điểm", null]]);
    expect(nhanLuot("GRADED", null)).toBe("Đã chấm");
  });
  it("chưa có lượt / bài chưa mở / lõi báo 404 ⇒ «chưa làm» (không lỗi)", () => {
    for (const r of [{ ok: true as const, luot: [] }, { ok: false as const, ma: "BAI_CHUA_MO" }, { ok: false as const, ma: "BAI_KHONG_TON_TAI" }, { ok: false as const, ma: "SAI_PHU_HUYNH" }]) {
      expect(dungKetQuaBai(BAI, r)).toMatchObject({ trangThai: "chua-lam", luot: [] });
    }
  });
  it("cổng từ chối / lỗi hệ thống ⇒ «không xem được» kèm lý do; mã lạ ⇒ lỗi hệ thống (đóng)", () => {
    expect(dungKetQuaBai(BAI, { ok: false, ma: "DA_THU_HOI" })).toMatchObject({ trangThai: "khong-xem-duoc", thongBao: expect.stringContaining("thu hồi") });
    expect(dungKetQuaBai(BAI, { ok: false, ma: "LOI_HE_THONG" })).toMatchObject({ trangThai: "khong-xem-duoc", thongBao: expect.stringContaining("sự cố") });
  });
});

describe("[HOCON-THUAN-08] chứng nhận", () => {
  const cn = (o: Record<string, unknown> = {}) => ({ code: "SRONAB12CD34", maHienThi: "SR-ON-AB12CD34", status: "ISSUED", courseName: "Robot cơ bản", courseCode: "ROBO-01", finalScore: 90, issuedAt: new Date("2026-12-02T10:00:00Z"), ...o });
  it("còn hiệu lực ⇒ có đường tải PDF theo MÃ (không studentId)", () => {
    const v = dungChungNhanView(cn());
    expect(v).toMatchObject({ thuHoi: false, duongTai: "/api/elearning/online/chung-nhan/SRONAB12CD34/pdf", capLuc: "02/12/2026", diem: 90 });
    expect(v.duongTai).not.toMatch(/studentId/);
  });
  it("đã THU HỒI ⇒ không có đường tải", () => {
    expect(dungChungNhanView(cn({ status: "REVOKED" }))).toMatchObject({ thuHoi: true, duongTai: null });
  });
  it("mã có ký tự lạ được mã hoá trong URL", () => {
    expect(dungChungNhanView(cn({ code: "A/B?C" })).duongTai).toBe("/api/elearning/online/chung-nhan/A%2FB%3FC/pdf");
  });
});

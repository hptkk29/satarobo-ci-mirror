// [GD-CRM-T] Phần THUẦN của đồng bộ hồ sơ gia đình → CRM (FA W6b). Không DB.
import { describe, expect, it } from "vitest";
import {
  COT_LEAD_DUOC_GHI,
  MUC_GHI_CON,
  MUC_GHI_NGUOI_LON,
  TRAN_UNG_VIEN,
  chiGiuCotChoPhep,
  chonLead,
  dauVaoDongBoSchema,
  duocGhiVaoCrm,
  keHoachChoCon,
  mauThuanNamSinh,
  oPhTuDauVao,
  sdtDaXacMinh,
  taiKhoanDuDieuKien,
  tuoiTuNamSinh,
  type ConTrenLead,
  type TaiKhoanDoc,
  type UngVienLead,
} from "./dong-bo-crm-thuan";

const T = (s: string) => new Date(s);
const lead = (id: string, o: Partial<UngVienLead> = {}): UngVienLead => ({
  id,
  status: "MOI",
  createdAt: T("2026-11-01T00:00:00Z"),
  familyConsentStage: "TU_VAN",
  thuocTaiKhoanKhac: false,
  ...o,
});
const tk = (o: Partial<TaiKhoanDoc> = {}): TaiKhoanDoc => ({
  role: "PARENT",
  isActive: true,
  deletedAt: null,
  accountStatus: "ACTIVE",
  mustChangePassword: false,
  phone: "84901234567",
  phoneVerifiedAt: T("2026-12-01T00:00:00Z"),
  ...o,
});
const conLead = (o: Partial<ConTrenLead> = {}): ConTrenLead => ({
  id: "c1",
  fullName: "Nguyễn Bảo Châu",
  ageYears: null,
  gradeLevel: null,
  createdAt: T("2026-11-01T00:00:00Z"),
  daNoiHocVien: false,
  ...o,
});

describe("[GD-CRM-T1] hằng điều khiển", () => {
  it("mặc định CHẶT: chỉ bậc TU_VAN được ghi vào CRM — cả người lớn lẫn con", () => {
    expect([...MUC_GHI_NGUOI_LON]).toEqual(["TU_VAN"]);
    expect([...MUC_GHI_CON]).toEqual(["TU_VAN"]);
  });
  it("hai nhóm TÁCH RỜI: mở bậc cho người lớn không mở cho con", () => {
    const moNguoiLon = [...MUC_GHI_NGUOI_LON, "TAI_LIEU"];
    expect(duocGhiVaoCrm("TAI_LIEU", null, moNguoiLon)).toBe(true);
    expect(duocGhiVaoCrm("TAI_LIEU", null, MUC_GHI_CON)).toBe(false);
  });
  it("danh sách cột Lead được ghi KHÔNG chứa cột đồng ý/phân công/nguồn", () => {
    expect([...COT_LEAD_DUOC_GHI].sort()).toEqual(["addressLine", "city", "parentName", "ward"]);
  });
});

describe("[GD-CRM-T2] cổng tài khoản", () => {
  it("PARENT đang hoạt động, đã đổi mật khẩu ⇒ đủ điều kiện", () => {
    expect(taiKhoanDuDieuKien(tk())).toBe(true);
  });
  it.each([
    ["null", null],
    ["vai khác", tk({ role: "TEACHER" })],
    ["bị khoá", tk({ isActive: false })],
    ["đã xoá", tk({ deletedAt: T("2026-12-01T00:00:00Z") })],
    ["chưa kích hoạt", tk({ accountStatus: "PENDING_ACTIVATION" })],
    ["chưa đổi mật khẩu", tk({ mustChangePassword: true })],
  ])("%s ⇒ không đủ điều kiện", (_t, u) => {
    expect(taiKhoanDuDieuKien(u)).toBe(false);
  });
  it("SĐT chỉ tính xác minh khi có CẢ số lẫn phoneVerifiedAt", () => {
    expect(sdtDaXacMinh(tk())).toBe(true);
    expect(sdtDaXacMinh(tk({ phoneVerifiedAt: null }))).toBe(false);
    expect(sdtDaXacMinh(tk({ phone: null }))).toBe(false);
  });
});

describe("[GD-CRM-T3] chọn lead — hợp nhất an toàn", () => {
  it("không ứng viên ⇒ KHONG_CO_HO_SO (không bao giờ tạo lead)", () => {
    expect(chonLead([])).toEqual({ kieu: "KHONG_CO_HO_SO" });
  });
  it("đúng một lead mở ⇒ chọn", () => {
    expect(chonLead([lead("A")])).toEqual({ kieu: "CHON", lead: lead("A") });
  });
  it("một lead mở + một lead đã mất ⇒ chọn lead mở", () => {
    const r = chonLead([lead("A", { status: "DA_MAT" }), lead("B")]);
    expect(r.kieu === "CHON" && r.lead.id).toBe("B");
  });
  it("chỉ có lead đã mất ⇒ KHONG_CO_HO_SO", () => {
    expect(chonLead([lead("A", { status: "DA_MAT" })])).toEqual({ kieu: "KHONG_CO_HO_SO" });
  });
  it("hai lead mở ⇒ XUNG_DOT (không chọn lead nào)", () => {
    const r = chonLead([lead("A", { createdAt: T("2026-10-01T00:00:00Z") }), lead("B", { createdAt: T("2026-11-20T00:00:00Z") })]);
    expect(r).toEqual({ kieu: "XUNG_DOT" });
  });
  it("lead nối học viên của TÀI KHOẢN KHÁC ⇒ XUNG_DOT dù chỉ một lead", () => {
    expect(chonLead([lead("A", { thuocTaiKhoanKhac: true })]).kieu).toBe("XUNG_DOT");
  });
  it(`quá ${TRAN_UNG_VIEN} ứng viên ⇒ XUNG_DOT`, () => {
    const nhieu = Array.from({ length: TRAN_UNG_VIEN + 1 }, (_, i) => lead(`L${i}`, { status: i === 0 ? "MOI" : "DA_MAT" }));
    expect(chonLead(nhieu).kieu).toBe("XUNG_DOT");
  });
});

describe("[GD-CRM-T4] mục đích / đồng ý", () => {
  it("TU_VAN ⇒ được", () => expect(duocGhiVaoCrm("TU_VAN", null, MUC_GHI_CON)).toBe(true));
  it("TAI_LIEU / NHAN_TIN ⇒ KHÔNG", () => {
    expect(duocGhiVaoCrm("TAI_LIEU", null, MUC_GHI_CON)).toBe(false);
    expect(duocGhiVaoCrm("NHAN_TIN", null, MUC_GHI_CON)).toBe(false);
  });
  it("bậc NULL: chỉ khi bậc-theo-số không giữ mức chưa đồng ý; thiếu kết quả ⇒ KHÔNG (NULL không phải bằng chứng)", () => {
    expect(duocGhiVaoCrm(null, "KHONG", MUC_GHI_CON)).toBe(true);
    expect(duocGhiVaoCrm(null, "NANG", MUC_GHI_CON)).toBe(true);
    expect(duocGhiVaoCrm(null, "GIU", MUC_GHI_CON)).toBe(false);
    expect(duocGhiVaoCrm(null, null, MUC_GHI_CON)).toBe(false);
  });
  it("bậc lạ ⇒ KHÔNG (fail-closed)", () => expect(duocGhiVaoCrm("BAT_KY", null, MUC_GHI_CON)).toBe(false));
});

describe("[GD-CRM-T5] danh sách trắng cột + ô người lớn", () => {
  it("cột đồng ý/phân công/nguồn bị loại, cột cho phép được giữ", () => {
    const { giu, loai } = chiGiuCotChoPhep({
      parentName: "A",
      city: "X",
      familyConsentStage: "TU_VAN",
      consentMarketing: true,
      assignedToId: "u1",
      status: "DA_MAT",
      phone: "84900000000",
    });
    expect(Object.keys(giu).sort()).toEqual(["city", "parentName"]);
    expect(loai.sort()).toEqual(["assignedToId", "consentMarketing", "familyConsentStage", "phone", "status"]);
  });
  it("ô trắng không sinh khoá (không xoá hồ sơ)", () => {
    expect(oPhTuDauVao({ hoTen: "  ", diaChi: { soNha: "", phuong: null, thanhPho: " " } })).toEqual({});
    expect(oPhTuDauVao(null)).toEqual({});
    expect(oPhTuDauVao({ hoTen: " Lê An ", diaChi: { soNha: "12 Nguyễn Huệ", phuong: "Hải Châu", thanhPho: "Đà Nẵng" } })).toEqual({
      parentName: "Lê An",
      address: "12 Nguyễn Huệ",
      ward: "Hải Châu",
      city: "Đà Nẵng",
    });
  });
});

describe("[GD-CRM-T6] đầu vào Zod .strict()", () => {
  const ok = { userId: "u1", nguoiLon: { hoTen: "An" }, con: [{ khoa: "k1", hoTen: "Bé", namSinh: 2018, lop: "2" }] };
  it("đầu vào hợp lệ", () => expect(dauVaoDongBoSchema.safeParse(ok).success).toBe(true));
  it.each([
    ["điểm DISC ở gốc", { ...ok, diemDisc: { D: 3 } }],
    ["kết quả sức khỏe ở gốc", { ...ok, ketQuaSucKhoe: { bmi: 20 } }],
    ["email ở người lớn", { ...ok, nguoiLon: { hoTen: "An", email: "a@b.vn" } }],
    ["SĐT ở người lớn", { ...ok, nguoiLon: { hoTen: "An", soDienThoai: "0901234567" } }],
    ["giới tính của con", { ...ok, con: [{ khoa: "k1", hoTen: "Bé", gioiTinh: "Nam" }] }],
    ["câu trả lời của con", { ...ok, con: [{ khoa: "k1", hoTen: "Bé", cauTraLoi: [1, 2] }] }],
    ["studentId", { ...ok, con: [{ khoa: "k1", hoTen: "Bé", studentId: "s1" }] }],
    ["leadId", { ...ok, leadId: "L1" }],
    ["lớp ngoài danh mục", { ...ok, con: [{ khoa: "k1", hoTen: "Bé", lop: "13" }] }],
    ["quá 6 con", { ...ok, con: Array.from({ length: 7 }, (_, i) => ({ khoa: `k${i}`, hoTen: `Bé ${i}` })) }],
  ])("%s ⇒ bị từ chối", (_t, v) => {
    expect(dauVaoDongBoSchema.safeParse(v).success).toBe(false);
  });
});

describe("[GD-CRM-T7] khớp con trong lead", () => {
  const namNay = 2026;
  const base = { tenHocVienCuaTaiKhoan: new Set<string>(), namNay };
  const be = { khoa: "k1", hoTen: "Nguyễn Bảo Châu", namSinh: 2018, lop: "2" as const };

  it("chưa có ⇒ TẠO, tuổi = năm nay − năm sinh, lớp theo nhãn phiếu, không bịa ngày sinh", () => {
    const r = keHoachChoCon({ ...base, con: be, conTrenLead: [] });
    expect(r).toMatchObject({ kieu: "TAO", fullName: "Nguyễn Bảo Châu", ageYears: 8, gradeLevel: "Lớp 2" });
    expect(r).not.toHaveProperty("dob");
  });
  it("mầm non ⇒ nhãn «Mầm non»", () => {
    expect(keHoachChoCon({ ...base, con: { ...be, lop: "mam-non" }, conTrenLead: [] })).toMatchObject({ gradeLevel: "Mầm non" });
  });
  it("khoá = chuanTen: khác hoa/thường/dấu vẫn là MỘT con ⇒ không tạo thêm", () => {
    const r = keHoachChoCon({ ...base, con: { ...be, hoTen: "nguyen bao chau" }, conTrenLead: [conLead({ ageYears: 8, gradeLevel: "Lớp 2" })] });
    expect(r).toEqual({ kieu: "KHONG_DOI" });
  });
  it("cùng con, ô còn trống ⇒ CHỈ điền ô trống, không đổi tên", () => {
    const r = keHoachChoCon({ ...base, con: { ...be, hoTen: "NGUYEN BAO CHAU" }, conTrenLead: [conLead()] });
    expect(r).toEqual({ kieu: "DIEN_TRONG", id: "c1", ageYears: 8, gradeLevel: "Lớp 2" });
    expect(r).not.toHaveProperty("fullName");
  });
  it("ô đã có giá trị khác ⇒ KHÔNG ghi đè (CHẶT)", () => {
    const r = keHoachChoCon({ ...base, con: be, conTrenLead: [conLead({ ageYears: 8, gradeLevel: "Lớp 5" })] });
    expect(r).toEqual({ kieu: "KHONG_DOI" });
  });
  it("tên khác nhau ⇒ hai con khác nhau (không gộp theo tập con của tên)", () => {
    const r = keHoachChoCon({ ...base, con: { ...be, hoTen: "Nguyễn An Bống" }, conTrenLead: [conLead({ fullName: "Bống" })] });
    expect(r.kieu).toBe("TAO");
  });
  it("anh chị em khác tên ⇒ tạo riêng", () => {
    expect(keHoachChoCon({ ...base, con: { ...be, hoTen: "Nguyễn Bảo Minh" }, conTrenLead: [conLead()] }).kieu).toBe("TAO");
  });
  it("cùng tên nhưng năm sinh MÂU THUẪN ⇒ XUNG_DOT (không tạo, không gộp)", () => {
    const r = keHoachChoCon({ ...base, con: { ...be, namSinh: 2012 }, conTrenLead: [conLead({ ageYears: 8 })] });
    expect(r).toEqual({ kieu: "XUNG_DOT" });
  });
  it("năm sau cùng đầu vào KHÔNG sinh XUNG_DOT giả (tuổi neo ở năm tạo dòng)", () => {
    const c = conLead({ ageYears: 8, gradeLevel: "Lớp 2", createdAt: T("2026-11-01T00:00:00Z") });
    expect(mauThuanNamSinh(c, 2018)).toBe(false);
    expect(keHoachChoCon({ con: be, conTrenLead: [c], tenHocVienCuaTaiKhoan: new Set(), namNay: 2027 })).toEqual({ kieu: "KHONG_DOI" });
  });
  it("dung sai ±1 năm khi tuổi do Sale gõ tay", () => {
    expect(mauThuanNamSinh({ ageYears: 7, createdAt: T("2026-11-01T00:00:00Z") }, 2018)).toBe(false);
    expect(mauThuanNamSinh({ ageYears: 5, createdAt: T("2026-11-01T00:00:00Z") }, 2018)).toBe(true);
  });
  it("nhiều dòng cùng tên đã có ⇒ XUNG_DOT (không đoán)", () => {
    expect(keHoachChoCon({ ...base, con: be, conTrenLead: [conLead({ id: "c1" }), conLead({ id: "c2" })] })).toEqual({ kieu: "XUNG_DOT" });
  });
  it("con đã nối học viên (học viên là chủ) ⇒ KHONG_DOI", () => {
    expect(keHoachChoCon({ ...base, con: be, conTrenLead: [conLead({ daNoiHocVien: true })] })).toEqual({ kieu: "KHONG_DOI" });
  });
  it("trùng tên học viên chính thức của tài khoản ⇒ KHONG_DOI (không tạo bản «tiềm năng»)", () => {
    expect(keHoachChoCon({ con: be, conTrenLead: [], tenHocVienCuaTaiKhoan: new Set(["nguyen bao chau"]), namNay })).toEqual({ kieu: "KHONG_DOI" });
  });
  it("năm sinh ngoài khoảng ⇒ không suy tuổi", () => {
    expect(tuoiTuNamSinh(2030, 2026)).toBeNull();
    expect(tuoiTuNamSinh(1900, 2026)).toBeNull();
    expect(tuoiTuNamSinh(null, 2026)).toBeNull();
  });
});

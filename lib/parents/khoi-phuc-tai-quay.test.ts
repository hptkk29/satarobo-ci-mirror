import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { DIEU_KIEN_XAC_MINH, PHUONG_THUC_XAC_MINH, lyDoKhongCapMaKhoiPhuc, loiKhaiXacMinh, nhanKenhMa, type TaiKhoanXet } from "./khoi-phuc-tai-quay";

const PH: TaiKhoanXet = {
  accountStatus: "ACTIVE",
  isActive: true,
  deletedAt: null,
  role: "PARENT",
  roles: ["PARENT"],
  coHoSoNhanSu: false,
  coVaiToChucKhac: false,
  phone: "84900000000",
  faSdtChuaXacMinh: false,
};

describe("[KPQ-01] tài khoản nào được cấp mã khôi phục tại quầy", () => {
  it("phụ huynh thuần đang hoạt động ⇒ được", () => {
    expect(lyDoKhongCapMaKhoiPhuc(PH)).toBeNull();
    // roles rỗng (dữ liệu cũ chỉ có vai chính) vẫn là phụ huynh thuần
    expect(lyDoKhongCapMaKhoiPhuc({ ...PH, roles: [] })).toBeNull();
  });
  it("chưa kích hoạt ⇒ chỉ về đường mã kích hoạt", () => {
    expect(lyDoKhongCapMaKhoiPhuc({ ...PH, accountStatus: "PENDING_ACTIVATION" })).toBe("CHUA_KICH_HOAT");
  });
  it("khoá / xoá / trạng thái lạ ⇒ không", () => {
    expect(lyDoKhongCapMaKhoiPhuc({ ...PH, isActive: false })).toBe("KHONG_HOAT_DONG");
    expect(lyDoKhongCapMaKhoiPhuc({ ...PH, deletedAt: new Date() })).toBe("KHONG_HOAT_DONG");
    expect(lyDoKhongCapMaKhoiPhuc({ ...PH, accountStatus: "SUSPENDED" })).toBe("KHONG_HOAT_DONG");
  });
  it("[KPQ-01b] có BẤT KỲ dấu nhân viên ⇒ không (chống chiếm tài khoản nhân viên)", () => {
    expect(lyDoKhongCapMaKhoiPhuc({ ...PH, role: "SALES_CSM" })).toBe("KHONG_PHAI_PHU_HUYNH");
    expect(lyDoKhongCapMaKhoiPhuc({ ...PH, roles: ["PARENT", "TEACHER"] })).toBe("KHONG_PHAI_PHU_HUYNH");
    expect(lyDoKhongCapMaKhoiPhuc({ ...PH, coHoSoNhanSu: true })).toBe("KHONG_PHAI_PHU_HUYNH");
    expect(lyDoKhongCapMaKhoiPhuc({ ...PH, coVaiToChucKhac: true })).toBe("KHONG_PHAI_PHU_HUYNH");
  });
  it("không có SĐT ⇒ không", () => {
    expect(lyDoKhongCapMaKhoiPhuc({ ...PH, phone: null })).toBe("KHONG_CO_SDT");
  });
  it("[KPQ-01c] tài khoản gia đình SĐT chưa xác minh ⇒ không (mã quầy không thành đường tiếp quản)", () => {
    expect(lyDoKhongCapMaKhoiPhuc({ ...PH, faSdtChuaXacMinh: true })).toBe("FA_SDT_CHUA_XAC_MINH");
  });
});

describe("[KPQ-02] phần nhân viên khai", () => {
  it("bắt buộc chọn cách xác minh trong danh sách", () => {
    const ok = { daXacNhanDieuKien: true };
    expect(loiKhaiXacMinh({ ...ok, phuongThuc: undefined, lyDo: "phụ huynh đến quầy CS1" })).toMatch(/cách đã xác minh/);
    expect(loiKhaiXacMinh({ ...ok, phuongThuc: "SDT_KHACH_GOI_DEN", lyDo: "phụ huynh đến quầy CS1" })).toMatch(/cách đã xác minh/);
    expect(loiKhaiXacMinh({ ...ok, phuongThuc: "toString", lyDo: "phụ huynh đến quầy CS1" })).toMatch(/cách đã xác minh/);
  });
  it("lý do ≥ 10 ký tự sau khi bỏ khoảng trắng", () => {
    expect(loiKhaiXacMinh({ daXacNhanDieuKien: true, phuongThuc: "GIAY_TO_TAI_QUAY", lyDo: "   ngắn   " })).toMatch(/lý do/);
    expect(loiKhaiXacMinh({ daXacNhanDieuKien: true, phuongThuc: "GOI_LAI_SDT_DANG_KY", lyDo: "Zalo lỗi, gọi lại số đăng ký" })).toBeNull();
  });
  it("[KPQ-02c] chính sách Owner 17/12: phải XÁC NHẬN điều kiện của phương thức — thiếu, false, chuỗi «true» đều bị từ chối", () => {
    for (const x of [undefined, false, "true", 1]) {
      expect(loiKhaiXacMinh({ daXacNhanDieuKien: x, phuongThuc: "GOI_LAI_SDT_DANG_KY", lyDo: "Zalo lỗi, gọi lại số đăng ký" })).toMatch(/điều kiện/);
    }
  });
  it("[KPQ-02d] đúng HAI phương thức Owner duyệt, mỗi cái có điều kiện; B nói rõ gọi số ĐÃ LƯU + đối chiếu nguồn độc lập + nghi chiếm SIM ⇒ không cấp", () => {
    expect(Object.keys(PHUONG_THUC_XAC_MINH).sort()).toEqual(["GIAY_TO_TAI_QUAY", "GOI_LAI_SDT_DANG_KY"]);
    const b = DIEU_KIEN_XAC_MINH.GOI_LAI_SDT_DANG_KY.join(" ");
    expect(b).toMatch(/số đã lưu trong hệ thống/);
    expect(b).toMatch(/hồ sơ\/đơn hàng/);
    expect(b).toMatch(/chiếm SIM/);
    expect(DIEU_KIEN_XAC_MINH.GIAY_TO_TAI_QUAY.join(" ")).toMatch(/không lưu ảnh giấy tờ/);
  });
});

describe("[KPQ-03] nhãn nhật ký theo KÊNH thật của mã", () => {
  it("mã tại quầy không bị ghi là OTP Zalo", () => {
    expect(nhanKenhMa("OFFLINE", true)).toBe("mã nhân viên cấp tại quầy");
    expect(nhanKenhMa("ZALO", true)).toBe("OTP Zalo (SĐT)");
    expect(nhanKenhMa("EMAIL", true)).toBe("OTP email dự phòng");
    expect(nhanKenhMa("EMAIL", false)).toBe("OTP email");
  });
});

// LƯỚI GHIM MÃ NGUỒN: action admin có quá nhiều phụ thuộc để dựng mock; luật cần khoá là THỨ TỰ cổng + tham số ghi. Bỏ chú thích trước khi soi.
const khongChuThich = (x: string) => x.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
function thanHam(tep: string, ten: string): string {
  const src = khongChuThich(readFileSync(resolve(process.cwd(), tep), "utf8"));
  const i = src.indexOf(`export async function ${ten}(`);
  expect(i, ten).toBeGreaterThan(-1);
  const j = src.indexOf("\nexport async function ", i + 1);
  return src.slice(i, j === -1 ? undefined : j);
}

describe("[KPQ-GHIM] issueCounterPasswordResetCode — cổng trước phép ghi", () => {
  const f = thanHam("app/(admin)/admin/students/_actions.ts", "issueCounterPasswordResetCode");
  const vt = (s: string) => {
    const i = f.indexOf(s);
    expect(i, s).toBeGreaterThan(-1);
    return i;
  };

  it("[KPQ-GHIM-01] auth → cờ → quyền riêng → khai xác minh → cách ly cơ sở → điều kiện tài khoản → MỚI cấp mã", () => {
    const thuTu = [
      vt("await auth()"),
      vt("isParentCounterResetEnabled()"),
      vt('checkPermission("students:parent-reset-code")'),
      vt("loiKhaiXacMinh("),
      vt("studentInScope("),
      vt("scopedDb(actor)"),
      vt("lyDoKhongCapMaKhoiPhuc("),
      vt("issueOfflineOtp("),
      vt("writeAudit("),
    ];
    expect([...thuTu].sort((a, b) => a - b)).toEqual(thuTu);
  });

  it("[KPQ-GHIM-02] cấp mã luôn huỷ mã cũ (huyMaCu: true), mục đích RESET, gắn userId", () => {
    expect(f).toMatch(/issueOfflineOtp\(\{[^}]*purpose: "RESET"[^}]*userId: parent\.id[^}]*huyMaCu: true/);
  });

  it("[KPQ-GHIM-03] AuditLog cấp mã KHÔNG chứa mã / SĐT; có cách xác minh + lý do", () => {
    const audit = f.slice(vt("writeAudit("), vt("logUserAudit("));
    expect(audit).toContain('action: "COUNTER_RESET_CODE_ISSUED"');
    expect(audit).toContain("phuongThucXacMinh");
    expect(audit).toMatch(/Lý do: \$\{reason\}/);
    expect(audit).not.toMatch(/res\.code|\bphone\b/);
  });

  it("[KPQ-GHIM-04] không ghi DB trực tiếp trong action (chỉ qua issueOfflineOtp / audit)", () => {
    expect(f).not.toMatch(/\.(update|updateMany|create|upsert|delete)\(/);
  });
});

describe("[KPQ-GHIM] nhãn nhật ký theo KÊNH THẬT của mã (P1 UAT 16/12: kích hoạt bằng mã quầy bị ghi «OTP Zalo»)", () => {
  it("[KPQ-GHIM-05] activateAccount + resetPassword lấy nhãn từ nhanKenhMa(kenhCuaMa(otpId)), không viết cứng «Zalo»", () => {
    const kh = thanHam("app/(auth)/kich-hoat/_actions.ts", "activateAccount");
    expect(kh).toMatch(/nhanKenhMa\(await kenhCuaMa\(v\.otpId\)/);
    expect(kh).not.toMatch(/reason: `[^`]*OTP \$\{viaPhone \? "Zalo/);
    const qm = thanHam("app/(auth)/quen-mat-khau/_actions.ts", "resetPassword");
    expect(qm).toContain("kenhCuaMa(v.otpId)");
    expect(qm).toMatch(/reason: `Đặt lại mật khẩu qua \$\{nhanKenhMa\(kenh/);
  });
});

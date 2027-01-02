import { describe, expect, it } from "vitest";
import {
  CAP_BAC,
  CHUC_DANH,
  DANH_SACH_CHUC_DANH,
  PHONG_BAN_CHUAN,
  capBacChoPhep,
  capBacTuChucDanh,
  chucDanhChoPhep,
} from "./chuc-danh";

describe("chuc-danh chuẩn", () => {
  it("[CDN-01] giáo viên: loại hợp đồng lọc Parttime/Fulltime, chưa chọn thì cho cả hai", () => {
    expect(chucDanhChoPhep("DAO_TAO", "NHAN_VIEN", "PARTTIME")).toEqual(["Giáo viên Parttime"]);
    expect(chucDanhChoPhep("DAO_TAO", "NHAN_VIEN", "FULLTIME")).toEqual(["Giáo viên Fulltime"]);
    expect(chucDanhChoPhep("DAO_TAO", "NHAN_VIEN", null)).toEqual(["Giáo viên Parttime", "Giáo viên Fulltime"]);
  });

  it("[CDN-02] Ban Giám đốc chỉ cấp Lãnh đạo: Tổng Giám đốc hoặc Quản lý cơ sở", () => {
    expect(capBacChoPhep("BAN_GIAM_DOC")).toEqual(["LANH_DAO"]);
    expect(chucDanhChoPhep("BAN_GIAM_DOC", "LANH_DAO", "FULLTIME")).toEqual(["Tổng Giám đốc", "Quản lý cơ sở"]);
    expect(chucDanhChoPhep("BAN_GIAM_DOC", "NHAN_VIEN", null)).toEqual([]);
  });

  it("[CDN-03] chức danh có tên riêng được giữ nguyên chữ", () => {
    expect(chucDanhChoPhep("KINH_DOANH", "NHAN_VIEN", "FULLTIME")).toEqual(["Tư Vấn Tuyển Sinh"]);
    expect(chucDanhChoPhep("KE_TOAN", "TRUONG_PHONG", null)).toEqual(["Kế toán trưởng"]);
    expect(chucDanhChoPhep("DAO_TAO", "PHO_PHONG", null)).toEqual(["Phó phòng Đào tạo"]);
    expect(chucDanhChoPhep("IT", "PHO_PHONG", null)).toEqual(["Phó phòng Công Nghệ"]);
    expect(chucDanhChoPhep("MARKETING", "PHO_PHONG", null)).toEqual(["Phó phòng Marketing"]);
  });

  it("[CDN-04] cấp còn lại ghép '<cấp bậc> <phòng>'; TTS có ở mọi phòng trừ Ban Giám đốc", () => {
    expect(chucDanhChoPhep("MARKETING", "NHAN_VIEN", null)).toEqual(["Nhân viên Marketing"]);
    expect(chucDanhChoPhep("IT", "TTS", "INTERN")).toEqual(["Thực tập sinh Công Nghệ"]);
    expect(chucDanhChoPhep("KINH_DOANH", "TRUONG_PHONG", null)).toEqual(["Trưởng phòng Kinh doanh"]);
    expect(chucDanhChoPhep("DAO_TAO", "TTS", null)).toEqual(["Thực tập sinh Đào tạo"]);
    expect(capBacChoPhep("DAO_TAO")).toEqual(["TRUONG_PHONG", "PHO_PHONG", "NHAN_VIEN", "TTS"]);
  });

  it("[CDN-05] mỗi phòng chuẩn có cấp bậc; chức danh tổ hợp nào cũng nằm trong danh sách chuẩn; đủ 5 cấp bậc", () => {
    expect(CAP_BAC).toHaveLength(5);
    for (const p of PHONG_BAN_CHUAN) {
      expect(capBacChoPhep(p.code).length).toBeGreaterThan(0);
      for (const c of capBacChoPhep(p.code)) {
        const ds = chucDanhChoPhep(p.code, c, null);
        expect(ds.length).toBeGreaterThan(0);
        for (const t of ds) expect(DANH_SACH_CHUC_DANH).toContain(t);
      }
    }
    for (const t of Object.values(CHUC_DANH)) expect(DANH_SACH_CHUC_DANH).toContain(t);
  });

  it("[CDN-06] đoán cấp bậc từ chức danh cũ; chức danh lạ ⇒ null", () => {
    expect(capBacTuChucDanh("DAO_TAO", "Giáo viên Parttime")).toBe("NHAN_VIEN");
    expect(capBacTuChucDanh("BAN_GIAM_DOC", "Tổng Giám đốc")).toBe("LANH_DAO");
    expect(capBacTuChucDanh("KE_TOAN", "Kế toán trưởng")).toBe("TRUONG_PHONG");
    expect(capBacTuChucDanh("DAO_TAO", "Giáo viên PT")).toBeNull();
  });
});

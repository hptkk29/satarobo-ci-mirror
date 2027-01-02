// @vitest-environment node
/**
 * [NNC-DB-*] Danh sách người nhà dùng chung trên Postgres THẬT (ci_test). Dữ liệu GIẢ, dọn theo id tài khoản.
 *   01 gộp theo LIÊN KẾT phụ huynh đã chọn, không gộp trùng tên; Tủ sách thấy lớp ở Sổ gia đình
 *   02 IDOR: tài khoản khác không thấy ai · 03 chế độ học sinh không thấy Sổ gia đình
 *   04 chưa đồng ý lưu sức khỏe ⇒ đọc danh sách không chạm bảng sức khỏe; rút đồng ý xoá sạch sức khỏe, Sổ gia đình còn nguyên
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const H = vi.hoisted(() => ({ hocSinh: false }));
vi.mock("@/lib/portal/session", () => ({ dangOCheDoHocSinh: async () => H.hocSinh }));

import { db } from "../../lib/db";
import { docNguoiNha, docNguoiNhaChoSucKhoe } from "../../lib/portal/nguoi-nha-may-chu";
import { xuLySoSucKhoe } from "../../lib/portal/so-suc-khoe";
import { docNguCanhTuSach } from "../../lib/portal/tu-sach";
import { PHIEN_BAN_DONG_Y } from "../../lib/suc-khoe/so-may-chu";
import { RUN, assertCiTest } from "./_fx";

const describeDb = RUN ? describe : describe.skip;
const ids: string[] = [];
let dem = 0;
async function nha() {
  const u = await db.user.create({ data: { email: `nnc-${Date.now()}-${++dem}@example.invalid`, name: "DISCDB NNC", role: "PARENT", roles: ["PARENT"], accountStatus: "ACTIVE", isActive: true }, select: { id: true } });
  ids.push(u.id);
  const hs = await db.student.create({ data: { name: "DISCDB Học Viên Na", parentUserId: u.id, currentGrade: 3, dateOfBirth: new Date("2018-05-04T17:00:00.000Z") }, select: { id: true } });
  await db.discGiaDinh.create({
    data: {
      ownerUserId: u.id,
      ten: "Nhà thử",
      thanhVien: {
        create: [
          { ten: "Mẹ thử", vaiTro: 1, thuTu: 0, laChuSo: true, namSinh: 1988 },
          { ten: "Na", vaiTro: 0, thuTu: 1, studentId: hs.id, namSinh: 2018, lop: "2" },
          { ten: "Na", vaiTro: 0, thuTu: 2, namSinh: 2014, lop: "7" },
          { ten: "Đã xoá", vaiTro: 0, thuTu: 3, deletedAt: new Date() },
        ],
      },
    },
  });
  return u.id;
}

describeDb("[NNC-DB]", () => {
  beforeAll(() => assertCiTest());
  beforeEach(() => {
    H.hocSinh = false;
    vi.stubEnv("DISC_ENABLED", "true");
    vi.stubEnv("SUC_KHOE_ENABLED", "true");
    vi.stubEnv("SUC_KHOE_LUU_MAY_CHU_ENABLED", "true");
  });
  afterAll(async () => {
    vi.unstubAllEnvs();
    await db.discGiaDinh.deleteMany({ where: { ownerUserId: { in: ids } } });
    await db.student.deleteMany({ where: { parentUserId: { in: ids } } });
    await db.user.deleteMany({ where: { id: { in: ids } } });
  });

  it("[NNC-DB-01] gộp theo liên kết, không theo tên; đúng trường tối thiểu; Tủ sách dùng cùng danh sách", async () => {
    const id = await nha();
    expect(await docNguoiNha(id)).toEqual([
      { ten: "Na", vai: "con", namSinh: 2018, ngaySinh: "2018-05-05", lop: 3 },
      { ten: "Mẹ thử", vai: "me", namSinh: 1988, ngaySinh: null, lop: null },
      { ten: "Na", vai: "con", namSinh: 2014, ngaySinh: null, lop: 7 },
    ]);
    expect((await docNguCanhTuSach(id)).lopCuaCon).toEqual([{ ten: "Na", lop: 3 }, { ten: "Na", lop: 7 }]);
  });

  it("[NNC-DB-02] tài khoản khác không thấy ai", async () => {
    await nha();
    const u = await db.user.create({ data: { email: `nnc-${Date.now()}-${++dem}@example.invalid`, role: "PARENT", roles: ["PARENT"] }, select: { id: true } });
    ids.push(u.id);
    expect(await docNguoiNha(u.id)).toEqual([]);
  });

  it("[NNC-DB-03] chế độ học sinh: Sức khỏe không nhận danh sách; Tủ sách chỉ còn hồ sơ học viên; DISC tắt cũng vậy", async () => {
    const id = await nha();
    H.hocSinh = true;
    expect(await docNguoiNhaChoSucKhoe(id)).toBeNull();
    expect((await docNguoiNha(id)).map((n) => n.ten)).toEqual(["DISCDB Học Viên Na"]);
    H.hocSinh = false;
    vi.stubEnv("DISC_ENABLED", "false");
    expect((await docNguoiNha(id)).map((n) => n.ten)).toEqual(["DISCDB Học Viên Na"]);
  });

  it("[NNC-DB-04] không đồng ý vẫn dùng chung được danh sách, không sinh dòng sức khỏe; rút đồng ý không đụng Sổ gia đình", async () => {
    const id = await nha();
    const demSk = async () => [await db.familyHealthConsent.count({ where: { userId: id } }), await db.familyHealthMember.count({ where: { userId: id } })];
    expect((await docNguoiNhaChoSucKhoe(id))?.ds).toHaveLength(3);
    expect(await demSk()).toEqual([0, 0]);
    expect(await xuLySoSucKhoe(id, { viec: "bat", dongY: true, phienBan: PHIEN_BAN_DONG_Y, nhap: null })).toMatchObject({ ok: true });
    expect(await xuLySoSucKhoe(id, { viec: "them-nguoi", khoa: "k-nnc-1", ten: "Na", thangSinh: "2018-05", lanDo: { khoa: "k-nnc-2", ngay: "2026-11-02", cao: 120, nang: 24 } })).toMatchObject({ ok: true });
    expect((await demSk())[1]).toBe(1);
    expect(await xuLySoSucKhoe(id, { viec: "rut" })).toMatchObject({ ok: true });
    expect((await demSk())[1]).toBe(0);
    expect(await db.discThanhVien.count({ where: { giaDinh: { ownerUserId: id }, deletedAt: null } })).toBe(3);
  });
});

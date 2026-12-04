// @vitest-environment node
/**
 * [FA-W5-GD-TUDIEN] Nguồn tự điền của «Hồ sơ gia đình» — nơi dữ liệu con từ bản ghi KHÁC đi lên màn hình. Dữ liệu giả; mock `@/lib/db`, `docSo`.
 *  • Chỉ đọc đúng của tài khoản: Student `parentUserId = userId`; DiscSubject của bài `claimedUserId = userId` ∧ `claimStatus = CLAIMED`.
 *  • KHÔNG đọc LeadChild/Lead (tài khoản mới chưa chứng minh SĐT) — `db` chỉ có user/student/discSubject, chạm model khác ⇒ test đỏ.
 *  • ≤ 7 dòng; trùng tên không lặp; tuổi ngoài 3–18 và lớp lạ không được điền (Zod sẽ từ chối cả lần lưu).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  user: vi.fn(),
  student: vi.fn(),
  subject: vi.fn(),
  docSo: vi.fn(),
  congPin: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: new Proxy({ user: { findUnique: h.user }, student: { findMany: h.student }, discSubject: { findMany: h.subject } } as Record<string, unknown>, {
    get: (t, k: string) => {
      if (!(k in t)) throw new Error(`db.${String(k)} KHÔNG được đọc khi tự điền hồ sơ gia đình`);
      return t[k];
    },
  }),
}));
vi.mock("./cong-pin", () => ({ choPhepSoGiaDinh: h.congPin }));
vi.mock("@/lib/disc/so-gia-dinh/doc", () => ({ docSo: h.docSo }));

import { docTuDienGiaDinh } from "./tu-dien";

const GIO = new Date("2026-11-02T03:00:00.000Z");
const hv = (id: string, name: string, over: Record<string, unknown> = {}) => ({ id, name, dateOfBirth: new Date("2018-05-05T00:00:00.000Z"), currentGrade: 3, ...over });
const sub = (fullName: string | null, over: Record<string, unknown> = {}) => ({ fullName, birthYear: 2017, grade: "4", ...over });
const tvSo = (id: string, vaiTro: string, over: Record<string, unknown> = {}) => ({ id, ten: id, vaiTro, lop: null, namSinh: null, thuTu: 0, ghiChu: null, studentId: null, ...over });

beforeEach(() => {
  for (const m of [h.user, h.student, h.subject, h.docSo, h.congPin]) m.mockReset();
  h.congPin.mockResolvedValue(true);
  h.user.mockResolvedValue({ name: "Nguyễn Thị Lan", address: "12 Đường A", phoneVerifiedAt: new Date(), emailVerified: null });
  h.student.mockResolvedValue([]);
  h.subject.mockResolvedValue([]);
  h.docSo.mockResolvedValue(null);
});

describe("[FA-W5-GD-TUDIEN-01] phạm vi đọc", () => {
  it("Student chỉ của tài khoản này; DiscSubject chỉ bài ĐÃ CLAIM bởi chính tài khoản này", async () => {
    await docTuDienGiaDinh("u1", GIO);
    expect(JSON.stringify(h.student.mock.calls[0]![0])).toContain('"parentUserId":"u1"');
    expect(JSON.stringify(h.student.mock.calls[0]![0])).toContain('"deletedAt":null');
    const w = JSON.stringify(h.subject.mock.calls[0]![0]);
    expect(w).toContain('"claimedUserId":"u1"');
    expect(w).toContain('"claimStatus":"CLAIMED"');
    expect(w).toContain('"role":"STUDENT"');
    expect(h.docSo).toHaveBeenCalledWith("u1");
  });
  it("không chọn điểm/kết quả DISC (chỉ tên, năm sinh, lớp)", async () => {
    await docTuDienGiaDinh("u1", GIO);
    const sel = (h.subject.mock.calls[0]![0] as { select: Record<string, boolean> }).select;
    expect(Object.keys(sel).sort()).toEqual(["birthYear", "fullName", "grade"]);
  });
  it("báo đã xác minh SĐT/email từ User, không trả SĐT/email", async () => {
    const r = await docTuDienGiaDinh("u1", GIO);
    expect(r.daXacMinhSdt).toBe(true);
    expect(r.daXacMinhEmail).toBe(false);
    expect(Object.keys(r).sort()).toEqual(["con", "daCoSo", "daXacMinhEmail", "daXacMinhSdt", "diaChi", "hoTen", "vaiTro"]); // không có khoá phone/email
    expect(JSON.stringify(r)).not.toContain("@");
  });
});

describe("[FA-W5-GD-TUDIEN-02] gộp nguồn", () => {
  it("thứ tự sổ → học viên → bài DISC; học viên đã nối vào sổ không lặp; trùng tên không lặp", async () => {
    h.docSo.mockResolvedValue({
      id: "g1", ten: "G", coPin: false, bai: [], chuSoId: "chu",
      thanhVien: [tvSo("chu", "me"), tvSo("c1", "con", { ten: "Bé An", studentId: "hv1", namSinh: 2018, lop: "3" })],
    });
    h.student.mockResolvedValue([hv("hv1", "Bé An"), hv("hv2", "Bé Bo")]);
    h.subject.mockResolvedValue([sub("bé bo"), sub("Bé Cúc"), sub(null)]);
    const r = await docTuDienGiaDinh("u1", GIO);
    expect(r.con.map((c) => [c.nguon, c.ten])).toEqual([["so", "Bé An"], ["hoc-vien", "Bé Bo"], ["disc", "Bé Cúc"]]);
    expect(r.con[1]).toMatchObject({ hocVienId: "hv2", id: null });
    expect(r.con[0]).toMatchObject({ id: "c1", hocVienId: null });
    expect(r.vaiTro).toBe("me");
    expect(r.daCoSo).toBe(true);
  });
  it("tối đa 7 dòng", async () => {
    h.student.mockResolvedValue(Array.from({ length: 8 }, (_, i) => hv(`hv${i}`, `Bé ${i}`)));
    expect((await docTuDienGiaDinh("u1", GIO)).con).toHaveLength(7);
  });
  it("chưa có gì ⇒ form trống, không ném", async () => {
    h.user.mockResolvedValue(null);
    const r = await docTuDienGiaDinh("u1", GIO);
    expect(r).toMatchObject({ hoTen: "", diaChi: "", con: [], daCoSo: false, vaiTro: null });
  });
});

describe("[FA-W5-GD-TUDIEN-03] chỉ điền giá trị mà lược đồ chấp nhận", () => {
  it("tuổi ngoài 3–18 ⇒ null; lớp ngoài danh sách ⇒ null", async () => {
    h.student.mockResolvedValue([hv("hv1", "Bé Lớn", { dateOfBirth: new Date("2000-01-01T00:00:00.000Z"), currentGrade: 13 })]);
    h.subject.mockResolvedValue([sub("Bé Nhỏ", { birthYear: 2026, grade: "99" })]);
    const r = await docTuDienGiaDinh("u1", GIO);
    expect(r.con.map((c) => [c.tuoi, c.lop])).toEqual([[null, null], [null, null]]);
  });
  it("tuổi/lớp hợp lệ được giữ; lớp «MN» của DISC đổi thành «mam-non»", async () => {
    h.subject.mockResolvedValue([sub("Bé Mầm", { birthYear: 2022, grade: "MN" })]);
    const r = await docTuDienGiaDinh("u1", GIO);
    expect(r.con[0]).toMatchObject({ tuoi: 4, lop: "mam-non" });
  });
});

describe("[PQN-04-GD-TD] tự điền qua cổng PIN máy chủ", () => {
  it("sổ khoá PIN ⇒ KHÔNG đọc sổ, không lộ con từ sổ, daCoSo=true", async () => {
    h.congPin.mockResolvedValue(false);
    h.docSo.mockResolvedValue({ chuSoId: "c", thanhVien: [tvSo("c", "me"), tvSo("b1", "con", { ten: "Bé Bí Mật" })] });
    const r = await docTuDienGiaDinh("u1", GIO);
    expect(h.congPin).toHaveBeenCalledWith("u1", "DOC");
    expect(h.docSo).not.toHaveBeenCalled();
    expect(r.daCoSo).toBe(true);
    expect(JSON.stringify(r)).not.toContain("Bé Bí Mật");
  });
  it("chưa có PIN / mở khoá ⇒ đọc sổ như cũ", async () => {
    h.docSo.mockResolvedValue({ chuSoId: "c", thanhVien: [tvSo("c", "me"), tvSo("b1", "con", { ten: "Bé An" })] });
    const r = await docTuDienGiaDinh("u1", GIO);
    expect(h.docSo).toHaveBeenCalledTimes(1);
    expect(r.con.map((c) => c.ten)).toContain("Bé An");
  });
});

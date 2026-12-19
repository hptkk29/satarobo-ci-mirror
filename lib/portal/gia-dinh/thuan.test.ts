/** [FA-W5-GD-THUAN] luật thuần «Hồ sơ gia đình»: giới hạn (≤7 con, tên ≤30, tuổi 3–18, lớp hợp lệ), `.strict()`, đổi tuổi↔năm sinh, đầu vào CRM. Dữ liệu giả. */
import { describe, expect, it } from "vitest";
import { TRAN_CON_MOI_LUOT, dauVaoDongBoSchema } from "@/lib/goc-gia-dinh/dong-bo-crm-thuan";
import { TRAN_CON, hoSoGiaDinhSchema, lopHopLe, namSinhTuTuoi, sangDauVaoCrm, tenChuSoTuHoTen, tuoiDienSan, tuoiTuNamSinh } from "./thuan";

const con = (i: number, them: Record<string, unknown> = {}) => ({ khoa: `moi:${i}`, ten: `Bé ${i}`, tuoi: 8, lop: "3", ...them });
const hop = (c: unknown[] = [con(1)], them: Record<string, unknown> = {}) => ({ hoTen: "Nguyễn Thị Lan", diaChi: "12 Đường A", vaiTro: "me", con: c, ...them });
const GIO = new Date("2026-11-02T03:00:00.000Z");

describe("[FA-W5-GD-THUAN-01] giới hạn", () => {
  it("hợp lệ", () => expect(hoSoGiaDinhSchema.safeParse(hop()).success).toBe(true));
  it("đúng 7 con: được; 8 con: bị từ chối", () => {
    expect(TRAN_CON).toBe(7); // trần là quyết định (Sổ gia đình 8 thành viên gồm chủ sổ) — đổi phải đổi có chủ ý
    expect(hoSoGiaDinhSchema.safeParse(hop(Array.from({ length: 7 }, (_, i) => con(i)))).success).toBe(true);
    expect(hoSoGiaDinhSchema.safeParse(hop(Array.from({ length: 8 }, (_, i) => con(i)))).success).toBe(false);
  });
  it("tên con 30 ký tự được, 31 bị từ chối, rỗng bị từ chối", () => {
    expect(hoSoGiaDinhSchema.safeParse(hop([con(1, { ten: "a".repeat(30) })])).success).toBe(true);
    expect(hoSoGiaDinhSchema.safeParse(hop([con(1, { ten: "a".repeat(31) })])).success).toBe(false);
    expect(hoSoGiaDinhSchema.safeParse(hop([con(1, { ten: "   " })])).success).toBe(false);
  });
  it("tuổi 3..18 được; 2, 19, 7.5 bị từ chối; null được", () => {
    for (const t of [3, 18, null]) expect(hoSoGiaDinhSchema.safeParse(hop([con(1, { tuoi: t })])).success).toBe(true);
    for (const t of [2, 19, 7.5, -1]) expect(hoSoGiaDinhSchema.safeParse(hop([con(1, { tuoi: t })])).success).toBe(false);
  });
  it("lớp ngoài danh sách bị từ chối", () => {
    expect(hoSoGiaDinhSchema.safeParse(hop([con(1, { lop: "13" })])).success).toBe(false);
    expect(hoSoGiaDinhSchema.safeParse(hop([con(1, { lop: "mam-non" })])).success).toBe(true);
  });
  it("vai chủ sổ ngoài danh sách (vd «con») bị từ chối", () => {
    expect(hoSoGiaDinhSchema.safeParse(hop([], { vaiTro: "con" })).success).toBe(false);
  });
  it("`.strict()`: ô lạ (SĐT, email, userId, studentId lạ) bị từ chối ở cả cấp ngoài lẫn dòng con", () => {
    for (const k of ["phone", "email", "userId", "role"]) expect(hoSoGiaDinhSchema.safeParse(hop([con(1)], { [k]: "x" })).success).toBe(false);
    expect(hoSoGiaDinhSchema.safeParse(hop([con(1, { studentId: "x" })])).success).toBe(false);
  });
});

describe("[FA-W5-GD-THUAN-02] tuổi ↔ năm sinh (giờ VN)", () => {
  it("vòng tròn", () => expect(tuoiTuNamSinh(namSinhTuTuoi(8, GIO), GIO)).toBe(8));
  it("23h30 UTC ngày 31/12 đã là 01/01 giờ VN", () => {
    const g = new Date("2026-12-31T20:00:00.000Z");
    expect(namSinhTuTuoi(8, g)).toBe(2027 - 8);
  });
  it("không có/không hợp lệ ⇒ null", () => {
    expect(tuoiTuNamSinh(null, GIO)).toBeNull();
    expect(tuoiTuNamSinh(2100, GIO)).toBeNull();
  });
  it("tên chủ sổ rút gọn ≤ 30", () => expect(tenChuSoTuHoTen("N".repeat(60)).length).toBeLessThanOrEqual(30));
});

describe("[FA-W5-GD-THUAN-02b] điền sẵn không đưa giá trị mà Zod sẽ từ chối", () => {
  it("tuổi ngoài 3–18 ⇒ null; trong khoảng ⇒ giữ", () => {
    expect(tuoiDienSan(2026 - 2, GIO)).toBeNull();
    expect(tuoiDienSan(2026 - 19, GIO)).toBeNull();
    expect(tuoiDienSan(2026 - 3, GIO)).toBe(3);
    expect(tuoiDienSan(2026 - 18, GIO)).toBe(18);
  });
  it("lớp ngoài danh sách ⇒ null", () => {
    expect(lopHopLe("13")).toBeNull();
    expect(lopHopLe("MN")).toBeNull();
    expect(lopHopLe(null)).toBeNull();
    expect(lopHopLe("tren-12")).toBe("tren-12");
  });
});

describe("[FA-W5-GD-THUAN-03] đầu vào đồng bộ CRM khớp lược đồ strict của W6b", () => {
  it("qua được `dauVaoDongBoSchema`; không chứa SĐT/email", () => {
    const p = hoSoGiaDinhSchema.parse(hop([con(1), con(2, { lop: "tren-12", tuoi: null })]));
    const v = sangDauVaoCrm("u1", p, GIO);
    expect(dauVaoDongBoSchema.safeParse(v).success).toBe(true);
    expect(v.con?.[1]).toMatchObject({ lop: null, namSinh: null });
    expect(JSON.stringify(v)).not.toMatch(/phone|email|sdt/i);
  });
  it("7 con ⇒ chỉ gửi ≤ trần mỗi lượt của W6b (không để lược đồ strict từ chối cả lượt)", () => {
    const p = hoSoGiaDinhSchema.parse(hop(Array.from({ length: 7 }, (_, i) => con(i))));
    const v = sangDauVaoCrm("u1", p, GIO);
    expect(v.con).toHaveLength(TRAN_CON_MOI_LUOT);
    expect(dauVaoDongBoSchema.safeParse(v).success).toBe(true);
  });
  it("địa chỉ trống ⇒ diaChi null", () => {
    const v = sangDauVaoCrm("u1", hoSoGiaDinhSchema.parse(hop([], { diaChi: "  " })), GIO);
    expect(v.nguoiLon?.diaChi).toBeNull();
  });
});

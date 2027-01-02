// Ca [DHD-*] — lối vào «Dừng học» của đơn MỘT bé ở khối «Sản phẩm». Hàm thuần `dongDungHocDonMotCon`.
//
// Mỗi ca «KHÔNG hiện» đi kèm ĐỐI CHỨNG DƯƠNG [DHD-01] (cùng đầu vào, chỉ đổi đúng một điều kiện) — nếu không, ca xanh cả khi
// hàm luôn trả `null`.
import { describe, expect, it } from "vitest";
import type { NoCuaCon } from "@/lib/finance/no-theo-con";
import { dongDungHocDonMotCon } from "./dung-hoc-dong-don";

const con = (o: Partial<NoCuaCon> = {}): NoCuaCon =>
  ({
    orderItemId: "oi-1",
    ten: "Sata6 — Chinh Phục Đấu Trường",
    khoa: null,
    tenHocVien: null,
    leadChildId: null,
    phaiThu: 12_768_000,
    daThu: 1_000_000,
    choXacNhan: 0,
    conNo: 11_768_000,
    ...o,
  }) as NoCuaCon;

const goc = () => ({
  duocSua: true,
  donPhamVi: false,
  so: { con: [con()] },
  dong: [{ id: "oi-1", type: "COURSE_ENROLLMENT" }],
  trangThaiDon: "PENDING_PAYMENT",
  dungHoc: { "oi-1": { daDung: false } } as Record<string, { daDung: boolean }>,
  tenConLead: new Map<string, string>(),
});

describe("[DHD] dongDungHocDonMotCon", () => {
  it("[DHD-01] ĐỐI CHỨNG DƯƠNG — đơn MỘT bé, có quyền, chưa dừng, không phạm vi ⇒ mời bấm dòng đó", () => {
    expect(dongDungHocDonMotCon(goc())).toEqual({ orderItemId: "oi-1", tenCon: 'dòng "Sata6 — Chinh Phục Đấu Trường"' });
  });

  it("[DHD-02] không có quyền sửa ⇒ KHÔNG hiện (máy chủ từ chối `orders:manage`)", () => {
    expect(dongDungHocDonMotCon({ ...goc(), duocSua: false })).toBeNull();
  });

  it("[DHD-03] đơn theo PHẠM VI HỌC ⇒ KHÔNG hiện (máy chủ từ chối, luật 12)", () => {
    expect(dongDungHocDonMotCon({ ...goc(), donPhamVi: true })).toBeNull();
  });

  it("[DHD-04] dòng đã DỪNG ⇒ KHÔNG hiện (lần hai bị chặn `[DHC-14]`)", () => {
    expect(dongDungHocDonMotCon({ ...goc(), dungHoc: { "oi-1": { daDung: true } } })).toBeNull();
  });

  it("[DHD-05] không có số công nợ theo con (cờ tắt / chưa có chính sách hấp thụ) ⇒ KHÔNG hiện", () => {
    expect(dongDungHocDonMotCon({ ...goc(), so: null })).toBeNull();
  });

  it("[DHD-06] đơn từ HAI bé ⇒ KHÔNG hiện — đã có menu «⋯» của khối «Công nợ theo từng bé», không mở lối thứ hai", () => {
    expect(dongDungHocDonMotCon({ ...goc(), so: { con: [con(), con({ orderItemId: "oi-2" })] } })).toBeNull();
  });

  it("[DHD-07] đơn không có con nào ⇒ KHÔNG hiện", () => {
    expect(dongDungHocDonMotCon({ ...goc(), so: { con: [] } })).toBeNull();
  });

  it("[DHD-08] tên con: ưu tiên học viên thật, rồi con của lead; thiếu cả hai thì nói là «dòng …» — KHÔNG rơi về itemName như tên người", () => {
    expect(dongDungHocDonMotCon({ ...goc(), so: { con: [con({ tenHocVien: "Nguyễn Bé A" })] } })?.tenCon).toBe("Nguyễn Bé A");
    expect(
      dongDungHocDonMotCon({
        ...goc(),
        so: { con: [con({ leadChildId: "lc-1" })] },
        tenConLead: new Map([["lc-1", "Bé Lead"]]),
      })?.tenCon,
    ).toBe("Bé Lead");
    expect(dongDungHocDonMotCon(goc())?.tenCon.startsWith('dòng "')).toBe(true);
  });

  it("[DHD-09] dòng chưa có trong bản đồ dừng học (`dungHoc` rỗng/undefined) ⇒ coi là CHƯA dừng, vẫn hiện", () => {
    expect(dongDungHocDonMotCon({ ...goc(), dungHoc: undefined })?.orderItemId).toBe("oi-1");
    expect(dongDungHocDonMotCon({ ...goc(), dungHoc: {} })?.orderItemId).toBe("oi-1");
  });

  it("[DHD-10] dòng KHÔNG phải khoá học (sản phẩm · phí học bù · khoá online) ⇒ KHÔNG hiện; đối chứng: khoá học thì hiện ([DHD-01])", () => {
    for (const type of ["PRODUCT", "MAKEUP_FEE", "ONLINE_COURSE", "COURSE_PACKAGE", "EXAM_REGISTRATION"]) {
      expect(dongDungHocDonMotCon({ ...goc(), dong: [{ id: "oi-1", type }] }), type).toBeNull();
    }
    // Dòng không có trong danh sách dòng của đơn ⇒ không suy đoán là khoá học.
    expect(dongDungHocDonMotCon({ ...goc(), dong: [] })).toBeNull();
  });

  it("[DHD-11] đơn đã HUỶ/HOÀN ⇒ KHÔNG hiện; các trạng thái còn hiệu lực đều hiện", () => {
    for (const trangThaiDon of ["CANCELLED", "REFUNDED"]) {
      expect(dongDungHocDonMotCon({ ...goc(), trangThaiDon }), trangThaiDon).toBeNull();
    }
    for (const trangThaiDon of ["DRAFT", "PENDING_PAYMENT", "CONFIRMED", "COMPLETED"]) {
      expect(dongDungHocDonMotCon({ ...goc(), trangThaiDon })?.orderItemId, trangThaiDon).toBe("oi-1");
    }
  });
});

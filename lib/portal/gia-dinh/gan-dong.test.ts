/** [FA-W5-GD-GAN] `ganDongVaoThanhVien` — quy mỗi dòng con về thành viên đã có (id → học viên → tên chuẩn hoá) để lưu lại là CẬP NHẬT, không tạo con trùng. Dữ liệu giả. */
import { describe, expect, it } from "vitest";
import { ganDongVaoThanhVien, type ConTrongSo } from "./thuan";

const tv = (id: string, ten: string, over: Partial<ConTrongSo> = {}): ConTrongSo => ({ id, ten, studentId: null, ghiChu: null, namSinh: null, ...over });
const ids = (r: ReturnType<typeof ganDongVaoThanhVien>) => r?.map((x) => x?.id ?? null);

describe("[FA-W5-GD-GAN-01] quy dòng về thành viên", () => {
  it("theo id", () => expect(ids(ganDongVaoThanhVien([{ id: "c2", ten: "Tên khác" }], [tv("c1", "An"), tv("c2", "Bo")]))).toEqual(["c2"]));
  it("theo tên chuẩn hoá: hoa/thường, dấu, khoảng trắng thừa, đ/d", () => {
    const so = [tv("c1", "Bảo Châu"), tv("c2", "Đức")];
    expect(ids(ganDongVaoThanhVien([{ ten: "  bao   CHAU " }, { ten: "duc" }], so))).toEqual(["c1", "c2"]);
  });
  it("tên khác ⇒ con mới (null)", () => expect(ids(ganDongVaoThanhVien([{ ten: "Cúc" }], [tv("c1", "An")]))).toEqual([null]));
  it("theo học viên đã nối vào sổ (lưu dở lần trước đã nối, form chưa biết id), kể cả khi tên đã đổi", () => {
    expect(ids(ganDongVaoThanhVien([{ hocVienId: "hv1", ten: "Tên mới" }], [tv("c1", "An", { studentId: "hv1" })]))).toEqual(["c1"]);
  });
  it("sổ trống ⇒ mọi dòng là con mới", () => {
    expect(ids(ganDongVaoThanhVien([{ ten: "An" }, { ten: "Bo" }], []))).toEqual([null, null]);
  });
});

describe("[FA-W5-GD-GAN-02] một thành viên chỉ được MỘT dòng nhận", () => {
  it("dòng cũ giữ id + dòng mới cùng tên ⇒ dòng mới là con MỚI (không bị nuốt)", () => {
    expect(ids(ganDongVaoThanhVien([{ id: "c1", ten: "An" }, { ten: "An" }], [tv("c1", "An")]))).toEqual(["c1", null]);
  });
  it("thứ tự dòng không ảnh hưởng: dòng mới đứng TRƯỚC dòng giữ id vẫn không giành mất thành viên", () => {
    expect(ids(ganDongVaoThanhVien([{ ten: "An" }, { id: "c1", ten: "An" }], [tv("c1", "An")]))).toEqual([null, "c1"]);
  });
  it("hai dòng mới cùng tên, sổ có một người tên đó ⇒ chỉ dòng đầu nhận, dòng sau là mới", () => {
    expect(ids(ganDongVaoThanhVien([{ ten: "An" }, { ten: "An" }], [tv("c1", "An")]))).toEqual(["c1", null]);
  });
  it("sổ có hai người cùng tên (sinh đôi) + hai dòng cùng tên ⇒ khớp từng người, không tạo thêm", () => {
    expect(ids(ganDongVaoThanhVien([{ ten: "An" }, { ten: "An" }], [tv("c1", "An"), tv("c2", "An")]))).toEqual(["c1", "c2"]);
  });
});

describe("[FA-W5-GD-GAN-03] đầu vào sai ⇒ null (từ chối cả lần lưu)", () => {
  it("id không thuộc sổ (IDOR)", () => expect(ganDongVaoThanhVien([{ id: "cua-nguoi-khac", ten: "An" }], [tv("c1", "An")])).toBeNull());
  it("hai dòng cùng id", () => expect(ganDongVaoThanhVien([{ id: "c1", ten: "A" }, { id: "c1", ten: "B" }], [tv("c1", "A")])).toBeNull());
  it("hai dòng cùng học viên", () => expect(ganDongVaoThanhVien([{ hocVienId: "hv1", ten: "A" }, { hocVienId: "hv1", ten: "B" }], [])).toBeNull());
  it("hai dòng cùng học viên đã nối", () => {
    expect(ganDongVaoThanhVien([{ hocVienId: "hv1", ten: "A" }, { hocVienId: "hv1", ten: "B" }], [tv("c1", "A", { studentId: "hv1" })])).toBeNull();
  });
});

/** [GGD-QTS-*] Catalog «Nhà phát minh nhí»: số hứa trong `quyMo` khớp dữ liệu thật; món bật nào cũng có renderer. */
import { describe, expect, it } from "vitest";
import { MAN_NANG_CAO } from "../tro-choi/man-nang-cao";
import { BO_QUA_TU_SACH } from "./tu-sach";
import { BAI_KHONG_MAY } from "./tu-sach-khong-may";
import { HOAT_DONG_STEM } from "./tu-sach-stem";
import { THU_THACH } from "./tu-sach-thu-thach";
import { MON_QUA_TU_SACH } from "@/components/public/goc-gia-dinh/qua/tu-sach";

const quyMo = (id: string) => BO_QUA_TU_SACH.mon.find((m) => m.id === id)!.quyMo;

describe("[GGD-QTS-01] quy mô đếm lại", () => {
  it("từng món", () => {
    expect(quyMo("30-thu-thach")).toBe(`${THU_THACH.length} thử thách`);
    expect(quyMo("21-stem")).toBe(`${HOAT_DONG_STEM.length} hoạt động`);
    expect(HOAT_DONG_STEM).toHaveLength(21);
    expect(quyMo("khong-may-tinh")).toBe(`${BAI_KHONG_MAY.length} bài tập`);
    expect(quyMo("tro-choi-mo-rong")).toBe(`${MAN_NANG_CAO.length} màn nâng cao`);
  });
  it("món bật có renderer; không renderer mồ côi", () => {
    expect(BO_QUA_TU_SACH.mon.filter((m) => m.bat).map((m) => m.id).sort()).toEqual(Object.keys(MON_QUA_TU_SACH).sort());
  });
});

describe("[GGD-QTS-02] 21 hoạt động đủ trường bắt buộc", () => {
  it("mục tiêu, tuổi, thời lượng, vật liệu, bước, câu hỏi, giải thích, an toàn; không trùng", () => {
    expect(new Set(HOAT_DONG_STEM.map((h) => h.id)).size).toBe(21);
    expect(new Set(HOAT_DONG_STEM.map((h) => h.ten)).size).toBe(21);
    for (const h of HOAT_DONG_STEM) {
      expect(h.tuoi, h.id).toMatch(/^\d+–\d+ tuổi$/);
      expect(h.phut, h.id).toBeGreaterThanOrEqual(10);
      expect(h.vatLieu.length, h.id).toBeGreaterThan(0);
      expect(h.buoc.length, h.id).toBeGreaterThanOrEqual(3);
      expect(h.hoi.length, h.id).toBeGreaterThanOrEqual(2);
      for (const chu of [h.mucTieu, h.viSao, h.anToan]) expect(chu.length, h.id).toBeGreaterThan(20);
    }
    expect(new Set(HOAT_DONG_STEM.map((h) => h.viSao)).size).toBe(21);
  });
  it("vật liệu/bước không nhắc thứ bị cấm (lửa, nến, nước sôi, ổ điện, nam châm, cồn, cốc thuỷ tinh, bóng bay)", () => {
    const cam = /ngọn lửa|\bnến\b|\bdiêm\b|bật lửa|nước sôi|đun nóng|ổ điện|điện lưới|nam châm|\bcồn\b|axit|cốc thuỷ tinh|bóng bay/i;
    for (const h of HOAT_DONG_STEM) expect([...h.vatLieu, ...h.buoc].join(" "), h.id).not.toMatch(cam);
  });
  it("hoạt động có nước trong chậu, dây dài, hạt, kéo, ra ngoài, đục lỗ ⇒ đánh dấu cần người lớn", () => {
    const rui = HOAT_DONG_STEM.filter((h) => /chậu nước|Kéo đầu tròn|hạt đậu|sợi dây|ngoài trời|chỗ có nắng|đục lỗ|chọc một lỗ/i.test([...h.vatLieu, ...h.buoc].join(" ")));
    expect(rui.length).toBeGreaterThanOrEqual(8);
    expect(rui.filter((h) => !h.canNguoiLon).map((h) => h.id)).toEqual([]);
  });
});

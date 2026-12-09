/**
 * [GGD-TC-*] Engine + bộ màn «Đưa Robot về trạm năng lượng».
 *   [GGD-TC-01] engine: quay, tiến, đâm tường, ra ngoài, thắng ngay khi tới trạm, nhặt pin, chương trình sai luật
 *   [GGD-TC-02] MỌI màn: lời giải mẫu chạy qua engine thật thì THẮNG, không quá giới hạn khối
 *   [GGD-TC-03] MỌI màn: bộ giải tìm được lời giải trong giới hạn khối (và lời giải ấy cũng thắng)
 *   [GGD-TC-04] màn có khối lặp: KHÔNG dùng lặp thì không giải nổi trong giới hạn
 *   [GGD-TC-05] đối chứng âm của bộ giải: trạm bị bịt kín / giới hạn thấp hơn mức tối thiểu ⇒ không có lời giải
 */
import { describe, expect, it } from "vitest";
import { chayChuongTrinh, docBanDo, soKhoi, type ManChoi } from "./engine";
import { timLoiGiaiNganNhat } from "./giai";
import { MAN_CHOI } from "./man";
import { MAN_NANG_CAO } from "./man-nang-cao";

const thu: ManChoi = { so: 99, ten: "thử", goiY: "", ban: [">.#", "...", "..T"], gioiHan: 8, choLap: false, mau: [] };

describe("[GGD-TC-01] engine", () => {
  it("đâm chướng ngại: dừng tại chỗ, chỉ đúng khối gây lỗi", () => {
    const r = chayChuongTrinh(thu, ["tien", "tien"]);
    expect(r.thang).toBe(false);
    expect(r.lyDo).toBe("DAM_TUONG");
    expect(r.cuoi).toMatchObject({ x: 1, y: 0 });
    expect(r.loiNhan).toContain("khối số 2");
  });
  it("ra ngoài lưới / chưa tới trạm / trống / quá số khối / lặp khi không cho phép", () => {
    expect(chayChuongTrinh(thu, ["trai", "tien"]).lyDo).toBe("RA_NGOAI");
    expect(chayChuongTrinh(thu, ["tien"]).lyDo).toBe("CHUA_TOI_TRAM");
    expect(chayChuongTrinh(thu, []).lyDo).toBe("CHUONG_TRINH_TRONG");
    expect(chayChuongTrinh(thu, Array(9).fill("trai")).lyDo).toBe("QUA_SO_KHOI");
    expect(chayChuongTrinh(thu, [{ lap: 2, than: ["tien"] }]).lyDo).toBe("KHONG_CHO_LAP");
    expect(chayChuongTrinh({ ...thu, choLap: true }, [{ lap: 9, than: ["tien"] }]).lyDo).toBe("LAP_KHONG_HOP_LE");
    expect(chayChuongTrinh({ ...thu, choLap: true }, [{ lap: 2, than: [] }]).lyDo).toBe("LAP_KHONG_HOP_LE");
  });
  it("tới trạm là thắng NGAY, lệnh thừa không chạy", () => {
    const r = chayChuongTrinh(thu, ["tien", "phai", "tien", "tien", "trai", "tien", "tien"]);
    expect(r.thang).toBe(true);
    expect(r.buoc).toHaveLength(6);
  });
  it("khối lặp trải đúng thứ tự và nhớ vị trí trong khối (để tô sáng)", () => {
    const r = chayChuongTrinh({ ...thu, ban: [">...T"], choLap: true }, [{ lap: 4, than: ["tien"] }]);
    expect(r.thang).toBe(true);
    expect(r.buoc.map((b) => [b.khoi, b.trongLap, b.vong])).toEqual([[0, 0, 1], [0, 0, 2], [0, 0, 3], [0, 0, 4]]);
  });
  it("nhặt pin: đếm đúng, đi qua lại không đếm hai lần", () => {
    const r = chayChuongTrinh({ ...thu, ban: [">P.T"] }, ["tien", "trai", "trai", "tien", "trai", "trai", "tien", "tien"]);
    expect(r.pinNhat).toBe(1);
    expect(r.tongPin).toBe(1);
  });
  it("bản đồ sai (thiếu trạm, hàng lệch, ký tự lạ) bị từ chối", () => {
    expect(() => docBanDo([">.."])).toThrow();
    expect(() => docBanDo([">.T", ".."])).toThrow();
    expect(() => docBanDo([">xT"])).toThrow();
  });
});

describe("bộ 12 màn công khai", () => {
  it("ít nhất 10 màn, số liền mạch; màn đầu không có lặp, về sau có lặp", () => {
    expect(MAN_CHOI.length).toBeGreaterThanOrEqual(10);
    expect(MAN_CHOI.map((m) => m.so)).toEqual(MAN_CHOI.map((_, i) => i + 1));
    expect(MAN_CHOI.slice(0, 5).every((m) => !m.choLap)).toBe(true);
    expect(MAN_CHOI.some((m) => m.choLap)).toBe(true);
  });

  it.each(MAN_CHOI.map((m) => [m.so, m] as const))("[GGD-TC-02] màn %i: lời giải mẫu thắng, trong giới hạn khối", (_so, m) => {
    expect(soKhoi(m.mau)).toBeLessThanOrEqual(m.gioiHan);
    const r = chayChuongTrinh(m, m.mau);
    expect(r.lyDo).toBeNull();
    expect(r.thang).toBe(true);
  });

  it.each(MAN_CHOI.map((m) => [m.so, m] as const))("[GGD-TC-03] màn %i: BFS giải được trong giới hạn", (_so, m) => {
    const ct = timLoiGiaiNganNhat(m);
    expect(ct).not.toBeNull();
    expect(soKhoi(ct!)).toBeLessThanOrEqual(m.gioiHan);
    expect(chayChuongTrinh(m, ct!).thang).toBe(true);
  });

  it.each(MAN_CHOI.filter((m) => m.choLap).map((m) => [m.so, m] as const))("[GGD-TC-04] màn %i: bỏ khối lặp thì vượt giới hạn", (_so, m) => {
    expect(timLoiGiaiNganNhat({ ...m, choLap: false })).toBeNull();
    // đối chứng: nới giới hạn thì giải được bằng lệnh đơn ⇒ ca trên đỏ vì GIỚI HẠN chứ không vì bản đồ hỏng
    expect(timLoiGiaiNganNhat({ ...m, choLap: false }, { toiDa: 60 })).not.toBeNull();
  });
});

describe("[GGD-TC-05] đối chứng âm của bộ giải", () => {
  it("trạm bị bịt kín ⇒ null", () => {
    expect(timLoiGiaiNganNhat({ ban: [">.#.", "..#T"], gioiHan: 30, choLap: true })).toBeNull();
  });
  it("giới hạn thấp hơn mức tối thiểu ⇒ null; đúng mức tối thiểu ⇒ giải được", () => {
    expect(timLoiGiaiNganNhat({ ban: [">...T"], gioiHan: 3, choLap: false })).toBeNull();
    expect(timLoiGiaiNganNhat({ ban: [">...T"], gioiHan: 4, choLap: false })).toHaveLength(4);
  });
});

describe("màn nâng cao (quà)", () => {
  it("số liền mạch; không màn nào trùng bản đồ với 12 màn công khai", () => {
    expect(MAN_NANG_CAO.map((m) => m.so)).toEqual(MAN_NANG_CAO.map((_, i) => i + 1));
    const cu = new Set(MAN_CHOI.map((m) => m.ban.join("/")));
    expect(MAN_NANG_CAO.filter((m) => cu.has(m.ban.join("/")))).toEqual([]);
  });
  it.each(MAN_NANG_CAO.map((m) => [m.so, m] as const))("[GGD-TC-06] nâng cao %i: mẫu thắng + BFS giải được trong giới hạn", (_so, m) => {
    expect(soKhoi(m.mau)).toBeLessThanOrEqual(m.gioiHan);
    expect(chayChuongTrinh(m, m.mau)).toMatchObject({ thang: true, lyDo: null });
    const ct = timLoiGiaiNganNhat(m);
    expect(ct).not.toBeNull();
    expect(chayChuongTrinh(m, ct!).thang).toBe(true);
    if (m.choLap) expect(timLoiGiaiNganNhat({ ...m, choLap: false })).toBeNull();
  });
  it("màn có pin: có lời giải nhặt đủ pin trong giới hạn", () => {
    const coPin = [...MAN_CHOI, ...MAN_NANG_CAO].filter((x) => x.ban.some((d) => d.includes("P")));
    expect(coPin.length).toBeGreaterThanOrEqual(3);
    for (const m of coPin) {
      const ct = timLoiGiaiNganNhat(m, { nhatDuPin: true });
      expect(ct, `màn ${m.so}`).not.toBeNull();
      expect(chayChuongTrinh(m, ct!).pinNhat).toBe(chayChuongTrinh(m, ct!).tongPin);
    }
  });
});

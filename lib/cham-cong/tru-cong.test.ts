// [TRC] — trừ công khi duyệt đơn đi muộn / về sớm (28/11/2026).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { catalogByCode } from "./catalog";
import { dungNguCanhDon, KHONG_CO_DON, type DonHieuLuc } from "./don-trong-ngay";
import { computeDay, DEFAULT_RULES, type EngineAssignment } from "./engine";
import { BUOC_CONG, laSoTruCongHopLe, MUC_TRU_CONG, truCongTuHieuQua } from "./tru-cong";

const t = catalogByCode("S")!;
const ca = (dayCredit: number): EngineAssignment => ({
  templateCode: "S", segments: t.segments.map((s) => ({ start: s.start, end: s.end, kind: s.kind, place: s.place })),
  attendanceMode: "REQUIRED", soCapQuetKyVong: 1, dayCredit, isLeave: false, nominalMinutes: null, placeMode: "AT_UNITS", isOff: false,
});
const tinh = (truCong: number, a: EngineAssignment | null = ca(1)) =>
  computeDay({ assignment: a, logs: [], rules: DEFAULT_RULES, nguCanhDon: { ...KHONG_CO_DON, truCong }, coSoViecParttime: new Set<string>() });
const don = (kind: DonHieuLuc["kind"], truCong: number): DonHieuLuc => ({
  id: kind + truCong, kind, detail: "Đi muộn", startTime: "08:30", endTime: null, approvedStartTime: null, approvedEndTime: null,
  leaveDurationType: null, leavePaidRatio: null, tyLeNghiBu: null, loaiNgayNghi: null, truCong,
});

describe("[TRC] trừ công theo đơn đi muộn / về sớm", () => {
  it("[TRC-01] bước 0,25: nhận 0 và bội số tới 3; từ chối số lẻ khác, âm, quá trần", () => {
    for (const x of [0, 0.25, 0.5, 0.75, 1, 2.75, 3]) expect(laSoTruCongHopLe(x), String(x)).toBe(true);
    for (const x of [0.1, 0.3, 1.2, -0.25, 3.25, Number.NaN]) expect(laSoTruCongHopLe(x), String(x)).toBe(false);
    expect(MUC_TRU_CONG[0]).toBe(0.25);
    expect(MUC_TRU_CONG.at(-1)).toBe(3);
    expect(MUC_TRU_CONG).toHaveLength(12);
  });

  it("[TRC-02] đơn duyệt trước khi có lựa chọn (thiếu / lạ) ⇒ 0, không trừ hồi tố", () => {
    for (const x of [null, undefined, {}, { ngayTinhLai: "2026-09-14" }, { truCong: "0.5" }, { truCong: 0.3 }]) expect(truCongTuHieuQua(x)).toBe(0);
    expect(truCongTuHieuQua({ truCong: 0.75 })).toBe(0.75);
  });

  it("[TRC-03] hai đơn cùng ngày (muộn + sớm) cộng dồn; loại đơn khác không tính", () => {
    expect(dungNguCanhDon([don("LATE_EARLY", 0.25), don("LATE_EARLY", 0.5), don("REMOTE", 1)]).truCong).toBe(0.75);
  });

  it("[TRC-04] engine trừ đúng số, gắn cờ giải thích; công kế hoạch giữ nguyên", () => {
    const r = tinh(0.25);
    expect([r.dayCreditExpected, r.dayCreditEarned]).toEqual([1, 0.75]);
    expect(r.flags).toContain("TRU_CONG_THEO_DON");
    expect(r.ruleSnapshot).toMatchObject({ congBiTru: 0.25 });
  });

  it("[TRC-05] giữ nguyên (0) ⇒ đủ công, không cờ", () => {
    const r = tinh(0);
    expect(r.dayCreditEarned).toBe(1);
    expect(r.flags).not.toContain("TRU_CONG_THEO_DON");
  });

  it("[TRC-06] trừ quá công ca ⇒ 0, không âm; ngày không có ca ⇒ không đổi gì", () => {
    expect(tinh(1.5).dayCreditEarned).toBe(0);
    const khongCa = tinh(0.5, null);
    expect(khongCa.dayCreditEarned).toBe(0);
    expect(khongCa.flags).not.toContain("TRU_CONG_THEO_DON");
  });
});

describe("[TRC-W] lưới ghim dây nối", () => {
  const doc = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");
  it("[TRC-W1] action chuyển truCong xuống decideRequest và chỉ nhận cho LATE_EARLY + duyệt; trang bật ô chọn đúng loại đơn", () => {
    const action = doc("lib/cham-cong/request-actions.ts");
    // Phải là dạng VIẾT TẮT `truCong,` lấy từ đầu vào đã kiểm — `truCong: null` cũng chứa chữ đó (cấy 28/11 đã lọt bản đầu).
    expect(action).toMatch(/dieuChinh: \{[^}]*,\s*truCong\s*[,}]/);
    expect(action).toContain("const truCong = p.data.truCong ?? null;");
    expect(action).toMatch(/\(truCong !== null \|\| truTienTruc !== null\) && before && \(p\.data\.decision !== "APPROVED" \|\| before\.kind !== "LATE_EARLY"\)/);
    expect(doc("app/(admin)/admin/don-tu/page.tsx")).toContain('chonTru: r.kind !== "LATE_EARLY" ? null : r.fromDate && theoPhanCong(r.requesterId, r.fromDate) ? "TIEN" : "CONG",');
    expect(doc("app/(admin)/admin/don-tu/_components/request-sheet.tsx")).toContain("chonTru={row.chonTru}");
    // 29/11 — tiền trực của GV parttime đi cùng đường: nhận từ đầu vào đã kiểm, chuyển nguyên xuống handler.
    expect(action).toMatch(/dieuChinh: \{[^}]*,\s*truTienTruc\s*[,}]/);
    expect(action).toContain("const truTienTruc = p.data.truTienTruc ?? null;");
  });
  it("[TRC-W2] ô Ghi đè công bước 0,25 (không còn 0,5)", () => {
    const sheet = doc("app/(admin)/admin/cham-cong/_components/day-detail-sheet.tsx");
    expect(sheet.match(/step=\{BUOC_CONG\}/g)).toHaveLength(1);
    expect(sheet).not.toContain('step="0.5"');
    expect(BUOC_CONG).toBe(0.25);
  });
});

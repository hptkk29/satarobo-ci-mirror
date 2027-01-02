// [SSB-*] Sĩ số là của BUỔI. Fixture = sự cố prod 30/12/2026: buổi 15 chấm đủ 6/6, em thứ bảy vào lớp sau, đăng ký từ buổi 16.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { sessionAttendanceState, sessionsMissingAttendance } from "./attendance-pending";
import { siSoCuaBuoi, siSoTheoBuoi, type GhiDanhTinhSiSo } from "./si-so-theo-buoi";

const SAU_EM = ["a", "b", "c", "d", "e", "f"];
const em = (studentId: string, buoiBatDau: number | null = null, reserves: GhiDanhTinhSiSo["reserves"] = []): GhiDanhTinhSiSo => ({ studentId, buoiBatDau, reserves });
const LOP = [...SAU_EM.map((id) => em(id)), em("minh", 16)];
// `ClassSessionPlan.order` đếm từ 0 ⇒ buổi N có order N−1.
const buoi = (so: number) => ({
  id: `s${so}`,
  classId: "c1",
  date: new Date(Date.UTC(2026, 7, 30 + (so - 1) * 7, 8, 45)),
  plan: { order: so - 1 },
  lesson: null,
});

describe("[SSB] sĩ số theo buổi", () => {
  it("[SSB-01] buổi 15 đã chấm đủ 6 em cũ ⇒ ĐỦ, dù lớp nay có em đăng ký từ buổi 16", () => {
    const siSo = siSoCuaBuoi(LOP, buoi(15));
    expect([...siSo].sort()).toEqual(SAU_EM);
    expect(sessionAttendanceState({ markedStudentIds: SAU_EM, rosterStudentIds: siSo })).toBe("DU");
  });

  it("[SSB-02] đối chứng: buổi 16 mà chưa chấm em ấy ⇒ THIẾU", () => {
    const siSo = siSoCuaBuoi(LOP, buoi(16));
    expect(siSo.has("minh")).toBe(true);
    expect(sessionAttendanceState({ markedStudentIds: SAU_EM, rosterStudentIds: siSo })).toBe("THIEU");
  });

  it("[SSB-03] danh sách buổi nhiều lớp: chỉ buổi 16 còn nợ", () => {
    const ds = [buoi(15), buoi(16)];
    const marked = new Map(ds.map((b) => [b.id, new Set(SAU_EM)]));
    const no = sessionsMissingAttendance({ sessions: ds, markedBySession: marked, rosterBySession: siSoTheoBuoi(ds, [{ id: "c1", enrollments: LOP }]) });
    expect(no.map((b) => b.id)).toEqual(["s16"]);
  });

  it("[SSB-04] không có kế hoạch buổi thì lấy số bài; không biết số buổi thì KHÔNG loại ai", () => {
    const goc = { date: buoi(15).date, plan: null };
    expect(siSoCuaBuoi(LOP, { ...goc, lesson: { order: 15 } }).has("minh")).toBe(false);
    expect(siSoCuaBuoi(LOP, { ...goc, lesson: { order: 16 } }).has("minh")).toBe(true);
    expect(siSoCuaBuoi(LOP, { ...goc, lesson: null }).has("minh")).toBe(true);
  });

  it("[SSB-05] em bảo lưu: không tính buổi TRONG khoảng, vẫn tính buổi trước và sau khi quay lại", () => {
    const lop = [em("a", null, [{ startedAt: buoi(5).date, endedAt: buoi(8).date, isActive: false }])];
    expect([4, 6, 8].map((n) => siSoCuaBuoi(lop, buoi(n)).size)).toEqual([1, 0, 1]);
  });
});

// Các chỗ dưới đây chạm DB / RSC nên gỡ dây nối thì không ca hành vi nào đỏ. Bỏ chú thích trước khi soi.
describe("[SSB-W] mọi nơi hỏi 'đã điểm danh đủ chưa' lấy sĩ số của buổi", () => {
  const ma = (p: string) =>
    readFileSync(resolve(process.cwd(), p), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .split(/\r?\n/)
      .filter((d) => !/^\s*\/\//.test(d))
      .join("\n");
  const GV = "app/(teacher)/teacher";
  it.each([
    [`${GV}/page.tsx`, 1],
    [`${GV}/lop/page.tsx`, 1],
    [`${GV}/diem-danh/page.tsx`, 1],
    [`${GV}/nhan-xet/page.tsx`, 1],
    [`${GV}/lop/_components/hub-sessions-tab.tsx`, 1],
    [`${GV}/lop/_components/hub-reviews-tab.tsx`, 1],
    [`${GV}/lop/_actions.ts`, 1],
    ["lib/teachers/day-thay.ts", 2],
    ["lib/lms/chot-buoi.ts", 1],
    ["lib/lms/session-lifecycle.ts", 1],
    ["lib/classes/session-feedback-data.ts", 1],
    ["lib/dashboard/tuong-tac/session-gaps.ts", 1],
    ["lib/parttime/bang-phan-cong.ts", 1],
    ["app/(admin)/admin/attendance/page.tsx", 1],
  ])("[SSB-W1] %s", (tep, soLan) => {
    const src = ma(tep);
    expect(src.match(/siSo(CuaBuoi|TheoBuoi)\(/g)?.length ?? 0).toBe(soLan);
    expect(src).toContain("CHON_SI_SO_BUOI");
  });
});

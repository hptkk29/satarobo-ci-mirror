/** [VS-*] Luật thuần của «lưu bài công khai vào Sổ»: bộ đề công khai ↔ bộ đề của Sổ, hợp đồng, văn bản đồng ý. Ghi thật: `tests/disc-db/vao-so-gia-dinh.test.ts`. */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: {} }));

import { engineThat } from "@/lib/disc/engine-that";
import { BAC_HOC } from "@/lib/disc/ho-so";
import { DUONG_DAN_API_VAO_SO, PHIEN_BAN_LUU_VAO_SO, VAN_BAN_LUU_VAO_SO, duongSoGiaDinh, yeuCauVaoSoSchema } from "@/lib/disc/vao-so-hop-dong";
import { baiHopVoiBe, lopTrongSo } from "./luu-tu-cong-khai";
import type { MaBoDe } from "./kieu";

const NAM = 2026;
afterEach(() => vi.unstubAllEnvs());

describe("[VS-01] bộ đề trang công khai phát cho một lớp = bộ đề Sổ phát cho bé cùng lớp", () => {
  const o = BAC_HOC.flatMap((b): [(typeof BAC_HOC)[number], boolean | undefined][] => (b === "3" ? [[b, true], [b, false]] : [[b, undefined]]));
  it.each(["", "true"])("cờ bộ 16 câu = «%s»: mọi lớp, bé mới chưa khai năm sinh", (co) => {
    vi.stubEnv("DISC_BO_DE_16_ENABLED", co);
    const ra = o.map(([bacHoc, duDu8]) => {
      const boDe = engineThat.chonBoDe({ vai: "HS", bacHoc, duDu8, namNay: NAM })!.ma as MaBoDe;
      return [bacHoc, duDu8, baiHopVoiBe({ vaiTro: "con", lop: lopTrongSo(bacHoc), namSinh: null }, { boDe, cachLam: boDe === "MN" ? "GOC_NHIN" : "TU_LAM" }, duDu8, NAM)];
    });
    expect(ra).toHaveLength(14);
    expect(ra.filter((r) => r[2] !== true)).toEqual([]);
  });
  const be = (lop: string, namSinh: number | null) => ({ vaiTro: "con" as const, lop, namSinh });
  const MN = { boDe: "MN" as const, cachLam: "GOC_NHIN" as const };
  const TH = { boDe: "TH" as const, cachLam: "TU_LAM" as const };
  it("năm sinh THẬT trong Sổ thắng lời khai «đủ 8 tuổi» ở trang công khai, cả hai chiều", () => {
    expect(baiHopVoiBe(be("3", NAM - 7), MN, false, NAM)).toBe(true);
    expect(baiHopVoiBe(be("3", NAM - 9), MN, false, NAM)).toBe(false);
    expect(baiHopVoiBe(be("3", NAM - 7), TH, true, NAM)).toBe(false);
    expect(baiHopVoiBe(be("3", NAM - 9), TH, true, NAM)).toBe(true);
  });
  it("lời khai chỉ dùng ở lớp 3; bé nhỏ không bao giờ thành «tự làm»; sai bộ ⇒ không hợp", () => {
    expect(baiHopVoiBe(be("5", null), MN, false, NAM)).toBe(false);
    expect(baiHopVoiBe(be("2", null), TH, true, NAM)).toBe(false);
    expect(baiHopVoiBe(be("7", null), TH, undefined, NAM)).toBe(false);
    expect(baiHopVoiBe(be("3", null), TH, false, NAM)).toBe(false);
  });
});

describe("[VS-02] hợp đồng", () => {
  const bai = { maBoDe: "PH", traLoi: { a: 1 } };
  const DU = { viec: "luu", idempotencyKey: "k".repeat(22), dongY: PHIEN_BAN_LUU_VAO_SO, nguoiLon: { cach: "moi", ten: "Mẹ", vai: "me" }, baiNguoiLon: bai, con: { ai: { cach: "moi", ten: "Bin" }, bacHoc: "5", bai } };
  const ok = (v: unknown) => yeuCauVaoSoSchema.safeParse(v).success;
  it("nhận yêu cầu đủ; từ chối điểm/nhóm/userId/SĐT gửi kèm, phiên bản đồng ý cũ, không có bài nào", () => {
    expect(ok(DU)).toBe(true);
    expect(ok({ viec: "doc" })).toBe(true);
    for (const them of [{ userId: "u" }, { diem: { D: 1 } }, { soDienThoai: "09" }]) expect(ok({ ...DU, ...them })).toBe(false);
    expect(ok({ ...DU, con: { ...DU.con, studentId: "s" } })).toBe(false);
    expect(ok({ ...DU, con: { ...DU.con, ai: { cach: "moi", ten: "Bin", studentId: "s" } } })).toBe(false);
    expect(ok({ ...DU, dongY: "ban-cu" })).toBe(false);
    expect(ok({ ...DU, dongY: undefined })).toBe(false);
    expect(ok({ ...DU, baiNguoiLon: undefined, con: undefined })).toBe(false);
    expect(ok({ ...DU, nguoiLon: undefined })).toBe(false);
    expect(ok({ ...DU, nguoiLon: { cach: "moi", ten: "X", vai: "con" } })).toBe(false);
    expect(ok({ ...DU, con: { ...DU.con, ai: { cach: "moi", ten: "x".repeat(31) } } })).toBe(false);
  });
  it("đổi chữ đồng ý ⇒ phải đổi phiên bản", () => {
    expect([PHIEN_BAN_LUU_VAO_SO, createHash("sha256").update(VAN_BAN_LUU_VAO_SO).digest("hex").slice(0, 16)]).toEqual(["disc-luu-vao-so-2026-12-27", "f1d6f286b978e08a"]);
    expect(VAN_BAN_LUU_VAO_SO).not.toMatch(/chẩn đoán|IQ|năng lực|thông minh/i);
  });
  it("đường gọi của trình duyệt = hợp đồng; Sổ ở host cổng riêng (PROD) / cùng host", () => {
    expect(readFileSync("lib/disc/vao-so-goi.ts", "utf8")).toContain(`"${DUONG_DAN_API_VAO_SO}"`);
    expect(["satarobo.vn", "test.satarobo.vn", "localhost", "satarobo.vn.evil.com"].map(duongSoGiaDinh)).toEqual(["https://hocvien.satarobo.vn/disc", "/portal/disc", "/portal/disc", "/portal/disc"]);
  });
  it("hợp đồng vào trình duyệt được: không kéo engine / DB / mã máy chủ (kể cả qua `validators`)", () => {
    for (const f of ["lib/disc/vao-so-hop-dong.ts", "lib/disc/vao-so-goi.ts", "lib/disc/so-gia-dinh/validators.ts", "components/public/disc/v2/luu-vao-so.tsx"])
      for (const m of readFileSync(f, "utf8").matchAll(/from "([^"]+)"/g)) expect(m[1], f).not.toMatch(/engine|ngan-hang|\/db$|server|node:|\/ghi$|\/doc$|luu-tu-cong-khai/);
  });
  it("đường ghi không chạm CRM / Student / đo lường; máy khách không gửi sự kiện nào từ khối lưu", () => {
    const boChu = (f: string) => readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    for (const f of ["lib/disc/so-gia-dinh/luu-tu-cong-khai.ts", "app/api/disc/vao-so/route.ts", "components/public/disc/v2/luu-vao-so.tsx", "lib/disc/vao-so-goi.ts"])
      expect(boChu(f), f).not.toMatch(/\.lead\b|\.student\b|studentId|taoLead|ghiSuKien|gtag|fbq|domainEvent|console\.(log|info|warn)/);
  });
});

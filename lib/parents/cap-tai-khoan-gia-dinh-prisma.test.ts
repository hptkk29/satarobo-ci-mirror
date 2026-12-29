// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const RL = vi.hoisted(() => ({ goi: [] as string[], tuChoi: new Set<string>() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: async (a: { key: string }) => {
    RL.goi.push(a.key);
    return { success: !RL.tuChoi.has(a.key.split(":").slice(0, 3).join(":")), remaining: 0, resetAt: 0 };
  },
}));
vi.mock("@/lib/audit/log", () => ({ logUserAudit: async () => {} }));
vi.mock("@/lib/security/signing-key", () => ({ getSigningSecret: () => "khoa-ky-chi-dung-cho-test-32-ky-tu-tro-len!!" }));
vi.mock("@/lib/security/hop-bi-mat", () => ({ giaiMaBiMat: () => null, maHoaBiMat: (x: string) => x }));
vi.mock("./thu-cap-tai-khoan", () => ({
  cauHinhGuiTaiKhoanGiaDinh: () => true,
  guiThuDaCoTaiKhoan: async () => true,
  guiThuMatKhauTaiKhoan: async () => "DA_GUI",
  guiThuXacNhanTaiKhoan: async () => true,
}));

import { taoCapDeps } from "./cap-tai-khoan-gia-dinh-prisma";

const P = { phone: "84900000411", email: "qa@example.invalid" };
const deps = () => taoCapDeps({ ip: "203.0.113.5" });

describe("[FA-CAP-RL] choPhepGui — thứ tự CÓ DỪNG, không đốt hạn mức của người khác (F-C của W6b)", () => {
  beforeEach(() => {
    RL.goi = [];
    RL.tuChoi = new Set();
  });

  it("[FA-CAP-RL-1] mọi cổng qua ⇒ true; đúng ba khoá: cặp → email → toàn cục (KHÔNG có khoá theo SĐT)", async () => {
    expect(await deps().choPhepGui(P)).toBe(true);
    expect(RL.goi.map((k) => k.split(":").slice(0, 3).join(":"))).toEqual(["fa:cap:cap", "fa:cap:email", "fa:cap:toan-cuc"]);
    expect(RL.goi.some((k) => k.startsWith("fa:cap:sdt"))).toBe(false);
  });

  it("[FA-CAP-RL-2] cooldown cặp từ chối ⇒ DỪNG: không tiêu hạn mức email, không tiêu cầu chì toàn cục", async () => {
    RL.tuChoi.add("fa:cap:cap");
    expect(await deps().choPhepGui(P)).toBe(false);
    expect(RL.goi).toHaveLength(1);
  });

  it("[FA-CAP-RL-3] hạn mức email từ chối ⇒ DỪNG: không tiêu cầu chì toàn cục", async () => {
    RL.tuChoi.add("fa:cap:email");
    expect(await deps().choPhepGui(P)).toBe(false);
    expect(RL.goi.map((k) => k.split(":").slice(0, 3).join(":"))).toEqual(["fa:cap:cap", "fa:cap:email"]);
  });

  it("[FA-CAP-RL-4] cầu chì toàn cục từ chối ⇒ false và ghi MÃ lý do (không PII)", async () => {
    RL.tuChoi.add("fa:cap:toan-cuc");
    const w = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await deps().choPhepGui(P)).toBe(false);
    expect(w).toHaveBeenCalledWith("[fa:cap] cau-chi-toan-cuc-cham-tran");
    w.mockRestore();
  });

  it("[FA-CAP-RL-5] khoá giới hạn là băm — không chứa SĐT/email thô", async () => {
    await deps().choPhepGui(P);
    for (const k of RL.goi) {
      expect(k).not.toContain("900000411");
      expect(k).not.toContain("qa@example");
    }
  });
});

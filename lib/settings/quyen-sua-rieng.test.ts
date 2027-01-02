// @vitest-environment node
/**
 * [QSR-01..05] — `quyenSuaRieng` của khoá cấu hình (Owner 23/12/2026: Marketing sửa bộ quà Góc gia đình). THUẦN (giả lập `db`), đo ở tầng `service`
 * (nơi thật sự ghi): action màn Góc gia đình giả lập service nên KHÔNG chứng minh được cổng này.
 *
 * Luật: người KHÔNG phải quản trị tối cao chỉ ghi được khoá có khai `quyenSuaRieng`, chỉ qua `setGlobalSettingQuyenRieng`, và chỉ khi nêu ĐÚNG quyền
 * của khoá. Đường chung `setGlobalSetting` (màn Cấu hình vận hành) KHÔNG nới. Mỗi ca từ chối có đối chứng dương cạnh nó.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ goi: [] as string[] }));
vi.mock("@/lib/db", () => ({
  db: { systemSetting: { findUnique: async () => null, upsert: async () => { h.goi.push("systemSetting.upsert"); return null; } } },
}));
vi.mock("@/lib/audit/audit-log", () => ({ writeAudit: vi.fn(async () => { h.goi.push("audit"); }) }));
vi.mock("@/lib/cache/safe-cache", () => ({ safeCache: (f: unknown) => f, safeUpdateTag: () => undefined }));

import type { Actor } from "@/lib/auth/actor";
import { getSettingDef } from "./registry";
import { setGlobalSetting, setGlobalSettingQuyenRieng } from "./service";

const MKT = { userId: "mkt", isSuperAdmin: false, centerScope: "ALL", visibleCenterIds: [], visibleOrgUnitIds: [], isHoLevel: true, roles: [], perms: [] } as unknown as Actor;
const SA = { ...MKT, userId: "sa", isSuperAdmin: true } as unknown as Actor;
const BO_QUA = { key: "gocGiaDinh.boQua", value: { disc: { tat: true } }, reason: "Tạm dừng lời mời DISC", actorName: "Marketing" };

beforeEach(() => {
  h.goi.length = 0;
});

describe("[QSR] setGlobalSettingQuyenRieng", () => {
  it("[QSR-01] khoá Góc gia đình khai quyền riêng `goc-gia-dinh:manage` (không phải `settings:edit`)", () => {
    expect(getSettingDef("gocGiaDinh.boQua")?.quyenSuaRieng).toBe("goc-gia-dinh:manage");
  });

  it("[QSR-02] không phải quản trị tối cao + nêu đúng quyền của khoá ⇒ ghi được, kèm AuditLog", async () => {
    expect(await setGlobalSettingQuyenRieng(MKT, { ...BO_QUA, quyenDaKiem: "goc-gia-dinh:manage" })).toEqual({ ok: true });
    expect(h.goi).toEqual(["systemSetting.upsert", "audit"]);
  });

  it("[QSR-03] nêu SAI quyền ⇒ FORBIDDEN, không ghi", async () => {
    const r = await setGlobalSettingQuyenRieng(MKT, { ...BO_QUA, quyenDaKiem: "affiliates:manage" });
    expect(r).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
    expect(h.goi).toEqual([]);
  });

  it("[QSR-04] không mượn được quyền riêng để ghi khoá KHÁC (khoá không khai `quyenSuaRieng`) ⇒ FORBIDDEN; quản trị tối cao vẫn ghi được", async () => {
    const khac = { key: "hoaHong.engineBat", value: true, reason: "bật thử", actorName: "Marketing", quyenDaKiem: "goc-gia-dinh:manage" };
    expect(await setGlobalSettingQuyenRieng(MKT, khac)).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
    expect(h.goi).toEqual([]);
    expect(await setGlobalSettingQuyenRieng(SA, khac)).toEqual({ ok: true });
  });

  it("[QSR-05] đường chung `setGlobalSetting` KHÔNG nới: người không phải quản trị tối cao vẫn bị từ chối, kể cả với khoá Góc gia đình", async () => {
    expect(await setGlobalSetting(MKT, BO_QUA)).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
    expect(h.goi).toEqual([]);
    expect(await setGlobalSetting(SA, BO_QUA)).toEqual({ ok: true });
  });
});

// [QSR-W1] Lưới ghim mã nguồn: `setGlobalSettingQuyenRieng` TIN chuỗi `quyenDaKiem` của người gọi ⇒ mỗi chỗ gọi phải tự `checkPermission` ĐÚNG quyền đó
// TRƯỚC khi gọi. Hôm nay chỉ có MỘT chỗ gọi (action màn Góc gia đình). Thêm chỗ gọi thứ hai ⇒ đỏ, buộc người thêm khai vào đây có chủ đích.
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("[QSR-W1] chỗ gọi setGlobalSettingQuyenRieng", () => {
  const ACTION = "app/(admin)/admin/marketing/goc-gia-dinh/_actions.ts";
  it("đúng MỘT chỗ gọi ngoài service + test", () => {
    const ra = execSync('git grep -l "setGlobalSettingQuyenRieng(" -- "*.ts" "*.tsx"', { cwd: process.cwd(), encoding: "utf8" })
      .split("\n")
      .map((x) => x.trim())
      .filter((x) => x && !x.endsWith(".test.ts") && !x.endsWith(".test.tsx") && x !== "lib/settings/service.ts");
    expect(ra).toEqual([ACTION]);
  });

  it("chỗ gọi kiểm `checkPermission(QUYEN_SUA_GOC_GIA_DINH)` TRƯỚC lời gọi, và nêu `quyenDaKiem: QUYEN_SUA_GOC_GIA_DINH`", () => {
    const ma = readFileSync(resolve(process.cwd(), ACTION), "utf8").replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");
    const kiem = ma.indexOf("checkPermission(QUYEN_SUA_GOC_GIA_DINH)");
    const goi = ma.indexOf("setGlobalSettingQuyenRieng(");
    expect(kiem).toBeGreaterThan(-1);
    expect(goi).toBeGreaterThan(kiem);
    expect(ma.match(/quyenDaKiem: QUYEN_SUA_GOC_GIA_DINH/g)).toHaveLength(1);
    expect(ma.match(/checkPermission\(/g)).toHaveLength(1);
  });
});

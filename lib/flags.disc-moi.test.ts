/**
 * [FLAG-DISC-MOI-*] Cờ riêng DISC MỚI (`DISC_MOI_ENABLED`, W15 — lệnh Owner 06/12): mặc định TẮT, fail-closed, độc lập cờ Góc gia đình V2.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isDiscEnabled, isDiscMoiEnabled, isGocGiaDinhV2Enabled } from "./flags";

afterEach(() => vi.unstubAllEnvs());

const dat = (disc: string, moi: string | undefined, v2: string) => {
  vi.stubEnv("DISC_ENABLED", disc);
  vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", v2);
  vi.stubEnv("DISC_MOI_ENABLED", moi ?? ""); // ghi nhận giá trị gốc để unstubAllEnvs trả lại
  if (moi === undefined) delete process.env.DISC_MOI_ENABLED;
};

describe("[FLAG-DISC-MOI-01] bảng chân trị — chỉ đúng chuỗi \"true\" mới bật, và cần DISC_ENABLED", () => {
  it.each([undefined, "", "false", "TRUE", "True", "1", "yes", " true", "true "])("DISC_MOI_ENABLED=%j ⇒ TẮT", (v) => {
    dat("true", v, "true");
    expect(isDiscMoiEnabled()).toBe(false);
  });
  it("DISC_MOI_ENABLED=\"true\" + DISC_ENABLED=\"true\" ⇒ BẬT", () => {
    dat("true", "true", "");
    expect(isDiscMoiEnabled()).toBe(true);
  });
  it.each(["", "false", "TRUE"])("DISC_ENABLED=%j ⇒ TẮT dù DISC_MOI_ENABLED=\"true\"", (d) => {
    dat(d, "true", "true");
    expect(isDiscMoiEnabled()).toBe(false);
  });
});

describe("[FLAG-DISC-MOI-02] độc lập với cờ Góc gia đình V2 (ma trận 4 trạng thái)", () => {
  it.each([
    ["S1 OFF/OFF", "", "", false, false],
    ["S2 DISC MỚI ON / V2 OFF", "true", "", true, false],
    ["S3 DISC MỚI OFF / V2 ON", "", "true", false, true],
    ["S4 ON/ON", "true", "true", true, true],
  ] as const)("%s", (_t, moi, v2, kyVongMoi, kyVongV2) => {
    dat("true", moi, v2);
    expect(isDiscEnabled()).toBe(true);
    expect(isDiscMoiEnabled()).toBe(kyVongMoi);
    expect(isGocGiaDinhV2Enabled()).toBe(kyVongV2);
  });
});

describe("[FLAG-DISC-MOI-03] .env.example khai cờ, mặc định rỗng (TẮT)", () => {
  const env = readFileSync(join(process.cwd(), ".env.example"), "utf8");
  it("có đúng một dòng DISC_MOI_ENABLED=\"\"", () => {
    expect(env.match(/^DISC_MOI_ENABLED=.*$/gm)).toEqual(['DISC_MOI_ENABLED=""']);
  });
});

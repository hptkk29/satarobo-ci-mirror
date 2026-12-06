/** [HF6-W1-TAI] Tệp tải của bộ quà DISC trong kho quà Cổng PH: danh sách ĐÓNG, không ghép chuỗi người dùng vào đường dẫn. */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { DUONG_DAN_ROBOT } from "@/components/public/disc/v2/robot";
import { laTenTepHopLe } from "@/lib/portal/kho-qua/hop-dong";
import { BO_QUA_DISC } from "./disc";
import { STICKER } from "./disc-sticker";
import { NHOM_ROBOT, TEP_TAI_DISC, phanGiaiTepDisc, tenTaiDisc, tepRobot } from "./disc-tai";
import { docTepTaiDisc } from "./disc-tai-tep";

describe("[HF6-W1-TAI-01] giải tên tệp chỉ nhận giá trị trong danh sách đóng", () => {
  it("4 ảnh Robot + 12 sticker hợp lệ", () => {
    for (const ma of NHOM_ROBOT) expect(phanGiaiTepDisc(tepRobot(ma))).toEqual({ loai: "robot", ma });
    expect(STICKER).toHaveLength(12);
    for (const s of STICKER) expect(phanGiaiTepDisc(s.tep)).toEqual({ loai: "sticker", tep: s.tep });
  });
  it.each([
    "robot-x.webp",
    "robot-d",
    "ROBOT-D.WEBP",
    "robot-d.webp/../../x",
    "../../etc/passwd",
    "../brand/logo-satarobo.png",
    "..%2F..%2Fpackage.json",
    "an-mung",
    "AN-MUNG.WEBP",
    "",
    "__proto__",
    "constructor",
  ])("từ chối %s", (tep) => {
    expect(phanGiaiTepDisc(tep)).toBeNull();
  });
});

describe("[HF6-W1-TAI-02] whitelist theo món", () => {
  it("chỉ hai món có tải, id khớp catalog; thẻ = 4 ảnh Robot, hình nền = 4 ảnh Robot + 12 sticker", () => {
    const ids = BO_QUA_DISC.mon.map((m) => m.id);
    expect(Object.keys(TEP_TAI_DISC).sort()).toEqual(["hinh-nen", "the-suu-tam"]);
    for (const id of Object.keys(TEP_TAI_DISC)) expect(ids).toContain(id);
    expect(TEP_TAI_DISC["the-suu-tam"]).toHaveLength(4);
    expect(TEP_TAI_DISC["hinh-nen"]).toHaveLength(16);
    for (const s of STICKER) expect(TEP_TAI_DISC["the-suu-tam"]).not.toContain(s.tep);
  });
  it("mọi tên tệp đúng khuôn URL của hợp đồng W5; tên tải không chứa đường dẫn", () => {
    for (const t of Object.values(TEP_TAI_DISC).flat()) {
      expect(laTenTepHopLe(t), t).toBe(true);
      expect(tenTaiDisc(phanGiaiTepDisc(t)!), t).toMatch(/^[a-z0-9.-]+$/);
    }
    expect(tenTaiDisc({ loai: "robot", ma: "C" })).toBe("robot-c.webp");
  });
});

describe("[HF6-W1-TAI-03] đọc byte: chỉ tệp thật của danh sách", () => {
  it("4 ảnh Robot + 12 sticker đọc được, là WebP (RIFF…WEBP)", async () => {
    for (const ma of NHOM_ROBOT) {
      expect(existsSync(join(process.cwd(), "public", DUONG_DAN_ROBOT(ma)))).toBe(true);
      const t = await docTepTaiDisc({ loai: "robot", ma });
      expect(t?.byte.subarray(0, 4).toString("latin1")).toBe("RIFF");
      expect(t?.byte.subarray(8, 12).toString("latin1")).toBe("WEBP");
    }
    for (const s of STICKER) {
      const t = await docTepTaiDisc({ loai: "sticker", tep: s.tep });
      expect(t?.byte.subarray(8, 12).toString("latin1"), s.tep).toBe("WEBP");
    }
  });
  it("tệp không tồn tại ⇒ null (không ném)", async () => {
    expect(await docTepTaiDisc({ loai: "sticker", tep: "khong-co.webp" })).toBeNull();
  });
});

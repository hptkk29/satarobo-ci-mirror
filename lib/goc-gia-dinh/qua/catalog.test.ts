import { describe, expect, it } from "vitest";
import { NGUON_QUA } from "../hop-dong";
import { CATALOG_QUA, boQuaDangBat } from "./catalog";
import { RENDERER_QUA } from "@/components/public/goc-gia-dinh/qua/registry";

describe("catalog quà Góc gia đình", () => {
  it("[GGD-CAT-01] món đang BẬT nào cũng có renderer — không có lời hứa quà không mở được", () => {
    for (const n of NGUON_QUA) {
      for (const m of boQuaDangBat(n)?.mon ?? []) expect(Object.keys(RENDERER_QUA[n]), `${n}/${m.id}`).toContain(m.id);
    }
  });

  it("[GGD-CAT-02] id món là slug và không trùng trong một bộ", () => {
    for (const n of NGUON_QUA) {
      const ids = CATALOG_QUA[n].mon.map((m) => m.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const id of ids) expect(id).toMatch(/^[a-z0-9-]{2,40}$/);
      expect(CATALOG_QUA[n].nguon).toBe(n);
    }
  });
});

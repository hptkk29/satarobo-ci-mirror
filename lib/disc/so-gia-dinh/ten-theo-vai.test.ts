import { expect, it } from "vitest";
import { tenTheoVai } from "./vai";
it("[SG-VAI-02] không nhập tên thì gọi theo vai, trùng thì đánh số", () => {
  expect(tenTheoVai("con", [])).toBe("Bé");
  expect(tenTheoVai("con", ["Bé", "Bé 2"])).toBe("Bé 3");
  expect(tenTheoVai("me", ["Bé"])).toBe("Mẹ");
});

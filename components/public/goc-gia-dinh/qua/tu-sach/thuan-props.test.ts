/**
 * [GGD-HF6-W3] Món quà Tủ sách dựng chỉ từ PROPS (`mon`) — dùng được cả ở Public Site lẫn kho quà Cổng PH.
 * Renderer KHÔNG được tự đọc cookie/phiên/DB/thẻ quà: quyền xem/tải do TRANG CHỦ (public: thẻ `sr_qua`; Cổng PH: tài khoản) quyết trước khi dựng.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const THU_MUC = "components/public/goc-gia-dinh/qua/tu-sach";
const CAM = [
  /next\/headers/,
  /\bcookies\s*\(/,
  /document\.cookie/,
  /doc-the-qua/,
  /the-qua/,
  /@\/lib\/db\b/,
  /@\/lib\/auth\b/,
  /server-only/,
  /\bauth\s*\(/,
];

describe("[GGD-HF6-W3] renderer quà Tủ sách thuần props", () => {
  const tep = readdirSync(THU_MUC).filter((t) => /\.tsx?$/.test(t) && !/\.test\./.test(t));
  it("có đủ tệp để kiểm (không kiểm trên danh sách rỗng)", () => {
    expect(tep.length).toBeGreaterThanOrEqual(8);
  });
  it.each(tep)("%s không đọc cookie / phiên / DB / thẻ quà", (t) => {
    const nguon = readFileSync(join(THU_MUC, t), "utf8")
      .split("\n")
      .filter((d) => !/^\s*(\/\/|\*|\/\*)/.test(d))
      .join("\n");
    for (const mau of CAM) expect(nguon, `${t} khớp ${mau}`).not.toMatch(mau);
  });
});

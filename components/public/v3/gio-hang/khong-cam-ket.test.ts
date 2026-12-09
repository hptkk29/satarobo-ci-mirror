// PS-v3 — [PUB3-CK] A3 (catalogue, giỏ, thanh toán, đăng ký) KHÔNG hiển thị cam kết giảm học phí / hoàn tiền / đổi trả / quyền lợi chưa xác minh (Owner 01/12).
// Quét chữ người dùng nhìn thấy trong mã nguồn (đã bỏ chú thích). Muốn dùng một câu như vậy: phải có dẫn chứng tệp:dòng + Owner xác nhận, rồi mới sửa danh sách này.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const GOC = process.cwd();
const THU_MUC = [
  "components/public/v3/gio-hang",
  "components/public/v3/sections/catalogue",
  "components/public/v3/sections/thuong-mai",
  "components/public/v3/sections/tai-khoan",
  "components/public/v3/trang/catalogue.ts",
  "components/public/v3/trang/thuong-mai.ts",
  "components/public/v3/trang/tai-khoan.ts",
  "app/(public)/khoa-online",
  "app/(public)/hoc-cu",
  "app/(public)/gio-hang",
  "app/(public)/thanh-toan",
  "app/(public)/dang-ky",
  "app/test-ui/pub3/thuong-mai",
  "app/test-ui/pub3/catalogue",
];
const CAM = /hoàn tiền|hoàn trả|đổi trả|bảo hành|cam kết|miễn phí|trả góp|giảm học phí|anh chị em|ngay sau khi thanh toán|mở ngay|tự động trong|biên nhận/i;

function tep(p: string): string[] {
  const t = resolve(GOC, p);
  if (statSync(t).isFile()) return [t];
  return readdirSync(t).flatMap((n) => tep(join(p, n)));
}
const boChuThich = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

describe("[PUB3-CK-01] A3 không có câu cam kết chưa xác minh", () => {
  const cac = THU_MUC.filter((p) => existsSync(resolve(GOC, p))).flatMap(tep).filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\.(ts|tsx)$/.test(f));
  it("[PUB3-CK-01a] quét đủ tệp (không quét rỗng)", () => {
    expect(cac.length).toBeGreaterThan(20);
  });
  it("[PUB3-CK-01b] không tệp nào chứa cụm cấm", () => {
    const loi = cac.flatMap((f) => {
      const m = boChuThich(readFileSync(f, "utf8")).match(CAM);
      return m ? [`${relative(GOC, f).replace(/\\/g, "/")}: «${m[0]}»`] : [];
    });
    expect(loi).toEqual([]);
  });
  it("[PUB3-CK-01c] ĐỐI CHỨNG: bộ quét bắt được các câu cấm điển hình", () => {
    for (const c of ["Được hoàn tiền 100%", "Giảm học phí cho anh chị em", "Cam kết đầu ra", "Học thử miễn phí", "Khoá mở ngay sau khi thanh toán", "Biên nhận gửi qua email"]) expect(CAM.test(c), c).toBe(true);
    expect(CAM.test("Giá cuối do hệ thống tính khi thanh toán.")).toBe(false);
  });
});

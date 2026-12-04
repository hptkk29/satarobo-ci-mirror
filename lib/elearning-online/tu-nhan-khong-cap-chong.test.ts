// @vitest-environment node
/**
 * LƯỚI GHIM D6 «tự nhận miễn phí không cấp chồng lên quyền đã có» (QA-08) — chỉ ĐỌC mã nguồn trong `lib/`, không cần DB.
 *
 * ⚠️ Tách riêng khỏi `hop-dong-free-mode.test.ts` CÓ CHỦ ĐÍCH: tệp đó đọc `docs/` nên nằm trong `scripts/ci/test-chi-rieng.txt` ⇒ KHÔNG lên CI gương. Đừng thêm phép đọc
 * tệp ngoài `lib/` vào đây, kẻo lưới lại rơi khỏi gương. Ca hành vi trên DB (cũng chạy ở gương): `[ONL-FTD-08..09]` (tests/elearning/onl-free-tien-do-db.test.ts).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const doc = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");

/** Thân của một hàm export `async function <ten>` đến hàm export kế tiếp. */
function than(src: string, ten: string): string {
  const i = src.indexOf(`export async function ${ten}(`);
  if (i < 0) throw new Error("không thấy hàm " + ten);
  const j = src.indexOf("\nexport ", i + 10);
  return src.slice(i, j < 0 ? undefined : j);
}

/** Mã nguồn đã bỏ dòng chú thích — chú thích nhắc tên cờ không được tính là «đã truyền cờ». */
const boChuThich = (s: string) => s.split("\n").filter((d) => !/^\s*(\/\/|\/\*|\*)/.test(d)).join("\n");

describe("[ONL-HDF] D6 — tự nhận miễn phí không cấp chồng (lưới ghim mã nguồn)", () => {
  it("[ONL-HDF-06] 🔴 D6 NƠI GỌI: tự nhận miễn phí có ĐÚNG MỘT lời gọi `capQuyenHoc`, loại CAP_MIEN_PHI, và lời gọi đó truyền `chiKhiChuaCoDongQuyen: true`", () => {
    const body = boChuThich(than(doc("lib/elearning-online/hoc-thu-tien-do.ts"), "tuNhanKhoaMienPhi"));
    expect((body.match(/capQuyenHoc\(/g) ?? []).length).toBe(1);
    // đối tượng tham số không lồng ngoặc nhọn; nếu ai đổi hình dạng thì số khớp về 0 và ca ĐỎ (đóng, không lọt)
    const goi = body.match(/await capQuyenHoc\(db, \{[^{}]*\}\);/g) ?? [];
    expect(goi.length).toBe(1);
    expect(goi[0]).toContain('loai: "CAP_MIEN_PHI"');
    expect(goi[0]).toMatch(/[{,]\s*chiKhiChuaCoDongQuyen: true\s*[,}]/);
  });

  it("[ONL-HDF-07] 🔴 D6 LÕI: câu kiểm `chiKhiChuaCoDongQuyen` nằm TRONG giao dịch cấp quyền — SAU khoá tư vấn và câu đọc dòng quyền, TRƯỚC phép ghi đầu tiên", () => {
    const src = boChuThich(doc("lib/elearning-online/quyen-hoc-db.ts"));
    const i = src.indexOf("async function capQuyenHocMotLan(");
    const j = src.indexOf("\nexport ", i);
    expect(i).toBeGreaterThan(0);
    const than1 = src.slice(i, j);
    const viTri = (re: RegExp) => {
      const m = than1.match(new RegExp(re.source, "g")) ?? [];
      expect([re.source, m.length]).toEqual([re.source, 1]);
      return than1.search(re);
    };
    const moc = [
      viTri(/return db\.\$transaction\(async \(tx\) => \{/),
      viTri(/await khoaTuVanQuyen\(tx, input\.studentId, input\.courseId\);/),
      viTri(/const hien = await tx\.onlEntitlement\.findUnique\(/),
      viTri(/if \(input\.chiKhiChuaCoDongQuyen && hien\) return \{ ok: false, ma: "DA_CO_DONG_QUYEN"/),
      viTri(/await tx\.onlEntitlement\.create\(/),
    ];
    expect(moc).toEqual([...moc].sort((a, b) => a - b));
  });
});

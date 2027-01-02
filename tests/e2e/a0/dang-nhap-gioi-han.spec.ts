/**
 * [DNJ-05] CỔNG CHẶN TẦN SUẤT ĐĂNG NHẬP khi JavaScript không khởi động — hotfix PR #1321 (iPhone đời cũ, 29/11/2026).
 *
 * 6 lần sai liên tiếp với cùng một định danh ⇒ lần thứ 6 báo "quá nhiều lần" (`loi=qua-nhieu-lan`), không phải "sai mật khẩu".
 * Đường POST thuần `/api/dang-nhap` PHẢI đi qua cùng cổng `lib/auth.ts` (5 lượt/phút theo định danh) như đường có JavaScript.
 *
 * ⚠️ TÁCH KHỎI `dang-nhap-khong-js.spec.ts` có chủ đích. Job CI "E2E A0" đặt `LOGIN_RATELIMIT_DISABLED=1` CHO CẢ JOB (bộ e2e đăng nhập lại
 * nhiều lần bằng vài tài khoản; lý do ở `docs/no-4-job-e2e-trinh-duyet-het-gio.md`), nên trong shard thường cổng TẮT và ca này KHÔNG THỂ xanh —
 * không phải vì mã sai mà vì thứ nó đo đã bị tắt. Cách chữa KHÔNG phải nới cổng, KHÔNG phải sửa assertion:
 *   · trong shard thường (cổng tắt) ca này tự `skip` với lý do nêu rõ ở dưới;
 *   · `ci-guong/ci.yml` có MỘT bước riêng chạy đúng tệp này với `LOGIN_RATELIMIT_DISABLED: "0"` và ĐỎ nếu ca bị skip / không chạy ca nào.
 * Chạy tay: `LOGIN_RATELIMIT_DISABLED=0 pnpm exec playwright test -c playwright.a0.config.ts tests/e2e/a0/dang-nhap-gioi-han.spec.ts`
 * Môi trường: Postgres LOCAL (.env.test) như mọi spec a0.
 */
import { test, expect } from "@playwright/test";
import { resetDb, seedUser } from "../_helpers/seed";
import { testEmail } from "../_helpers/fixtures";
import { HEADER_IP_E2E } from "../../../lib/security/client-ip";

// Cổng tắt (`=== "1"`, đúng điều kiện `duocTatChanTanSuatDangNhap`) ⇒ không có gì để đo. Skip ở mức TỆP để không dựng DB/đăng nhập vô ích.
test.skip(
  process.env.LOGIN_RATELIMIT_DISABLED === "1",
  "LOGIN_RATELIMIT_DISABLED=1 (bộ shard thường chạy với cổng chặn tần suất TẮT) — ca này chỉ đo được khi cổng BẬT; chạy ở bước CI riêng với LOGIN_RATELIMIT_DISABLED=0",
);

// MỖI CA MỘT EMAIL + IP RIÊNG: bộ đếm `login:id:` (5 lượt/phút) và `login:ip:` nằm trong bộ nhớ SERVER, sống qua cả lần worker Playwright khởi động lại
// (CI `retries: 2`) ⇒ `GOC` ngẫu nhiên theo worker tách định danh giữa các lần khởi động; KHÔNG nới giới hạn lượt của server.
const GOC = Math.floor(Math.random() * 60_000);
let dem = 0;
const ipMoi = () => {
  const n = GOC * 8 + ++dem;
  return `10.${90 + (n >> 16 & 7)}.${n >> 8 & 255}.${n & 255}`;
};

// ⚠️ KHÔNG dùng `.click()` trần khi tắt JavaScript: bước chờ "ổn định" của Playwright cần `requestAnimationFrame`, mà `javaScriptEnabled: false` thì rAF
// KHÔNG BAO GIỜ chạy ⇒ click treo hết 30s. `force: true` chỉ bỏ bước chờ ấy; kết quả vẫn do các `expect` đo.
const bamDangNhap = (page: import("@playwright/test").Page) => page.getByRole("button", { name: "Đăng nhập" }).click({ force: true });

test.beforeEach(async () => {
  await resetDb();
});

test.describe("[DNJ] trình duyệt không chạy JavaScript — cổng chặn tần suất", () => {
  test.use({ javaScriptEnabled: false });

  test("[DNJ-05] 6 lần sai liên tiếp với cùng một định danh ⇒ lần thứ 6 báo 'quá nhiều lần', không phải 'sai mật khẩu'", async ({ page }) => {
    const EMAIL = testEmail("dnk-admin", `${GOC}-${++dem}`);
    await seedUser({ email: EMAIL, role: "SUPER_ADMIN" });
    await page.setExtraHTTPHeaders({ [HEADER_IP_E2E]: ipMoi() });
    for (let i = 0; i < 6; i++) {
      await page.goto("/login");
      await page.locator("#identifier").fill(EMAIL);
      await page.locator("#password").fill(`SaiMatKhau@${i}0000`);
      await bamDangNhap(page);
      await expect(page).toHaveURL(/\/login\?loi=/, { timeout: 15_000 });
    }
    await expect(page.getByText("Bạn thử quá nhiều lần, vui lòng đợi 1 phút rồi thử lại")).toBeVisible();
    expect(page.url()).toContain("loi=qua-nhieu-lan");
  });
});

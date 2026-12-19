import type { Page } from "@playwright/test";

/**
 * Bấm «Nộp bài» ở màn LÀM BÀI THI để mở hộp xác nhận — đúng theo cỡ màn hình (Figma 308:2860 / 308:3021):
 * ≥ 721px nút nằm ở khung «Danh sách câu» bên phải; ≤ 720px khung đó ẩn, «Nộp bài» nằm TRONG tờ «Danh sách câu»
 * (mở bằng liên kết «Danh sách câu» ở thanh dưới). Hộp xác nhận ở cả hai cỡ là như nhau.
 */
export async function moHopNopBai(page: Page): Promise<void> {
  const nut = page.getByRole("button", { name: "Nộp bài", exact: true });
  if (await nut.first().isVisible()) {
    await nut.first().click();
    return;
  }
  await page.getByRole("button", { name: "Danh sách câu", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Nộp bài", exact: true }).click();
}

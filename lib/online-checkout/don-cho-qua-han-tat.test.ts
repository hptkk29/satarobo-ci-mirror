// @vitest-environment node
/**
 * [KC1-B-*] Owner 30/11/2026 (KC-1 mục 5): 72 giờ chỉ là giá trị ĐỀ XUẤT — tự huỷ đơn chờ VẪN TẮT cho tới khi có quy trình đối soát tiền đến muộn an toàn.
 * Lưới này đỏ khi có người đổi mặc định hay bỏ lời cảnh báo ở màn cấu hình (phần «cron không có lịch» là `[KC1-B-03]` ở `lib/cron/dang-ky-cron.test.ts` — tệp đó đọc tệp lịch, chỉ chạy ở CI repo private). Muốn bật: xem điều kiện ở `docs/mobile-integration/DOI-SOAT-TIEN-MUON-MOB26.md` rồi mới sửa lưới.
 */
import { describe, expect, it } from "vitest";

import { nhanCuaKey } from "@/lib/settings/nhan-van-hanh";
import { SETTINGS } from "@/lib/settings/registry";

import { DE_XUAT_GIO_GIU_DON_CHO, daHetThoiHanGiu } from "./don-cho-qua-han";

const KHOA = "onlineOrder.pendingHoldHours" as const;

describe("[KC1-B] tự huỷ đơn khoá Online chờ thanh toán đang TẮT", () => {
  it("[KC1-B-01] 🔴 giá trị hiệu lực khi không ai cấu hình là 0; 0 ⇒ không đơn nào được coi là quá hạn, kể cả đơn rất cũ", () => {
    expect(SETTINGS[KHOA].default).toBe(0);
    expect(daHetThoiHanGiu(new Date(0), new Date(Date.UTC(2030, 0, 1)), SETTINGS[KHOA].default)).toBe(false);
    // đối chứng dương: hàm không mù
    expect(daHetThoiHanGiu(new Date(0), new Date(Date.UTC(2030, 0, 1)), DE_XUAT_GIO_GIU_DON_CHO)).toBe(true);
  });

  it("[KC1-B-02] 72 giờ chỉ là ĐỀ XUẤT: nằm trong khoảng cấu hình được, màn cấu hình nói rõ chưa bật + vì sao + trỏ điều kiện bật", () => {
    expect(DE_XUAT_GIO_GIU_DON_CHO).toBe(72);
    expect(SETTINGS[KHOA].schema.safeParse(DE_XUAT_GIO_GIU_DON_CHO).success).toBe(true);
    const g = nhanCuaKey(KHOA).giaiThich;
    expect(g).toContain(`ĐỀ XUẤT: ${DE_XUAT_GIO_GIU_DON_CHO} giờ`);
    expect(g).toContain("CHƯA được bật");
    expect(g).toContain("có hiệu lực NGAY");
    expect(g).toContain("Đối soát tiền đến muộn");
  });
});

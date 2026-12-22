import { describe, expect, it } from "vitest";
import { anVoiNgay } from "./nguoi-da-nghi";

const moc = new Map<string, string | null>([["thu", "2026-10-13"], ["vy", null]]);

describe("[NGHI] người đã nghỉ còn hiện tới ngày cuối làm thật", () => {
  it("[NGHI-01] người đang làm không bao giờ bị ẩn", () => expect(anVoiNgay(moc, "cuong", "2027-01-01")).toBe(false));
  it("[NGHI-02] tới hết ngày cuối còn làm: giữ lịch sử", () => {
    expect(anVoiNgay(moc, "thu", "2026-10-01")).toBe(false);
    expect(anVoiNgay(moc, "thu", "2026-10-13")).toBe(false);
  });
  it("[NGHI-03] sau ngày đó: ẩn, kể cả còn ô ca / khung ca", () => {
    expect(anVoiNgay(moc, "thu", "2026-10-14")).toBe(true);
    expect(anVoiNgay(moc, "thu", "2026-11-01")).toBe(true);
  });
  it("[NGHI-04] đã nghỉ mà không có dấu vết làm việc: ẩn mọi ngày", () => expect(anVoiNgay(moc, "vy", "2026-01-01")).toBe(true));
});

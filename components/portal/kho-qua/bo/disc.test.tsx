// @vitest-environment jsdom
/** [HF6-W1-KHO-MAN] Màn xem DISC trong kho quà Cổng PH: đủ 5 món catalog, quyền tải đi qua props (không cookie). */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

vi.mock("@/components/portal/qua-disc/tai-anh", () => ({ veRaPng: vi.fn(), taiVe: vi.fn(), taiTepTuRoute: vi.fn() }));

import { BO_QUA_DISC } from "@/lib/goc-gia-dinh/qua/disc";
import { duongTaiGocKho, quyenMon } from "@/lib/portal/kho-qua/hop-dong";
import { KHO_QUA_DISC } from "./disc";

afterEach(cleanup);
const mon = (id: string) => BO_QUA_DISC.mon.find((m) => m.id === id)!;
const dung = (id: string, tai: boolean) => {
  const R = KHO_QUA_DISC[id]!;
  return render(<R nguon="disc" mon={mon(id)} quyen={{ xem: true, tai, duongTaiGoc: tai ? duongTaiGocKho("disc", id) : null }} />);
};

describe("[HF6-W1-KHO-MAN-01] đủ 5 món", () => {
  it("đăng ký đúng 5 id của catalog, không thừa", () => {
    expect(Object.keys(KHO_QUA_DISC).sort()).toEqual(BO_QUA_DISC.mon.map((m) => m.id).sort());
  });
  it.each(BO_QUA_DISC.mon.map((m) => m.id))("%s dựng được trong khung Cổng PH", (id) => {
    dung(id, false);
    expect(screen.getByTestId("disc-khung-cong")).toBeTruthy();
  });
});

describe("[HF6-W1-KHO-MAN-02] quyền tải đi qua props", () => {
  it("thẻ + hình nền: quyền tải ⇒ có nút; không quyền ⇒ chỉ xem", () => {
    dung("the-suu-tam", true);
    expect(screen.getByTestId("disc-the-suu-tam").querySelectorAll("button")).toHaveLength(4);
    cleanup();
    dung("the-suu-tam", false);
    expect(screen.getByTestId("disc-the-suu-tam").querySelectorAll("button")).toHaveLength(0);
    cleanup();
    dung("hinh-nen", true);
    expect(screen.getByTestId("disc-hinh-nen").querySelectorAll("button")).toHaveLength(16);
    cleanup();
    dung("hinh-nen", false);
    expect(screen.getByTestId("disc-hinh-nen").querySelectorAll("button")).toHaveLength(0);
  });
  it("hồ sơ Robot: không nút tải/In; cẩm nang + 14 thử thách: đúng MỘT nút «In hoặc lưu thành PDF», không nút «Tải»", () => {
    dung("ho-so-robot", false);
    expect(screen.queryAllByRole("button").filter((b) => /Tải|In |PDF/.test(b.textContent ?? ""))).toHaveLength(0);
    cleanup();
    for (const id of ["cam-nang", "14-thu-thach"]) {
      dung(id, false);
      expect(screen.getAllByRole("button").map((b) => b.textContent), id).toEqual(["In hoặc lưu thành PDF"]);
      expect(screen.getByTestId(`disc-in-${id}`).closest(".qd-khong-in")).not.toBeNull();
      cleanup();
    }
  });
  it("hợp đồng W5: quyenMon cho món có nguồn tải ⇒ đúng đường gốc; món không có ⇒ tai=false", () => {
    const q = { duocCap: ["disc"] as const, daXacMinhSdt: false };
    expect(quyenMon(q, "disc", "hinh-nen", true)?.duongTaiGoc).toBe("/api/portal/qua-tang/tai/disc/hinh-nen");
    expect(quyenMon(q, "disc", "cam-nang", false)?.tai).toBe(false);
  });
});

// @vitest-environment jsdom
/** [HF6-W3-KHO] 5 món Tủ sách trong kho quà Cổng PH: đủ món theo catalog, dựng từ props, nằm trong khung `.page`, không cookie, không nút tải bịa. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { BO_QUA_TU_SACH } from "@/lib/goc-gia-dinh/qua/tu-sach";
import { KHO_QUA_TU_SACH } from "@/components/portal/kho-qua/bo/tu-sach";
import { TAI_TU_SACH } from "@/lib/portal/kho-qua/tai/tu-sach";
import type { QuyenMonQua } from "@/lib/portal/kho-qua/hop-dong";

afterEach(cleanup);
const QUYEN: QuyenMonQua = { xem: true, tai: false, duongTaiGoc: null };
const dung = (id: string) => {
  const R = KHO_QUA_TU_SACH[id]!;
  return render(<R nguon="tu-sach" mon={BO_QUA_TU_SACH.mon.find((m) => m.id === id)!} quyen={QUYEN} />);
};

describe("[HF6-W3-KHO-01] đủ món, đúng catalog", () => {
  it("map màn xem = đúng 5 id của catalog (không thêm, không thiếu quà)", () => {
    expect(Object.keys(KHO_QUA_TU_SACH).sort()).toEqual(BO_QUA_TU_SACH.mon.map((m) => m.id).sort());
    expect(Object.keys(KHO_QUA_TU_SACH)).toHaveLength(5);
  });
  it.each(BO_QUA_TU_SACH.mon.map((m) => m.id))("món %s dựng được, nằm trong khung Cổng", (id) => {
    dung(id);
    const khung = screen.getByTestId("tu-sach-khung-cong");
    expect(khung.className).toContain("page");
    expect((khung.textContent ?? "").length).toBeGreaterThan(50);
  });
  it("không có tệp tải bịa: nguồn tải rỗng", () => {
    expect(Object.keys(TAI_TU_SACH)).toHaveLength(0);
  });
});

describe("[HF6-W3-KHO-02] nội dung tài liệu giữ nguyên", () => {
  it("30 thử thách: 9 trang, 30 câu · 21 STEM: 21 hoạt động · Robot giấy: ≥ 4 trang A4", () => {
    dung("30-thu-thach");
    expect(document.querySelectorAll(".ggd-trang-in")).toHaveLength(9);
    expect(document.querySelectorAll(".tsq-cau > li")).toHaveLength(30);
    cleanup();
    dung("21-stem");
    expect(document.querySelectorAll(".tsq-hd")).toHaveLength(21);
    cleanup();
    dung("robot-giay");
    expect(document.querySelectorAll(".ggd-trang-in").length).toBeGreaterThanOrEqual(4);
  });
});

describe("[HF6-W3-KHO-03] nút In: 4 món in được có, trò chơi không; bấm gọi window.print", () => {
  it.each(BO_QUA_TU_SACH.mon.map((m) => [m.id, m.loai] as const))("món %s (%s)", (id, loai) => {
    dung(id);
    expect(screen.queryByTestId("tu-sach-nut-in") !== null).toBe(loai === "in");
  });
  it("bấm «In» ⇒ window.print()", () => {
    const print = vi.fn();
    vi.stubGlobal("print", print);
    dung("30-thu-thach");
    fireEvent.click(screen.getByTestId("tu-sach-nut-in"));
    expect(print).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});

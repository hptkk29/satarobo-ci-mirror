// @vitest-environment jsdom
/** [GGD-DUNG-G] Trò chơi báo «xong» đúng khi đã qua HẾT các màn, tính cả màn đã qua ở lần mở trước. */
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ thang: null as null | ((so: number) => void), daLuu: [] as number[], bao: vi.fn() }));
vi.mock("@/lib/goc-gia-dinh/bao-dung-qua", () => ({ baoDungQua: h.bao }));
vi.mock("@/components/public/goc-gia-dinh/tro-choi/tro-choi-robot", () => ({
  TroChoiRobot: (p: { onThang: (so: number) => void }) => ((h.thang = p.onThang), null),
  docTienDo: () => (h.daLuu.length ? { xong: h.daLuu, dang: 1 } : null),
}));
import { MAN_NANG_CAO } from "@/lib/goc-gia-dinh/tro-choi/man-nang-cao";
import { QuaTroChoiMoRong } from "./tro-choi-mo-rong";

const so = MAN_NANG_CAO.map((m) => m.so);
afterEach(() => {
  cleanup();
  h.bao.mockClear();
  h.daLuu = [];
});

it("bộ nhớ trình duyệt bị chặn: thắng màn cuối mới báo", () => {
  render(<QuaTroChoiMoRong />);
  act(() => so.slice(0, -1).forEach((x) => h.thang!(x)));
  expect(h.bao).not.toHaveBeenCalled();
  act(() => h.thang!(so.at(-1)!));
  expect(h.bao).toHaveBeenCalledExactlyOnceWith("tu-sach", "tro-choi-mo-rong", "xong");
});
it("các màn trước đã qua ở lần mở trước", () => {
  h.daLuu = so.slice(0, -1);
  render(<QuaTroChoiMoRong />);
  act(() => h.thang!(so.at(-1)!));
  expect(h.bao).toHaveBeenCalledTimes(1);
});

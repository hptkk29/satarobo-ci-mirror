// @vitest-environment jsdom
// [GGD-DUNG-UI] Khối «Mức dùng bộ quà»: số đúng cột, nói rõ là ẩn danh theo máy; đọc hỏng không hiện bảng số 0.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { BaoCaoDungQua } from "@/lib/goc-gia-dinh/bao-cao/dung-qua";
import { BaoCaoDungQuaView } from "./bao-cao-dung-qua";

afterEach(cleanup);
const so = (luotMo = 0, mo = 0, dung = 0, xong = 0, caBo = 0) => ({ luotMo, mo, dung, xong, caBo });
const { caBo: _bo, ...mon } = so(9, 5, 3, 2);
const bao: BaoCaoDungQua = [
  { nguon: "disc", bo: so(12, 6, 4, 2, 1), mon: [{ id: "a", ten: "Cẩm nang", ...mon }], doiTac: [{ partyId: "p1", ten: "Cô Lan", ma: "VB1", ...so(3, 2, 1, 1, 0) }], khongAff: so(9, 4, 3, 1, 1) },
  { nguon: "tu-sach", bo: so(), mon: [], doiTac: [], khongAff: so() },
];
const o = (el: HTMLElement) => [...el.querySelectorAll("td")].slice(1).map((td) => td.textContent);

describe("[GGD-DUNG-UI]", () => {
  it("cột theo thứ tự lượt mở · lượt máy mở · có dùng · xem hết · hết cả bộ, cho bộ / món / đối tác / không aff", () => {
    render(<BaoCaoDungQuaView baoCao={bao} />);
    expect(screen.getAllByRole("columnheader").slice(1).map((x) => x.textContent)).toEqual(["Lượt mở", "Lượt máy mở", "Có dùng", "Xem hết", "Hết cả bộ"]);
    expect(o(screen.getByTestId("ggd-dung-qua-disc"))).toEqual(["12", "6", "4", "2", "1"]);
    expect(o(screen.getByText("Cẩm nang").closest("tr")!)).toEqual(["9", "5", "3", "2", "—"]);
    expect(o(screen.getByTestId("ggd-dung-qua-aff-disc"))).toEqual(["3", "2", "1", "1", "0"]);
    expect(o(screen.getByText("Không qua link aff").closest("tr")!)).toEqual(["9", "4", "3", "1", "1"]);
    expect(screen.getByText(/không gắn với khách hay lead nào/)).toBeTruthy();
    expect(screen.getByText(/Khách chưa chọn hoặc từ chối cookie phân tích không được đếm/)).toBeTruthy();
  });
  it("đọc hỏng ⇒ báo, không vẽ bảng", () => {
    render(<BaoCaoDungQuaView baoCao={null} />);
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });
});

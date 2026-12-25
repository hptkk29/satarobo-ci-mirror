// @vitest-environment jsdom
// [GGD-AFF-UI] Khối «Link giới thiệu (aff) theo trang»: nhãn phải nói đúng phạm vi (luật 12) — bảng số là toàn hệ, danh sách lead chỉ cơ sở mình.
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { BaoCaoAffGocGiaDinh } from "@/lib/goc-gia-dinh/bao-cao/aff";
import { BaoCaoAffGocGiaDinhView } from "./bao-cao-aff";

afterEach(cleanup);

const dem = (lead = 0, nhanQua = 0, tuVan = 0, hocThu = 0, ghiDanh = 0) => ({ lead, nhanQua, tuVan, hocThu, ghiDanh });
const rong = { bam: 0, bamLinkHong: 0, tong: dem(), khongAff: dem(), doiTac: [] };
const bao = (p: Partial<BaoCaoAffGocGiaDinh["lead"]> = {}): BaoCaoAffGocGiaDinh => ({
  trang: [
    {
      nguon: "disc",
      bam: 41,
      bamLinkHong: 2,
      tong: dem(5, 4, 2, 1, 0),
      khongAff: dem(2, 2, 1, 0, 0),
      doiTac: [{ partyId: "p1", ten: "Cô Lan", ma: "VBRERFA8HK", bam: 30, ...dem(3, 2, 1, 1, 0) }],
    },
    { nguon: "suc-khoe", ...rong },
    { nguon: "tu-sach", ...rong },
  ],
  lead: {
    dong: [
      { id: "L1", ten: "Chị A", ngay: new Date("2026-12-20T02:00:00Z"), trang: ["disc"], boQua: ["disc"], doiTac: { ten: "Cô Lan", ma: "VBRERFA8HK" }, tuVan: true, hocThu: false, ghiDanh: false },
      { id: "L2", ten: null, ngay: new Date("2026-12-21T02:00:00Z"), trang: ["tu-sach"], boQua: [], doiTac: null, tuVan: false, hocThu: false, ghiDanh: false },
    ],
    biCat: false,
    phamVi: "GIOI_HAN",
    ...p,
  },
});

describe("[GGD-AFF-UI]", () => {
  it("bảng số: hàng trang (lượt bấm + tổng), dòng đối tác, dòng «Không qua link aff»; trang không có lead không vẽ dòng đó", () => {
    render(<BaoCaoAffGocGiaDinhView baoCao={bao()} />);
    const o = (el: HTMLElement) => [...el.querySelectorAll("td")].slice(1).map((td) => td.textContent);
    const disc = screen.getByTestId("ggd-aff-trang-disc");
    expect(o(disc)).toEqual(["41", "5", "4", "2", "1", "0"]);
    expect(disc.textContent).toContain("2 lượt bấm vào link đã thu hồi");
    expect(o(screen.getByTestId("ggd-aff-doi-tac-disc"))).toEqual(["30", "3", "2", "1", "1", "0"]);
    expect(o(screen.getByTestId("ggd-aff-khong-aff-disc"))).toEqual(["—", "2", "2", "1", "0", "0"]);
    expect(screen.queryByTestId("ggd-aff-khong-aff-tu-sach")).toBeNull();
  });

  it("danh sách lead: QLCS được nói rõ là chỉ lead cơ sở mình; lead không có tên ⇒ «Mở lead»; link đúng trang lead", () => {
    render(<BaoCaoAffGocGiaDinhView baoCao={bao()} />);
    expect(screen.getByText(/Lead điền SĐT của cơ sở bạn/)).toBeTruthy();
    expect(screen.getByText(/Lead chỉ xin quà \(chưa đồng ý tư vấn, chưa chọn cơ sở gần nhà\) chưa được chia cơ sở/)).toBeTruthy();
    const dong = screen.getAllByTestId("ggd-aff-lead");
    expect(within(dong[0]!).getByRole("link", { name: "Chị A" }).getAttribute("href")).toBe("/leads/L1");
    expect(within(dong[1]!).getByRole("link", { name: "Mở lead" }).getAttribute("href")).toBe("/leads/L2");
    expect(within(dong[0]!).getByText("Đồng ý tư vấn")).toBeTruthy();
    expect(within(dong[1]!).getByText("Chưa nhận quà")).toBeTruthy();
    expect(within(dong[1]!).getByText("Chưa đi tiếp")).toBeTruthy();
    expect(within(dong[1]!).getByText("Không qua link aff")).toBeTruthy();
  });

  it("Hội sở (TAT_CA) không bị nói là «cơ sở bạn»; danh sách bị cắt thì báo", () => {
    render(<BaoCaoAffGocGiaDinhView baoCao={bao({ phamVi: "TAT_CA", biCat: true })} />);
    expect(screen.getByText(/Lead điền SĐT \(mọi cơ sở\)/)).toBeTruthy();
    expect(screen.queryByText(/chưa được chia cơ sở/)).toBeNull();
    expect(screen.getByText(/Chỉ hiện 200 lead mới nhất/)).toBeTruthy();
  });

  it("đọc hỏng ⇒ báo lỗi, không vẽ bảng toàn số 0", () => {
    render(<BaoCaoAffGocGiaDinhView baoCao={null} />);
    expect(screen.getByRole("alert").textContent).toContain("Chưa đọc được");
    expect(screen.queryByRole("table")).toBeNull();
  });
});

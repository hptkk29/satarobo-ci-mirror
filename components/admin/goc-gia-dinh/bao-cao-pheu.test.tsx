// @vitest-environment jsdom
// [GGD-PHEU-UI] Khối phễu: số đúng cột, mẫu số 0 in «—» chứ không 0%, chưa có dữ liệu / đọc hỏng thì nói rõ và không vẽ bảng.
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { BaoCaoPheu } from "@/lib/goc-gia-dinh/bao-cao/pheu";
import { tinhPheu, tinhTaiKhoan, type DongPheu } from "@/lib/goc-gia-dinh/bao-cao/pheu-tinh";
import { BaoCaoPheuView } from "./bao-cao-pheu";

afterEach(cleanup);
const bao = (dong: DongPheu[], ngayDau: string | null = "2026-12-28", ngayDauMoc: Record<string, string> = {}): BaoCaoPheu => ({ ...tinhPheu(dong), taiKhoan: tinhTaiKhoan(dong, { ngayDau: ngayDauMoc, den: null }), ngayDau, tenDoiTac: { p1: { ten: "Cô Lan", ma: "VB1" } } });
const nhieu = (n: number, event: string, partyId: string | null = null): DongPheu[] => Array.from({ length: n }, (_, i) => ({ deviceKey: `m${i}`, feature: "disc", event, partyId, campaign: partyId && "tet-2027", persistent: true }));

describe("[GGD-PHEU-UI]", () => {
  it("bậc · máy · đi tiếp, đánh dấu chỗ rơi, tách theo đối tác", () => {
    render(<BaoCaoPheuView baoCao={bao([...nhieu(40, "family_feature_view", "p1"), ...nhieu(10, "experience_start")])} />);
    const disc = screen.getByTestId("ggd-pheu-disc");
    const hang = (ten: string) => [...within(disc).getByText(ten).closest("tr")!.querySelectorAll("td")].map((x) => x.textContent);
    expect(hang("Vào trang")).toEqual(["Vào trang", "40", "—"]);
    expect(hang("Bắt đầu làm")).toEqual(["Bắt đầu làmRơi nhiều nhất ở đây", "10", "25%"]);
    // Bậc trên không có máy nào ⇒ «—».
    expect(hang("Xem kết quả")).toEqual(["Xem kết quả", "0", "—"]);
    expect([...screen.getByTestId("ggd-pheu-doiTac-disc").querySelectorAll("td")].map((x) => x.textContent)).toEqual(["DISC · Cô Lan (VB1)", "40", "0", "0", "0"]);
    expect(screen.getByTestId("ggd-pheu-chienDich-disc").querySelector("td")!.textContent).toBe("DISC · tet-2027");
    expect(screen.getByText(/40 máy đã đồng ý cookie có xem trang/)).toBeTruthy();
    expect(screen.getByText(/chỉ tính các bộ nhận trong khoảng ngày đang lọc/)).toBeTruthy();
    expect(screen.getByText(/đếm theo lượt máy.*không gắn với khách hay lead nào.*Bắt đầu đếm từ 28\/12\/2026/)).toBeTruthy();
    expect(within(screen.getByTestId("ggd-pheu-tu-sach")).queryByRole("table")).toBeNull();
    expect(within(screen.getByText("Nhận đủ ba bộ quà").parentElement!).getByText("—")).toBeTruthy();
  });
  it("khối tài khoản: chưa từng ghi ⇒ «chưa đo», đã ghi mà khoảng này không có ⇒ 0; đứng được một mình khi ba tính năng không có lượt", () => {
    render(<BaoCaoPheuView baoCao={bao([...nhieu(4, "auth_start"), ...nhieu(1, "account_created")], "2026-12-28", { auth_start: "2026-12-28", account_created: "2026-12-29", auth_failure: "2026-12-29" })} />);
    const hang = (ten: string) => [...within(screen.getByTestId("ggd-pheu-tai-khoan")).getByText(ten).closest("tr")!.querySelectorAll("td")].slice(1).map((x) => x.textContent);
    expect(hang("Bấm tạo tài khoản hoặc đăng nhập ở Góc gia đình")).toEqual(["4", "—"]);
    expect(hang("Tạo tài khoản mới")).toEqual(["1", "25%"]);
    expect(hang("Có lần đăng nhập không được")).toEqual(["0", "0%"]);
    for (const t of ["Đăng nhập được", "Mở trang chủ hoặc trang Quà tặng trong Cổng", "Gửi phiếu đăng ký học thử", "Điền xong hồ sơ sau khi vào bằng Google"]) expect(hang(t), t).toEqual(["chưa đo", "—"]);
    expect(screen.getByText("Có số từ 28/12/2026")).toBeTruthy();
  });
  it("chưa có dòng nào ⇒ nói chưa có, không bảng, không «0%»", () => {
    const { container } = render(<BaoCaoPheuView baoCao={bao([], null)} />);
    expect(screen.getByText(/Chưa có dữ liệu/)).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
    expect(container.textContent).not.toContain("0%");
  });
  it("khoảng ngày rỗng khác với chưa từng có số", () => {
    render(<BaoCaoPheuView baoCao={bao([])} />);
    expect(screen.getByText("Không có lượt máy nào trong khoảng ngày này.")).toBeTruthy();
  });
  it("đọc hỏng ⇒ báo, không vẽ bảng", () => {
    render(<BaoCaoPheuView baoCao={null} />);
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });
});

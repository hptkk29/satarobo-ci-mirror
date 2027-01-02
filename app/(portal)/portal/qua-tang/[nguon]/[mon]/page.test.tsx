// @vitest-environment jsdom
/**
 * [KQ-XEM-*] Cổng XEM của trang chi tiết món quà trong Cổng PH (HF6 W5). Phiên, quyền, registry màn được giả.
 *   [KQ-XEM-01] bộ lạ / món lạ / món bị quản trị gỡ / món không có màn ⇒ 404
 *   [KQ-XEM-02] KHÔNG có quyền bộ ⇒ KHÔNG dựng màn món, hiện hướng dẫn nhận quà (đối chứng: có quyền ⇒ dựng)
 *   [KQ-XEM-03] có quyền ⇒ màn cổng nhận `quyen` qua props (tải chỉ khi có nguồn tải); món đang chuyển ⇒ báo «đang chuyển»
 *   [KQ-XEM-04] userId lấy từ PHIÊN, cờ của đúng bộ được truyền cho cổng phiên
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

const m = vi.hoisted(() => ({
  phien: vi.fn(),
  bo: vi.fn(),
  quyen: vi.fn(),
  moi: vi.fn(),
  man: vi.fn(),
  tai: vi.fn(),
  manCong: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => undefined }),
  notFound: () => {
    throw new Error("NEXT_404");
  },
  redirect: () => {
    throw new Error("NEXT_REDIRECT");
  },
}));
vi.mock("next/headers", () => ({ headers: async () => new Map([["host", "test.satarobo.vn"]]) }));
vi.mock("@/lib/portal/phien-mien-phi", () => ({ yeuCauPhienMienPhi: m.phien }));
vi.mock("@/lib/portal/kho-qua/quyen", () => ({
  CO_TINH_NANG_QUA: { disc: () => true, "suc-khoe": () => false, "tu-sach": () => true },
  boQuaTrongKho: m.bo,
  docQuyenKhoQua: m.quyen,
}));
vi.mock("@/lib/goc-gia-dinh/cau-hinh", () => ({ boQuaDeMoiVaCapMoi: m.moi }));
vi.mock("@/lib/portal/kho-qua/tai", () => ({ nguonTaiMon: m.tai }));
vi.mock("@/components/portal/kho-qua/registry", () => ({ manMonKho: m.man }));
vi.mock("@/components/public/goc-gia-dinh/v2/phong", () => ({ LOP_GGD2: "ggd2" }));

import Page from "./page";

const MON = { id: "robot-giay", ten: "Robot giấy tự lắp", moTa: "Mô tả", loai: "in", quyMo: "4 trang", bat: true };
const BO = { "tu-sach": { nguon: "tu-sach", ten: "Nhà phát minh nhí", moTa: "", phienBan: "1", mon: [MON] } };
function ManCong(p: { quyen: { tai: boolean; duongTaiGoc: string | null } }) {
  m.manCong(p);
  return <div data-testid="man-cong">{p.quyen.tai ? p.quyen.duongTaiGoc : "khong-tai"}</div>;
}
const mo = async (nguon: string, mon: string) => render(await Page({ params: Promise.resolve({ nguon, mon }) }));

afterEach(cleanup);
beforeEach(() => {
  m.phien.mockReset().mockResolvedValue({ userId: "u-ph" });
  m.bo.mockReset().mockResolvedValue(BO);
  m.quyen.mockReset().mockResolvedValue({ duocCap: ["tu-sach"], daXacMinhSdt: true });
  m.moi.mockReset().mockResolvedValue({ mon: [MON] });
  m.tai.mockReset().mockReturnValue(null);
  m.man.mockReset().mockReturnValue({ loai: "cong", R: ManCong });
  m.manCong.mockReset();
});

describe("[KQ-XEM] trang chi tiết món", () => {
  it("[KQ-XEM-01] bộ lạ / món lạ / món bị gỡ / không có màn ⇒ 404", async () => {
    await expect(mo("xyz", "robot-giay")).rejects.toThrow("NEXT_404");
    await expect(mo("tu-sach", "khong-co")).rejects.toThrow("NEXT_404");
    m.bo.mockResolvedValueOnce({});
    await expect(mo("tu-sach", "robot-giay")).rejects.toThrow("NEXT_404");
    m.man.mockReturnValueOnce(null);
    await expect(mo("tu-sach", "robot-giay")).rejects.toThrow("NEXT_404");
    expect(m.manCong).not.toHaveBeenCalled();
  });

  it("[KQ-XEM-02] không có quyền bộ ⇒ không dựng màn, hiện hướng dẫn nhận (đối chứng có quyền ⇒ dựng)", async () => {
    m.quyen.mockResolvedValueOnce({ duocCap: ["disc"], daXacMinhSdt: true });
    await mo("tu-sach", "robot-giay");
    expect(screen.queryByTestId("man-cong")).toBeNull();
    expect(m.manCong).not.toHaveBeenCalled();
    expect(screen.getByTestId("kho-qua-nhan").tagName).toBe("BUTTON");
    cleanup();
    await mo("tu-sach", "robot-giay");
    expect(screen.getByTestId("man-cong")).toBeTruthy();
  });

  it("[KQ-XEM-02] không có quyền + lời mời tắt ⇒ không có nút nhận", async () => {
    m.quyen.mockResolvedValueOnce({ duocCap: [], daXacMinhSdt: false });
    m.moi.mockResolvedValueOnce(null);
    await mo("tu-sach", "robot-giay");
    expect(screen.queryByTestId("kho-qua-nhan")).toBeNull();
    expect(screen.getByTestId("kho-qua-huong-dan")).toBeTruthy();
  });

  it("[KQ-XEM-03] có quyền ⇒ màn cổng nhận quyền; tải chỉ khi có nguồn tải", async () => {
    await mo("tu-sach", "robot-giay");
    expect(screen.getByTestId("man-cong").textContent).toBe("khong-tai");
    cleanup();
    m.tai.mockReturnValue({ tep: ["robot-giay.pdf"], phucVu: vi.fn() });
    await mo("tu-sach", "robot-giay");
    expect(screen.getByTestId("man-cong").textContent).toBe("/api/portal/qua-tang/tai/tu-sach/robot-giay");
  });

  it("[KQ-XEM-03] món đang chuyển ⇒ báo «đang chuyển», không dựng gì khác", async () => {
    m.man.mockReturnValue({ loai: "dang-chuyen" });
    await mo("tu-sach", "robot-giay");
    expect(screen.getByTestId("kho-qua-dang-chuyen")).toBeTruthy();
  });

  it("[KQ-XEM-04] cổng phiên nhận cờ của đúng bộ; quyền đọc theo userId của phiên", async () => {
    await mo("tu-sach", "robot-giay");
    expect(m.phien).toHaveBeenCalledWith(true);
    expect(m.quyen).toHaveBeenCalledWith("u-ph", BO);
    m.phien.mockRejectedValueOnce(new Error("NEXT_404"));
    await expect(mo("suc-khoe", "x")).rejects.toThrow("NEXT_404");
    expect(m.phien).toHaveBeenLastCalledWith(false);
  });
});

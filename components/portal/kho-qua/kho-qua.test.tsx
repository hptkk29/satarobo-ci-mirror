// @vitest-environment jsdom
/**
 * [KQ-UI-*] Kho quà trong /portal/qua-tang (HF6 W5). Mọi ca «KHÔNG thấy X» có đối chứng dương.
 *   [KQ-UI-01] đủ 15 món catalog, nhóm theo 3 bộ
 *   [KQ-UI-02] bộ ĐÃ nhận ⇒ mỗi món là link tới /portal/qua-tang/<nguon>/<mon>; bộ CHƯA nhận ⇒ món KHÔNG phải link + hướng dẫn nhận quà
 *   [KQ-UI-03] lời mời tắt ⇒ không có nút nhận (không link tới màn không có quà), vẫn có chữ hướng dẫn
 *   [KQ-UI-05] tiến độ x/tổng bộ ĐANG MỞ (2 bộ ⇒ x/2), gợi ý bộ nhận thêm được, đủ ⇒ tổng kết; không có «đang trải nghiệm»
 *   [KQ-UI-06] nút nhận: một lần bấm ⇒ gọi API tài khoản ⇒ vẽ lại kho; lỗi ⇒ báo + lối phiếu SĐT
 *   [KQ-UI-04] SĐT chưa xác minh ⇒ nói rõ; cờ route xác minh tắt (duongXacMinh null) ⇒ KHÔNG link; bật ⇒ link; đã xác minh ⇒ không hiện
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { NGUON_QUA } from "@/lib/goc-gia-dinh/hop-dong";
import { boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";
import { duongMonKho, type BoTrongKho } from "@/lib/portal/kho-qua/hop-dong";
const ve = vi.hoisted(() => ({ lai: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: ve.lai }) }));

import { KhoQua } from "./kho-qua";

afterEach(() => {
  cleanup();
  ve.lai.mockReset();
  vi.unstubAllGlobals();
});

const kho = (duocCap: readonly string[], duongNhan: string | null = "/goc-gia-dinh/qua/x"): BoTrongKho[] =>
  NGUON_QUA.map((nguon) => {
    const bo = boQuaDangBat(nguon)!;
    const cap = duocCap.includes(nguon);
    return {
      nguon,
      ten: bo.ten,
      moTa: bo.moTa,
      duocCap: cap,
      mon: bo.mon.map((m) => ({ id: m.id, ten: m.ten, moTa: m.moTa, loai: m.loai, quyMo: m.quyMo, href: duongMonKho(nguon, m.id) })),
      duongNhan: cap ? null : duongNhan,
    };
  });

describe("[KQ-UI] kho quà Cổng PH", () => {
  it("[KQ-UI-01] đủ 15 món, nhóm theo 3 bộ", () => {
    render(<KhoQua bo={kho(["disc", "suc-khoe", "tu-sach"])} daXacMinhSdt />);
    for (const n of NGUON_QUA) expect(screen.getByTestId(`kho-qua-bo-${n}`)).toBeTruthy();
    expect(screen.getAllByTestId(/^kho-qua-mon-/)).toHaveLength(15);
  });

  it("[KQ-UI-02] đã nhận ⇒ link chi tiết; chưa nhận ⇒ không link + hướng dẫn", () => {
    render(<KhoQua bo={kho(["disc"])} daXacMinhSdt />);
    const da = screen.getByTestId("kho-qua-mon-disc-hinh-nen");
    expect(da.tagName).toBe("A");
    expect(da.getAttribute("href")).toBe("/portal/qua-tang/disc/hinh-nen");
    const chua = screen.getByTestId("kho-qua-mon-tu-sach-robot-giay");
    expect(chua.tagName).not.toBe("A");
    expect(chua.querySelector("a")).toBeNull();
    const boChua = screen.getByTestId("kho-qua-bo-tu-sach");
    expect(within(boChua).getByTestId("kho-qua-nhan").tagName).toBe("BUTTON");
    expect(within(screen.getByTestId("kho-qua-bo-disc")).queryByTestId("kho-qua-huong-dan")).toBeNull();
  });

  it("[KQ-UI-03] lời mời tắt ⇒ không nút nhận, vẫn có chữ", () => {
    render(<KhoQua bo={kho([], null)} daXacMinhSdt />);
    expect(screen.queryByTestId("kho-qua-nhan")).toBeNull();
    expect(screen.getAllByText(/Bộ quà này đang tạm dừng nhận mới/)).toHaveLength(3);
    expect(screen.getByTestId("kho-qua-tien-do").textContent).toContain("đang tạm dừng nhận mới");
  });

  it("[KQ-UI-04] SĐT chưa xác minh ⇒ nói rõ, không link chết; đã xác minh ⇒ không hiện", () => {
    const { unmount } = render(<KhoQua bo={kho([])} daXacMinhSdt={false} />);
    const ds = screen.getAllByTestId("kho-qua-chua-xac-minh");
    expect(ds).toHaveLength(3);
    expect(ds[0].querySelector("a")).toBeNull();
    expect(screen.getAllByTestId("kho-qua-nhan")).toHaveLength(3);
    unmount();
    const r2 = render(<KhoQua bo={kho([])} daXacMinhSdt={false} duongXacMinh="/portal/xac-minh-sdt?callbackUrl=%2Fportal%2Fqua-tang" />);
    expect(screen.getAllByTestId("kho-qua-xac-minh")[0].getAttribute("href")).toBe("/portal/xac-minh-sdt?callbackUrl=%2Fportal%2Fqua-tang");
    r2.unmount();
    render(<KhoQua bo={kho([])} daXacMinhSdt duongXacMinh="/portal/xac-minh-sdt" />);
    expect(screen.queryByTestId("kho-qua-xac-minh")).toBeNull();
    expect(screen.queryByTestId("kho-qua-chua-xac-minh")).toBeNull();
  });

  it("[KQ-UI-05] tiến độ theo số bộ đang mở, gợi ý bộ còn lại, đủ ⇒ tổng kết", () => {
    const r1 = render(<KhoQua bo={kho(["disc"])} daXacMinhSdt />);
    const td = screen.getByTestId("kho-qua-tien-do").textContent!;
    expect(td).toContain("Đã nhận 1/3 bộ quà");
    expect(td).toContain(boQuaDangBat("tu-sach")!.ten);
    expect(td).not.toContain(boQuaDangBat("disc")!.ten);
    expect(screen.queryByTestId("kho-qua-tong-ket")).toBeNull();
    r1.unmount();
    const hai = (cap: string[]) => kho(cap).filter((b) => b.nguon !== "suc-khoe");
    const r2 = render(<KhoQua bo={hai(["disc"])} daXacMinhSdt />);
    expect(screen.getByTestId("kho-qua-tien-do").textContent).toContain("1/2");
    r2.unmount();
    const { container } = render(<KhoQua bo={hai(["disc", "tu-sach"])} daXacMinhSdt />);
    expect(screen.getByTestId("kho-qua-tong-ket").textContent).toContain("2/2");
    expect(container.textContent).not.toMatch(/đang trải nghiệm/i);
  });

  it("[KQ-UI-06] nhận ngay trong kho: một yêu cầu, xong thì vẽ lại; lỗi ⇒ báo + lối phiếu", async () => {
    const goi = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ ok: true }) }));
    vi.stubGlobal("fetch", goi);
    render(<KhoQua bo={kho(["disc", "suc-khoe"])} daXacMinhSdt={false} />);
    await act(async () => {
      fireEvent.click(screen.getByTestId("kho-qua-nhan"));
      fireEvent.click(screen.getByTestId("kho-qua-nhan"));
    });
    expect(goi).toHaveBeenCalledTimes(1);
    expect(JSON.parse((goi.mock.calls[0] as unknown as [string, { body: string }])[1].body)).toEqual({ viec: "nhan", loai: "tu-sach" });
    expect(ve.lai).toHaveBeenCalledTimes(1);
    cleanup();
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("mang"))));
    render(<KhoQua bo={kho(["disc", "suc-khoe"])} daXacMinhSdt={false} />);
    await act(async () => void fireEvent.click(screen.getByTestId("kho-qua-nhan")));
    expect(ve.lai).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("kho-qua-loi").querySelector("a")!.getAttribute("href")).toBe("/goc-gia-dinh/qua/x");
    expect((screen.getByTestId("kho-qua-nhan") as HTMLButtonElement).disabled).toBe(false);
  });

  it("không có bộ nào ⇒ không vẽ gì", () => {
    const { container } = render(<KhoQua bo={[]} daXacMinhSdt />);
    expect(container.innerHTML).toBe("");
  });
});

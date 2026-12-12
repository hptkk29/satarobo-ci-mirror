// @vitest-environment jsdom
/**
 * [KQ-UI-*] Kho quà trong /portal/qua-tang (HF6 W5). Mọi ca «KHÔNG thấy X» có đối chứng dương.
 *   [KQ-UI-01] đủ 15 món catalog, nhóm theo 3 bộ
 *   [KQ-UI-02] bộ ĐÃ nhận ⇒ mỗi món là link tới /portal/qua-tang/<nguon>/<mon>; bộ CHƯA nhận ⇒ món KHÔNG phải link + hướng dẫn nhận quà
 *   [KQ-UI-03] lời mời tắt ⇒ không có nút nhận (không link tới màn không có quà), vẫn có chữ hướng dẫn
 *   [KQ-UI-04] SĐT chưa xác minh ⇒ nói rõ; cờ route xác minh tắt (duongXacMinh null) ⇒ KHÔNG link; bật ⇒ link; đã xác minh ⇒ không hiện
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { NGUON_QUA } from "@/lib/goc-gia-dinh/hop-dong";
import { boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";
import { duongMonKho, type BoTrongKho } from "@/lib/portal/kho-qua/hop-dong";
import { KhoQua } from "./kho-qua";

afterEach(cleanup);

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
    expect(within(boChua).getByTestId("kho-qua-nhan").getAttribute("href")).toBe("/goc-gia-dinh/qua/x");
    expect(within(screen.getByTestId("kho-qua-bo-disc")).queryByTestId("kho-qua-huong-dan")).toBeNull();
  });

  it("[KQ-UI-03] lời mời tắt ⇒ không nút nhận, vẫn có chữ", () => {
    render(<KhoQua bo={kho([], null)} daXacMinhSdt />);
    expect(screen.queryByTestId("kho-qua-nhan")).toBeNull();
    expect(screen.getAllByText(/tạm dừng nhận mới/)).toHaveLength(3);
  });

  it("[KQ-UI-04] SĐT chưa xác minh ⇒ nói rõ, không link chết; đã xác minh ⇒ không hiện", () => {
    const { unmount } = render(<KhoQua bo={kho([])} daXacMinhSdt={false} />);
    const ds = screen.getAllByTestId("kho-qua-chua-xac-minh");
    expect(ds).toHaveLength(3);
    expect(ds[0].querySelector("a")).toBeNull();
    // Không hứa «quà tự hiện» khi chưa xác minh (PROD: thẻ Public Site không sang host cổng).
    expect(screen.queryByText(/quà tự hiện trong kho/)).toBeNull();
    expect(screen.getAllByTestId("kho-qua-nhan")).toHaveLength(3);
    unmount();
    const r2 = render(<KhoQua bo={kho([])} daXacMinhSdt={false} duongXacMinh="/portal/xac-minh-sdt?callbackUrl=%2Fportal%2Fqua-tang" />);
    expect(screen.getAllByTestId("kho-qua-xac-minh")[0].getAttribute("href")).toBe("/portal/xac-minh-sdt?callbackUrl=%2Fportal%2Fqua-tang");
    r2.unmount();
    render(<KhoQua bo={kho([])} daXacMinhSdt duongXacMinh="/portal/xac-minh-sdt" />);
    expect(screen.queryByTestId("kho-qua-xac-minh")).toBeNull();
    expect(screen.queryByTestId("kho-qua-chua-xac-minh")).toBeNull();
    expect(screen.getAllByText(/quà tự hiện trong kho/)).toHaveLength(3);
  });

  it("không có bộ nào ⇒ không vẽ gì", () => {
    const { container } = render(<KhoQua bo={[]} daXacMinhSdt />);
    expect(container.innerHTML).toBe("");
  });
});

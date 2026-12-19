// @vitest-environment jsdom
/**
 * [GGD-OD06-DISC-MOI] Lời mời quà trên /disc đọc mốc ẩn lời mời 24 giờ (cùng cơ chế trang quà DISC; Coordinator chốt 01/12).
 * Landing (chỉ giới thiệu): máy chủ vẫn bày, có mốc thì gỡ. Sau kết quả (có phiếu): chỉ dựng khi biết chắc KHÔNG còn mốc.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { cleanup, render, screen, act } from "@testing-library/react";
import { KHOA_AN_LOI_MOI } from "@/components/public/suc-khoe/an-loi-moi";
import { CongMocLoiMoi } from "./cong-moc-loi-moi";

const GIO = 3_600_000;
const datMoc = (conLaiMs = 23 * GIO) => window.localStorage.setItem(KHOA_AN_LOI_MOI, String(Date.now() + conLaiMs));
const noi = <span data-testid="loi-moi">Nhận quà</span>;

beforeEach(() => window.localStorage.clear());
afterEach(cleanup);

describe("[GGD-OD06-DISC-MOI] cổng mốc ở /disc", () => {
  it("landing: không mốc ⇒ có khối; HTML máy chủ luôn có khối (trang không nhảy)", () => {
    expect(renderToString(<CongMocLoiMoi cheDo="hien-som">{noi}</CongMocLoiMoi>)).toContain("Nhận quà");
    render(<CongMocLoiMoi cheDo="hien-som">{noi}</CongMocLoiMoi>);
    expect(screen.queryByTestId("loi-moi")).not.toBeNull();
  });

  it("landing: còn mốc ⇒ khối gỡ hẳn khỏi cây", async () => {
    datMoc();
    await act(async () => {
      render(<CongMocLoiMoi cheDo="hien-som">{noi}</CongMocLoiMoi>);
    });
    expect(screen.queryByTestId("loi-moi")).toBeNull();
  });

  it("sau kết quả: HTML máy chủ KHÔNG có phiếu; không mốc ⇒ có phiếu sau khi hydrate", async () => {
    expect(renderToString(<CongMocLoiMoi cheDo="cho-biet">{noi}</CongMocLoiMoi>)).not.toContain("Nhận quà");
    await act(async () => {
      render(<CongMocLoiMoi cheDo="cho-biet">{noi}</CongMocLoiMoi>);
    });
    expect(screen.queryByTestId("loi-moi")).not.toBeNull();
  });

  it("sau kết quả: còn mốc ⇒ không phiếu, không lúc nào dựng", async () => {
    datMoc();
    let tungCo = false;
    const canh = new MutationObserver(() => {
      if (document.querySelector('[data-testid="loi-moi"]')) tungCo = true;
    });
    canh.observe(document.body, { childList: true, subtree: true });
    await act(async () => {
      render(<CongMocLoiMoi cheDo="cho-biet">{noi}</CongMocLoiMoi>);
    });
    canh.disconnect();
    expect(screen.queryByTestId("loi-moi")).toBeNull();
    expect(tungCo).toBe(false);
  });

  it("mốc đã hết hạn ⇒ coi như không có mốc ở cả hai chế độ", async () => {
    datMoc(-GIO);
    await act(async () => {
      render(
        <>
          <CongMocLoiMoi cheDo="hien-som">{<i data-testid="a" />}</CongMocLoiMoi>
          <CongMocLoiMoi cheDo="cho-biet">{<i data-testid="b" />}</CongMocLoiMoi>
        </>,
      );
    });
    expect(screen.queryByTestId("a")).not.toBeNull();
    expect(screen.queryByTestId("b")).not.toBeNull();
  });
});

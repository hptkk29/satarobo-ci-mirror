// @vitest-environment jsdom
/**
 * [GGD-DISC-LD-04] Khối bộ quà trên trang giới thiệu DISC V2:
 *   a) tên món = đúng bộ đang mời (món quản trị tắt thì không nhắc), không dựng tên bé / ngày giả;
 *   b) chỉ giới thiệu: không form, không ô nhập, không nút, không liên kết (lời mời thật vẫn nằm sau kết quả; không thêm lối học thử);
 *   c) máy chủ không mời được món nào ⇒ không vẽ gì (đối chứng dương: mời được ⇒ có khối).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";
import { KhoiQuaLandingDisc } from "./landing-qua";
import { KhoiQuaLandingDiscMayChu } from "./landing-qua-may-chu";

const h = vi.hoisted(() => ({ moi: vi.fn(), an: true }));
vi.mock("@/lib/goc-gia-dinh/cau-hinh", () => ({ boQuaDeMoiVaCapMoi: h.moi }));
// Owner 05/12: lời giới thiệu bộ quà đang TẠM ẨN (mặc định); ca đối chứng dương bật lại.
vi.mock("@/lib/goc-gia-dinh/an-loi-hua-qua", () => ({ get AN_LOI_HUA_QUA() { return h.an; } }));

afterEach(() => {
  cleanup();
  h.an = true;
});

const bo = boQuaDangBat("disc")!;

describe("[GGD-DISC-LD-04] khối bộ quà", () => {
  it("a) liệt kê đúng món đang mời; bỏ một món thì không còn nhắc tên món đó", () => {
    const botMotMon = { ...bo, mon: bo.mon.slice(1) };
    render(<KhoiQuaLandingDisc boQua={botMotMon} />);
    const ds = within(screen.getByRole("list", { name: "Các món trong bộ quà" })).getAllByRole("listitem");
    expect(ds).toHaveLength(botMotMon.mon.length);
    for (const m of botMotMon.mon) expect(document.body.textContent).toContain(m.ten);
    expect(document.body.textContent).not.toContain(bo.mon[0]!.ten);
    expect(document.body.textContent).not.toMatch(/\bBin\b|Zalo|ZIP|\d+ ngày/);
  });

  it("b) không form, không ô nhập, không nút, không liên kết", () => {
    render(<KhoiQuaLandingDisc boQua={bo} />);
    const khoi = screen.getByTestId("disc-v2-khoi-qua");
    expect(khoi.querySelectorAll("form,input,button,a")).toHaveLength(0);
  });

  it("d) phần dán chỉ gồm ảnh xem trước THẬT của món đang mời + sticker thương hiệu; bỏ món nào thì mảnh của món đó mất", () => {
    const nguonAnh = () =>
      Array.from(screen.getByTestId("disc-v2-qua-dan").querySelectorAll("img")).map((i) => decodeURIComponent(i.getAttribute("src")!).replace(/^\/_next\/image\?url=/, "").split("&")[0]!);
    render(<KhoiQuaLandingDisc boQua={bo} />);
    expect(screen.getByTestId("disc-v2-qua-dan").getAttribute("aria-hidden")).toBe("true");
    const day = nguonAnh();
    for (const src of day) expect(src).toMatch(/^\/(ggd-xem-truoc\/disc-[a-z0-9-]+\.webp|portal\/sticker\/[a-z-]+\.webp)$/);
    for (const m of bo.mon.filter((x) => x.id !== "ho-so-robot")) expect(day).toContain(`/ggd-xem-truoc/disc-${m.id}.webp`);
    expect(screen.getByTestId("disc-v2-qua-dan").querySelector(".m-bia")).not.toBeNull();
    cleanup();
    render(<KhoiQuaLandingDisc boQua={{ ...bo, mon: bo.mon.filter((m) => m.id !== "hinh-nen" && m.id !== "ho-so-robot") }} />);
    const con = nguonAnh();
    expect(con).not.toContain("/ggd-xem-truoc/disc-hinh-nen.webp");
    expect(con.filter((x) => x.startsWith("/portal/sticker/"))).toEqual([]);
    expect(screen.getByTestId("disc-v2-qua-dan").querySelector(".m-bia")).toBeNull();
  });

  it("c0) Owner 05/12: mời được nhưng lời hứa đang tạm ẩn ⇒ không vẽ và không hỏi cấu hình", async () => {
    h.moi.mockResolvedValue(bo);
    expect(await KhoiQuaLandingDiscMayChu()).toBeNull();
    expect(h.moi).not.toHaveBeenCalled();
    h.moi.mockReset();
  });

  it("c) không mời được ⇒ không vẽ; mời được ⇒ có khối (đúng nguồn disc) — đối chứng dương, gỡ ẩn 05/12", async () => {
    h.an = false;
    h.moi.mockResolvedValueOnce(null);
    expect(await KhoiQuaLandingDiscMayChu()).toBeNull();
    h.moi.mockResolvedValueOnce(bo);
    render((await KhoiQuaLandingDiscMayChu())!);
    expect(screen.getByTestId("disc-v2-khoi-qua")).toBeTruthy();
    expect(h.moi).toHaveBeenLastCalledWith("disc");
  });
});

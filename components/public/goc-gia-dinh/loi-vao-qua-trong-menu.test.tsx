// @vitest-environment jsdom
// [GGD-LV] «Mở quà đã nhận» trong menu «Góc gia đình» (thanh trên + điện thoại). Không nhận cờ từ layout: hỏi máy chủ khi máy này từng
// nhận quà hoặc đang ở trang Góc gia đình V2; máy chưa từng dùng bản V2 thì không gọi mạng.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("next/navigation", () => ({ usePathname: () => "/ve-chung-toi" }));

import { MobileNavDrawer } from "@/components/sections/mobile-nav-drawer";
import { NhomGocGiaDinh } from "@/components/public/nhom-goc-gia-dinh";
import { KHOA_DA_NHAN, ghiDaNhan } from "@/lib/goc-gia-dinh/dau-da-nhan";
import { DUONG_DAN_API_QUA_DA_NHAN } from "./loi-vao-qua-trong-menu";
import { DanhDauGocGiaDinhV2 } from "./tin-hieu-v2";

let tra: unknown = { boQua: [] };
let status = 200;
const goi = vi.fn(async (_u: string) => new Response(status === 200 ? JSON.stringify(tra) : null, { status }));
beforeEach(() => {
  tra = { boQua: [] };
  status = 200;
  goi.mockClear();
  window.localStorage.clear();
  vi.stubGlobal("fetch", goi);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const MENU = [
  ["thanh trên", () => <NhomGocGiaDinh nhan="Góc gia đình" nhom={[{ ma: "disc", label: "Khám phá DISC", href: "/disc" }]} />, () => fireEvent.click(screen.getByTestId("goc-header"))],
  ["menu điện thoại", () => <MobileNavDrawer discEnabled congThongTin={{ tuSach: true, sucKhoe: true }} />, () => fireEvent.click(screen.getByRole("button", { name: "Mở menu" }))],
] as const;
const loiVao = () => [...document.querySelectorAll("[data-loi-vao-qua]")].map((a) => [a.textContent, a.getAttribute("href")]);
const doiMotNhip = () => new Promise((r) => setTimeout(r, 0));

describe.each(MENU)("[GGD-LV] %s", (_ten, ve, mo) => {
  it("máy từng nhận quà (trang tĩnh, không tín hiệu nào) ⇒ mở menu thấy đúng các lối máy chủ xác nhận", async () => {
    ghiDaNhan("disc");
    tra = { boQua: ["tu-sach", "disc", "la"] };
    render(ve());
    expect(goi).not.toHaveBeenCalled();
    mo();
    await waitFor(() => expect(loiVao()).toHaveLength(2));
    expect(goi.mock.calls.map((c) => c[0])).toEqual([DUONG_DAN_API_QUA_DA_NHAN]);
    expect(loiVao()).toEqual([
      ["Mở quà đã nhận · DISC", "/goc-gia-dinh/qua/disc"],
      ["Mở quà đã nhận · Tủ sách", "/goc-gia-dinh/qua/tu-sach"],
    ]);
  });

  it("đang ở trang Góc gia đình V2 (mất dấu ở máy) ⇒ vẫn hỏi máy chủ", async () => {
    tra = { boQua: ["suc-khoe"] };
    render(
      <>
        <DanhDauGocGiaDinhV2 />
        {ve()}
      </>,
    );
    mo();
    await waitFor(() => expect(loiVao()).toEqual([["Mở quà đã nhận · Sức khỏe", "/goc-gia-dinh/qua/suc-khoe"]]));
  });

  it("máy chủ nói không (rỗng, hoặc 404 vì cờ tắt lúc chạy) ⇒ không bày lối nào", async () => {
    ghiDaNhan("disc");
    for (const s of [200, 404]) {
      status = s;
      render(ve());
      mo();
      await waitFor(() => expect(goi).toHaveBeenCalled());
      await doiMotNhip();
      expect(loiVao()).toEqual([]);
      cleanup();
      goi.mockClear();
    }
  });

  it("máy chưa từng nhận quà, không ở trang Góc gia đình ⇒ KHÔNG gọi mạng, menu y như cũ", async () => {
    for (const dau of [null, "[]", "hong"]) {
      if (dau === null) window.localStorage.removeItem(KHOA_DA_NHAN);
      else window.localStorage.setItem(KHOA_DA_NHAN, dau);
      render(ve());
      mo();
      await doiMotNhip();
      expect(goi, String(dau)).not.toHaveBeenCalled();
      expect(loiVao()).toEqual([]);
      cleanup();
    }
  });
});

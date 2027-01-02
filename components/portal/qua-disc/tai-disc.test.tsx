// @vitest-environment jsdom
/** [HF6-W1-UI] Thẻ Robot + hình nền + sticker TRONG Cổng PH: xem và tải; mọi byte nguyên liệu đi qua route có cổng. */
import { readdirSync, readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const h = vi.hoisted(() => ({ ve: [] as Array<{ co: unknown; src: string }>, taiVe: [] as Array<{ ten: string; mon: string }>, veLoi: false }));
vi.mock("./tai-anh", () => ({
  veRaPng: async (co: unknown, src: string) => {
    h.ve.push({ co, src });
    if (h.veLoi) throw new Error("canvas");
    return new Blob(["png"]);
  },
  taiVe: (_b: Blob, ten: string, mon: string) => void h.taiVe.push({ ten, mon }),
  taiTepTuRoute: async (url: string, ten: string, mon: string) => {
    const tl = await fetch(url);
    if (!tl.ok) throw new Error("tai");
    h.taiVe.push({ ten, mon });
  },
}));

import { CO_NEN, CO_THE } from "@/lib/goc-gia-dinh/qua/disc-ve";
import { STICKER } from "@/lib/goc-gia-dinh/qua/disc-sticker";
import { CHU_STICKER_CONG, HinhNenTaiDuoc, LOI_KHONG_TAI_DUOC, TheSuuTamTaiDuoc } from "./tai-disc";

const ROBOT = [
  { ma: "D" as const, nhanVat: "Rô Xung Phong" },
  { ma: "I" as const, nhanVat: "Rô Kể Chuyện" },
  { ma: "S" as const, nhanVat: "Rô Giữ Nhịp" },
  { ma: "C" as const, nhanVat: "Rô Tỉ Mỉ" },
];

const GOC_NEN = "/api/portal/qua-tang/tai/disc/hinh-nen";
const GOC_THE = "/api/portal/qua-tang/tai/disc/the-suu-tam";
const fetchGia = vi.fn();
beforeEach(() => {
  h.ve = [];
  h.taiVe = [];
  h.veLoi = false;
  fetchGia.mockReset();
  fetchGia.mockResolvedValue({ ok: true });
  vi.stubGlobal("fetch", fetchGia);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("[HF6-W1-UI-01] hình nền + sticker", () => {
  it("đủ 4 nút hình nền + 12 nút sticker, không còn khối «Mở trong Cổng»", () => {
    render(<HinhNenTaiDuoc robot={ROBOT} duongTaiGoc={GOC_NEN} />);
    const goc = screen.getByTestId("disc-hinh-nen");
    expect(goc.querySelectorAll("button")).toHaveLength(16);
    expect(goc.querySelectorAll(".dv2-nen-xem")).toHaveLength(4);
    expect(goc.querySelector("[data-testid=disc-mo-trong-cong]")).toBeNull();
    expect(goc.textContent).toContain(CHU_STICKER_CONG);
  });
  it("tải hình nền: nguyên liệu lấy qua route có cổng, khổ 1080×2340, tên tệp đúng", async () => {
    render(<HinhNenTaiDuoc robot={ROBOT} duongTaiGoc={GOC_NEN} />);
    fireEvent.click(screen.getByTestId("disc-nen-tai-S"));
    await waitFor(() => expect(h.taiVe).toHaveLength(1));
    expect(h.ve[0]).toEqual({ co: CO_NEN, src: `${GOC_NEN}/robot-s.webp` });
    expect(h.taiVe[0]).toEqual({ ten: "hinh-nen-robot-s.png", mon: "hinh-nen" });
  });
  it("tải sticker: gọi đúng route theo tên tệp trong danh sách, không nơi nào khác", async () => {
    render(<HinhNenTaiDuoc robot={ROBOT} duongTaiGoc={GOC_NEN} />);
    const s = STICKER[2]!;
    fireEvent.click(screen.getByTestId(`disc-sticker-tai-${s.tep}`));
    await waitFor(() => expect(h.taiVe).toHaveLength(1));
    expect(fetchGia).toHaveBeenCalledWith(`${GOC_NEN}/${s.tep}`);
    expect(h.taiVe[0]).toEqual({ ten: `satarobo-${s.tep}`, mon: "hinh-nen" });
  });
  it("máy chủ từ chối (hết quyền) ⇒ nói thật, không tải ra tệp rỗng", async () => {
    fetchGia.mockResolvedValue({ ok: false });
    render(<HinhNenTaiDuoc robot={ROBOT} duongTaiGoc={GOC_NEN} />);
    fireEvent.click(screen.getByTestId(`disc-sticker-tai-${STICKER[0]!.tep}`));
    expect((await screen.findByTestId("disc-tai-loi")).textContent).toBe(LOI_KHONG_TAI_DUOC);
    expect(h.taiVe).toHaveLength(0);
  });
  it("canvas hỏng ⇒ báo lỗi, không tải", async () => {
    h.veLoi = true;
    render(<HinhNenTaiDuoc robot={ROBOT} duongTaiGoc={GOC_NEN} />);
    fireEvent.click(screen.getByTestId("disc-nen-tai-D"));
    expect((await screen.findByTestId("disc-tai-loi")).textContent).toBe(LOI_KHONG_TAI_DUOC);
    expect(h.taiVe).toHaveLength(0);
  });
});

describe("[HF6-W1-UI-02] thẻ Robot", () => {
  it("4 nút «không tên»; nút «có tên» chỉ hiện khi đã gõ tên", () => {
    render(<TheSuuTamTaiDuoc robot={ROBOT} duongTaiGoc={GOC_THE} />);
    const goc = screen.getByTestId("disc-the-suu-tam");
    expect(goc.querySelectorAll(".dv2-the-xem")).toHaveLength(4);
    expect(goc.querySelectorAll("button")).toHaveLength(4);
    fireEvent.change(goc.querySelector("input")!, { target: { value: "Bé Na" } });
    expect(goc.querySelectorAll("button")).toHaveLength(8);
  });
  it("tải thẻ: khổ 1080×1350 qua route có cổng; tên gọi không đi đâu ngoài canvas (không fetch)", async () => {
    render(<TheSuuTamTaiDuoc robot={ROBOT} duongTaiGoc={GOC_THE} />);
    fireEvent.change(screen.getByLabelText(/Tên gọi trên thẻ/), { target: { value: "Bé Na" } });
    fireEvent.click(screen.getByTestId("disc-the-co-ten-I"));
    await waitFor(() => expect(h.taiVe).toHaveLength(1));
    expect(h.ve[0]).toEqual({ co: CO_THE, src: `${GOC_THE}/robot-i.webp` });
    expect(h.taiVe[0]).toEqual({ ten: "the-robot-i.png", mon: "the-suu-tam" });
    expect(fetchGia).not.toHaveBeenCalled();
  });
});

describe("[HF6-W1-UI-04] không có quyền tải (duongTaiGoc = null) ⇒ chỉ xem", () => {
  it("thẻ và hình nền hiện đủ nhưng KHÔNG nút, KHÔNG ô nhập", () => {
    render(<TheSuuTamTaiDuoc robot={ROBOT} duongTaiGoc={null} />);
    const the = screen.getByTestId("disc-the-suu-tam");
    expect(the.querySelectorAll(".dv2-the-xem")).toHaveLength(4);
    expect(the.querySelectorAll("button, input, a[download]")).toHaveLength(0);
    cleanup();
    render(<HinhNenTaiDuoc robot={ROBOT} duongTaiGoc={null} />);
    const nen = screen.getByTestId("disc-hinh-nen");
    expect(nen.querySelectorAll(".dv2-nen-xem")).toHaveLength(4);
    expect(nen.querySelectorAll("button, input, a[download]")).toHaveLength(0);
    expect(nen.textContent).not.toMatch(/Tải /);
  });
});

describe("[HF6-W1-UI-03] lưới canh mã nguồn Cổng PH", () => {
  const THU_MUC = "components/portal/qua-disc";
  it("không đọc cookie `sr_qua`/cookies() — quyền lợi chỉ đến từ trang server của kho quà", () => {
    for (const t of readdirSync(THU_MUC).filter((x) => /\.tsx?$/.test(x) && !/\.test\./.test(x))) {
      expect(readFileSync(`${THU_MUC}/${t}`, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, ""), t).not.toMatch(/sr_qua|cookies\(|document\.cookie|studentId/);
    }
  });
});

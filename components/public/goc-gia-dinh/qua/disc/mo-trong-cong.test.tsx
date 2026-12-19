// @vitest-environment jsdom
/**
 * [HF5-F2] Public Site KHÔNG còn tải trực tiếp hình nền / sticker / thẻ Robot (Owner 02/12); thay bằng khối «Mở trong Cổng PH».
 * [HF5-F3] Món quà DISC không còn CSS in chuyên dụng.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

const h = vi.hoisted(() => ({ url: null as string | null, goi: [] as Array<[unknown, unknown]> }));
vi.mock("@/lib/email/mau-goc-gia-dinh/duong-dan-cong", () => ({
  urlCongPhuHuynh: (host: unknown, duong: unknown) => {
    h.goi.push([host, duong]);
    return h.url;
  },
}));

import { CHU_MO_TRONG_CONG, KhoiMoTrongCong } from "./mo-trong-cong";
import { HinhNenView } from "./hinh-nen";
import { TheSuuTamView } from "./the-suu-tam";
import { STICKER } from "@/lib/goc-gia-dinh/qua/disc-sticker";
import { BO_QUA_DISC } from "@/lib/goc-gia-dinh/qua/disc";

const ROBOT = [
  { ma: "D" as const, nhanVat: "Rô Xung Phong" },
  { ma: "I" as const, nhanVat: "Rô Kể Chuyện" },
  { ma: "S" as const, nhanVat: "Rô Giữ Nhịp" },
  { ma: "C" as const, nhanVat: "Rô Tỉ Mỉ" },
];

afterEach(() => {
  cleanup();
  h.url = null;
  h.goi = [];
});

describe("[HF5-F2] khối «Mở trong Cổng PH»", () => {
  it("href null (TEST/dev chưa có đích đã đo) ⇒ chỉ lời nói thật, KHÔNG link giả", () => {
    render(<KhoiMoTrongCong href={null} />);
    expect(screen.getByTestId("disc-mo-trong-cong").textContent).toContain(CHU_MO_TRONG_CONG);
    expect(screen.queryByTestId("disc-mo-trong-cong-lk")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });
  it("có href ⇒ một link đúng đích", () => {
    render(<KhoiMoTrongCong href="https://hocvien.satarobo.vn/qua-tang" />);
    expect(screen.getByTestId("disc-mo-trong-cong-lk").getAttribute("href")).toBe("https://hocvien.satarobo.vn/qua-tang");
  });
  it("chữ KHÔNG hứa «tải trong cổng» (cổng chưa có màn tải các ảnh này)", () => {
    expect(CHU_MO_TRONG_CONG).not.toMatch(/tải (về )?(trong|ở|tại) (Cổng|tài khoản)/i);
  });
});

describe.each([
  ["hình nền + sticker", () => <HinhNenView robot={ROBOT} />, "disc-hinh-nen"],
  ["thẻ sưu tầm", () => <TheSuuTamView robot={ROBOT} />, "disc-the-suu-tam"],
])("[HF5-F2] %s: chỉ xem trước, không tải", (_ten, ve, testId) => {
  it("không nút, không link tải, không chữ «Tải», không ô nhập; có khối Cổng PH", () => {
    const { container } = render(ve());
    const goc = screen.getByTestId(testId);
    expect(goc.querySelectorAll("button")).toHaveLength(0);
    expect(goc.querySelectorAll("a[download], input")).toHaveLength(0);
    expect(goc.textContent).not.toMatch(/Tải /);
    expect(container.querySelector("[data-testid=disc-mo-trong-cong]")).not.toBeNull();
    expect(h.goi.at(-1)?.[1]).toBe("/qua-tang");
  });
  it("đích do helper W5 quyết (`urlCongPhuHuynh`): có URL ⇒ link; không ⇒ ẩn", () => {
    h.url = "https://hocvien.satarobo.vn/qua-tang";
    render(ve());
    expect(screen.getByTestId("disc-mo-trong-cong-lk").getAttribute("href")).toBe(h.url);
  });
});

describe("[HF5-F2] xem trước vẫn đủ món (quyền lợi giữ nguyên)", () => {
  it("4 hình nền + 12 sticker vẫn hiện; 4 thẻ vẫn hiện", () => {
    render(<HinhNenView robot={ROBOT} />);
    const nen = screen.getByTestId("disc-hinh-nen");
    expect(nen.querySelectorAll(".dv2-nen-xem")).toHaveLength(4);
    expect(STICKER).toHaveLength(12);
    for (const s of STICKER) expect(nen.querySelector(`img[alt="${s.ten}"]`)).not.toBeNull();
    cleanup();
    render(<TheSuuTamView robot={ROBOT} />);
    expect(screen.getByTestId("disc-the-suu-tam").querySelectorAll(".dv2-the-xem")).toHaveLength(4);
  });
  it("hai món vẫn nằm trong bộ quà DISC và đang bật; chữ mô tả không còn nói «tải»", () => {
    const mon = BO_QUA_DISC.mon.filter((m) => m.id === "the-suu-tam" || m.id === "hinh-nen");
    expect(mon.map((m) => [m.id, m.bat])).toEqual([["the-suu-tam", true], ["hinh-nen", true]]);
    for (const m of mon) expect(m.moTa).not.toMatch(/tải|PNG/i);
  });
});

describe("[HF5-F2/F3] lưới canh mã nguồn", () => {
  const THU_MUC = "components/public/goc-gia-dinh/qua/disc";
  it("không còn mã tải ảnh (tai-anh.ts đã gỡ) hay thuộc tính download ở món quà DISC", () => {
    expect(existsSync(`${THU_MUC}/tai-anh.ts`)).toBe(false);
    for (const t of readdirSync(THU_MUC).filter((x) => /\.tsx?$/.test(x) && !/\.test\./.test(x))) {
      const s = readFileSync(`${THU_MUC}/${t}`, "utf8");
      expect(s, t).not.toMatch(/\bdownload=|taiVe\(|veRaPng\(|gift_download/);
    }
  });
  it.each(["disc.css", "disc-ket-qua.css", "disc-qua.css", "disc-v2.css"])("app/(public)/pub-design/%s: không còn CSS in", (tep) => {
    expect(readFileSync(`app/(public)/pub-design/${tep}`, "utf8")).not.toMatch(/@media\s+print|@page\b/);
  });
});

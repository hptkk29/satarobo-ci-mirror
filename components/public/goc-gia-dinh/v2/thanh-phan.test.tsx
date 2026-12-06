// @vitest-environment jsdom
/** [GGD2-TP-*] Sáu thành phần dùng chung theo Figma + tờ trượt đáy của phiếu quà trên điện thoại. */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("next/link", () => ({ default: ({ prefetch: _boQua, ...p }: { prefetch?: boolean; href: string; children?: React.ReactNode }) => <a {...p}>{p.children}</a> }));

import { ORobot } from "./o-robot";
import { TienDoKhaoSat } from "./tien-do-khao-sat";
import { MucSucKhoe } from "./muc-suc-khoe";
import { BiaChu, MonQuaV2 } from "./mon-qua";
import { TamDay } from "./tam-day";
import { KhoiNhanQua } from "../khoi-nhan-qua";
import { NUT_DONG_Y_NHAN_QUA, THONG_BAO_MUC_DICH_NHAN_QUA, VAN_BAN_DONG_Y, type BoQua } from "@/lib/goc-gia-dinh/hop-dong";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  delete (window as { matchMedia?: unknown }).matchMedia;
});

describe("SR/Family Robot Slot", () => {
  it("[GGD2-TP-01] chữ lấy từ nơi gọi; ảnh mặc định đúng Robot của màn kết quả; cỡ S không mang dòng phụ", () => {
    const { container, rerender } = render(<ORobot nhom="D" co="L" ten="Tên thử" phu="Dòng phụ" />);
    expect(screen.getByText("Tên thử")).toBeTruthy();
    expect(screen.getByText("Dòng phụ")).toBeTruthy();
    expect(decodeURIComponent(container.querySelector(".g2-robot-anh img")!.getAttribute("src")!)).toContain("3d425f2a2c063a1916225676ca19f4f4");
    rerender(<ORobot nhom="BDH" co="S" ten="Bạn" phu="Dòng phụ" />);
    expect(screen.queryByText("Dòng phụ")).toBeNull();
    expect(container.querySelector(".g2-robot-anh img")!.getAttribute("src")).toBe("/portal/sticker/chao.webp");
  });
});

describe("SR/Survey Progress", () => {
  it("[GGD2-TP-02] aria-valuenow = số câu ĐÃ trả lời (kẹp trong 0..tổng), thanh dài đúng tỉ lệ", () => {
    const { rerender } = render(<TienDoKhaoSat tenPhan="Phần thử" cauHienTai={25} daTraLoi={22} tong={44} />);
    const thanh = screen.getByRole("progressbar");
    expect([thanh.getAttribute("aria-valuenow"), thanh.getAttribute("aria-valuemax"), thanh.getAttribute("aria-label")]).toEqual(["22", "44", "Phần thử"]);
    expect((thanh.firstChild as HTMLElement).style.width).toBe("50%");
    expect(document.body.textContent).toContain("Câu 25 / 44");
    rerender(<TienDoKhaoSat tenPhan="Phần thử" cauHienTai={1} daTraLoi={99} tong={44} />);
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("44");
  });
});

describe("SR/Health Level", () => {
  it("[GGD2-TP-03] chỉ in chữ được đưa vào (không có chữ mẫu của Figma) và luôn có biểu tượng + chữ mức", () => {
    const { container } = render(
      <MucSucKhoe muc="khan-cap" nhan="Nhãn mức" tieuDe="Tiêu đề">
        Diễn giải
      </MucSucKhoe>,
    );
    expect(container.textContent).toBe("Nhãn mứcTiêu đềDiễn giải");
    expect(container.querySelector(".g2-muc-hinh svg")).not.toBeNull();
    expect(container.querySelector('[data-muc="khan-cap"]')).not.toBeNull();
  });
});

describe("SR/Gift Item", () => {
  const chung = { bo: "disc" as const, ten: "Món thử", dinhDang: "Xem và in", bia: <BiaChu bo="disc" dau="Bộ" ten="Món thử" />, href: "/goc-gia-dinh/qua/disc/a" };

  it("[GGD2-TP-04] không truyền tệp tải ⇒ không có «Tải xuống»; có truyền thì là liên kết tải thật", () => {
    const r = render(<MonQuaV2 {...chung} />);
    expect(screen.queryByText(/Tải xuống/)).toBeNull();
    expect(screen.getByRole("link", { name: "Mở ngay: Món thử" }).getAttribute("href")).toBe(chung.href);
    r.rerender(<MonQuaV2 {...chung} tai={{ href: "/tep.webp", tenTep: "tep.webp" }} />);
    expect(screen.getByRole("link", { name: "Tải xuống: Món thử" }).getAttribute("download")).toBe("tep.webp");
  });

  it("[GGD2-TP-05] không khả dụng ⇒ nút tắt, không còn đường vào (kể cả bấm bìa), có câu giải thích", () => {
    const { container } = render(<MonQuaV2 {...chung} trangThai={{ kieu: "khong-kha-dung", lyDo: "Lý do thử" }} />);
    expect((screen.getByRole("button", { name: "Mở ngay" }) as HTMLButtonElement).disabled).toBe(true);
    expect(container.querySelectorAll("a")).toHaveLength(0);
    expect(container.textContent).toContain("Lý do thử");
  });
});

describe("SR/Bottom Sheet", () => {
  it("[GGD2-TP-06] nút X và Esc thu gọn; thu gọn thì nội dung VẪN trong cây và có thanh mở lại", () => {
    const thuGon = vi.fn();
    const moLai = vi.fn();
    const ve = (trangThai: "mo" | "dong-nhe") => (
      <TamDay trangThai={trangThai} tieuDe="Tờ thử" onThuGon={thuGon} onMoLai={moLai}>
        <input aria-label="Ô thử" defaultValue="" />
      </TamDay>
    );
    const r = render(ve("mo"));
    const hop = document.querySelector("dialog")!;
    expect(hop.hasAttribute("open")).toBe(true);
    fireEvent.change(screen.getByLabelText("Ô thử"), { target: { value: "giữ lại" } });
    fireEvent.click(screen.getByRole("button", { name: "Đóng", hidden: true }));
    fireEvent(hop, new Event("cancel", { cancelable: true }));
    expect(thuGon).toHaveBeenCalledTimes(2);
    r.rerender(ve("dong-nhe"));
    expect(hop.hasAttribute("open")).toBe(false);
    expect((document.querySelector('[aria-label="Ô thử"]') as HTMLInputElement).value).toBe("giữ lại");
    fireEvent.click(screen.getByRole("button", { name: /Chạm để mở lại/ }));
    expect(moLai).toHaveBeenCalledTimes(1);
  });

  it("[GGD2-TP-12] banner cookie đang hiện ⇒ thanh thu gọn đứng TRÊN banner; không có banner thì sát đáy", () => {
    const ve = () => (
      <TamDay trangThai="dong-nhe" tieuDe="Tờ thử" onThuGon={() => {}} onMoLai={() => {}}>
        x
      </TamDay>
    );
    const r = render(ve());
    expect((document.querySelector(".g2-tam-nho") as HTMLElement).style.bottom).toBe("0px");
    r.unmount();
    const banner = document.createElement("div");
    banner.setAttribute("aria-labelledby", "cookie-consent-title");
    banner.getBoundingClientRect = () => ({ height: 143 }) as DOMRect;
    document.body.appendChild(banner);
    render(ve());
    expect((document.querySelector(".g2-tam-nho") as HTMLElement).style.bottom).toBe("143px");
    banner.remove();
  });

  it("[GGD2-TP-07] OD-06: cảnh báo y tế (và khoảng trước khi JS chạy) ẩn cả tờ lẫn thanh thu gọn; không có cảnh báo thì không ẩn", () => {
    const css = readFileSync(resolve(process.cwd(), "app/(public)/pub-design/ggd2-tam-day.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const luat = [...css.matchAll(/^([^{}\n]*(?:data-canh-bao-y-te|data-ggd-an-loi-moi)[^{}\n]*)\{display:none!important\}/gm)].map((m) => m[1]!);
    expect(luat).toHaveLength(2);
    const an = (sel: string) => luat.some((l) => document.querySelector(sel)!.matches(l));
    const trang = (them: string) => {
      document.body.innerHTML = `<div class="page"><div class="ggd2"><dialog class="g2-tam"></dialog><button class="g2-tam-nho"></button></div>${them}</div>`;
    };
    trang("");
    expect([an(".g2-tam"), an(".g2-tam-nho")]).toEqual([false, false]);
    trang('<span data-canh-bao-y-te=""></span>');
    expect([an(".g2-tam"), an(".g2-tam-nho")]).toEqual([true, true]);
    trang("");
    document.documentElement.setAttribute("data-ggd-an-loi-moi", "");
    expect([an(".g2-tam"), an(".g2-tam-nho")]).toEqual([true, true]);
    document.documentElement.removeAttribute("data-ggd-an-loi-moi");
    document.body.innerHTML = "";
  });
});

const BO: BoQua = { nguon: "tu-sach", ten: "Bộ thử", moTa: "Mô tả bộ.", phienBan: "1", mon: [{ id: "a", ten: "Món A", moTa: "a", loai: "xem", quyMo: "12 trang", bat: true }] };

describe("SR/Lead Form: phiếu bày sẵn ở mọi cỡ màn (Owner 01/12)", () => {
  const diDong = (co: boolean) => {
    window.matchMedia = ((q: string) => ({ matches: co, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
  };
  const sdt = () => document.querySelector<HTMLInputElement>('input[type="tel"]')!;

  it.each([
    ["điện thoại", true],
    ["màn rộng", false],
  ])("[GGD2-TP-08] %s: phiếu có NGAY, không nút «Nhận quà» để bấm, không tờ trượt, không «Để sau»; số đã gõ giữ nguyên", (_t, co) => {
    diDong(co);
    render(<KhoiNhanQua boQua={BO} nguCanh="ket-qua" />);
    expect(document.querySelector("dialog")).toBeNull();
    expect(document.querySelector("form")).not.toBeNull();
    expect(screen.queryByRole("button", { name: "Nhận quà" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Để sau/, hidden: true })).toBeNull();
    expect(document.body.textContent).not.toMatch(/Để sau|Chạm để mở lại/);
    fireEvent.change(sdt(), { target: { value: "0905123456" } });
    expect(sdt().value).toBe("0905123456");
    expect(document.activeElement).not.toBe(sdt());
  });

  it("[GGD2-TP-09] ĐỐI CHỨNG hai cỡ màn: cùng một phiếu, không tờ; không còn ô tích nào (nút = đồng ý)", () => {
    for (const co of [true, false]) {
      diDong(co);
      const r = render(<KhoiNhanQua boQua={BO} nguCanh="ket-qua" />);
      expect(document.querySelector("dialog")).toBeNull();
      expect(sdt()).not.toBeNull();
      expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
      r.unmount();
    }
  });

  it("[GGD2-TP-11] Owner 02/12 mục 2: KHÔNG còn ô tích; mục đích + nút «Đồng ý và nhận quà» = hành động đồng ý; không ô nhận tin / tư vấn", () => {
    diDong(false);
    render(<KhoiNhanQua boQua={BO} nguCanh="ket-qua" />);
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
    expect(screen.getByText(THONG_BAO_MUC_DICH_NHAN_QUA)).toBeTruthy();
    expect(VAN_BAN_DONG_Y.xuLy).toBe(`${NUT_DONG_Y_NHAN_QUA} — ${THONG_BAO_MUC_DICH_NHAN_QUA}`);
    expect(screen.getAllByRole("button", { name: NUT_DONG_Y_NHAN_QUA })).toHaveLength(1);
  });

  it("[GGD2-TP-10] phiếu không hứa điều chưa có (Zalo/OTP mở lại, gọi lại trong 30 phút) và không báo số đã tồn tại", () => {
    diDong(false);
    render(<KhoiNhanQua boQua={BO} nguCanh="ket-qua" />);
    expect(document.body.textContent).not.toMatch(/qua Zalo số|đường dẫn mở lại|30 phút|OTP|đã có trong hệ thống|đã được nhận bằng số/i);
  });
});

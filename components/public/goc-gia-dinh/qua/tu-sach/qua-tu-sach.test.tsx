// @vitest-environment jsdom
/** [GGD-QUI-*] Dựng THẬT từng món: đủ số mục, đáp án nằm ở trang riêng, mỗi trang in là một khối `ggd-trang-in`. */
import { readFileSync } from "node:fs";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { BO_QUA_TU_SACH } from "@/lib/goc-gia-dinh/qua/tu-sach";
import { THU_THACH } from "@/lib/goc-gia-dinh/qua/tu-sach-thu-thach";
import { BUOC_LAP, LE_MAU } from "@/lib/goc-gia-dinh/qua/tu-sach-robot-giay";
import { MON_QUA_TU_SACH } from ".";
import { SO_ANG_TEN } from "./robot-giay-ang-ten.so";
import { datDongYPhanTich } from "../../../../../tests/_helpers/dong-y-phan-tich";

// Sự kiện chỉ được ghi khi khách đã đồng ý cookie phân tích.
beforeEach(() => datDongYPhanTich());

afterEach(cleanup);
const dung = (id: string) => {
  const R = MON_QUA_TU_SACH[id]!;
  const { container } = render(<R mon={BO_QUA_TU_SACH.mon.find((m) => m.id === id)!} />);
  return { container, trang: [...container.querySelectorAll(".ggd-trang-in")] };
};

describe("[GGD-QUI] bộ quà", () => {
  it("30 thử thách: 6 trang đề + 3 trang đáp án; trang đề KHÔNG chứa lời giải", () => {
    const { container, trang } = dung("30-thu-thach");
    expect(trang).toHaveLength(9);
    expect(container.querySelectorAll(".tsq-cau > li")).toHaveLength(30);
    expect(container.querySelectorAll(".tsq-dap > li")).toHaveLength(30);
    const de = trang.slice(0, 6).map((t) => t.textContent).join(" ");
    for (const c of THU_THACH) expect(de, c.id).not.toContain(c.giai);
    expect(container.innerHTML).not.toContain("undefined");
  });
  it("[GGD-QUI-IN] không món nào bọc nội dung trong <article>/.card — fx.js giấu <li> trong đó ⇒ bản in trắng trang", () => {
    for (const m of BO_QUA_TU_SACH.mon.filter((x) => x.loai === "in")) {
      const { container } = dung(m.id);
      expect(container.querySelectorAll("article, .card, .plan, .phase"), m.id).toHaveLength(0);
      cleanup();
    }
  });
  it("[HF5-F3] tu-sach-qua.css không có khối @media print (in worksheet ĐẢO 19/12/2026 nằm riêng ở tu-sach-qua-in.css, khoá bằng cờ)", () => {
    const css = readFileSync("app/(public)/pub-design/tu-sach-qua.css", "utf8");
    expect(css).not.toMatch(/@media\s+print/);
    // Trình xem từng tờ trên màn hình vẫn còn (không gỡ nhầm).
    expect(css).toContain(".tsq-xem");
  });
  it("21 hoạt động trên 11 trang", () => {
    const { container, trang } = dung("21-stem");
    expect(trang).toHaveLength(11);
    expect(container.querySelectorAll(".tsq-hd")).toHaveLength(21);
  });
  it("Robot giấy: 4 trang, hai lưới hộp + 6 mảnh dẹt, có lời nhắc người lớn, chỉ dùng logo + sticker CHÍNH THỨC", () => {
    const { container, trang } = dung("robot-giay");
    expect(trang).toHaveLength(4);
    expect(BO_QUA_TU_SACH.mon.find((m) => m.id === "robot-giay")!.quyMo).toBe(`STEM bổ sung · ${trang.length} trang A4`);
    // số tờ phải cắt = số trang có hình cắt
    const toCat = trang.filter((x) => x.querySelector("svg")).length;
    expect(container.textContent).toContain(`${toCat} tờ in`);
    expect(container.querySelectorAll("svg.tsq-svg")).toHaveLength(2);
    expect(container.querySelectorAll(".tsq-manh svg")).toHaveLength(6);
    expect(container.textContent).toMatch(/Người lớn cùng làm khi con dùng kéo/);
    const hinh = [...container.querySelectorAll("image")].map((i) => i.getAttribute("href"));
    expect(hinh).toEqual(["/brand/logo-satarobo-tron.png", "/portal/sticker/chao.webp"]);
    for (const h of [...hinh, ...[...container.querySelectorAll("img")].map((i) => i.getAttribute("src"))]) expect(h).toMatch(/^\/(brand|portal\/sticker)\//);
    // nhận diện: mắt, ăng-ten, tai nghe có mặt trên lưới đầu
    expect(container.querySelectorAll('[data-mat="dau-truoc"] ellipse')).toHaveLength(2);
    expect(container.querySelectorAll('[data-manh="Ăng-ten"]')).toHaveLength(2);
  });
  it("[GGD-RG-08] ăng-ten (mảnh mảnh và cao): số đo lấy từ hình ĐÃ VẼ (phiếu in–lắp so với cùng bộ số ở [GGD-RG-09])", () => {
    const { container } = dung("robot-giay");
    const so = (e: Element, a: string) => Number(e.getAttribute(a));
    const manh = [...container.querySelectorAll('[data-manh="Ăng-ten"]')];
    expect(manh).toHaveLength(2);
    const do_ = manh.map((svg) => {
      const khung = svg.querySelector('rect[data-net="cat"]')!;
      const gap = svg.querySelector('line[data-net="gap"]')!;
      // vạch ngang không phải đường cắt/gấp = ranh phần bôi hồ (dưới vạch)
      const ranh = [...svg.querySelectorAll("line:not([data-net])")].filter((l) => so(l, "y1") === so(l, "y2") && so(l, "y1") > 0 && so(l, "y1") < so(khung, "height"));
      expect(ranh.length).toBeGreaterThan(0);
      return { rongGapDoi: so(gap, "x1"), cao: so(khung, "height"), dan: so(khung, "height") - so(ranh[0]!, "y1") };
    });
    expect(do_[0]).toEqual(do_[1]);
    const { rongGapDoi, cao, dan } = do_[0]!;
    // mặt bên của đầu: mép trên mặt = mép trên mảng nền − lề màu; đáy ăng-ten chạm ĐỈNH vòng tròn cam (bước lắp: «ngay trên vòng tròn cam»)
    const mat = container.querySelector('[data-mat="dau-trai"]')!;
    const vong = mat.querySelector("circle")!;
    const dinhVong = so(vong, "cy") - so(vong, "r") - (so(mat.querySelector("rect")!, "y") - LE_MAU);
    const nho = cao - dinhVong;
    const tuDo = cao - dan;
    expect({ rongGapDoi, cao, dan, dinhVong, nho, tuDo }).toEqual(SO_ANG_TEN);
    // phần nhô không được quá 2,5 lần bề rộng chân (chưa phải bảo đảm đứng được — người in phải xác nhận)
    expect(tuDo / rongGapDoi).toBeLessThanOrEqual(2.5);
    expect(BUOC_LAP.at(-1)).toContain(`(${dan / 10} cm cuối)`);
    expect(BUOC_LAP.at(-1)).toContain("ngay trên vòng tròn cam");
  });
  it("không cần máy tính: 10 bài / 5 trang + 1 trang đáp án", () => {
    const { container, trang } = dung("khong-may-tinh");
    expect(trang).toHaveLength(6);
    expect(container.querySelectorAll(".tsq-bai")).toHaveLength(10);
    expect(container.querySelectorAll(".tsq-dap > li")).toHaveLength(10);
    expect(container.innerHTML).not.toContain("undefined");
  });
  it("màn nâng cao: đo lường dùng số màn lệch 100, không lẫn màn công khai", () => {
    const gtag = vi.fn();
    (window as unknown as { gtag: unknown }).gtag = gtag;
    dung("tro-choi-mo-rong");
    fireEvent.click(screen.getByRole("button", { name: /Tiến$/ }));
    fireEvent.click(screen.getByRole("button", { name: "▶ Chạy" }));
    expect(gtag).toHaveBeenCalledWith("event", "game_start", { feature: "tu-sach", step: 101, tool_id: "robot-nang-luong" });
    delete (window as unknown as { gtag?: unknown }).gtag;
  });
  it("màn nâng cao: dựng trò chơi với đúng 5 màn", () => {
    const { container } = dung("tro-choi-mo-rong");
    expect(container.querySelectorAll(".tc-so")).toHaveLength(5);
  });
});

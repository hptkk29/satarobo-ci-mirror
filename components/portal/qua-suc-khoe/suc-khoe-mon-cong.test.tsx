// @vitest-environment jsdom
/**
 * [GGD-SK-CONG-*] HF6 W2: gói quà Sức khỏe trong kho quà Cổng PH + gỡ in thước 10 cm khỏi Public.
 * Chứng minh được bằng máy: (1) Public không còn khối in; (2) kho quà có đủ 5 món, KHÔNG thừa/thiếu so với catalog; (3) tài liệu dựng ra Y HỆT bản
 * Public (chữ, số liệu, cảnh báo y tế); (4) bản dựng thuần, không đọc cookie/bộ nhớ; (5) CSS nguồn: A4 lề 12mm, thước mm không bị co.
 * KHÔNG chứng minh được ở đây: thước ra giấy đúng 10 cm thật (cần máy in + thước thép, xem docs/goc-gia-dinh/nghiem-thu/thuoc-do-in.md).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MON_QUA_SUC_KHOE } from "@/components/public/goc-gia-dinh/qua/suc-khoe";
import { ThuocDo as ThuocDoIn } from "@/components/public/goc-gia-dinh/qua/suc-khoe/mon-thuan";
import { BO_QUA_SUC_KHOE } from "@/lib/goc-gia-dinh/qua/suc-khoe";
import { cacToThuoc, CAO_MM, RONG_MM, THUOC_KIEM_MM } from "@/lib/goc-gia-dinh/qua/suc-khoe-thuoc-do";
import { MON_SUC_KHOE_CONG, MonSucKhoeCong } from "./suc-khoe-mon-cong";

afterEach(cleanup);
const doc = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8").replace(/\r/g, "");
const CSS_PUBLIC = "app/(public)/pub-design/suc-khoe-qua.css";
const CSS_CONG = "components/portal/qua-suc-khoe/suc-khoe-qua-cong.css";
const MON_BAT = BO_QUA_SUC_KHOE.mon.filter((m) => m.bat);

describe("[GGD-SK-CONG-01] Public không còn in; kho quà Cổng PH giữ đủ năm món", () => {
  it("CSS Public không còn @media print / @page", () => {
    const css = doc(CSS_PUBLIC);
    expect(css).not.toContain("@media print");
    expect(css).not.toContain("@page");
  });
  it("khoá renderer của cổng = đúng các món đang bật của catalog (không thừa, không thiếu)", () => {
    expect(Object.keys(MON_SUC_KHOE_CONG).sort()).toEqual(MON_BAT.map((m) => m.id).sort());
    expect(MON_BAT).toHaveLength(5);
  });
  it("id lạ ⇒ không dựng gì", () => {
    expect(render(<MonSucKhoeCong id="khong-co" />).container.innerHTML).toBe("");
  });
});

describe("[GGD-SK-CONG-02] tài liệu giữ nguyên: cổng dựng Y HỆT Public", () => {
  it.each(MON_BAT.map((m) => [m.id, m] as const))("%s", (id, mon) => {
    // Thước: Public chỉ XEM (HF6) nên đối chứng là bản «in» của chính tài liệu; 4 món còn lại phải Y HỆT bản Public.
    const Public = MON_QUA_SUC_KHOE[id]!;
    const truoc = id === "thuoc-do" ? render(<ThuocDoIn />).container.innerHTML : render(<Public mon={mon} />).container.innerHTML;
    cleanup();
    const { container } = render(<MonSucKhoeCong id={id} />);
    const khung = container.querySelector(".skq-cong")!;
    expect(khung).not.toBeNull();
    khung.querySelector(".skq-thanh")!.remove(); // nút In của cổng là phần thêm duy nhất; còn lại phải Y HỆT Public
    expect(khung.innerHTML).toBe(truoc);
    expect(khung.querySelectorAll(".ggd-trang-in").length).toBeGreaterThan(0);
  });
  it("cảnh báo y tế còn nguyên chữ trong cổng", () => {
    const chu = (id: string) => render(<MonSucKhoeCong id={id} />).container.textContent ?? "";
    expect(chu("thuoc-do")).toContain("Thước theo dõi ở nhà, không thay cho đo y tế.");
    expect(chu("thuoc-do")).toContain("Muốn biết chiều cao chính xác, đo tại cơ sở y tế.");
    expect(chu("cam-nang-thoi-quen")).toContain("không thay lời bác sĩ. Con có bệnh nền thì hỏi bác sĩ trước.");
    expect(chu("lich-30-ngay")).toContain("Người lớn chọn mức phù hợp tuổi con và ở cạnh khi chơi có nước, vật nhỏ, kéo hoặc khi ra ngoài.");
    expect(chu("bang-thoi-quen")).toContain("không phải để chấm điểm sức khoẻ hay so con với ai");
    expect(chu("the-hoat-dong")).toContain("An toàn:");
  });
});

describe("[GGD-SK-CONG-03] bản dựng thuần: chỉ props, không cookie, không bộ nhớ trình duyệt, không CSS Public", () => {
  it("nguồn mon-thuan không 'use client', không đọc cookie/storage, không nạp CSS, không nhập hook đọc máy", () => {
    // Bỏ chú thích khối: lời giải thích được phép nhắc chữ «cookie»; chỉ mã mới bị soi.
    const src = doc("components/public/goc-gia-dinh/qua/suc-khoe/mon-thuan.tsx").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(src).not.toMatch(/["']use client["']/);
    expect(src).not.toMatch(/cookie|localStorage|sessionStorage|next\/headers|useEffect/i);
    expect(src).not.toMatch(/import\s+["'][^"']+\.css["']/);
    expect(src).not.toContain("./hop-tuoi");
  });
  it("dựng cả năm món mà không chạm cookie/localStorage/sessionStorage/fetch", () => {
    const ghiNho = vi.spyOn(Storage.prototype, "getItem");
    const cookie = vi.spyOn(document, "cookie", "get");
    const lay = vi.fn();
    vi.stubGlobal("fetch", lay);
    for (const m of MON_BAT) {
      render(<MonSucKhoeCong id={m.id} />);
      cleanup();
    }
    expect(ghiNho).not.toHaveBeenCalled();
    expect(cookie).not.toHaveBeenCalled();
    expect(lay).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  it("bộ thẻ trong cổng không có dấu «Hợp tuổi bé» (dấu đó chỉ đọc từ công cụ Public)", () => {
    const { container } = render(<MonSucKhoeCong id="the-hoat-dong" />);
    expect(container.querySelector("[data-hop-tuoi], .skq-ghi-hop-tuoi")).toBeNull();
  });
});

describe("[GGD-SK-CONG-04] thước 10 cm: kích thước mm nằm ở SVG, CSS cổng không co/zoom", () => {
  const css = doc(CSS_CONG);
  const khoiIn = css.slice(css.indexOf("@media print{"));
  /** Mọi luật CSS có chọn `svg`: khai báo của nó. */
  const luatSvg = [...css.matchAll(/([^{}]*\bsvg\b[^{}]*)\{([^{}]*)\}/g)].map((m) => ({ chon: m[1]!.trim(), khai: m[2]! }));
  it("mỗi tờ có SVG khai kích thước bằng mm, mỗi tờ có thước kiểm đúng 100 mm (khung 102 mm)", () => {
    const { container } = render(<MonSucKhoeCong id="thuoc-do" />);
    const to = cacToThuoc();
    const thuoc = container.querySelectorAll(`svg[viewBox="0 0 ${RONG_MM} ${CAO_MM}"]`);
    expect(thuoc).toHaveLength(to.length);
    for (const s of thuoc) {
      expect(s.getAttribute("width")).toBe(`${RONG_MM}mm`);
      expect(s.getAttribute("height")).toBe(`${CAO_MM}mm`);
    }
    expect(THUOC_KIEM_MM).toBe(100);
    // Hướng dẫn in 100% + thước kiểm chỉ có ở Cổng PH (Public không còn).
    expect(container.textContent).toContain("100%");
    expect(container.textContent).toContain("Fit to page");
    const kiem = container.querySelectorAll('svg[aria-label="Thước kiểm 10 cm"]');
    expect(kiem).toHaveLength(to.length);
    for (const k of kiem) {
      expect(k.getAttribute("width")).toBe("102mm");
      expect(k.getAttribute("viewBox")).toBe("0 0 102 10");
      expect(k.querySelector("path")!.getAttribute("d")).toContain("M1 5H101");
    }
  });
  it("CSS cổng có luật cho SVG nhưng KHÔNG đổi kích thước: không width/height/zoom/scale/transform/min/max-width ngoài `max-width:none`", () => {
    expect(luatSvg.length).toBeGreaterThan(0);
    for (const { chon, khai } of luatSvg) {
      expect(khai, chon).not.toMatch(/(^|;)\s*(width|height|min-width|min-height|max-height|zoom|transform|scale|aspect-ratio|object-fit)\s*:/);
      const maxW = khai.match(/(^|;)\s*max-width\s*:\s*([^;]+)/);
      if (maxW) expect(maxW[2]!.trim(), chon).toBe("none");
    }
    expect(css).not.toMatch(/\bzoom\s*:/);
    expect(css).not.toMatch(/transform\s*:\s*[^;]*scale/);
    expect(css).not.toMatch(/image-rendering|-webkit-print-color-adjust:\s*economy/);
  });
  it("tờ thước giữ khung cuộn ngang trên màn hình, mở hết khi in; kích thước hàng thước là mm", () => {
    expect(css).toContain(":where(.skq-cong) .skq-cuon{overflow-x:auto}");
    expect(khoiIn).toContain(":where(.skq-cong) .skq-cuon{overflow:visible;break-inside:avoid}");
    expect(css).toContain(":where(.skq-cong) .skq-thuoc-hang{display:flex;align-items:flex-start;gap:8mm;width:max-content}");
    expect(css).toContain(":where(.skq-cong) .skq-cuon svg{display:block;max-width:none}");
  });
  it("giấy A4 dọc, lề 12mm ⇒ vùng in 186×273mm; tờ thước không đệm thêm", () => {
    expect(khoiIn.length).toBeGreaterThan(0);
    expect(css).toContain("@page skq{size:A4 portrait;margin:12mm}");
    expect(css).toContain(".skq-cong{page:skq}");
    expect(css).not.toMatch(/(^|\n)@page\s*\{/); // không có @page trần: không đụng nút «In học bạ» hay trang in khác của cổng
    expect(khoiIn).toContain(".skq-cong .ggd-trang-in.skq-trang-thuoc{padding:0}");
    expect(RONG_MM).toBeLessThanOrEqual(186);
    expect(CAO_MM + 25).toBeLessThanOrEqual(273);
  });
  it("hàng thước (hình + cột bên) vừa vùng in 186mm kể cả khi tổ tiên bị bỏ lề ngang", () => {
    const hang = RONG_MM + 8 /* gap hàng thước, mm — xem .skq-thuoc-hang */ + 78; /* .skq-thuoc-ben width, mm */
    expect(css).toContain("gap:8mm;width:max-content");
    expect(css).toContain("width:78mm;display:flex");
    expect(hang).toBeLessThanOrEqual(186);
    expect(khoiIn).toContain("body :has(.skq-cong){padding-inline:0!important;margin-inline:0!important;max-width:none!important");
  });
  it("khi in: ẩn khung Cổng PH và nút In; chỉ có nút In ở màn hình", () => {
    expect(khoiIn).toContain("body:has(.skq-cong) :is(header,aside,nav,footer):not(.skq-dau)");
    expect(khoiIn).toContain(".skq-cong .skq-khong-in{display:none!important}");
  });
  it("bản in không còn dấu/viền của Public và tắt lời nhắc vuốt ngang", () => {
    expect(khoiIn).toContain(".skq-cong .skq-trang-thuoc::before{content:none}");
    expect(css).not.toContain("hop-tuoi");
    expect(css).not.toMatch(/\.page\b/);
  });
});

describe("[GGD-SK-CONG-06] nút In trong kho quà", () => {
  it("mỗi món có đúng một nút In (ẩn khi in) và bấm là window.print()", () => {
    const inFn = vi.fn();
    vi.stubGlobal("print", inFn);
    for (const m of MON_BAT) {
      const { container } = render(<MonSucKhoeCong id={m.id} />);
      expect(container.querySelectorAll(".skq-thanh.skq-khong-in")).toHaveLength(1);
      fireEvent.click(screen.getByRole("button", { name: /In hoặc lưu thành PDF/ }));
      cleanup();
    }
    expect(inFn).toHaveBeenCalledTimes(MON_BAT.length);
    vi.unstubAllGlobals();
  });
});

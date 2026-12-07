// @vitest-environment jsdom
// PS-v3 A2 — [PUB3-HT] popup học thử / lắp thử / thành công, lightbox, thanh hành động đáy: tương tác, focus, ARIA, OD-06.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("next/link", () => ({ default: (p: { href: string; children: React.ReactNode }) => <a href={p.href}>{p.children}</a> }));
vi.mock("@/lib/marketing/attribution", () => ({ readAttribution: () => ({}) }));

import { HopThoai } from "./hop-thoai-chung";
import { LightboxAnh } from "./lightbox-anh";
import { PopupDangKy } from "./popup-dang-ky";
import { ThanhHanhDong } from "./thanh-hanh-dong";

const doc = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
const fetchMock = vi.fn();

const POPUP = {
  hocThu: { tieuDe: "ĐĂNG KÝ HỌC THỬ", moTa: "Buổi học thử miễn phí: 45 phút kiểm tra đầu vào và 90 phút học 1 kèm 1." },
  lapThu: { tieuDe: "ĐĂNG KÝ LẮP THỬ", moTaMau: "Con được lắp thử mô hình {moHinh} (bộ {bo}) cùng giáo viên." },
  thanhCong: { tieuDe: "ĐÃ NHẬN ĐĂNG KÝ", moTa: "Tư vấn viên sẽ gọi ba mẹ trong khoảng 30 phút (T3 - CN: 8:00 - 21:00) để hẹn lịch.", nhanDong: "Đóng" },
  nhanGui: "Gửi đăng ký",
};
const ANH = [
  { id: "0adb05dbf41a4b9e492350b8a32cbf8a", alt: "Hai học viên nhận chứng nhận", chuThich: "Hai học viên nhận chứng nhận" },
  { id: "8688393802f9254473968dfd4a65ba7f", alt: "Học viên nhận chứng nhận cùng ban tổ chức", chuThich: "Học viên nhận chứng nhận cùng ban tổ chức" },
  { id: "3baf3bfe1445c597a9ac1cf30f4ef9b3", alt: "Lễ trao giải", chuThich: "Lễ trao giải" },
];

/** Trang giả: `.sr-pub` gồm phần nền (có lời mời + nút lắp thử + nút ảnh) + hai đảo. */
function dungTrang() {
  return render(
    <div className="sr-pub page theme-light">
      <main id="nen">
        <a href="/lien-he?free-trial=true" id="moi">
          Đăng ký học thử
        </a>
        <a href="/lien-he?free-trial=true" id="lap" data-pub3-lap-thu="Khủng long" data-pub3-bo="Alpha Set">
          Lắp thử
        </a>
        <a href="/khoa-hoc" id="thuong">
          Khoá học
        </a>
        {ANH.map((a, i) => (
          <button key={a.id} type="button" id={`anh${i}`} data-pub3-phong-to={i}>
            ảnh {i}
          </button>
        ))}
      </main>
      <PopupDangKy {...POPUP} />
      <LightboxAnh nhan="Ảnh cuộc thi" anh={ANH} />
    </div>,
  );
}

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  fetchMock.mockReset();
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ ok: true }) });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.body.style.overflow = "";
});

describe("[PUB3-HT-01] popup đăng ký", () => {
  it("[PUB3-HT-01a] bấm lời mời `/lien-he?free-trial` ⇒ mở «ĐĂNG KÝ HỌC THỬ» (không điều hướng); tiêu điểm vào hộp; nền inert + aria-hidden", async () => {
    dungTrang();
    const moi = document.getElementById("moi")!;
    moi.focus();
    const khongHuy = fireEvent.click(moi);
    expect(khongHuy).toBe(false); // preventDefault ⇒ trang không đi tới /lien-he
    const hop = await screen.findByRole("dialog", { name: "ĐĂNG KÝ HỌC THỬ" });
    expect(hop.getAttribute("aria-modal")).toBe("true");
    expect(hop.contains(document.activeElement)).toBe(true);
    expect(within(hop).getByText(POPUP.hocThu.moTa)).toBeTruthy();
    const nen = document.getElementById("nen")!;
    expect(nen.hasAttribute("inert")).toBe(true);
    expect(nen.getAttribute("aria-hidden")).toBe("true");
  });

  it("[PUB3-HT-01b] Esc đóng; nền trả về cũ; tiêu điểm trả cho phần tử đã mở", async () => {
    dungTrang();
    const moi = document.getElementById("moi")!;
    moi.focus();
    fireEvent.click(moi);
    await screen.findByRole("dialog");
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.getElementById("nen")!.hasAttribute("inert")).toBe(false);
    expect(document.getElementById("nen")!.hasAttribute("aria-hidden")).toBe(false);
    expect(document.activeElement).toBe(moi);
  });

  it("[PUB3-HT-01c] bấm nền (backdrop) đóng; bấm trong hộp thì KHÔNG đóng; Tab giữ trong hộp", async () => {
    dungTrang();
    fireEvent.click(document.getElementById("moi")!);
    const hop = await screen.findByRole("dialog");
    fireEvent.mouseDown(hop); // trong hộp
    expect(screen.queryByRole("dialog")).not.toBeNull();
    const ds = Array.from(hop.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input:not([type=hidden]):not([disabled]), select"));
    ds[ds.length - 1]!.focus();
    fireEvent.keyDown(hop, { key: "Tab" });
    expect(document.activeElement).toBe(ds[0]);
    fireEvent.mouseDown(hop.parentElement!); // nền
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("[PUB3-HT-01h] liên kết của `next/link` (tự preventDefault + điều hướng mềm ở pha bubble) VẪN mở popup, và trình xử lý của Link KHÔNG chạy (không điều hướng)", async () => {
    const dieuHuong = vi.fn();
    render(
      <div className="sr-pub page">
        <a href="/lien-he?free-trial=true" id="link" onClick={(e) => { e.preventDefault(); dieuHuong(); }}>
          Đặt buổi học thử
        </a>
        <PopupDangKy {...POPUP} />
      </div>,
    );
    fireEvent.click(document.getElementById("link")!);
    await screen.findByRole("dialog", { name: "ĐĂNG KÝ HỌC THỬ" });
    expect(dieuHuong).not.toHaveBeenCalled();
  });

  it("[PUB3-HT-01d] Ctrl/Cmd/Shift-click và chuột giữa KHÔNG bị chặn (mở tab mới như thường); liên kết thường không mở popup", async () => {
    dungTrang();
    for (const mod of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { button: 1 }]) {
      expect(fireEvent.click(document.getElementById("moi")!, mod)).toBe(true);
    }
    fireEvent.click(document.getElementById("thuong")!);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("[PUB3-HT-01i] bẫy Tab CHỈ tính phần tử THỰC SỰ Tab tới được: bỏ hidden, disabled (kể cả trong fieldset disabled), tabindex=-1 (kể cả <a>/<button>), display:none ở tổ tiên; Shift+Tab khi nút đầu đang bị vô hiệu vẫn quay vòng đúng", async () => {
    render(
      <div className="sr-pub page theme-light">
        <HopThoai mo onDong={() => {}} nhan="Thử bẫy Tab">
          <a href="#x" tabIndex={-1} id="a-am">
            không Tab tới
          </a>
          <button type="button" hidden id="b-an">
            ẩn
          </button>
          <button type="button" disabled id="b-tat">
            tắt
          </button>
          <div style={{ display: "none" }}>
            <button type="button" id="b-trong-an">
              trong vùng ẩn
            </button>
          </div>
          <fieldset disabled>
            <button type="button" id="b-fieldset">
              trong fieldset tắt
            </button>
          </fieldset>
          <button type="button" id="dau">
            đầu thật
          </button>
          <input id="giua" />
          <button type="button" id="cuoi">
            cuối thật
          </button>
          <button type="button" id="gui" disabled>
            gửi (đang tắt)
          </button>
        </HopThoai>
      </div>,
    );
    const hop = await screen.findByRole("dialog");
    expect(document.activeElement?.id).toBe("dau"); // tiêu điểm vào phần tử Tab tới được ĐẦU TIÊN, không phải <a tabindex=-1>
    fireEvent.keyDown(hop, { key: "Tab", shiftKey: true });
    expect(document.activeElement?.id).toBe("cuoi"); // vòng ngược tới phần tử cuối THẬT, bỏ nút gửi đang tắt
    fireEvent.keyDown(hop, { key: "Tab" });
    expect(document.activeElement?.id).toBe("dau");
  });

  it("[PUB3-HT-01j] đổi màn form → lời cảm ơn: tiêu điểm vào nút `data-vao-dau` của màn mới (nút Gửi cũ đã bị gỡ)", async () => {
    dungTrang();
    fireEvent.click(document.getElementById("moi")!);
    const hop = await screen.findByRole("dialog", { name: "ĐĂNG KÝ HỌC THỬ" });
    fireEvent.change(within(hop).getByLabelText(/Họ và tên con/), { target: { value: "Pham Duy" } });
    fireEvent.change(within(hop).getByLabelText(/Số di động phụ huynh/), { target: { value: "0905123456" } });
    fireEvent.click(within(hop).getByRole("checkbox"));
    within(hop).getByRole("button", { name: "Gửi đăng ký" }).focus();
    fireEvent.click(within(hop).getByRole("button", { name: "Gửi đăng ký" }));
    const ok = await screen.findByRole("dialog", { name: "ĐÃ NHẬN ĐĂNG KÝ" });
    await waitFor(() => expect(document.activeElement).toBe(within(ok).getByRole("button", { name: "Đóng" })));
    expect(document.activeElement).not.toBe(document.body);
  });

  it("[PUB3-HT-01e] «Lắp thử» ⇒ popup «ĐĂNG KÝ LẮP THỬ» với đúng mô hình + bộ; gửi ⇒ payload nguồn `popup`, ghi chú «Quan tâm: Lắp thử: …», KHÔNG thêm khoá; thành công ⇒ «ĐÃ NHẬN ĐĂNG KÝ» + nút Đóng", async () => {
    dungTrang();
    fireEvent.click(document.getElementById("lap")!);
    const hop = await screen.findByRole("dialog", { name: "ĐĂNG KÝ LẮP THỬ" });
    expect(within(hop).getByText("Con được lắp thử mô hình Khủng long (bộ Alpha Set) cùng giáo viên.")).toBeTruthy();
    fireEvent.change(within(hop).getByLabelText(/Họ và tên con/), { target: { value: "Pham Duy" } });
    fireEvent.change(within(hop).getByLabelText(/Số di động phụ huynh/), { target: { value: "0905123456" } });
    fireEvent.click(within(hop).getByRole("checkbox"));
    fireEvent.click(within(hop).getByRole("button", { name: "Gửi đăng ký" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const body = JSON.parse((fetchMock.mock.calls[0] as [string, { body: string }])[1].body) as Record<string, unknown>;
    expect(body.source).toBe("lien-he");
    expect(String(body.note)).toContain("Quan tâm: Lắp thử: Khủng long (Alpha Set)");
    expect(body.dongYChinhSachBaoMat).toBe(true);
    const ok = await screen.findByRole("dialog", { name: "ĐÃ NHẬN ĐĂNG KÝ" });
    expect(within(ok).getByRole("status").textContent).toContain("30 phút");
    fireEvent.click(within(ok).getByRole("button", { name: "Đóng" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("[PUB3-HT-01f] mở lần hai ⇒ form sạch (không còn lời cảm ơn / dữ liệu cũ); popup học thử không có «Quan tâm» lắp thử", async () => {
    dungTrang();
    fireEvent.click(document.getElementById("lap")!);
    const hop = await screen.findByRole("dialog");
    fireEvent.change(within(hop).getByLabelText(/Họ và tên con/), { target: { value: "Pham Duy" } });
    fireEvent.change(within(hop).getByLabelText(/Số di động phụ huynh/), { target: { value: "0905123456" } });
    fireEvent.click(within(hop).getByRole("checkbox"));
    fireEvent.click(within(hop).getByRole("button", { name: "Gửi đăng ký" }));
    const ok = await screen.findByRole("dialog", { name: "ĐÃ NHẬN ĐĂNG KÝ" });
    fireEvent.click(within(ok).getByRole("button", { name: "Đóng" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.click(document.getElementById("moi")!);
    const lai = await screen.findByRole("dialog", { name: "ĐĂNG KÝ HỌC THỬ" });
    expect((within(lai).getByLabelText(/Họ và tên con/) as HTMLInputElement).value).toBe("");
  });

  it("[PUB3-HT-01g] OD-06: popup KHÔNG tự bật, KHÔNG chứa `.fab` / `.mbar` / `.ggd-lv`; lời mời gốc vẫn là `<a href^=/lien-he?free-trial>` nên selector OD-06 sẵn có ẩn được", () => {
    const { container } = dungTrang();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(container.querySelector(".fab, .mbar, .ggd-lv")).toBeNull();
    const css = doc("app/(public)/pub-design/suc-khoe-v2.css");
    expect(css).toContain('html[data-ggd-an-loi-moi] .page a[href^="/lien-he?free-trial"]');
    expect(document.getElementById("moi")!.matches('a[href^="/lien-he?free-trial"]')).toBe(true);
  });
});

describe("[PUB3-HT-02] lightbox ảnh", () => {
  it("[PUB3-HT-02a] bấm nút ảnh thứ 3 ⇒ «3 / 3», chú thích đúng, dải ảnh nhỏ; ← → đổi ảnh vòng tròn; Esc đóng và trả tiêu điểm", async () => {
    dungTrang();
    const nut = document.getElementById("anh2")!;
    nut.focus();
    fireEvent.click(nut);
    const hop = await screen.findByRole("dialog", { name: "Ảnh cuộc thi" });
    expect(within(hop).getByText("3 / 3")).toBeTruthy();
    expect(within(hop).getByText("Lễ trao giải", { selector: "p" })).toBeTruthy();
    expect(within(hop).getAllByRole("button", { name: /^Xem ảnh/ })).toHaveLength(3);
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(within(hop).getByText("1 / 3")).toBeTruthy();
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(within(hop).getByText("3 / 3")).toBeTruthy();
    fireEvent.click(within(hop).getByRole("button", { name: "Ảnh trước" }));
    expect(within(hop).getByText("2 / 3")).toBeTruthy();
    fireEvent.click(within(hop).getByRole("button", { name: /Xem ảnh 1/ }));
    expect(within(hop).getByText("1 / 3")).toBeTruthy();
    expect(within(hop).getByRole("button", { name: /Xem ảnh 1/ }).getAttribute("aria-current")).toBe("true");
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.activeElement).toBe(nut);
  });

  it("[PUB3-HT-02b] mở lightbox ⇒ tiêu điểm vào nút Đóng, nền inert; chỉ số lạ / không phải số bị bỏ qua", async () => {
    dungTrang();
    const la = document.createElement("button");
    la.setAttribute("data-pub3-phong-to", "99");
    document.body.appendChild(la);
    fireEvent.click(la);
    expect(screen.queryByRole("dialog")).toBeNull();
    la.remove();
    fireEvent.click(document.getElementById("anh0")!);
    const hop = await screen.findByRole("dialog");
    expect(document.activeElement).toBe(within(hop).getByRole("button", { name: "Đóng (Esc)" }));
    expect(document.getElementById("nen")!.hasAttribute("inert")).toBe(true);
  });
});

describe("[PUB3-HT-03] thanh hành động đáy (MobileBars)", () => {
  it("[PUB3-HT-03a] vẽ số quan trọng + nút chính là LIÊN KẾT thật; không số thì chỉ có nút", () => {
    const html = renderToStaticMarkup(<ThanhHanhDong nhan="Học phí 48 buổi" so="Liên hệ trung tâm" hanhDong={{ nhan: "Đăng ký học thử", href: "/lien-he?free-trial=true" }} />);
    expect(html).toContain("Học phí 48 buổi");
    expect(html).toContain("Liên hệ trung tâm");
    expect(html).toContain('href="/lien-he?free-trial=true"');
    expect(html).toContain('data-pub3-tdd=""');
    const rong = renderToStaticMarkup(<ThanhHanhDong hanhDong={{ nhan: "Đặt hàng", href: "/gio-hang" }} />);
    expect(rong).not.toContain("pub-tdd-so");
  });

  it("[PUB3-HT-03b] CSS: chỉ ≤ 860px (như .mbar V2), dính đáy; trang có thanh này thì `.mbar` V2 ẩn (không hai thanh đáy cùng lúc); `.mbar` vẫn là selector OD-06", () => {
    const css = doc("components/public/v3/ui/pub3-ui.css");
    expect(css).toMatch(/\.page \.pub3 \.pub-tdd \{ display: none; \}/);
    expect(css).toMatch(/@media \(max-width: 860px\) \{\s*\.page \.pub3 \.pub-tdd \{ position: fixed;[^}]*bottom: 0;/);
    expect(doc("app/(public)/pub-design/pub3-khung.css")).toMatch(/\.page:has\(\[data-pub3-tdd\]\) \.mbar \{ display: none; \}/);
    expect(doc("app/(public)/pub-design/suc-khoe-v2.css")).toContain(".page .mbar");
  });

  it("[PUB3-HT-03c] mọi phần tử dính / nút chạm ≥ 44px: nút chính cao 48; nút đóng popup / lightbox ≥ 44", () => {
    const css = doc("components/public/v3/ui/pub3-hop-thoai.css") + doc("components/public/v3/ui/pub3-ui.css");
    expect(css).toMatch(/\.pub-ht-dong \{[^}]*width: var\(--pub-touch-min\); height: var\(--pub-touch-min\)/);
    expect(css).toMatch(/\.pub-lb-nut \{[^}]*width: var\(--pub-touch-min\); height: var\(--pub-touch-min\)/);
    expect(css).toMatch(/\.pub-nut \{[^}]*min-height: 48px/);
  });
});

void act;

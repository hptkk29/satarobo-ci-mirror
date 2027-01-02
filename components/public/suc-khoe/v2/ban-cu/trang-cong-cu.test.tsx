// @vitest-environment jsdom
/**
 * [SK-V2-*] Trang công cụ nhỏ (dựng THẬT): không gọi mạng, không khoá kết quả, lưu — mở lại — xoá được, cờ đỏ, sự kiện không mang số liệu.
 * Khối nhận quà của nhóm LEAD được giả lập.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { datHomNay } from "@/lib/suc-khoe/dong-co-goc";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import { KHOA_CONG_CU, docSo } from "../luu-cong-cu";
import { TrangCongCu } from "./trang-cong-cu";
import { boKhoDeSoi } from "../../../../../tests/_helpers/kho-trinh-duyet";
import { datDongYPhanTich } from "../../../../../tests/_helpers/dong-y-phan-tich";

// Sự kiện chỉ được ghi khi khách đã đồng ý cookie phân tích.
beforeEach(() => datDongYPhanTich());

vi.mock("@/components/public/goc-gia-dinh/khoi-nhan-qua", () => ({ KhoiNhanQua: (p: { nguCanh: string }) => <div data-testid="qua">{p.nguCanh}</div> }));

const BO: BoQua = { nguon: "suc-khoe", ten: "b", moTa: "m", phienBan: "1", mon: [] };
const mang: string[] = [];
const gtag = vi.fn();

beforeAll(() => (datHomNay as (s: string | null) => void)("2026-11-29"));
afterAll(() => (datHomNay as (s: string | null) => void)(null));
beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  mang.length = 0;
  gtag.mockClear();
  (window as unknown as { gtag: unknown }).gtag = gtag;
  // Ngoại lệ DUY NHẤT (P0-04): khối quyền lợi dưới kết quả đọc «máy này đã cho SĐT chưa» bằng GET không thân. Mọi yêu cầu khác vẫn là vi phạm.
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: unknown, init?: { method?: string; body?: unknown }) => {
      const docPhien = url === "/api/goc-gia-dinh/phien" && init?.method === "GET" && init.body === undefined;
      if (!docPhien) mang.push("fetch");
      return new Response("{}");
    }),
  );
  vi.stubGlobal(
    "XMLHttpRequest",
    class {
      open() {
        mang.push("xhr");
      }
      send() {}
    },
  );
  Object.defineProperty(navigator, "sendBeacon", { configurable: true, value: () => (mang.push("beacon"), true) });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** Các hàng công cụ trong khối «Hôm nay ba mẹ muốn tìm hiểu điều gì?» (trang đầu còn danh sách khác). */
const hangCongCu = () => within(screen.getByRole("region", { name: /Hôm nay ba mẹ muốn tìm hiểu/ })).getAllByRole("listitem");
const moCongCu = (ten: RegExp) => fireEvent.click(screen.getByRole("button", { name: ten }));
const nhapTuoi = (v: string) => fireEvent.change(screen.getByRole("textbox", { name: /bao nhiêu tuổi/i }), { target: { value: v } });
/** Trả lời mọi nhóm lựa chọn còn trống bằng lựa chọn ĐẦU (kể cả câu đào sâu hiện thêm). */
function traLoiHet() {
  for (let v = 0; v < 6; v++) {
    for (const fs of document.querySelectorAll<HTMLElement>("[data-cau] fieldset")) {
      const o = within(fs).getAllByRole("radio") as HTMLInputElement[];
      if (!o.some((x) => x.checked)) fireEvent.click(o[0]!);
    }
  }
}
const xem = () => fireEvent.click(screen.getByRole("button", { name: "Xem kết quả" }));

describe("[SK-V2-01] danh sách công cụ", () => {
  it("sáu công cụ, không gia đình ví dụ, không ô tên/SĐT", () => {
    render(<TrangCongCu boQua={null} coWho />);
    expect(hangCongCu()).toHaveLength(6);
    // Cả trang chỉ có đúng sáu nút: không công cụ thứ bảy lọt ngoài khối danh sách.
    expect(screen.getAllByRole("button")).toHaveLength(6);
    expect(document.body.textContent).not.toMatch(/Bé An|ví dụ|vở bài tập/);
    expect(document.querySelector("input")).toBeNull();
  });
  it("tắt phần WHO ⇒ ẩn «Chiều cao theo tuổi»", () => {
    render(<TrangCongCu boQua={null} coWho={false} />);
    expect(hangCongCu()).toHaveLength(5);
    expect(screen.queryByRole("button", { name: /Chiều cao theo tuổi/ })).toBeNull();
  });
});

describe("[SK-V2-02] không gọi mạng khi dùng công cụ; sự kiện không mang số liệu", () => {
  it("giấc ngủ + BMI trẻ từ đầu tới kết quả", () => {
    render(<TrangCongCu boQua={BO} coWho />);
    expect(screen.queryByTestId("qua")).toBeNull();
    moCongCu(/Giấc ngủ/);
    nhapTuoi("8");
    expect(screen.queryByTestId("qua")).toBeNull();
    traLoiHet();
    xem();
    expect(screen.getByRole("heading", { name: "Kết quả: giấc ngủ" })).toBeTruthy();
    expect(screen.getByTestId("qua").textContent).toBe("ket-qua");

    fireEvent.click(screen.getByRole("button", { name: /Tất cả công cụ/ }));
    moCongCu(/Cân nặng và BMI/);
    fireEvent.click(screen.getByRole("radio", { name: "Con (dưới 18 tuổi)" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Tháng sinh của con" }), { target: { value: "11" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Năm sinh của con" }), { target: { value: "2018" } });
    fireEvent.click(screen.getByRole("radio", { name: "Con trai" }));
    fireEvent.change(screen.getByRole("textbox", { name: /Cân nặng/ }), { target: { value: "37,5" } });
    fireEvent.change(screen.getByRole("textbox", { name: /Chiều cao/ }), { target: { value: "128" } });
    traLoiHet();
    xem();
    expect(document.body.textContent).toContain("BMI theo tuổi");
    expect(document.body.textContent).toContain("điểm z");
    expect(document.body.textContent).not.toContain("(châu Á)");
    expect(document.body.textContent).not.toContain("đang chờ bảng chuẩn");

    expect(mang).toEqual([]);
    const ten = gtag.mock.calls.map((c) => c[1]);
    for (const t of ["family_feature_view", "experience_start", "experience_complete", "result_view"]) expect(ten).toContain(t);
    for (const c of gtag.mock.calls) {
      expect(Object.keys(c[2] as object).every((k) => ["feature", "tool_id"].includes(k))).toBe(true);
      expect(JSON.stringify(c[2])).not.toMatch(/37|128|2018/);
    }
  });
});

describe("[SK-V2-05] tắt hằng WHO", () => {
  it("BMI trẻ chỉ còn BMI thô + lời giới hạn của động cơ, không hỏi tháng sinh/giới", () => {
    render(<TrangCongCu boQua={null} coWho={false} />);
    moCongCu(/Cân nặng và BMI/);
    nhapTuoi("8");
    expect(screen.queryByRole("combobox")).toBeNull();
    fireEvent.change(screen.getByRole("textbox", { name: /Cân nặng/ }), { target: { value: "30" } });
    fireEvent.change(screen.getByRole("textbox", { name: /Chiều cao/ }), { target: { value: "130" } });
    traLoiHet();
    xem();
    expect(document.body.textContent).toContain("(BMI thô)");
    expect(document.body.textContent).toContain("đang chờ bảng chuẩn");
    expect(document.body.textContent).not.toContain("điểm z");
  });
});

describe("[SK-V2-03] lưu trên máy — mở lại làm tiếp được thật — xoá được", () => {
  it("đóng trang giữa chừng rồi mở lại: đáp án còn nguyên", () => {
    const r = render(<TrangCongCu boQua={null} coWho />);
    moCongCu(/Vận động/);
    nhapTuoi("35");
    fireEvent.click(screen.getByRole("radio", { name: "60–149 phút" }));
    r.unmount();
    render(<TrangCongCu boQua={null} coWho />);
    expect(document.body.textContent).toContain("Đang làm dở");
    moCongCu(/Vận động/);
    expect((screen.getByRole("radio", { name: "60–149 phút" }) as HTMLInputElement).checked).toBe(true);
    expect(gtag.mock.calls.map((c) => c[1])).toContain("experience_resume");

    fireEvent.click(screen.getByRole("button", { name: "Xoá câu trả lời đã nhập" }));
    expect(window.sessionStorage.getItem(KHOA_CONG_CU)).toBeNull();
    expect((screen.getByRole("textbox", { name: /bao nhiêu tuổi/i }) as HTMLInputElement).value).toBe("");
  });
  it("xoá toàn bộ; không đụng sổ của giao diện cũ", () => {
    window.localStorage.setItem("sata.suc-khoe.v1", "so-cu");
    render(<TrangCongCu boQua={null} coWho />);
    moCongCu(/Dinh dưỡng/);
    nhapTuoi("9");
    fireEvent.click(screen.getByRole("button", { name: /Xoá câu trả lời đã lưu ở các công cụ nhỏ/ }));
    expect(window.sessionStorage.getItem(KHOA_CONG_CU)).toBeNull();
    expect(window.localStorage.getItem("sata.suc-khoe.v1")).toBe("so-cu");
  });
  it("máy không cho lưu ⇒ KHÔNG hứa làm tiếp", () => {
    const kho = boKhoDeSoi({ chanGhi: true, ten: "sessionStorage" });
    try {
      render(<TrangCongCu boQua={null} coWho />);
      moCongCu(/Giấc ngủ/);
      expect(kho.setItem, "giả lập phải thật sự được gọi — không thì ca này đo vào chỗ trống").toHaveBeenCalled();
      expect(document.body.textContent).toContain("đóng trang là mất câu trả lời");
      expect(document.body.textContent).not.toContain("mở lại công cụ để làm tiếp");
    } finally {
      kho.traLai();
    }
  });
  it("đối chứng dương: máy cho lưu ⇒ nói được là làm tiếp được", () => {
    render(<TrangCongCu boQua={null} coWho />);
    moCongCu(/Giấc ngủ/);
    expect(document.body.textContent).toContain("mở lại công cụ để làm tiếp");
    expect(document.body.textContent).not.toContain("đóng trang là mất câu trả lời");
  });
  it("dữ liệu hỏng ⇒ bỏ qua, không sập", () => {
    expect(docSo("{")).toEqual({});
    expect(docSo('{"v":2}')).toEqual({});
    expect(docSo('{"v":1,"cc":{"bmi":{"tl":{"can":{}}},"la":{}}}')).toEqual({ bmi: expect.objectContaining({ tl: {} }) });
  });
});

describe("[SK-V2-04] cổng kết quả và cờ đỏ", () => {
  it("còn câu trống ⇒ nhắc, chưa hiện kết quả", () => {
    render(<TrangCongCu boQua={null} coWho />);
    moCongCu(/Dinh dưỡng/);
    nhapTuoi("8");
    xem();
    expect(document.body.textContent).toMatch(/Còn \d+ câu chưa trả lời/);
    expect(screen.queryByRole("heading", { name: /Kết quả:/ })).toBeNull();
  });
  it("dấu hiệu khẩn hiện cảnh báo «đến cơ sở y tế» NGAY, trước khi trả lời hết — không còn 115 (Owner 23/12/2026)", () => {
    render(<TrangCongCu boQua={null} coWho />);
    moCongCu(/Giấc ngủ/);
    nhapTuoi("8");
    const cau = document.querySelector<HTMLElement>('[data-cau="do_tre1"]')!;
    fireEvent.click(within(cau).getByRole("radio", { name: "Có" }));
    expect(screen.getByRole("alert").textContent).toContain("hãy đến cơ sở y tế gần nhất");
    expect(screen.getByRole("alert").textContent).not.toContain("115");
    expect(document.querySelector('a[href^="tel:"]')).toBeNull();
    expect(document.body.textContent).not.toContain("115"); // gồm cả chân trang công cụ
  });
  it("công cụ Màn hình từ chối người lớn", () => {
    render(<TrangCongCu boQua={null} coWho />);
    moCongCu(/Màn hình ·/);
    nhapTuoi("30");
    expect(document.body.textContent).toContain("dành cho trẻ dưới 18 tuổi");
    expect(screen.queryByRole("button", { name: "Xem kết quả" })).toBeNull();
  });
});

// @vitest-environment jsdom
/**
 * [GGD-TS-P004] Tủ sách «Nhận bộ tài liệu» không hỏi lại SĐT (lõi phiên của W2, `/api/goc-gia-dinh/phien`).
 *   khách chưa có gì / lỗi mạng ⇒ nút Google chung, KHÔNG phiếu SĐT (30/12/2026) · có phiên SĐT ⇒ nút nhận, POST chỉ `{ loai: "tu-sach" }` · CHUA_CO_PHIEN ⇒ về nút Google · đã nhận ⇒ mở + email
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { BO_QUA_TU_SACH } from "@/lib/goc-gia-dinh/qua/tu-sach";
import { DUONG_DAN_API_PHIEN, NGUOI_DUNG_TRONG, VAN_BAN_NHAN_THEO_PHIEN, type NguoiDung } from "@/lib/goc-gia-dinh/phien-nguoi-dung-hop-dong";
import { CungCapTaiKhoan } from "@/components/public/goc-gia-dinh/tai-khoan-context";
import { laySachDaChon } from "@/lib/tu-sach/sach-dang-chon";
import { KhoiNhanTaiLieuTuSach } from "./khoi-nhan-tai-lieu";
import { datDongYPhanTich } from "../../../../tests/_helpers/dong-y-phan-tich";

// Sự kiện chỉ được ghi khi khách đã đồng ý cookie phân tích.
beforeEach(() => datDongYPhanTich());

vi.mock("@/components/public/goc-gia-dinh/khoi-nhan-qua", () => ({
  KhoiNhanQua: ({ nguCanh }: { nguCanh: string }) => <div data-testid="khoi-nhan-qua">{nguCanh}</div>,
}));

type GoiFetch = [string, RequestInit | undefined];
let goi: GoiFetch[];
let assign: ReturnType<typeof vi.fn>;
const DUONG_DO = "/api/goc-gia-dinh/su-kien";
const suKienDaGui = () => goi.filter(([u]) => u === DUONG_DO).flatMap(([, i]) => (JSON.parse(String(i!.body)) as { ds: { ten: string; tinhNang: string }[] }).ds);

function giaMayChu(nguoiDung: NguoiDung | "loi-mang", post: unknown = { ok: true, duongDanQua: "/goc-gia-dinh/qua/tu-sach?man=mo-qua" }) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      goi.push([url, init]);
      if (url === DUONG_DAN_API_PHIEN && (init?.method ?? "GET") === "GET") {
        if (nguoiDung === "loi-mang") throw new TypeError("mạng");
        return { ok: true, json: async () => nguoiDung } as Response;
      }
      return { ok: true, json: async () => post } as Response;
    }),
  );
}

const dung = async () => {
  render(<KhoiNhanTaiLieuTuSach boQua={BO_QUA_TU_SACH} nguCanh="chi-tiet-sach" />);
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};
/** Khách: đúng một khối nút Google mang ngữ cảnh, không phiếu số điện thoại, không ô số nào. */
const khachThayNutGoogle = (nguCanh: string) => {
  expect(screen.getByTestId("tsv-nhan-google").getAttribute("data-ngu-canh")).toBe(nguCanh);
  expect(screen.getAllByTestId("vao-cong")).toHaveLength(1);
  expect(screen.queryByTestId("khoi-nhan-qua")).toBeNull();
  expect(document.querySelector("input[type=tel]")).toBeNull();
};
const coPhien: NguoiDung = { ...NGUOI_DUNG_TRONG, boQuaDaNhan: [], daCoSdt: true, soCuoi4: "0401" };

beforeEach(() => {
  goi = [];
  window.localStorage.clear();
  window.sessionStorage.clear();
  assign = vi.fn();
  Object.defineProperty(window, "location", { configurable: true, value: { ...window.location, assign } });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("[GGD-TS-P004] nhận bộ tài liệu theo phiên", () => {
  it("máy còn phiên SĐT nhưng phụ huynh ĐANG đăng nhập ⇒ khối nhận vào tài khoản, không nhận theo phiên", async () => {
    giaMayChu(coPhien);
    render(
      <CungCapTaiKhoan giaTri={{ kieu: "phu-huynh", daCo: [], conThe: false }}>
        <KhoiNhanTaiLieuTuSach boQua={BO_QUA_TU_SACH} nguCanh="chi-tiet-sach" />
      </CungCapTaiKhoan>,
    );
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(goi).toHaveLength(1); // đã đọc xong phiên SĐT
    expect(screen.getByTestId("khoi-nhan-qua")).toBeTruthy();
    expect(screen.queryByTestId("tsv-nhan-theo-phien")).toBeNull();
  });
  it("chưa có phiên ⇒ nút Google chung, không phiếu SĐT (ngữ cảnh giữ nguyên)", async () => {
    giaMayChu({ ...NGUOI_DUNG_TRONG, boQuaDaNhan: [] });
    await dung();
    khachThayNutGoogle("chi-tiet-sach");
    expect(screen.queryByTestId("tsv-nhan-theo-phien")).toBeNull();
    expect(screen.getByRole("link", { name: "Nhận bộ tài liệu" }).getAttribute("href")).toBe("/login?callbackUrl=%2Ftu-sach%3Fvao%3Dcong");
  });

  it("bấm nút Google ⇒ nhớ đúng cuốn đang xem cho Cổng và nhớ lượt nhận quà", async () => {
    giaMayChu({ ...NGUOI_DUNG_TRONG, boQuaDaNhan: [] });
    render(<KhoiNhanTaiLieuTuSach boQua={BO_QUA_TU_SACH} nguCanh="chi-tiet-sach" sach="4" />);
    await act(async () => void (await Promise.resolve()));
    fireEvent.click(screen.getByRole("link", { name: "Nhận bộ tài liệu" }));
    expect(laySachDaChon()).toEqual({ loai: "ebook", khoa: "4" });
  });

  it("lỗi mạng khi đọc phiên ⇒ an toàn: nút Google", async () => {
    giaMayChu("loi-mang");
    await dung();
    khachThayNutGoogle("chi-tiet-sach");
  });

  it("có phiên SĐT ⇒ KHÔNG phiếu SĐT; nút nhận + câu xử lý dữ liệu; POST chỉ mang loại quyền lợi; ok ⇒ sang trang quà", async () => {
    giaMayChu(coPhien);
    await dung();
    expect(screen.queryByTestId("khoi-nhan-qua")).toBeNull();
    expect(document.querySelector("input[type=tel]")).toBeNull();
    const khoi = screen.getByTestId("tsv-nhan-theo-phien");
    expect(khoi.textContent).toContain(VAN_BAN_NHAN_THEO_PHIEN.xuLy);
    expect(khoi.textContent).toContain("đuôi 0401");
    await act(async () => void fireEvent.click(screen.getByRole("button", { name: /^Nhận bộ tài liệu/ })));
    const post = goi.filter(([u, i]) => i?.method === "POST" && u !== DUONG_DO);
    expect(post.map(([u, i]) => [u, JSON.parse(String(i!.body))])).toEqual([[DUONG_DAN_API_PHIEN, { loai: "tu-sach" }]]);
    // Đường này không qua phiếu: hai mốc phễu phải được đếm ở đây, chỉ gồm tên mốc + tên bộ quà.
    expect(suKienDaGui()).toEqual([{ ten: "gift_claim_click", tinhNang: "tu-sach" }, { ten: "gift_granted", tinhNang: "tu-sach" }]);
    expect(assign).toHaveBeenCalledWith("/goc-gia-dinh/qua/tu-sach?man=mo-qua");
  });

  it("máy chủ báo CHUA_CO_PHIEN lúc bấm ⇒ về nút Google", async () => {
    giaMayChu(coPhien, { ok: false, ma: "CHUA_CO_PHIEN", thongBao: "x", thuLaiDuoc: false });
    await dung();
    await act(async () => void fireEvent.click(screen.getByRole("button", { name: /^Nhận bộ tài liệu/ })));
    khachThayNutGoogle("chi-tiet-sach");
    expect(assign).not.toHaveBeenCalled();
  });

  it("lỗi ghi ⇒ báo lỗi, KHÔNG nói «đã nhận», không chuyển trang", async () => {
    giaMayChu(coPhien, { ok: false, ma: "CHUA_GHI_DUOC", thongBao: "Hệ thống đang bận", thuLaiDuoc: true });
    await dung();
    await act(async () => void fireEvent.click(screen.getByRole("button", { name: /^Nhận bộ tài liệu/ })));
    expect(screen.getByRole("alert").textContent).toContain("Hệ thống đang bận");
    expect(document.body.textContent).not.toMatch(/đã được ghi nhận/);
    expect(suKienDaGui().map((s) => s.ten)).toEqual(["gift_claim_click"]);
    expect(assign).not.toHaveBeenCalled();
  });

  it("đã nhận bộ Tủ sách (máy chủ) ⇒ «đã ghi nhận», nút mở bộ tài liệu, ô email; không phiếu SĐT", async () => {
    giaMayChu({ ...coPhien, daNhanQuyenLoi: true, boQuaDaNhan: ["tu-sach"] });
    await dung();
    expect(screen.getByTestId("tsv-da-nhan").textContent).toContain("đã được ghi nhận");
    expect(screen.getByRole("link", { name: /Mở bộ tài liệu/ }).getAttribute("href")).toBe("/goc-gia-dinh/qua/tu-sach?man=mo-qua");
    expect(document.querySelector("input[type=email]")).not.toBeNull();
    expect(screen.queryByTestId("khoi-nhan-qua")).toBeNull();
  });
});

describe("[GGD-TS-P004] mốc ẩn lời mời", () => {
  it("có phiên SĐT nhưng máy còn mốc «ẩn lời mời» ⇒ không mời nhận theo phiên, cũng không vẽ nút Google", async () => {
    window.localStorage.setItem("sata.an-loi-moi.v1", String(Date.now() + 3_600_000));
    giaMayChu(coPhien);
    await dung();
    expect(screen.queryByTestId("tsv-nhan-theo-phien")).toBeNull();
    expect(screen.queryByTestId("tsv-nhan-google")).toBeNull();
    expect(screen.queryByTestId("vao-cong")).toBeNull();
    expect(screen.queryByTestId("khoi-nhan-qua")).toBeNull();
  });
});

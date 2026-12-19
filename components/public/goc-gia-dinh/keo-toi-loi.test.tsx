// @vitest-environment jsdom
/**
 * [GGD-TB3] «Bấm gửi / tải mà hỏng thì chỗ báo lỗi phải được cuộn tới và nhận tiêu điểm» (QA TB-1, TB-3). jsdom không dựng bố cục: các ca
 * này chứng minh TIÊU ĐIỂM và LỜI GỌI cuộn, không chứng minh vị trí trên màn thật. Nơi dùng chung với trang cờ TẮT có thêm ca «không bật
 * thì không làm gì». Đường DISC bắt đầu / làm tiếp / xem kết quả ở `disc/v2/hanh-trinh-v2.test.tsx`; phiếu quà ở `khoi-nhan-qua.test.tsx`.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CongThongTinProvider, useCongThongTin } from "@/components/public/cong-thong-tin/hop-de-lai-thong-tin";
import { ManHoanThanh, type TrangThaiLuu } from "@/components/disc/man-hoan-thanh";
import { LuuTaiKhoan } from "@/components/public/disc/v2/luu-tai-khoan";
import { keoToiLoi } from "./keo-toi-loi";

let cuon: ReturnType<typeof vi.fn>;
const gocCuon = Element.prototype.scrollIntoView;
beforeEach(() => {
  cuon = vi.fn(function (this: Element) {
    return this;
  });
  Element.prototype.scrollIntoView = cuon as unknown as Element["scrollIntoView"];
  window.localStorage.clear();
});
afterEach(() => {
  cleanup();
  Element.prototype.scrollIntoView = gocCuon;
  vi.unstubAllGlobals();
});

const bo = () => (document.activeElement as HTMLElement | null)?.blur();
/** Chỗ này vừa được cuộn vào GIỮA và đang giữ tiêu điểm. */
async function daKeoToi(el: Element) {
  await waitFor(() => expect(document.activeElement).toBe(el));
  expect(cuon).toHaveBeenLastCalledWith({ block: "center" });
  expect(cuon.mock.results.at(-1)!.value).toBe(el);
}
const khongKeo = () => {
  expect(cuon).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(document.body);
};

describe("[GGD-TB3-00] hàm kéo", () => {
  it("phần tử không nhận được tiêu điểm thì được gắn tabindex -1; ô nhập / nút giữ nguyên thứ tự Tab", () => {
    const { container } = render(
      <div>
        <p>lỗi</p>
        <input aria-label="o" />
      </div>,
    );
    const p = container.querySelector("p")!;
    const o = container.querySelector("input")!;
    keoToiLoi(p);
    expect([p.tabIndex, document.activeElement === p]).toEqual([-1, true]);
    keoToiLoi(o);
    expect([o.getAttribute("tabindex"), document.activeElement === o]).toEqual([null, true]);
    expect(() => keoToiLoi(null)).not.toThrow();
  });
});

// [GGD-TB3-01] (tải ảnh quà hỏng) đã gỡ ở HF5 F2: thẻ / hình nền không còn nút tải ⇒ không còn lỗi tải để cuộn tới. Canh ở `qua/disc/mo-trong-cong.test.tsx`.

describe("[GGD-TB3-02] DISC lưu vào tài khoản", () => {
  const layDiaChi = async () => ({ ok: false }) as never;
  const veLuu = (trangThai: TrangThaiLuu, bat: boolean) => (
    <ManHoanThanh tomTat={{ tenPhuHuynh: "A", vaiTro: "Mẹ", tenHocSinh: "B", bacHoc: "Lớp 5" }} trangThai={trangThai} onLuu={() => {}} onSuaHoSo={() => {}} onSuaBai={() => {}} layDiaChi={layDiaChi} {...(bat ? { keoToiLoiKhiHong: true } : {})} />
  );
  const HONG: TrangThaiLuu = { kieu: "loi", loi: { thongBao: "Chưa kết nối được tới máy chủ.", cachSua: "THU_LAI" } as never };
  const guiForm = () => fireEvent.submit(screen.getByTestId("disc-form-luu"));

  it("bước hồ sơ thiếu thông tin ⇒ tới chỗ sai ĐẦU TIÊN (nhóm «Bạn là», rồi ô họ tên)", async () => {
    render(<LuuTaiKhoan con={{ namSinh: 2016, bacHoc: "5" }} bai={{} as never} namNay={2026} goiApi={vi.fn()} layKhoa={() => "k"} onDaLuu={() => {}} onSuaBai={() => {}} onLamLai={() => {}} />);
    fireEvent.click(screen.getByTestId("disc-v2-mo-luu"));
    const tiep = () => fireEvent.click(screen.getByRole("button", { name: "Tiếp tục" }));
    bo();
    tiep();
    await daKeoToi(screen.getByRole("group", { name: "Bạn là" }).parentElement!.querySelector('[role="alert"]')!);
    fireEvent.click(screen.getByRole("button", { name: "Mẹ" }));
    bo();
    tiep();
    await daKeoToi(screen.getByLabelText("Họ và tên của bạn"));
  });

  it("bước gửi (V2 bật): thiếu SĐT ⇒ tới ô số; máy chủ / mạng hỏng ⇒ tới khối báo, mỗi lượt hỏng một lần", async () => {
    const r = render(veLuu({ kieu: "nhap" }, true));
    await act(async () => {});
    bo();
    guiForm();
    await daKeoToi(screen.getByLabelText(/^Số điện thoại/));
    for (let lan = 0; lan < 2; lan++) {
      r.rerender(veLuu({ kieu: "dangLuu" }, true));
      cuon.mockClear();
      bo();
      r.rerender(veLuu({ ...HONG }, true));
      await daKeoToi(screen.getByTestId("disc-loi-luu"));
    }
  });

  it("ĐỐI CHỨNG không bật (đúng như luồng cờ TẮT): không cuộn, không đụng tiêu điểm", async () => {
    const r = render(veLuu({ kieu: "nhap" }, false));
    await act(async () => {});
    bo();
    guiForm();
    await act(async () => {});
    expect(screen.getByLabelText(/^Số điện thoại/).getAttribute("aria-invalid")).toBe("true");
    khongKeo();
    r.rerender(veLuu(HONG, false));
    await act(async () => {});
    expect(screen.getByTestId("disc-loi-luu")).toBeTruthy();
    khongKeo();
  });
});

describe("[GGD-TB3-03] hộp «để lại thông tin» (tải ebook, sổ gia đình)", () => {
  const CAU_HINH = { tieuDe: "t", moTa: "m", nut: "Lưu và tải về", okMoTa: "ok", okNut: "Tải sách" };
  function Nut() {
    const { yeuCau } = useCongThongTin();
    return (
      <button type="button" onClick={() => yeuCau(() => undefined)}>
        TAI
      </button>
    );
  }
  async function moHop(bat: boolean, guiDi: () => Promise<unknown>) {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        String(url).includes("dia-chi") ? { ok: true, json: async () => ({ ok: true, thanhPho: ["Tp Đà Nẵng"], macDinh: "Tp Đà Nẵng", phuong: ["Phường Hải Châu"], gocGiaDinhV2: true }) } : guiDi(),
      ),
    );
    render(
      <CongThongTinProvider nguon="tu-sach" daMoKhoaBanDau={false} cauHinh={CAU_HINH} lienHeToiThieu {...(bat ? { keoToiLoiKhiHong: true } : {})}>
        <Nut />
      </CongThongTinProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "TAI" }));
    await screen.findByTestId("hop-de-lai-thong-tin");
    await act(async () => {});
  }
  const gui = async () => {
    cuon.mockClear();
    bo();
    await act(async () => void fireEvent.click(screen.getByRole("button", { name: /Lưu và tải về|Đang gửi/ })));
  };
  const dienDu = () => {
    fireEvent.change(screen.getByLabelText(/Số điện thoại/), { target: { value: "0900000613" } });
    fireEvent.click(screen.getByLabelText(/để gửi tài liệu\./));
  };

  it("thiếu / sai ⇒ tới ô sai đầu tiên (ô số; rồi ô đồng ý)", async () => {
    await moHop(true, async () => ({ ok: true, json: async () => ({ ok: true }) }));
    await gui();
    await daKeoToi(screen.getByLabelText(/Số điện thoại/));
    fireEvent.change(screen.getByLabelText(/Số điện thoại/), { target: { value: "0900000613" } });
    await gui();
    await daKeoToi(screen.getByLabelText(/để gửi tài liệu\./));
  });

  it.each([
    ["mất mạng", () => Promise.reject(new Error("mạng")), /kiểm tra kết nối mạng/],
    ["máy chủ bận", async () => ({ ok: false, json: async () => null }), /Hệ thống đang bận/],
  ])("%s ⇒ tới câu lỗi chung ngay trong hộp, cả khi bấm lại", async (_ten, tra, chu) => {
    await moHop(true, tra as () => Promise<unknown>);
    dienDu();
    for (let lan = 0; lan < 2; lan++) {
      await gui();
      await daKeoToi((await screen.findByText(chu)).closest('[role="alert"]')!);
    }
  });

  it("mất mạng HẲN (danh sách phường cũng không tải được, câu lỗi đó đứng TRƯỚC trên màn) ⇒ vẫn tới câu «Chưa gửi được»", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("mạng"))));
    render(
      <CongThongTinProvider nguon="tu-sach" daMoKhoaBanDau={false} cauHinh={CAU_HINH} lienHeToiThieu keoToiLoiKhiHong>
        <Nut />
      </CongThongTinProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "TAI" }));
    const loiDanhMuc = (await screen.findByText(/Chưa tải được danh sách phường/)).closest('[role="alert"]')!;
    dienDu();
    await gui();
    const loiGui = (await screen.findByText(/kiểm tra kết nối mạng/)).closest('[role="alert"]')!;
    expect(loiDanhMuc.compareDocumentPosition(loiGui) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await daKeoToi(loiGui);
  });

  it("máy chủ báo sai Ở MỘT Ô ⇒ tới đúng ô đó", async () => {
    await moHop(true, async () => ({ ok: false, json: async () => ({ ok: false, loi: [{ truong: "soDienThoai", thongBao: "Số này chưa gửi được." }] }) }));
    dienDu();
    await gui();
    await daKeoToi(screen.getByLabelText(/Số điện thoại/));
  });

  it("ĐỐI CHỨNG không bật (trang cờ TẮT): không cuộn, không đụng tiêu điểm", async () => {
    await moHop(false, () => Promise.reject(new Error("mạng")));
    await gui();
    khongKeo();
    dienDu();
    await gui();
    expect(await screen.findByText(/kiểm tra kết nối mạng/)).toBeTruthy();
    khongKeo();
  });
});

describe("[GGD-TB3-04] dây nối: CHỈ đường V2 bật", () => {
  const doc = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");
  it.each([
    ["components/public/tu-sach/v2/tu-sach-v2.tsx", /<CongThongTinProvider [^>]*\bkeoToiLoiKhiHong>/],
    ["components/public/suc-khoe/suc-khoe-trang.tsx", /<CongThongTinProvider [^>]*\bkeoToiLoiKhiHong=\{v2\}>/],
    ["components/public/disc/v2/luu-tai-khoan.tsx", /\n\s*keoToiLoiKhiHong\r?\n/],
  ])("%s bật", (tep, mau) => expect(doc(tep)).toMatch(mau));
  it.each(["components/public/tu-sach/tu-sach-trang.tsx", "components/disc/hanh-trinh.tsx"])("%s (đường cờ TẮT) không bật", (tep) => expect(doc(tep)).not.toContain("keoToiLoiKhiHong"));
});

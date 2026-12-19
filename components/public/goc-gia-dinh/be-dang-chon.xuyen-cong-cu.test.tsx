// @vitest-environment jsdom
/**
 * [BE-XCC] Kịch bản nghiệm thu của Owner (03/12), xuyên BA công cụ, không mock «bé đang chọn»:
 *   DISC chọn LỚP của bé và làm bài → mở Tủ sách thấy sẵn đúng lớp đó → mở Sức khỏe, form «Thêm người» (vai «Con») chọn sẵn đúng lớp,
 *   KHÔNG bắt nhập tuổi/ngày sinh; thêm bé chỉ bằng lớp thì mọi chỗ hiện tuổi đều nói «ước tính theo lớp».
 * Chạy với lớp 10 (ca Owner chốt) và lớp 5 (bé ~10 tuổi). Mỗi công cụ vẽ bằng thành phần THẬT; chỉ cổng mạng của DISC được tiêm.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, configure, fireEvent, render, screen, within } from "@testing-library/react";
import { boDeChoKhach, type BoDeChoKhach } from "@/lib/disc/engine";
import { engineThat } from "@/lib/disc/engine-that";
import { datHomNay } from "@/lib/suc-khoe/dong-co-goc";
import { docBe } from "@/lib/goc-gia-dinh/be-dang-chon";
import { HanhTrinhDiscV2, type GoiCham } from "@/components/public/disc/v2/hanh-trinh-v2";
import type { GoiBatDau, GoiBoDeCon, GoiCapNhatVai, GoiGuiHoSo, GoiLuuHoSo } from "@/components/public/disc/v2/cong-pp";
import { TuSachV2 } from "@/components/public/tu-sach/v2/tu-sach-v2";
import { SoGiaDinh } from "@/components/public/suc-khoe/v2/so-gia-dinh";

vi.mock("@/components/public/goc-gia-dinh/khoi-nhan-qua", () => ({ KhoiNhanQua: () => <div /> }));
configure({ asyncUtilTimeout: 5000 });

const NAM = 2026;
const boDePH = boDeChoKhach(engineThat, { vai: "PH", namSinh: NAM - 35, namNay: NAM }) as BoDeChoKhach;
const boCon = (bacHoc: string) => boDeChoKhach(engineThat, { vai: "HS", bacHoc, namSinh: NAM - (Number(bacHoc) + 6), namNay: NAM }) as BoDeChoKhach;
const layBoDe = vi.fn<GoiBoDeCon>(async (d) => ({ ok: true, boDe: boCon(d.bacHoc) }));
const lang = <T,>() => vi.fn(async () => ({ ok: true }) as T);

beforeAll(() => (datHomNay as (s: string | null) => void)("2026-12-03"));
afterAll(() => (datHomNay as (s: string | null) => void)(null));
beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/");
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(Date.parse("2026-12-03T03:00:00Z"));
  vi.clearAllMocks();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const bam = (ten: string | RegExp) => act(async () => void fireEvent.click(screen.getByRole("button", { name: ten })));

async function discChonLop(lop: string) {
  render(
    <HanhTrinhDiscV2
      boDePH={boDePH}
      namNay={NAM}
      boQua={null}
      layBoDe={layBoDe}
      goiCham={vi.fn() as unknown as GoiCham}
      goiBatDau={lang<Awaited<ReturnType<GoiBatDau>>>() as unknown as GoiBatDau}
      goiCapNhatVai={lang<Awaited<ReturnType<GoiCapNhatVai>>>() as unknown as GoiCapNhatVai}
      goiGuiHoSo={vi.fn() as unknown as GoiGuiHoSo}
      goiLuuHoSo={vi.fn() as unknown as GoiLuuHoSo}
      sinhKhoa={() => "khoa-gia-0123456789abcdef"}
    />,
  );
  fireEvent.change(screen.getByLabelText("Số điện thoại"), { target: { value: "0901234567" } });
  await bam("Đồng ý và bắt đầu");
  await screen.findByTestId("disc-v2-vai");
  await bam("Mẹ");
  await screen.findByTestId("disc-v2-lop");
  await bam(`Lớp ${lop}`);
  await screen.findByTestId("disc-v2-lam-bai");
  cleanup();
}

describe.each([
  { lop: 10, tuoi: 15 },
  { lop: 5, tuoi: 10 },
])("[BE-XCC] DISC chọn lớp $lop → Tủ sách → Sức khỏe", ({ lop, tuoi }) => {
  it("ba công cụ cùng một «bé đang chọn»: không chọn lại lớp, không nhập tuổi/ngày sinh", async () => {
    // 1) DISC
    await discChonLop(String(lop));
    expect(docBe()).toMatchObject({ lop, nguon: "disc" });
    expect(docBe()?.ns).toBeUndefined();

    // 2) Tủ sách: sẵn đúng lớp (kệ + bộ lọc Thư viện), không nhãn «ước tính» vì ba mẹ tự chọn lớp
    render(<TuSachV2 daMoKhoa={false} boQua={null} />);
    const vung = screen.getByRole("region", { name: "Sách giáo khoa theo lớp" });
    expect(vung.querySelector('[role="status"]')!.textContent).toContain(`Lớp ${lop}`);
    expect(within(screen.getByRole("group", { name: "Chọn lớp trên kệ" })).getByRole("button", { name: `Lớp ${lop}` }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.queryByTestId("tsv-lop-uoc-tinh")).toBeNull();
    fireEvent.click(within(screen.getByRole("navigation", { name: "Khu trong Tủ sách" })).getByRole("link", { name: "Thư viện sách" }));
    fireEvent.click(screen.getAllByRole("button", { name: "Sách giáo khoa" })[0]!);
    expect(screen.getByRole("button", { name: `Lớp ${lop}`, pressed: true })).toBeTruthy();
    cleanup();

    // 3) Sức khỏe: «Con» chọn sẵn đúng lớp, ngày sinh để trống và KHÔNG bắt buộc
    render(<SoGiaDinh boQua={null} />);
    fireEvent.click(screen.getByRole("button", { name: /Thêm người/ }));
    expect((screen.getByLabelText("Bé học lớp mấy?") as HTMLSelectElement).value).toBe(String(lop));
    expect((screen.getByLabelText("Ngày sinh (nếu có)") as HTMLInputElement).value).toBe("");
    expect(screen.getByTestId("sk-be-goiy").textContent).toContain(`Bé đang chọn: lớp ${lop} (khoảng ${tuoi} tuổi).`);
    fireEvent.change(screen.getByLabelText("Tên hoặc biệt danh"), { target: { value: "Bé Na" } });
    await bam(/Thêm và bắt đầu thăm dò/);
    // thêm được chỉ bằng lớp; tuổi hiện ở thẻ người là ƯỚC TÍNH, không phải ngày sinh thật
    expect(screen.queryByRole("alert")).toBeNull();
    const the = document.querySelector(".sk-cn .sk-ten")!;
    expect(the.textContent).toContain(`khoảng ${tuoi} tuổi (ước tính theo lớp)`);
    // hồ sơ vẫn là lớp ba mẹ đã chọn ở DISC, không bị ghi đè, không có ngày sinh bịa
    expect(docBe()).toMatchObject({ lop });
    expect(docBe()?.ns).toBeUndefined();
  }, 30_000);
});

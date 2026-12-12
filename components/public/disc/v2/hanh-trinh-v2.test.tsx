// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://test.satarobo.vn/disc"}
/**
 * [GGD-DISC-UI-*] [PP-W1-*] Hành trình DISC V2, LUỒNG 5 BƯỚC (Owner 01/12): B1 SĐT → B2 xưng hô → B3 lớp → B4 khảo sát → B5 email.
 * Bộ đề THẬT dựng bằng engine ở phía test (như `page.tsx` làm ở máy chủ), điểm chấm bằng đúng `chamCongKhai`. Không mạng, không DB.
 * Ba cổng tiêm (`goiBatDau`, `goiCapNhatVai`, `goiGuiHoSo`) là giả lập: API thật thuộc W2/W4, chưa có hợp đồng trên nhánh này.
 *
 * Ghi chú giàn giáo: engine hiện CÒN đòi `namSinh` để chọn bộ đề; UI thì không bao giờ gửi nó. Phía test tự suy năm từ lớp CHỈ để gọi engine
 * (giống `app/(public)/disc/page.tsx`), phần định tuyến chỉ-theo-lớp ở máy chủ là việc của W2.
 */
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, configure, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { boDeChoKhach, type BoDeChoKhach } from "@/lib/disc/engine";
import { engineThat } from "@/lib/disc/engine-that";
import { chamCongKhai } from "@/lib/disc/ket-qua-cong-khai/cham";
import { KHOA_KET_QUA_V2 } from "@/components/disc/may-v2";
import { rutTomTat } from "@/lib/disc/ket-qua-cong-khai/tom-tat";
import { BAC_HOC } from "@/lib/disc/ho-so";
import { HanhTrinhDiscV2, goiChamDisc, type GoiCham } from "./hanh-trinh-v2";
import { goiBatDauDisc, goiCapNhatVaiDisc, goiGuiHoSoDisc, goiLuuHoSoDisc, type GoiBatDau, type GoiBoDeCon, type GoiCapNhatVai, type GoiGuiHoSo, type GoiLuuHoSo } from "./cong-pp";
import { KHOA_HANH_TRINH_PP, KHOA_NHAP_PP, ghiMetaPP, ghiNhapPP } from "./may-pp";
import { boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";
import { ketQuaMau } from "@/lib/goc-gia-dinh/qua/disc-ho-so.mau";
import { boQuaDiscDeMoiSauKetQua } from "@/lib/goc-gia-dinh/qua/disc";
import { TRE_TU_CHUYEN_MS } from "./lam-bai";
import { MO_MAN_MS } from "./mo-man-robot";
import { docBe, ghiBe } from "@/lib/goc-gia-dinh/be-dang-chon";

// Máy chạy test thường bận (ổ HDD dùng chung): 1 s mặc định của findBy/waitFor là quá chặt.
configure({ asyncUtilTimeout: 5000 });

const NAM = 2026;
const SDT = "0901234567";
const EMAIL = "phu.huynh@example.com";
const boDePH = boDeChoKhach(engineThat, { vai: "PH", namSinh: NAM - 35, namNay: NAM }) as BoDeChoKhach;
const namTheoLop = (bac: string) => (bac === "MN" ? NAM - 5 : NAM - (Number(bac) + 6));
const boCon = (bacHoc: string) => boDeChoKhach(engineThat, { vai: "HS", bacHoc, namSinh: namTheoLop(bacHoc), namNay: NAM }) as BoDeChoKhach;

const layBoDe = vi.fn<GoiBoDeCon>(async (d) => ({ ok: true, boDe: boCon(d.bacHoc) }));
const goiCham = vi.fn<GoiCham>(async (body) => {
  const r = chamCongKhai({ ...body, con: { namSinh: namTheoLop(body.con.bacHoc), bacHoc: body.con.bacHoc } }, engineThat, NAM);
  // HF4 (W1): `/api/disc/ket-qua` trả bản TÓM TẮT (`rutTomTat`) cho người ẩn danh.
  return r.ok ? { ok: true, ketQua: rutTomTat(r.ketQua) } : { ok: false, thongBao: r.loi };
});
const goiBatDau = vi.fn<GoiBatDau>(async () => ({ ok: true }));
const goiCapNhatVai = vi.fn<GoiCapNhatVai>(async () => ({ ok: true }));
const goiGuiHoSo = vi.fn<GoiGuiHoSo>(async () => ({ ok: true, trangThai: "DA_GUI" }));
const goiLuuHoSo = vi.fn<GoiLuuHoSo>(async () => ({ ok: true }));
const gtag = vi.fn();
const DS_KHAC = [{ nguon: "suc-khoe" as const, ten: "Cẩm nang sức khỏe cả nhà", soMon: 2, anh: null }];

const dung = (p: Partial<ComponentProps<typeof HanhTrinhDiscV2>> = {}) =>
  render(
    <HanhTrinhDiscV2
      boDePH={boDePH}
      namNay={NAM}
      boQua={null}
      dsKhac={DS_KHAC}
      layBoDe={layBoDe}
      goiCham={goiCham}
      goiBatDau={goiBatDau}
      goiCapNhatVai={goiCapNhatVai}
      goiGuiHoSo={goiGuiHoSo}
      goiLuuHoSo={goiLuuHoSo}
      sinhKhoa={() => "khoa-gia-0123456789abcdef"}
      {...p}
    />,
  );

/** Số lần màn đang hiện nói «không có câu nào đúng hay sai» (W2-12: đúng MỘT lần, kể cả chữ của engine). */
const motLanKhongDungSai = () => (screen.getByTestId("disc-v2-lam-bai").textContent!.match(/không có câu nào đúng hay sai/gi) ?? []).length;

beforeEach(() => {
  const map = new Map<string, string>();
  Object.defineProperty(window, "sessionStorage", {
    configurable: true,
    value: { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k), clear: () => map.clear() },
  });
  (window as unknown as { gtag: unknown }).gtag = gtag;
  vi.clearAllMocks();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const soCauHien = () => screen.getByTestId("disc-v2-so-cau").textContent;
const muc = () => Array.from(screen.getByTestId("disc-v2-lam-bai").querySelectorAll<HTMLButtonElement>(".dv2-muc"));
const bam = (ten: string | RegExp) => act(async () => void fireEvent.click(screen.getByRole("button", { name: ten })));

async function qua1(sdt = SDT) {
  fireEvent.change(screen.getByLabelText("Số điện thoại"), { target: { value: sdt } });
  await bam("Đồng ý và bắt đầu");
  await screen.findByTestId("disc-v2-vai");
}
async function qua2(ten = "Mẹ") {
  await bam(ten);
  await screen.findByTestId("disc-v2-lop");
}
async function qua3(lop = "Lớp 5") {
  await bam(lop);
  await screen.findByTestId("disc-v2-lam-bai");
}
/** B1 → B2 → B3 → câu 1. */
async function vaoBai(lop = "Lớp 5") {
  dung();
  await qua1();
  await qua2();
  await qua3(lop);
}
/** Phiên «Chỉ làm khảo sát» CŨ còn trong tab (giao diện đã bỏ lối này 02/12; phiên cũ vẫn phải đi tiếp): không SĐT, không lead. */
async function vaoBaiChiKhaoSat() {
  ghiMetaPP(window.sessionStorage, { lead: "KHAO_SAT" }); // phiên «Chỉ làm khảo sát» CŨ trong tab (trước hotfix 02/12): vẫn đi tiếp
  dung();
  await screen.findByTestId("disc-v2-vai");
  await qua2();
  await qua3();
}

/** Trả lời cả một phần: mỗi câu chọn một mức xoay vòng rồi chờ tự chuyển. */
async function lamHetPhan(soCau: number, mucCua: (i: number, so: number) => number = (i) => (i * 7 + (i % 3)) % muc().length) {
  for (let i = 0; i < soCau; i++) {
    fireEvent.click(muc()[mucCua(i, muc().length)]!);
    if (i < soCau - 1) await act(async () => void vi.advanceTimersByTime(TRE_TU_CHUYEN_MS));
  }
}

/** Sau câu cuối: chờ chấm xong rồi bước qua màn lộ diện Robot nếu lượt này có; đứng ở B5. */
async function quaMoMan() {
  await waitFor(() => expect(screen.queryByTestId("disc-v2-mo-man") ?? screen.queryByTestId("disc-v2-email") ?? screen.queryByTestId("disc-v2-ket-qua")).not.toBeNull());
  const boQua = screen.queryByTestId("disc-v2-bo-qua-mo-man");
  if (boQua) fireEvent.click(boQua);
}

/** Làm trọn hai phần tới ngay sau cú bấm «Xem kết quả» (chưa bước qua màn nào). */
async function nopBai(lop = "5", mucCon?: (i: number, so: number) => number) {
  await lamHetPhan(boDePH.cauHoi.length);
  await act(async () => void vi.advanceTimersByTime(2000));
  fireEvent.click(screen.getByTestId("disc-v2-xong-phan"));
  await lamHetPhan(boCon(lop).cauHoi.length, mucCon);
  await act(async () => void vi.advanceTimersByTime(2000));
  await act(async () => {
    fireEvent.click(screen.getByTestId("disc-v2-xong-phan"));
  });
}

/** Cả luồng tới B5. */
async function chayToiEmail(opt: { khaoSat?: boolean; mucCon?: (i: number, so: number) => number } = {}) {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  if (opt.khaoSat) await vaoBaiChiKhaoSat();
  else await vaoBai();
  await nopBai("5", opt.mucCon);
  await quaMoMan();
  await screen.findByTestId("disc-v2-email");
}
const xemKetQuaTrenWeb = async () => {
  await bam("Xem bản tóm tắt kết quả");
  await screen.findByTestId("disc-v2-ket-qua");
};

describe("[U-01] bước 1 khi bộ quà KHÔNG chạy (cờ V2 tắt): không hứa «bộ quà»", () => {
  it("coQua=false ⇒ câu điều kiện là câu Owner chốt 07/12, dòng đồng ý chỉ nói hồ sơ; không còn chữ «bộ quà/quà» ở màn bước 1", () => {
    dung({ coQua: false });
    expect(screen.getByTestId("disc-v2-dieu-kien").textContent).toBe("Để nhận hồ sơ Robot tính cách của gia đình, vui lòng nhập số điện thoại của bạn.");
    const form = screen.getByTestId("disc-v2-sdt");
    expect(form.textContent).toContain("Sata Robo lưu số điện thoại này để cấp hồ sơ cho gia đình.");
    expect(form.textContent).not.toMatch(/quà/i);
    expect(screen.getByRole("button", { name: "Đồng ý và bắt đầu" })).toBeTruthy();
  });
});

describe("[PP-W1-B1] bước 1: chỉ SĐT + điều kiện nhận hồ sơ + «Đồng ý và bắt đầu» (hotfix P0-01: không còn lối «Chỉ làm khảo sát»)", () => {
  it("một ô SĐT, không checkbox/họ tên/email/OTP, không «Không cần tạo tài khoản», có câu nêu mục đích; không còn chữ «năm sinh»", () => {
    dung();
    const form = screen.getByTestId("disc-v2-sdt");
    expect(form.querySelectorAll("input")).toHaveLength(1);
    expect(form.querySelector('input[type="checkbox"]')).toBeNull();
    expect(screen.getByLabelText("Số điện thoại").getAttribute("autocomplete")).toBe("tel");
    expect(form.textContent).toContain("lưu số điện thoại này để cấp hồ sơ và bộ quà cho gia đình");
    expect(document.body.textContent).not.toMatch(/tài khoản|OTP|Họ và tên|[Nn]ăm sinh|email|Email/);
    expect(screen.getByRole("button", { name: "Đồng ý và bắt đầu" })).toBeTruthy();
    // P0-01: không còn lối không-SĐT, không còn câu quảng bá nó; điều kiện nhận hồ sơ nói TRƯỚC ô SĐT.
    expect(screen.queryByRole("button", { name: "Chỉ làm khảo sát" })).toBeNull();
    expect(form.querySelectorAll("button")).toHaveLength(1);
    expect(document.body.textContent).not.toMatch(/Chỉ làm khảo sát|không cần số điện thoại|không lưu số nào/);
    const dieuKien = screen.getByTestId("disc-v2-dieu-kien");
    expect(dieuKien.textContent).toContain("Để nhận hồ sơ Robot tính cách và bộ quà cho gia đình, ba mẹ đăng ký bằng số điện thoại");
    expect(dieuKien.compareDocumentPosition(screen.getByLabelText("Số điện thoại")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // Câu đồng ý nằm trong mô tả của ô nhập (đọc màn hình nghe được).
    expect(screen.getByLabelText("Số điện thoại").getAttribute("aria-describedby")).toBe("dv2-sdt-dongy");
  });

  it("SĐT sai ⇒ báo ngay, KHÔNG gọi máy chủ; ô lỗi được kéo tới", async () => {
    dung();
    fireEvent.change(screen.getByLabelText("Số điện thoại"), { target: { value: "12345" } });
    await bam("Đồng ý và bắt đầu");
    expect((await screen.findByRole("alert")).textContent).toContain("10 chữ số");
    expect(goiBatDau).not.toHaveBeenCalled();
    expect(screen.queryByTestId("disc-v2-vai")).toBeNull();
    fireEvent.change(screen.getByLabelText("Số điện thoại"), { target: { value: "" } });
    await bam("Đồng ý và bắt đầu");
    expect((await screen.findByRole("alert")).textContent).toContain("Nhập số điện thoại");
    expect(goiBatDau).not.toHaveBeenCalled();
  });

  it("thành công: gửi đúng SĐT đã chuẩn hoá, sang bước 2; SĐT không nằm ở kho trên máy, URL hay đo lường", async () => {
    dung();
    await qua1("0901 234 567");
    expect(goiBatDau).toHaveBeenCalledTimes(1);
    expect(goiBatDau).toHaveBeenCalledWith({ sdt: SDT });
    expect(window.sessionStorage.getItem(KHOA_HANH_TRINH_PP)).toBe(JSON.stringify({ v: 1, lead: "DA_TAO" }));
    expect(JSON.stringify(gtag.mock.calls)).not.toContain("0901");
    expect(window.location.href).not.toContain("0901");
    expect(document.body.textContent).not.toContain("0901");
  });

  it("máy chủ/mạng lỗi: nói thật, GIỮ SĐT đã gõ, KHÔNG sang bước sau, thử lại được", async () => {
    dung();
    goiBatDau.mockResolvedValueOnce({ ok: false, thongBao: "Chưa kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.", mang: true });
    fireEvent.change(screen.getByLabelText("Số điện thoại"), { target: { value: SDT } });
    await bam("Đồng ý và bắt đầu");
    expect((await screen.findByRole("alert")).textContent).toContain("Chưa kết nối được tới máy chủ");
    expect((screen.getByLabelText("Số điện thoại") as HTMLInputElement).value).toBe(SDT);
    expect(screen.queryByTestId("disc-v2-vai")).toBeNull();
    expect(window.sessionStorage.getItem(KHOA_HANH_TRINH_PP)).toBeNull();
    // Thử lại ngay trong bảng lỗi.
    await bam("Thử lại");
    await screen.findByTestId("disc-v2-vai");
    expect(goiBatDau).toHaveBeenCalledTimes(2);
  });

  it("lỗi không do đường truyền: không có «Thử lại» giả, bấm lại «Đồng ý và bắt đầu» được; cổng ném lỗi cũng không sập", async () => {
    dung();
    goiBatDau.mockResolvedValueOnce({ ok: false, thongBao: "Chưa xong được, đây là lỗi phía chúng tôi. Thử lại sau ít phút." });
    fireEvent.change(screen.getByLabelText("Số điện thoại"), { target: { value: SDT } });
    await bam("Đồng ý và bắt đầu");
    await screen.findByRole("alert");
    expect(screen.queryByRole("button", { name: "Thử lại" })).toBeNull();
    goiBatDau.mockRejectedValueOnce(new Error("mạng"));
    await bam("Đồng ý và bắt đầu");
    expect((await screen.findByRole("alert")).textContent).toContain("Chưa kết nối được");
    expect(screen.queryByTestId("disc-v2-vai")).toBeNull();
    await bam("Thử lại");
    await screen.findByTestId("disc-v2-vai");
  });

  it("bấm đúp không tạo hai lượt gửi", async () => {
    dung();
    let xong!: (r: { ok: true }) => void;
    goiBatDau.mockImplementationOnce(() => new Promise((r) => (xong = r)));
    fireEvent.change(screen.getByLabelText("Số điện thoại"), { target: { value: SDT } });
    const nut = screen.getByRole("button", { name: "Đồng ý và bắt đầu" });
    fireEvent.click(nut);
    fireEvent.click(nut);
    expect(goiBatDau).toHaveBeenCalledTimes(1);
    await act(async () => xong({ ok: true }));
    await screen.findByTestId("disc-v2-vai");
  });

  it("phiên «Chỉ làm khảo sát» CŨ trong tab ⇒ không bị ép nhập SĐT, không gọi máy chủ, vẫn đi tiếp", async () => {
    ghiMetaPP(window.sessionStorage, { lead: "KHAO_SAT" }); // phiên «Chỉ làm khảo sát» CŨ trong tab (trước hotfix 02/12): vẫn đi tiếp
    dung();
    await screen.findByTestId("disc-v2-vai");
    expect(screen.queryByTestId("disc-v2-sdt")).toBeNull();
    expect(goiBatDau).not.toHaveBeenCalled();
    expect(window.sessionStorage.getItem(KHOA_HANH_TRINH_PP)).toBe(JSON.stringify({ v: 1, lead: "KHAO_SAT" }));
  });

  it("đã qua bước 1 rồi mở lại trang ⇒ KHÔNG hỏi lại SĐT", async () => {
    ghiMetaPP(window.sessionStorage, { lead: "DA_TAO" });
    dung();
    await screen.findByTestId("disc-v2-vai");
    expect(screen.queryByTestId("disc-v2-sdt")).toBeNull();
    cleanup();
    ghiMetaPP(window.sessionStorage, { lead: "DA_TAO", vai: "BO", vaiDaLuu: true });
    dung();
    await screen.findByTestId("disc-v2-lop");
    expect(screen.queryByTestId("disc-v2-sdt")).toBeNull();
  });
});

describe("[PP-W1-B2] bước 2: 5 thẻ xưng hô, chọn là sang bước 3", () => {
  it("đúng 5 thẻ Ba · Mẹ · Ông · Bà · Người thân khác, không ô nhập chữ", async () => {
    dung();
    await qua1();
    const the = within_vai();
    expect(the.map((b) => b.textContent)).toEqual(["Ba", "Mẹ", "Ông", "Bà", "Người thân khác"]);
    expect(screen.getByTestId("disc-v2-vai").querySelectorAll("input, textarea")).toHaveLength(0);
    expect(screen.getByRole("group", { name: /vai nào/ })).toBeTruthy();
  });

  it.each([
    ["Ba", "BO"],
    ["Mẹ", "ME"],
    ["Ông", "ONG"],
    ["Bà", "BA"],
    ["Người thân khác", "KHAC"],
  ])("«%s» ⇒ gửi vai %s và TỰ sang bước 3", async (ten, ma) => {
    dung();
    await qua1();
    await qua2(ten);
    await waitFor(() => expect(goiCapNhatVai).toHaveBeenCalledWith({ vai: ma }));
    expect(goiCapNhatVai).toHaveBeenCalledTimes(1);
    // Vai là VAI TRÒ: không đi vào họ tên / SĐT / đo lường.
    expect(JSON.stringify(gtag.mock.calls)).not.toContain(ma);
  });

  it("máy chủ lỗi KHÔNG chặn hành trình: nói thật ở bước 3, tự thử lại, hết lỗi thì thôi báo", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    dung();
    goiCapNhatVai.mockResolvedValueOnce({ ok: false, thongBao: "x", mang: true });
    await qua1();
    await qua2("Bà");
    expect((await screen.findByTestId("disc-v2-vai-chua-luu")).textContent).toContain("Chưa lưu được cách xưng hô");
    // Vẫn chọn lớp và làm bài được.
    expect(screen.getByRole("button", { name: "Lớp 5" }).hasAttribute("disabled")).toBe(false);
    await act(async () => void vi.advanceTimersByTime(5000));
    expect(goiCapNhatVai).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(screen.queryByTestId("disc-v2-vai-chua-luu")).toBeNull());
    expect(window.sessionStorage.getItem(KHOA_HANH_TRINH_PP)).toContain('"vaiDaLuu":true');
    // Đã lưu rồi thì không gọi nữa.
    await act(async () => void vi.advanceTimersByTime(60_000));
    expect(goiCapNhatVai).toHaveBeenCalledTimes(2);
  });

  it("hết phiên (máy chủ nói thử lại vô ích): báo thật, KHÔNG hứa thử lại, không gọi lại, vẫn làm bài được", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    dung();
    goiCapNhatVai.mockResolvedValueOnce({ ok: false, thongBao: "x", khongThuLai: true });
    await qua1();
    await qua2();
    const t = (await screen.findByTestId("disc-v2-vai-chua-luu")).textContent!;
    expect(t).toContain("phiên đã hết hạn");
    expect(t).not.toContain("thử lại");
    await act(async () => void vi.advanceTimersByTime(60_000));
    expect(goiCapNhatVai).toHaveBeenCalledTimes(1);
    await qua3();
  });

  it("phiên «Chỉ làm khảo sát» cũ: chọn vai chỉ nằm trên máy, KHÔNG gọi máy chủ (không có lead để cập nhật)", async () => {
    ghiMetaPP(window.sessionStorage, { lead: "KHAO_SAT" }); // phiên «Chỉ làm khảo sát» CŨ trong tab (trước hotfix 02/12): vẫn đi tiếp
    dung();
    await screen.findByTestId("disc-v2-vai");
    await qua2("Ông");
    expect(goiCapNhatVai).not.toHaveBeenCalled();
    expect(window.sessionStorage.getItem(KHOA_HANH_TRINH_PP)).toBe(JSON.stringify({ v: 1, lead: "KHAO_SAT", vai: "ONG" }));
  });
});

function within_vai() {
  return Array.from(screen.getByTestId("disc-v2-vai").querySelectorAll<HTMLButtonElement>("button"));
}

describe("[PP-W1-B3] bước 3: chỉ chọn lớp, không năm sinh/tên con", () => {
  it("đủ MN và lớp 1–12; không ô nhập nào; không chữ «năm sinh»; chọn xong tự vào khảo sát; không gửi namSinh", async () => {
    dung();
    await qua1();
    await qua2();
    const nhan = Array.from(screen.getByTestId("disc-v2-lop").querySelectorAll<HTMLButtonElement>(".dv2-o-lop")).map((b) => b.textContent);
    expect(nhan).toEqual(BAC_HOC.map((b) => (b === "MN" ? "Mầm non" : `Lớp ${b}`)));
    expect(screen.getByTestId("disc-v2-lop").querySelectorAll("input, textarea")).toHaveLength(0);
    expect(document.body.textContent).not.toMatch(/[Nn]ăm sinh|đúng như vậy|Tên của con/i);
    await qua3("Lớp 5");
    expect(layBoDe).toHaveBeenCalledTimes(1);
    expect(layBoDe.mock.calls[0]![0]).toEqual({ vai: "HS", bacHoc: "5" });
    expect(screen.getByTestId("disc-v2-phan").textContent).toBe("Phần 1/2 · ba/mẹ");
  });

  it("câu nói về số câu của hai phần + cách giữ bài vẫn ở bước lớp", async () => {
    dung({ soCauCon: "20–30" });
    await qua1();
    await qua2();
    const ghi = screen.getByTestId("disc-v2-hai-phan").textContent!;
    expect(ghi).toContain(`ba/mẹ trả lời ${boDePH.cauHoi.length} câu trước`);
    expect(ghi).toContain("(20–30 câu, tuỳ lớp)");
  });

  it("không lấy được câu hỏi: báo thật, giữ lớp đã chọn, «Thử lại» chạy đúng lớp đó", async () => {
    dung();
    await qua1();
    await qua2();
    layBoDe.mockResolvedValueOnce({ ok: false, loi: "MANG" });
    await bam("Lớp 7");
    expect((await screen.findByRole("alert")).textContent).toContain("Chưa lấy được câu hỏi");
    expect(screen.getByRole("button", { name: "Lớp 7" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.queryByTestId("disc-v2-lam-bai")).toBeNull();
    await bam("Thử lại");
    await screen.findByTestId("disc-v2-lam-bai");
    expect(layBoDe.mock.calls.map((c) => c[0].bacHoc)).toEqual(["7", "7"]);
  });

  it("«Đổi cách xưng hô» quay về bước 2", async () => {
    dung();
    await qua1();
    await qua2("Mẹ");
    await bam("Đổi cách xưng hô");
    await screen.findByTestId("disc-v2-vai");
    expect(screen.getByRole("button", { name: "Mẹ" }).getAttribute("aria-pressed")).toBe("true");
  });
});

describe("[GGD-DISC-UI-02] làm bài: đủ câu, tự chuyển ≤ 300ms, câu cuối không tự nộp", () => {
  it("chạy trọn hai phần tới B5 rồi kết quả, không còn hỏi SĐT/năm sinh giữa bài", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    expect(TRE_TU_CHUYEN_MS).toBeLessThanOrEqual(300);
    await vaoBai();
    const nHS = boCon("5").cauHoi.length;
    const tong = boDePH.cauHoi.length + nHS;
    const nPH = boDePH.cauHoi.length;
    expect(soCauHien()).toBe(`Câu 1/${nPH}`);
    expect(screen.getByTestId("disc-v2-phan").textContent).toBe("Phần 1/2 · ba/mẹ");
    // Thanh tiến độ vẫn đo TOÀN bài (hai đoạn).
    expect(screen.getByRole("progressbar").getAttribute("aria-valuemax")).toBe(String(tong));
    expect(motLanKhongDungSai()).toBe(1);
    fireEvent.click(muc()[0]!);
    expect(soCauHien()).toBe(`Câu 1/${nPH}`);
    await act(async () => void vi.advanceTimersByTime(TRE_TU_CHUYEN_MS));
    expect(soCauHien()).toBe(`Câu 2/${nPH}`);
    // Quay lại sửa được, và chạm lại đúng ô đã chọn vẫn đi tiếp.
    fireEvent.click(screen.getByRole("button", { name: "Quay lại" }));
    expect(muc()[0]!.getAttribute("aria-pressed")).toBe("true");
    await lamHetPhan(boDePH.cauHoi.length);
    expect(goiCham).not.toHaveBeenCalled();
    await act(async () => void vi.advanceTimersByTime(2000));
    expect(soCauHien()).toBe(`Câu ${nPH}/${nPH}`);
    fireEvent.click(screen.getByTestId("disc-v2-xong-phan"));
    expect(screen.getByTestId("disc-v2-phan").textContent).toBe("Phần 2/2 · con");
    expect(soCauHien()).toBe(`Câu 1/${nHS}`);
    expect(screen.getByTestId("disc-v2-loi-dau").textContent).toContain("Phần 1 đã xong và được giữ trong tab này.");
    // W2-12 cho cả phần của con: câu dẫn bộ tiểu học đã nói thì lời giao diện không nói lại.
    expect(motLanKhongDungSai()).toBe(1);
    await lamHetPhan(nHS);
    await act(async () => void vi.advanceTimersByTime(2000));
    expect(goiCham).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(screen.getByTestId("disc-v2-xong-phan"));
    });
    await quaMoMan();
    // Có kết quả hợp lệ ⇒ B5 (email), chưa phải trang kết quả.
    await screen.findByTestId("disc-v2-email");

    // Đủ câu của cả hai bộ đi tới đường chấm; chỉ có LỚP, không có năm sinh.
    const body = goiCham.mock.calls[0]![0] as { con: unknown; bai: { phuHuynh: { traLoi: object }; hocSinh: { traLoi: object } } };
    expect(Object.keys(body.bai.phuHuynh.traLoi)).toHaveLength(boDePH.cauHoi.length);
    expect(Object.keys(body.bai.hocSinh.traLoi)).toHaveLength(nHS);
    expect(body.con).toEqual({ bacHoc: "5" });

    await xemKetQuaTrenWeb();
    expect(document.body.textContent).toContain("không phải chẩn đoán tâm lý");

    // Đo lường: chỉ tên mốc, feature, số thứ tự câu.
    const ten = gtag.mock.calls.map((c) => c[1]);
    for (const t of ["experience_start", "experience_step", "experience_complete", "result_view"]) expect(ten).toContain(t);
    for (const c of gtag.mock.calls) {
      for (const k of Object.keys(c[2] as object)) expect(["feature", "step"]).toContain(k);
    }
    expect(gtag.mock.calls.filter((c) => c[1] === "experience_step")).toHaveLength(tong);

    // Kết quả giữ trên máy, không tên/SĐT/email/năm sinh; nút xoá dọn sạch cả nháp, kết quả lẫn dấu «đã qua bước 1».
    expect(window.sessionStorage.getItem(KHOA_KET_QUA_V2)).toBeTruthy();
    const nhap = window.sessionStorage.getItem(KHOA_NHAP_PP)!;
    expect(nhap).not.toMatch(/hoTen|soDienThoai|email|namSinh|0901/);
    expect(window.sessionStorage.getItem(KHOA_HANH_TRINH_PP)).not.toMatch(/0901|namSinh|email@|@/);
    // Khoá gửi nằm trong nháp: tải lại trang rồi gửi lại vẫn là MỘT lượt.
    expect((JSON.parse(nhap) as { idempotencyKey?: string }).idempotencyKey).toBe("khoa-gia-0123456789abcdef");
    // L5-F F-4: lớp của bé (khoá chung «bé đang chọn») cũng nằm trên máy ⇒ nút xoá phải dọn cả nó.
    expect(docBe()).toMatchObject({ lop: 5, nguon: "disc" });
    fireEvent.click(screen.getByTestId("disc-v2-xoa"));
    expect(docBe()).toBeNull();
    expect(window.sessionStorage.getItem(KHOA_KET_QUA_V2)).toBeNull();
    expect(window.sessionStorage.getItem(KHOA_NHAP_PP)).toBeNull();
    expect(window.sessionStorage.getItem(KHOA_HANH_TRINH_PP)).toBeNull();
    expect(screen.getByTestId("disc-v2-sdt")).toBeTruthy();
  }, 30_000);
});

describe("[PP-W1-B5] bước 5: email sau khi có kết quả", () => {
  it("tiêu đề đúng chữ; một ô email; «Gửi hồ sơ cho tôi» là CTA chính; «Xem bản tóm tắt kết quả» là lối phụ; KHÔNG nút PDF/tải", async () => {
    await chayToiEmail();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Hành trình khám phá đã hoàn thành! Hồ sơ Robot tính cách của gia đình đã sẵn sàng.");
    expect(document.activeElement?.id).toBe("dv2-email-td");
    const form = screen.getByTestId("disc-v2-email-form");
    expect(form.querySelectorAll("input")).toHaveLength(1);
    const o = screen.getByLabelText("Email nhận hồ sơ") as HTMLInputElement;
    expect([o.type, o.getAttribute("autocomplete")]).toEqual(["email", "email"]);
    const cta = screen.getByRole("button", { name: "Gửi hồ sơ cho tôi" });
    expect(cta.className).toContain("g2-nut--cta");
    expect(screen.getByRole("button", { name: "Xem bản tóm tắt kết quả" }).className).not.toContain("g2-nut--cta");
    expect(screen.queryByRole("button", { name: /PDF|tải|in /i })).toBeNull();
    expect(screen.queryByRole("link", { name: /PDF|tải/i })).toBeNull();
    expect(screen.getByTestId("disc-v2-email").textContent).not.toMatch(/[Nn]ăm sinh|Điểm/);
  }, 30_000);

  it("email sai ⇒ báo, KHÔNG gọi máy chủ", async () => {
    await chayToiEmail();
    fireEvent.change(screen.getByLabelText("Email nhận hồ sơ"), { target: { value: "khong-phai-email" } });
    await bam("Gửi hồ sơ cho tôi");
    expect((await screen.findByRole("alert")).textContent).toContain("Email chưa đúng dạng");
    expect(goiGuiHoSo).not.toHaveBeenCalled();
  }, 30_000);

  it("gửi được (DA_GUI): gửi đúng email + lớp + bài + khoá; CHỈ KHI ĐÓ báo thành công; có khối quà; email không đọng lại trên màn", async () => {
    await chayToiEmail();
    expect(screen.queryByTestId("disc-v2-email-xong")).toBeNull();
    fireEvent.change(screen.getByLabelText("Email nhận hồ sơ"), { target: { value: ` ${EMAIL} ` } });
    await bam("Gửi hồ sơ cho tôi");
    const xong = await screen.findByTestId("disc-v2-email-xong");
    expect(xong.textContent).toContain("Đã gửi hồ sơ");
    // Lưu bài bằng phiên bước 1 TRƯỚC, rồi mới gửi thư; thư chỉ mang email (lượt bài do cookie máy chủ xác định).
    expect(goiLuuHoSo).toHaveBeenCalledTimes(1);
    const b = goiLuuHoSo.mock.calls[0]![0] as { idempotencyKey: string; vai: string; bacHoc: string; bai: { phuHuynh: { traLoi: object }; hocSinh: { traLoi: object } } };
    expect([b.idempotencyKey, b.vai, b.bacHoc]).toEqual(["khoa-gia-0123456789abcdef", "ME", "5"]);
    expect(Object.keys(b.bai.phuHuynh.traLoi)).toHaveLength(boDePH.cauHoi.length);
    expect(goiGuiHoSo).toHaveBeenCalledTimes(1);
    // Cookie hồ sơ chung giữa các tab ⇒ gửi kèm khoá ĐÚNG lượt đã lưu ở /luu để máy chủ tìm bài theo khoá.
    expect(goiGuiHoSo.mock.calls[0]![0]).toEqual({ email: EMAIL, idempotencyKey: "khoa-gia-0123456789abcdef" });
    expect(goiGuiHoSo.mock.calls[0]![0].idempotencyKey).toBe(goiLuuHoSo.mock.calls[0]![0].idempotencyKey);
    expect(goiLuuHoSo.mock.invocationCallOrder[0]!).toBeLessThan(goiGuiHoSo.mock.invocationCallOrder[0]!);
    expect(screen.queryByTestId("disc-v2-email-form")).toBeNull();
    expect(document.body.textContent).not.toContain(EMAIL);
    expect(window.sessionStorage.getItem(KHOA_HANH_TRINH_PP)).toContain('"emailDaGui":true');
    expect(window.sessionStorage.getItem(KHOA_HANH_TRINH_PP)).not.toContain("example.com");
    // «Niềm vui chưa dừng lại ở đây!» + «Khám phá bộ quà tặng» → Cổng PH (TEST: /login?callbackUrl=/portal/qua-tang — HF5 §3).
    expect(screen.getByRole("heading", { name: "Niềm vui chưa dừng lại ở đây!" })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Khám phá bộ quà tặng/ }).getAttribute("href")).toBe("https://test.satarobo.vn/login?callbackUrl=%2Fportal%2Fqua-tang");
  }, 30_000);

  it("gửi LỖI: KHÔNG báo thành công, giữ email đã gõ + toàn bộ kết quả, sửa email và gửi lại được, không bắt làm lại bài", async () => {
    await chayToiEmail();
    for (const loi of [{ ok: false as const, thongBao: "Chưa kết nối được tới máy chủ. Kết quả vẫn còn, kiểm tra mạng rồi gửi lại.", mang: true as const }, { ok: false as const, thongBao: "Email chưa đúng. Sửa lại rồi gửi lại nhé." }]) {
      goiGuiHoSo.mockResolvedValueOnce(loi);
      fireEvent.change(screen.getByLabelText("Email nhận hồ sơ"), { target: { value: "sai@example.com" } });
      await bam(/Gửi (lại )?hồ sơ cho tôi/);
      expect((await screen.findByRole("alert")).textContent).toContain(loi.thongBao);
      expect(screen.queryByTestId("disc-v2-email-xong")).toBeNull();
      expect((screen.getByLabelText("Email nhận hồ sơ") as HTMLInputElement).value).toBe("sai@example.com");
      expect(window.sessionStorage.getItem(KHOA_HANH_TRINH_PP)).not.toContain("emailDaGui");
    }
    // Cổng ném lỗi (đứt mạng giữa chừng) cũng là lỗi thật, không phải thành công.
    goiGuiHoSo.mockRejectedValueOnce(new Error("mạng"));
    await bam("Gửi lại hồ sơ cho tôi");
    expect((await screen.findByRole("alert")).textContent).toContain("Chưa kết nối được");
    expect(screen.queryByTestId("disc-v2-email-xong")).toBeNull();
    // Kết quả vẫn xem được dù thư chưa đi.
    await xemKetQuaTrenWeb();
    expect(window.sessionStorage.getItem(KHOA_KET_QUA_V2)).toBeTruthy();
    // Còn lối quay lại gửi tiếp, rồi sửa email và gửi lại thành công.
    await bam("Nhận hồ sơ đầy đủ qua email");
    fireEvent.change(await screen.findByLabelText("Email nhận hồ sơ"), { target: { value: EMAIL } });
    await bam(/Gửi (lại )?hồ sơ cho tôi/);
    await screen.findByTestId("disc-v2-email-xong");
    expect(goiGuiHoSo.mock.calls.map((c) => c[0].email)).toEqual(["sai@example.com", "sai@example.com", "sai@example.com", EMAIL]);
    // Lưu bài đúng MỘT lần cho các lần gửi lại trong cùng màn; lần quay lại sau đó lưu lại với CÙNG khoá (máy chủ coi là một bản ghi).
    expect(new Set(goiLuuHoSo.mock.calls.map((c) => c[0].idempotencyKey)).size).toBe(1);
    expect(goiLuuHoSo.mock.calls.length).toBeLessThanOrEqual(2);
  }, 30_000);

  it("LƯU bài hỏng ⇒ KHÔNG gửi thư, KHÔNG báo thành công, nói thật; thử lại thì lưu lại rồi gửi", async () => {
    await chayToiEmail();
    goiLuuHoSo.mockResolvedValueOnce({ ok: false, thongBao: "Hệ thống đang bận, chưa lưu được." });
    fireEvent.change(screen.getByLabelText("Email nhận hồ sơ"), { target: { value: EMAIL } });
    await bam("Gửi hồ sơ cho tôi");
    expect((await screen.findByRole("alert")).textContent).toContain("Chưa lưu được hồ sơ nên chưa gửi thư");
    expect(goiGuiHoSo).not.toHaveBeenCalled();
    expect(screen.queryByTestId("disc-v2-email-xong")).toBeNull();
    expect((screen.getByLabelText("Email nhận hồ sơ") as HTMLInputElement).value).toBe(EMAIL);
    await bam("Gửi lại hồ sơ cho tôi");
    await screen.findByTestId("disc-v2-email-xong");
    expect(goiLuuHoSo).toHaveBeenCalledTimes(2);
    expect(goiGuiHoSo).toHaveBeenCalledTimes(1);
  }, 30_000);

  it("ghi chú ở màn kết quả theo TRẠNG THÁI THẬT: chưa /luu ⇒ «chưa lưu trên máy chủ»; sau /luu ok ⇒ «đã được lưu cho lượt này», KHÔNG còn «máy chủ không giữ»", async () => {
    await chayToiEmail();
    await xemKetQuaTrenWeb();
    expect(screen.getByTestId("disc-v2-ghi-chua-luu").textContent).toContain("chưa lưu trên máy chủ");
    expect(screen.queryByTestId("disc-v2-ghi-da-luu")).toBeNull();
    expect(document.body.textContent).not.toContain("máy chủ không giữ");
    await bam("Nhận hồ sơ đầy đủ qua email");
    fireEvent.change(await screen.findByLabelText("Email nhận hồ sơ"), { target: { value: EMAIL } });
    await bam("Gửi hồ sơ cho tôi");
    await screen.findByTestId("disc-v2-email-xong");
    await xemKetQuaTrenWeb();
    expect(screen.getByTestId("disc-v2-ghi-da-luu").textContent).toContain("Hồ sơ đầy đủ đã được lưu cho lượt khảo sát này");
    expect(screen.getByTestId("disc-v2-ghi-da-luu").textContent).toContain("email gửi tới ba mẹ");
    expect(screen.queryByTestId("disc-v2-ghi-chua-luu")).toBeNull();
    expect(window.sessionStorage.getItem(KHOA_HANH_TRINH_PP)).toContain('"baiDaLuu":true');
    // Tải lại trang: cờ thật còn trong tab.
    cleanup();
    dung();
    await screen.findByTestId("disc-v2-ket-qua");
    expect(screen.getByTestId("disc-v2-ghi-da-luu")).toBeTruthy();
  }, 30_000);

  it("[HF4b-F6] bài đã lưu nhưng thư CHƯA đi ⇒ ghi chú không nói «email gửi tới ba mẹ» như đã gửi; thư đi rồi ⇒ nói đã gửi", async () => {
    await chayToiEmail();
    goiGuiHoSo.mockResolvedValueOnce({ ok: false, thongBao: "Chưa thể gửi email lúc này." });
    fireEvent.change(screen.getByLabelText("Email nhận hồ sơ"), { target: { value: EMAIL } });
    await bam("Gửi hồ sơ cho tôi");
    await screen.findByRole("alert");
    await xemKetQuaTrenWeb();
    const chuaDi = screen.getByTestId("disc-v2-ghi-da-luu").textContent ?? "";
    expect(chuaDi).toContain("Hồ sơ đầy đủ đã được lưu cho lượt khảo sát này");
    expect(chuaDi).not.toContain("email gửi tới ba mẹ");
    expect(chuaDi).toContain("khi thư được gửi đi");
  }, 30_000);

  it("lưu bài HỎNG ⇒ vẫn «chưa lưu» (không nói đã lưu)", async () => {
    await chayToiEmail();
    goiLuuHoSo.mockResolvedValueOnce({ ok: false, thongBao: "Bận." });
    fireEvent.change(screen.getByLabelText("Email nhận hồ sơ"), { target: { value: EMAIL } });
    await bam("Gửi hồ sơ cho tôi");
    await screen.findByRole("alert");
    await xemKetQuaTrenWeb();
    expect(screen.getByTestId("disc-v2-ghi-chua-luu")).toBeTruthy();
    expect(screen.queryByTestId("disc-v2-ghi-da-luu")).toBeNull();
  }, 30_000);

  it("CẢ HAI phần phẳng: tải lại trang trong cùng tab GIỮ kết quả (nhom rỗng không còn làm mất); bản TÓM TẮT công khai chỉ vẽ báo cáo giới hạn của con (P0 02/12: phần ba/mẹ chỉ trong hồ sơ đầy đủ qua email)", async () => {
    const mau = ketQuaMau("chua-du");
    ghiMetaPP(window.sessionStorage, { lead: "DA_TAO", vai: "ME", vaiDaLuu: true });
    window.sessionStorage.setItem(KHOA_KET_QUA_V2, JSON.stringify({ v: 2, ketQua: rutTomTat({ ...mau, nhom: [], phuHuynh: { ...mau.hocSinh, vai: "PH" } as never, ghepDoi: null }) }));
    dung();
    await screen.findByTestId("disc-v2-ket-qua");
    expect(screen.queryByTestId("disc-v2-sdt")).toBeNull();
    expect(screen.getByTestId("disc-v2-gioi-han-con").textContent).toContain("độ tin cậy thấp");
    expect(screen.queryByTestId("disc-v2-gioi-han-ba-me")).toBeNull();
    expect(screen.queryByRole("button", { name: /làm lại|Xem lại câu trả lời/i })).toBeNull();
  });

  it("TEST chưa cấu hình gửi thư: nói thật «CHƯA gửi», giữ email đã gõ, KHÔNG báo đã gửi, vẫn «Xem bản tóm tắt kết quả», không bắt làm lại", async () => {
    await chayToiEmail();
    goiGuiHoSo.mockResolvedValueOnce({ ok: false, thongBao: "Hệ thống gửi thư chưa được cấu hình nên hồ sơ CHƯA được gửi. Email ba mẹ đã nhập vẫn còn đây." });
    fireEvent.change(screen.getByLabelText("Email nhận hồ sơ"), { target: { value: EMAIL } });
    await bam("Gửi hồ sơ cho tôi");
    expect((await screen.findByRole("alert")).textContent).toContain("CHƯA được gửi");
    expect(screen.queryByTestId("disc-v2-email-xong")).toBeNull();
    expect(document.body.textContent).not.toMatch(/Đã gửi hồ sơ/);
    expect((screen.getByLabelText("Email nhận hồ sơ") as HTMLInputElement).value).toBe(EMAIL);
    await xemKetQuaTrenWeb();
    expect(window.sessionStorage.getItem(KHOA_KET_QUA_V2)).toBeTruthy();
  }, 30_000);

  it("phiên hồ sơ thuộc LƯỢT KHÁC (hai tab dùng chung cookie): máy chủ từ chối ⇒ nói thật «CHƯA được gửi», giữ email + kết quả, không báo thành công", async () => {
    await chayToiEmail();
    goiGuiHoSo.mockResolvedValueOnce({ ok: false, thongBao: "Hồ sơ CHƯA được gửi vì phiên lưu hiện tại thuộc một lượt làm bài khác (có thể ba mẹ đang mở nhiều tab). Kết quả ở tab này vẫn còn nguyên." });
    fireEvent.change(screen.getByLabelText("Email nhận hồ sơ"), { target: { value: EMAIL } });
    await bam("Gửi hồ sơ cho tôi");
    expect((await screen.findByRole("alert")).textContent).toContain("lượt làm bài khác");
    expect(screen.queryByTestId("disc-v2-email-xong")).toBeNull();
    expect((screen.getByLabelText("Email nhận hồ sơ") as HTMLInputElement).value).toBe(EMAIL);
    await xemKetQuaTrenWeb();
    expect(window.sessionStorage.getItem(KHOA_KET_QUA_V2)).toBeTruthy();
  }, 30_000);

  it("bấm đúp «Gửi hồ sơ cho tôi» không gửi hai lần", async () => {
    await chayToiEmail();
    let xong!: (r: { ok: true; trangThai: "DA_GUI" }) => void;
    goiGuiHoSo.mockImplementationOnce(() => new Promise((r) => (xong = r)));
    fireEvent.change(screen.getByLabelText("Email nhận hồ sơ"), { target: { value: EMAIL } });
    const nut = screen.getByRole("button", { name: "Gửi hồ sơ cho tôi" });
    fireEvent.click(nut);
    fireEvent.click(nut);
    await waitFor(() => expect(goiGuiHoSo).toHaveBeenCalledTimes(1));
    expect(goiLuuHoSo).toHaveBeenCalledTimes(1);
    await act(async () => xong({ ok: true, trangThai: "DA_GUI" }));
    await screen.findByTestId("disc-v2-email-xong");
  }, 30_000);

  it("«Xem bản tóm tắt kết quả» (không gửi email) ⇒ vào kết quả, tiêu điểm ở tiêu đề kết quả, vẫn có lối gửi sau + khối quà", async () => {
    await chayToiEmail();
    await xemKetQuaTrenWeb();
    expect(goiGuiHoSo).not.toHaveBeenCalled();
    await waitFor(() => expect(document.activeElement?.id).toBe("dv2-kq-td"));
    expect(screen.getByRole("button", { name: "Nhận hồ sơ đầy đủ qua email" })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Khám phá bộ quà tặng/ }).getAttribute("href")).toBe("https://test.satarobo.vn/login?callbackUrl=%2Fportal%2Fqua-tang");
  }, 30_000);
});

describe("[PP-W1-QUA] người đã cho SĐT không thấy lại form nhận quà; người «chỉ làm khảo sát» vẫn thấy", () => {
  it("đã cho SĐT ở B1 ⇒ kết quả KHÔNG có form SĐT/nhận quà (cả lúc B5 lẫn kết quả)", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    dung({ boQua: boQuaDangBat("disc") });
    await qua1();
    await qua2();
    await qua3();
    await nopBai();
    await quaMoMan();
    await screen.findByTestId("disc-v2-email");
    expect(screen.queryByTestId("khoi-nhan-qua")).toBeNull();
    await xemKetQuaTrenWeb();
    expect(screen.queryByTestId("khoi-nhan-qua")).toBeNull();
    expect(screen.queryByLabelText(/Số điện thoại/)).toBeNull();
    expect(screen.getByTestId("niem-vui-tiep-theo")).toBeTruthy();
  }, 30_000);

  it("phiên «Chỉ làm khảo sát» cũ ⇒ kết quả vẫn có form nhận quà (lát 14) ở cuối + vẫn có khối «Niềm vui chưa dừng lại»", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    ghiMetaPP(window.sessionStorage, { lead: "KHAO_SAT" }); // phiên «Chỉ làm khảo sát» CŨ trong tab (trước hotfix 02/12): vẫn đi tiếp
    dung({ boQua: boQuaDangBat("disc") });
    await screen.findByTestId("disc-v2-vai");
    await qua2();
    await qua3();
    await nopBai();
    await quaMoMan();
    // Không có lead ⇒ KHÔNG có bước email, không lưu bài trên máy chủ: kết quả hiện thẳng, cuối trang là form nhận quà.
    await screen.findByTestId("disc-v2-ket-qua");
    expect(screen.queryByTestId("disc-v2-email")).toBeNull();
    expect(goiLuuHoSo).not.toHaveBeenCalled();
    expect(goiGuiHoSo).not.toHaveBeenCalled();
    expect(screen.queryByTestId("disc-v2-gui-ho-so-sau")).toBeNull();
    expect(screen.getByTestId("khoi-nhan-qua")).toBeTruthy();
    expect(screen.getByTestId("niem-vui-tiep-theo")).toBeTruthy();
  }, 30_000);

  it("phiên «Chỉ làm khảo sát» cũ nộp form quà xong ⇒ Ở LẠI luồng (không sang trang quà), lưu vai bằng phiên mới, rồi B5: lưu bài + gửi hồ sơ", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const chuyen = vi.fn();
    Object.defineProperty(window, "location", { configurable: true, value: { assign: chuyen, href: "http://localhost/", origin: "http://localhost" } });
    const f = vi.fn(async (..._a: unknown[]) => ({ ok: true, status: 200, json: async () => ({ ok: true }) }));
    vi.stubGlobal("fetch", f);
    ghiMetaPP(window.sessionStorage, { lead: "KHAO_SAT" }); // phiên «Chỉ làm khảo sát» CŨ trong tab (trước hotfix 02/12): vẫn đi tiếp
    dung({ boQua: boQuaDangBat("disc") });
    await screen.findByTestId("disc-v2-vai");
    await qua2("Bà");
    await qua3();
    await nopBai();
    await quaMoMan();
    await screen.findByTestId("disc-v2-ket-qua");
    expect(goiCapNhatVai).not.toHaveBeenCalled();
    const form = screen.getByTestId("khoi-nhan-qua");
    fireEvent.change(within(form).getByLabelText("Số điện thoại"), { target: { value: "0905 123 456" } });
    await act(async () => void fireEvent.click(within(form).getByRole("button", { name: /Đồng ý và nhận quà/ })));
    await screen.findByTestId("disc-v2-email");
    expect(chuyen).not.toHaveBeenCalled();
    expect(String(f.mock.calls[0]![0])).toContain("nhan-qua");
    // Phiên mới ⇒ vai của người làm khảo sát được lưu lên lead vừa tạo.
    await waitFor(() => expect(goiCapNhatVai).toHaveBeenCalledWith({ vai: "BA" }));
    fireEvent.change(screen.getByLabelText("Email nhận hồ sơ"), { target: { value: EMAIL } });
    await bam("Gửi hồ sơ cho tôi");
    await screen.findByTestId("disc-v2-email-xong");
    expect(goiLuuHoSo).toHaveBeenCalledTimes(1);
    expect(goiLuuHoSo.mock.calls[0]![0]).toMatchObject({ vai: "BA", bacHoc: "5" });
    expect(goiGuiHoSo).toHaveBeenCalledWith({ email: EMAIL, idempotencyKey: "khoa-gia-0123456789abcdef" });
    // Về lại kết quả: không có form SĐT mới, chỉ «đã nhận».
    await xemKetQuaTrenWeb();
    expect(screen.queryByLabelText("Số điện thoại")).toBeNull();
  }, 30_000);

  it("không còn bộ quà khác đang bật ⇒ không vẽ khối «Niềm vui», không hứa quà chưa có", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    dung({ dsKhac: [] });
    await qua1();
    await qua2();
    await qua3();
    await nopBai();
    await quaMoMan();
    await screen.findByTestId("disc-v2-email");
    expect(screen.queryByTestId("niem-vui-tiep-theo")).toBeNull();
  }, 30_000);
});

describe("[GGD-W2-09] lời mời sau kết quả chỉ hứa thứ lượt này thật sự nhận được (người chưa cho SĐT)", () => {
  const tenHoSo = boQuaDangBat("disc")!.mon.find((m) => m.id === "ho-so-robot")!.ten;
  const khoiMoi = () => screen.getByTestId("khoi-nhan-qua").textContent ?? "";
  const dungBoQua = () => dung({ boQua: boQuaDangBat("disc") });

  it("phần của con toàn mức giữa (engine không kết luận) ⇒ không nhắc Hồ sơ Robot; các món khác vẫn mời", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    ghiMetaPP(window.sessionStorage, { lead: "KHAO_SAT" }); // phiên «Chỉ làm khảo sát» CŨ trong tab (trước hotfix 02/12): vẫn đi tiếp
    dungBoQua();
    await screen.findByTestId("disc-v2-vai");
    await qua2();
    await qua3();
    await nopBai("5", (_i, so) => Math.floor(so / 2));
    await quaMoMan();
    await screen.findByTestId("disc-v2-ket-qua");
    expect(khoiMoi()).not.toContain(tenHoSo);
    expect(khoiMoi()).not.toMatch(/Hồ sơ riêng|3–4 trang/);
    expect(khoiMoi()).toContain(boQuaDangBat("disc")!.mon.find((m) => m.id === "cam-nang")!.ten);
  }, 30_000);

  it("đối chứng dương: lượt kết luận được ⇒ lời mời có Hồ sơ Robot", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    ghiMetaPP(window.sessionStorage, { lead: "KHAO_SAT" }); // phiên «Chỉ làm khảo sát» CŨ trong tab (trước hotfix 02/12): vẫn đi tiếp
    dungBoQua();
    await screen.findByTestId("disc-v2-vai");
    await qua2();
    await qua3();
    await nopBai();
    await quaMoMan();
    await screen.findByTestId("disc-v2-ket-qua");
    expect(khoiMoi()).toContain(tenHoSo);
  }, 30_000);

  it("hàm thuần: bộ chỉ còn món hồ sơ mà không kết luận được ⇒ không mời", () => {
    const bo = boQuaDangBat("disc")!;
    const chiHoSo = { ...bo, mon: bo.mon.filter((m) => m.id === "ho-so-robot") };
    expect(boQuaDiscDeMoiSauKetQua(chiHoSo, false)).toBeNull();
    expect(boQuaDiscDeMoiSauKetQua(chiHoSo, true)).toBe(chiHoSo);
    expect(boQuaDiscDeMoiSauKetQua(null, true)).toBeNull();
  });
});

describe("[GGD-DISC-UI-03] quay lại làm tiếp + xoá dữ liệu trên máy", () => {
  const bo = boCon("5");
  const nhapLuc = (luc: number, phan: "PH" | "HS", cau: { PH: number; HS: number }, them: object = {}) =>
    ghiNhapPP(window.sessionStorage, { bacHoc: "5", maBoDe: { PH: boDePH.ma, HS: bo.ma }, phan, traLoi: { PH: { [boDePH.cauHoi[0]!.id]: 2 }, HS: {} }, cau, ...them } as never, luc);
  const nhap = () => nhapLuc(Date.now(), "PH", { PH: 1, HS: 0 }, { hoTen: "Tên Lọt", namSinh: 2016, sdt: "0901234567" });
  const chuChao = () => screen.getByTestId("disc-v2-lam-tiep").textContent!.replace(/\s+/g, " ");

  it("nháp không nhận trường lạ (tên, năm sinh, SĐT); làm tiếp đúng câu đang dở", async () => {
    nhap();
    const tho = window.sessionStorage.getItem(KHOA_NHAP_PP)!;
    expect(tho).not.toMatch(/Tên Lọt|namSinh|sdt|0901/);
    dung();
    await act(async () => {
      fireEvent.click(await screen.findByRole("button", { name: "Làm tiếp từ câu 2" }));
    });
    await waitFor(() => expect(soCauHien()).toBe(`Câu 2/${boDePH.cauHoi.length}`));
    expect(gtag.mock.calls.map((c) => c[1])).toContain("experience_resume");
    expect(layBoDe.mock.calls[0]![0]).toEqual({ vai: "HS", bacHoc: "5" });
  });

  it("mở lại trang: màn chào nói đúng câu, phần, tiến độ và giờ hết hạn tính từ LẦN GHI gần nhất; không có bước nào của luồng đầu", async () => {
    const luc = new Date(2026, 10, 30, 20, 14).getTime();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(luc + 40 * 60_000); // mở lại sau 40 phút: giờ hết hạn KHÔNG tính từ lúc mở
    nhapLuc(luc, "PH", { PH: 11, HS: 0 });
    dung();
    await screen.findByTestId("disc-v2-lam-tiep");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Bài đang chờ ở câu 12");
    expect(chuChao()).toContain("Chào mừng ba mẹ quay lại");
    expect(chuChao()).toContain(`Phần 1/2 · ba/mẹCâu 12/${boDePH.cauHoi.length}`);
    expect(chuChao()).toContain("(Lớp 5, đã trả lời 1 câu). Bài được giữ trong tab này tới 22:14. Đóng tab là mất.");
    const thanh = screen.getByRole("progressbar");
    expect([thanh.getAttribute("aria-valuenow"), thanh.getAttribute("aria-valuemax")]).toEqual(["12", String(boDePH.cauHoi.length)]);
    for (const id of ["disc-v2-sdt", "disc-v2-vai", "disc-v2-lop"]) expect(screen.queryByTestId(id)).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("đang ở phần của con: không bịa tổng số câu, không vẽ thanh tiến độ; «Làm tiếp từ câu k» vào đúng câu đó", async () => {
    nhapLuc(Date.now(), "HS", { PH: boDePH.cauHoi.length - 1, HS: 3 });
    dung();
    await screen.findByTestId("disc-v2-lam-tiep");
    expect(chuChao()).toContain("Phần 2/2 · conCâu 4C");
    expect(screen.queryByRole("progressbar")).toBeNull();
    await act(async () => void fireEvent.click(screen.getByRole("button", { name: "Làm tiếp từ câu 4" })));
    await waitFor(() => expect(soCauHien()).toBe(`Câu 4/${bo.cauHoi.length}`));
  });

  it("«Xoá và làm lại» ở màn chào xoá bài trên máy; người đã cho SĐT về bước 3 (không hỏi lại SĐT), người chưa về bước 1", async () => {
    ghiMetaPP(window.sessionStorage, { lead: "DA_TAO", vai: "ME", vaiDaLuu: true });
    nhapLuc(Date.now(), "PH", { PH: 1, HS: 0 });
    dung();
    fireEvent.click(await screen.findByRole("button", { name: "Xoá và làm lại" }));
    expect(window.sessionStorage.getItem(KHOA_NHAP_PP)).toBeNull();
    expect(screen.queryByTestId("disc-v2-lam-tiep")).toBeNull();
    expect(screen.getByTestId("disc-v2-lop")).toBeTruthy();
    expect(screen.queryByTestId("disc-v2-sdt")).toBeNull();
    cleanup();
    window.sessionStorage.clear();
    nhapLuc(Date.now(), "PH", { PH: 1, HS: 0 });
    dung();
    fireEvent.click(await screen.findByRole("button", { name: "Xoá và làm lại" }));
    expect(screen.getByTestId("disc-v2-sdt")).toBeTruthy();
  });

  it("bài quá hạn giữ ⇒ không có màn chào", async () => {
    nhapLuc(Date.now() - 2 * 3_600_000 - 60_000, "PH", { PH: 1, HS: 0 });
    dung();
    await act(async () => {});
    expect(screen.queryByTestId("disc-v2-lam-tiep")).toBeNull();
    expect(screen.getByTestId("disc-v2-sdt")).toBeTruthy();
  });

  it("nháp phiên bản cũ (còn năm sinh) bị bỏ, không làm hỏng trang", async () => {
    window.sessionStorage.setItem("satarobo:disc:lam-bai:v3", JSON.stringify({ v: 3, con: { namSinh: 2016, bacHoc: "5" } }));
    dung();
    await act(async () => {});
    expect(screen.getByTestId("disc-v2-sdt")).toBeTruthy();
  });

  it("«Quay lại» từ câu 1 tới BƯỚC LỚP (không phải màn chào), kèm lối «Làm tiếp» — kể cả sau khi đã qua màn chào", async () => {
    nhapLuc(Date.now(), "PH", { PH: 0, HS: 0 });
    dung();
    await act(async () => void fireEvent.click(await screen.findByRole("button", { name: "Làm tiếp từ câu 1" })));
    await screen.findByTestId("disc-v2-lam-bai");
    fireEvent.click(screen.getByRole("button", { name: "Quay lại" }));
    expect(screen.getByTestId("disc-v2-lop")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Con đang học lớp mấy?");
    expect(screen.getByRole("button", { name: "Làm tiếp" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Làm tiếp từ câu/ })).toBeNull();
  });

  it("«Làm lại từ đầu» giữa bài: bỏ bài nhưng người đã cho SĐT không phải nhập lại", async () => {
    await vaoBai();
    fireEvent.click(screen.getByRole("button", { name: /Làm lại từ đầu/ }));
    expect(screen.getByTestId("disc-v2-lop")).toBeTruthy();
    expect(window.sessionStorage.getItem(KHOA_NHAP_PP)).toBeNull();
    expect(window.sessionStorage.getItem(KHOA_HANH_TRINH_PP)).toContain('"lead":"DA_TAO"');
  });
});

describe("[GGD-DISC-TB3] bấm gửi mà hỏng ⇒ câu lỗi được cuộn tới và nhận tiêu điểm (QA TB-3)", () => {
  const goc = Element.prototype.scrollIntoView;
  let cuon: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    cuon = vi.fn(function (this: Element) {
      return this;
    });
    Element.prototype.scrollIntoView = cuon as unknown as Element["scrollIntoView"];
  });
  afterEach(() => {
    Element.prototype.scrollIntoView = goc;
  });
  const bo = () => (document.activeElement as HTMLElement | null)?.blur();
  async function daKeoToi(chu: RegExp) {
    const bao = (await screen.findByText(chu)).closest<HTMLElement>('[role="alert"]')!;
    await waitFor(() => expect(document.activeElement).toBe(bao));
    expect(cuon).toHaveBeenLastCalledWith({ block: "center" });
    expect(cuon.mock.results.at(-1)!.value).toBe(bao);
    return bao;
  }

  async function toiCauCuoi() {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await vaoBai();
    await lamHetPhan(boDePH.cauHoi.length);
    await act(async () => void vi.advanceTimersByTime(2000));
    fireEvent.click(screen.getByTestId("disc-v2-xong-phan"));
    await lamHetPhan(boCon("5").cauHoi.length);
    await act(async () => void vi.advanceTimersByTime(2000));
  }

  it("câu cuối, bấm «Xem kết quả»: mất mạng, bộ đề lệch, máy chủ lỗi — cả ba, và bấm lại cùng câu lỗi vẫn kéo tới", async () => {
    await toiCauCuoi();
    const LUOT: readonly [() => Promise<unknown>, RegExp][] = [
      [() => Promise.reject(new Error("mạng")), /Chưa kết nối được tới máy chủ/],
      [() => Promise.reject(new Error("mạng")), /Chưa kết nối được tới máy chủ/],
      [async () => ({ ok: false, json: async () => ({ ok: false, loi: "BO_DE_KHONG_KHOP" }) }), /Bài làm chưa khớp bộ câu hỏi/],
      [async () => ({ ok: false, json: async () => ({}) }), /Chưa chấm được/],
    ];
    for (const [tra, chu] of LUOT) {
      vi.stubGlobal("fetch", vi.fn(tra));
      goiCham.mockImplementationOnce(goiChamDisc);
      cuon.mockClear();
      bo();
      await act(async () => void fireEvent.click(screen.getByTestId("disc-v2-xong-phan")));
      const bao = await daKeoToi(chu);
      // Bảng lỗi đứng ĐẦU cột câu hỏi, trước câu đang hỏi (Figma 227:245930) — không còn nằm dưới đáy.
      expect(bao.parentElement!.matches(".dv2-cau-than")).toBe(true);
      expect(bao.parentElement!.firstElementChild).toBe(bao);
    }
  }, 30_000);

  const nutThuLai = () => screen.queryByRole("button", { name: "Thử kết nối lại" });
  const gui = async (tra: () => Promise<unknown>) => {
    vi.stubGlobal("fetch", vi.fn(tra));
    goiCham.mockImplementationOnce(goiChamDisc);
    await act(async () => void fireEvent.click(screen.getByTestId("disc-v2-xong-phan")));
  };

  it("lỗi đường truyền: giữ nguyên câu trả lời, có «Thử kết nối lại»; bấm là gửi lại ĐÚNG bài đó; được thì sang B5", async () => {
    await toiCauCuoi();
    await gui(() => Promise.reject(new Error("mạng")));
    const bao = await daKeoToi(/Chưa kết nối được tới máy chủ/);
    expect(bao.querySelector("b")!.textContent).toBe("Chưa kết nối được tới máy chủ.");
    expect(bao.textContent!.replace(/\s+/g, " ")).toContain("Câu trả lời vẫn còn, có mạng thì bấm “Xem kết quả” lại.");
    const lanDau = goiCham.mock.calls.length;
    const thanGui = goiCham.mock.calls.at(-1)![0];
    // Câu trả lời vẫn nằm trên máy.
    expect(JSON.parse(window.sessionStorage.getItem(KHOA_NHAP_PP)!).traLoi.HS).not.toEqual({});

    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("mạng"))));
    goiCham.mockImplementationOnce(goiChamDisc);
    cuon.mockClear();
    bo();
    await act(async () => void fireEvent.click(nutThuLai()!));
    expect(goiCham.mock.calls).toHaveLength(lanDau + 1);
    expect(goiCham.mock.calls.at(-1)![0]).toEqual(thanGui);
    await daKeoToi(/Chưa kết nối được tới máy chủ/);

    await act(async () => void fireEvent.click(nutThuLai()!));
    expect(goiCham.mock.calls).toHaveLength(lanDau + 2);
    expect(goiCham.mock.calls.at(-1)![0]).toEqual(thanGui);
    await waitFor(() => expect(screen.queryByTestId("disc-v2-mo-man") ?? screen.queryByTestId("disc-v2-email")).not.toBeNull());
    expect(nutThuLai()).toBeNull();
  }, 30_000);

  it("không tự gửi lại khi trình duyệt báo có mạng; lỗi KHÔNG do đường truyền (bộ đề lệch, máy chủ lỗi, gửi quá nhiều) thì không có nút", async () => {
    await toiCauCuoi();
    await gui(() => Promise.reject(new Error("mạng")));
    const lan = goiCham.mock.calls.length;
    await act(async () => {
      window.dispatchEvent(new Event("online"));
      vi.advanceTimersByTime(60_000);
    });
    expect(goiCham.mock.calls).toHaveLength(lan);
    for (const [tra, chu] of [
      [async () => ({ ok: false, status: 200, json: async () => ({ ok: false, loi: "BO_DE_KHONG_KHOP" }) }), /Bài làm chưa khớp bộ câu hỏi/],
      [async () => ({ ok: false, status: 500, json: async () => ({}) }), /Chưa chấm được/],
      [async () => ({ ok: false, status: 429, json: async () => ({}) }), /nhiều lần trong thời gian ngắn/],
    ] as const) {
      await gui(tra);
      const bao = (await screen.findByText(chu)).closest('[role="alert"]')!;
      expect(bao.querySelector("b")).toBeNull();
      expect(nutThuLai()).toBeNull();
    }
  }, 30_000);

  it("«Làm tiếp» ở bước lớp (sau «Quay lại») hỏng ⇒ câu lỗi trong khối bước lớp được kéo tới", async () => {
    await vaoBai();
    fireEvent.click(screen.getByRole("button", { name: "Quay lại" }));
    layBoDe.mockResolvedValueOnce({ ok: false, loi: "MANG" });
    bo();
    await act(async () => void fireEvent.click(screen.getByRole("button", { name: "Làm tiếp" })));
    const bao = await daKeoToi(/Chưa lấy lại được bộ câu hỏi/);
    expect(bao.closest('[data-testid="disc-v2-lam-tiep"]')).toBeNull();
    expect(bao.closest('[data-testid="disc-v2-lop"]')).not.toBeNull();
  });

  it("bước lớp: không lấy được câu hỏi ⇒ câu lỗi được kéo tới", async () => {
    dung();
    await qua1();
    await qua2();
    layBoDe.mockResolvedValueOnce({ ok: false, loi: "MANG" });
    bo();
    await bam("Lớp 4");
    await daKeoToi(/Chưa lấy được câu hỏi/);
  });

  it("«Làm tiếp» ở màn chào quay lại hỏng ⇒ câu lỗi đứng ngoài vùng bài dở và được kéo tới", async () => {
    await vaoBai();
    fireEvent.click(muc()[0]!);
    await act(async () => {});
    cleanup();
    dung();
    layBoDe.mockResolvedValueOnce({ ok: false, loi: "MANG" });
    const nut = await screen.findByRole("button", { name: "Làm tiếp từ câu 1" });
    bo();
    await act(async () => void fireEvent.click(nut));
    const bao = await daKeoToi(/Chưa lấy lại được bộ câu hỏi/);
    expect(bao.closest('[data-testid="disc-v2-lam-tiep"]')).toBeNull();
  });
});

describe("[GGD-DISC-LO-04] dây nối màn lộ diện trong hành trình", () => {
  async function toiNop() {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await vaoBai();
    await nopBai();
  }

  it("giảm chuyển động ⇒ vào THẲNG B5 (không màn lộ diện), tiêu điểm ở tiêu đề B5", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    await toiNop();
    await screen.findByTestId("disc-v2-email");
    expect(screen.queryByTestId("disc-v2-mo-man")).toBeNull();
    await waitFor(() => expect(document.activeElement?.id).toBe("dv2-email-td"));
  }, 30_000);

  it("tải lại trang vào thẳng kết quả đã giữ trong tab ⇒ KHÔNG giành tiêu điểm, vẫn không hỏi lại SĐT", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    await toiNop();
    await xemKetQuaTrenWeb();
    cleanup();
    (document.activeElement as HTMLElement | null)?.blur();
    dung();
    await screen.findByTestId("disc-v2-ket-qua");
    await act(async () => {});
    expect(document.activeElement?.id).not.toBe("dv2-kq-td");
    expect(screen.queryByTestId("disc-v2-sdt")).toBeNull();
    expect(screen.queryByTestId("khoi-nhan-qua")).toBeNull();
  }, 30_000);

  it("đối chứng: không giảm chuyển động ⇒ có màn, rồi TỰ sang B5, tiêu điểm ở tiêu đề B5", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    await toiNop();
    await screen.findByTestId("disc-v2-mo-man");
    expect(window.sessionStorage.getItem(KHOA_KET_QUA_V2)).toBeTruthy(); // chấm + giữ xong TRƯỚC khi màn mở
    await act(async () => void vi.advanceTimersByTime(MO_MAN_MS));
    await screen.findByTestId("disc-v2-email");
    expect(screen.queryByTestId("disc-v2-mo-man")).toBeNull();
    expect(document.activeElement?.id).toBe("dv2-email-td");
  }, 30_000);
});

describe("[PP-W1-W6] báo cáo GIỚI HẠN: một phía phẳng vẫn là bài hoàn thành (Owner 02/12 đảo yêu cầu cũ)", () => {
  it("phần của con phẳng ⇒ VẪN có B5 «Hành trình khám phá đã hoàn thành» và gửi được hồ sơ; kết quả vẽ báo cáo giới hạn, không bắt làm lại", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await vaoBai();
    await nopBai("5", (_i, so) => Math.floor(so / 2));
    await quaMoMan();
    await screen.findByTestId("disc-v2-email");
    expect(document.body.textContent).toContain("Hành trình khám phá đã hoàn thành");
    fireEvent.change(screen.getByLabelText("Email nhận hồ sơ"), { target: { value: EMAIL } });
    await bam("Gửi hồ sơ cho tôi");
    await screen.findByTestId("disc-v2-email-xong");
    expect(goiLuuHoSo).toHaveBeenCalledTimes(1);
    await xemKetQuaTrenWeb();
    const gh = screen.getByTestId("disc-v2-gioi-han-con");
    expect(gh.textContent).toContain("độ tin cậy thấp");
    expect(screen.queryByRole("button", { name: "Xem lại câu trả lời" })).toBeNull();
    expect(gh.querySelector("img")).toBeNull();
  }, 30_000);

  it("ba/mẹ phẳng ⇒ có lối «Sửa phần của ba/mẹ» đưa về đúng phần 1", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await vaoBai();
    // Phần ba/mẹ toàn mức giữa; phần con có biến thiên.
    await lamHetPhan(boDePH.cauHoi.length, (_i, so) => Math.floor(so / 2));
    await act(async () => void vi.advanceTimersByTime(2000));
    fireEvent.click(screen.getByTestId("disc-v2-xong-phan"));
    await lamHetPhan(boCon("5").cauHoi.length);
    await act(async () => void vi.advanceTimersByTime(2000));
    await act(async () => void fireEvent.click(screen.getByTestId("disc-v2-xong-phan")));
    await quaMoMan();
    await screen.findByTestId("disc-v2-email");
    await xemKetQuaTrenWeb();
    const ket = (await goiCham.mock.results.at(-1)!.value) as { ketQua: { phuHuynh: { ok: boolean }; hocSinh: { ok: boolean } } };
    if (ket.ketQua.phuHuynh.ok) return; // engine kết luận được cả ba/mẹ ở mức này: không có gì để kiểm
    fireEvent.click(screen.getByTestId("disc-v2-sua-ph"));
    await screen.findByTestId("disc-v2-lam-bai");
    expect(screen.getByTestId("disc-v2-phan").textContent).toBe("Phần 1/2 · ba/mẹ");
  }, 30_000);

  it("chấm gặp 404 (cờ tắt) ⇒ nói đúng là tính năng tạm tắt, không phải lỗi mạng, không có «Thử kết nối lại»", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await vaoBai();
    await lamHetPhan(boDePH.cauHoi.length);
    await act(async () => void vi.advanceTimersByTime(2000));
    fireEvent.click(screen.getByTestId("disc-v2-xong-phan"));
    await lamHetPhan(boCon("5").cauHoi.length);
    await act(async () => void vi.advanceTimersByTime(2000));
    vi.stubGlobal("fetch", vi.fn(async () => ({ status: 404, ok: false, json: async () => ({}) })));
    goiCham.mockImplementationOnce(goiChamDisc);
    await act(async () => void fireEvent.click(screen.getByTestId("disc-v2-xong-phan")));
    const bao = await screen.findByRole("alert");
    expect(bao.textContent).toContain("đang tạm tắt");
    expect(bao.textContent).not.toContain("kết nối");
    expect(screen.queryByRole("button", { name: "Thử kết nối lại" })).toBeNull();
  }, 30_000);
});

describe("[PP-W1-LOP3] lớp 3: hai nút «đã đủ 8 tuổi» / «chưa đủ 8 tuổi», không năm sinh/ngày sinh", () => {
  async function toiLop() {
    dung();
    await qua1();
    await qua2();
  }
  it("các lớp khác KHÔNG hỏi; chỉ lớp 3 hiện hai nút, chọn xong tự vào khảo sát, truyền duDu8 ở bo-de", async () => {
    await toiLop();
    await bam("Lớp 4");
    await screen.findByTestId("disc-v2-lam-bai");
    expect(layBoDe.mock.calls[0]![0]).toEqual({ vai: "HS", bacHoc: "4" });
    cleanup();
    window.sessionStorage.clear();
    vi.clearAllMocks();
    await toiLop();
    await bam("Lớp 3");
    const hoi = screen.getByTestId("disc-v2-du8");
    expect(layBoDe).not.toHaveBeenCalled();
    expect(hoi.querySelectorAll("input")).toHaveLength(0);
    expect(hoi.textContent).not.toMatch(/[Nn]ăm sinh|ngày sinh/);
    expect(screen.getByRole("button", { name: "Con đã đủ 8 tuổi" })).toBeTruthy();
    await bam("Con chưa đủ 8 tuổi");
    await screen.findByTestId("disc-v2-lam-bai");
    expect(layBoDe.mock.calls[0]![0]).toEqual({ vai: "HS", bacHoc: "3", duDu8: false });
  });

  it.each([true, false])("duDu8=%s đi CÙNG giá trị ở bo-de, ket-qua, luu và nháp (làm tiếp chọn lại đúng bộ đề)", async (du8) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    dung();
    await qua1();
    await qua2();
    await bam("Lớp 3");
    await bam(du8 ? "Con đã đủ 8 tuổi" : "Con chưa đủ 8 tuổi");
    await screen.findByTestId("disc-v2-lam-bai");
    await lamHetPhan(boDePH.cauHoi.length);
    await act(async () => void vi.advanceTimersByTime(2000));
    expect(JSON.parse(window.sessionStorage.getItem(KHOA_NHAP_PP)!).duDu8).toBe(du8);
    fireEvent.click(screen.getByTestId("disc-v2-xong-phan"));
    await lamHetPhan(boCon("3").cauHoi.length);
    await act(async () => void vi.advanceTimersByTime(2000));
    await act(async () => void fireEvent.click(screen.getByTestId("disc-v2-xong-phan")));
    await quaMoMan();
    await screen.findByTestId("disc-v2-email");
    expect(goiCham.mock.calls[0]![0].con).toEqual({ bacHoc: "3", duDu8: du8 });
    fireEvent.change(screen.getByLabelText("Email nhận hồ sơ"), { target: { value: EMAIL } });
    await bam("Gửi hồ sơ cho tôi");
    await screen.findByTestId("disc-v2-email-xong");
    expect(goiLuuHoSo.mock.calls[0]![0]).toMatchObject({ bacHoc: "3", duDu8: du8 });
  }, 30_000);

  it("lớp khác lớp 3 không bao giờ gửi duDu8; đổi từ lớp 3 sang lớp khác thì bỏ duDu8", async () => {
    await toiLop();
    await bam("Lớp 3");
    await bam("Con đã đủ 8 tuổi");
    await screen.findByTestId("disc-v2-lam-bai");
    fireEvent.click(screen.getByRole("button", { name: "Quay lại" }));
    await bam("Lớp 6");
    await screen.findByTestId("disc-v2-lam-bai");
    expect(layBoDe.mock.calls.at(-1)![0]).toEqual({ vai: "HS", bacHoc: "6" });
  });

  it("không lấy được câu hỏi sau khi chọn tuổi: báo thật, giữ hai nút để chọn lại", async () => {
    await toiLop();
    await bam("Lớp 3");
    layBoDe.mockResolvedValueOnce({ ok: false, loi: "MANG" });
    await bam("Con đã đủ 8 tuổi");
    expect((await screen.findByRole("alert")).textContent).toContain("Chưa lấy được câu hỏi");
    await bam("Con đã đủ 8 tuổi");
    await screen.findByTestId("disc-v2-lam-bai");
  });
});

describe("[PP-W1-AN-TOAN] không năm sinh ở bất kỳ bước nào", () => {
  it("toàn bộ chữ trên màn các bước 1–3 không có «năm sinh»; chữ lớp/nháp không rò dữ liệu", async () => {
    dung();
    expect(document.body.textContent).not.toMatch(/[Nn]ăm sinh/);
    await qua1();
    expect(document.body.textContent).not.toMatch(/[Nn]ăm sinh/);
    await qua2();
    expect(document.body.textContent).not.toMatch(/[Nn]ăm sinh/);
  });

  it("goiChamDisc mặc định gửi đúng thân {con:{bacHoc}, bai} (không namSinh)", async () => {
    const f = vi.fn(async () => ({ status: 200, ok: true, json: async () => ({ ok: false }) }));
    vi.stubGlobal("fetch", f);
    await goiChamDisc({ con: { bacHoc: "5" }, bai: { x: 1 } });
    const [, init] = f.mock.calls[0] as unknown as [string, { body: string }];
    expect(JSON.parse(init.body)).toEqual({ con: { bacHoc: "5" }, bai: { x: 1 } });
  });
});

describe("[PP-W1-CONG] cổng mặc định gọi đúng hợp đồng W2 (lib/disc/tien-trinh/hop-dong.ts) + W4 gui-ho-so", () => {
  const gia = (trangThai: number, json: unknown) => {
    const f = vi.fn(async (..._a: unknown[]) => ({ status: trangThai, ok: trangThai < 300, json: async () => json }));
    vi.stubGlobal("fetch", f);
    return f;
  };
  const than = (f: ReturnType<typeof gia>) => JSON.parse((f.mock.calls[0]![1] as { body: string }).body);

  it("bước 1: /api/disc/bat-dau {soDienThoai, dongY:true}; lỗi máy chủ hiện đúng lời của máy chủ; 404 ⇒ tính năng tắt; đứt mạng ⇒ mang", async () => {
    const f = gia(200, { ok: true, buocTiep: "VAI" });
    expect(await goiBatDauDisc({ sdt: SDT })).toEqual({ ok: true });
    expect(f.mock.calls[0]![0]).toBe("/api/disc/bat-dau");
    expect(than(f)).toEqual({ soDienThoai: SDT, dongY: true });
    gia(400, { ok: false, kieu: "DU_LIEU_KHONG_HOP_LE", truong: "soDienThoai", thongBao: "Số chưa đúng." });
    expect(await goiBatDauDisc({ sdt: SDT })).toEqual({ ok: false, thongBao: "Số chưa đúng." });
    gia(404, {});
    const tat = await goiBatDauDisc({ sdt: SDT });
    expect(tat).toMatchObject({ ok: false, khongThuLai: true });
    // P0-01: bước 1 không còn lối không-SĐT ⇒ không được hứa «vẫn có thể làm khảo sát».
    expect(tat.ok ? "" : tat.thongBao).not.toMatch(/khảo sát/);
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("x"))));
    expect(await goiBatDauDisc({ sdt: SDT })).toMatchObject({ ok: false, mang: true });
  });

  it("bước 2: /api/disc/tien-trinh {buoc:VAI, vai}; PHIEN_KHONG_CO ⇒ khongThuLai", async () => {
    const f = gia(200, { ok: true, buoc: "VAI" });
    expect(await goiCapNhatVaiDisc({ vai: "BA" })).toEqual({ ok: true });
    expect(f.mock.calls[0]![0]).toBe("/api/disc/tien-trinh");
    expect(than(f)).toEqual({ buoc: "VAI", vai: "BA" });
    gia(401, { ok: false, kieu: "PHIEN_KHONG_CO", thongBao: "Hết phiên." });
    expect(await goiCapNhatVaiDisc({ vai: "BA" })).toEqual({ ok: false, thongBao: "Hết phiên.", khongThuLai: true });
  });

  it("lưu: /api/disc/luu có dongY.xuLyHoSo, KHÔNG SĐT/họ tên/năm sinh; gửi hồ sơ chỉ nhận trạng thái DA_GUI", async () => {
    let f = gia(200, { ok: true, submissionId: "x" });
    await goiLuuHoSoDisc({ idempotencyKey: "khoa-gia-0123456789abcdef", vai: "ME", bacHoc: "5", bai: { a: 1 } });
    expect(f.mock.calls[0]![0]).toBe("/api/disc/luu");
    expect(than(f)).toEqual({ idempotencyKey: "khoa-gia-0123456789abcdef", vai: "ME", bacHoc: "5", bai: { a: 1 }, dongY: { xuLyHoSo: true } });
    gia(401, { ok: false, loi: "PHIEN_KHONG_CO" });
    expect(await goiLuuHoSoDisc({ idempotencyKey: "khoa-gia-0123456789abcdef", vai: "ME", bacHoc: "5", bai: {} })).toMatchObject({ ok: false, khongThuLai: true, thongBao: expect.stringContaining("hết hạn") });
    gia(503, { ok: false, loi: "LUU_THAT_BAI" });
    expect(await goiLuuHoSoDisc({ idempotencyKey: "khoa-gia-0123456789abcdef", vai: "ME", bacHoc: "5", bai: {} })).toMatchObject({ ok: false, thongBao: expect.stringContaining("chưa lưu được") });
    f = gia(200, { ok: true, trangThai: "DA_GUI", emailChe: "p***@example.com", trungLan: false });
    expect(await goiGuiHoSoDisc({ email: EMAIL, idempotencyKey: "khoa-gia-0123456789abcdef" })).toEqual({ ok: true, trangThai: "DA_GUI" });
    expect(than(f)).toEqual({ email: EMAIL, idempotencyKey: "khoa-gia-0123456789abcdef" });
    // `ok:true` mà không nói rõ đã gửi/xếp ⇒ KHÔNG coi là thành công.
    gia(200, { ok: true });
    expect(await goiGuiHoSoDisc({ email: EMAIL, idempotencyKey: "khoa-gia-0123456789abcdef" })).toMatchObject({ ok: false });
    gia(503, { ok: false, loi: "CHUA_GUI_DUOC", coTheGuiLai: true });
    expect(await goiGuiHoSoDisc({ email: EMAIL, idempotencyKey: "khoa-gia-0123456789abcdef" })).toMatchObject({ ok: false, thongBao: expect.stringContaining("CHƯA được gửi") });
    gia(503, { ok: false, loi: "THIEU_GOC", coTheGuiLai: false });
    expect(await goiGuiHoSoDisc({ email: EMAIL, idempotencyKey: "khoa-gia-0123456789abcdef" })).toMatchObject({ ok: false, thongBao: expect.stringContaining("CHƯA được gửi") });
    gia(401, { ok: false, loi: "PHIEN_KHONG_HOP_LE", coTheGuiLai: false });
    expect(await goiGuiHoSoDisc({ email: EMAIL, idempotencyKey: "khoa-gia-0123456789abcdef" })).toMatchObject({ ok: false, thongBao: expect.stringContaining("Phiên làm bài đã hết hạn") });
    gia(409, { ok: false, loi: "LUOT_KHONG_KHOP", coTheGuiLai: false });
    expect(await goiGuiHoSoDisc({ email: EMAIL, idempotencyKey: "khoa-gia-0123456789abcdef" })).toMatchObject({ ok: false, thongBao: expect.stringContaining("lượt làm bài khác") });
    gia(400, { ok: false, loi: "EMAIL_KHONG_HOP_LE", coTheGuiLai: true });
    expect(await goiGuiHoSoDisc({ email: EMAIL, idempotencyKey: "khoa-gia-0123456789abcdef" })).toMatchObject({ ok: false, thongBao: expect.stringContaining("Email chưa đúng") });
  });
});

describe("[P0-03] màn hoàn thành: chúc mừng → thẻ email → khu quà có hình → CTA «Khám phá bộ quà tặng»", () => {
  it("đúng thứ tự, khu quà là khối dùng chung (có hình) nằm ngoài cột hẹp, CTA vào Cổng PH", async () => {
    // Ca «phiên Chỉ làm khảo sát» phía trên thay `window.location` bằng đồ giả không có `hostname` (và không trả lại) ⇒ đặt lại host TEST cho CTA Cổng PH.
    Object.defineProperty(window, "location", { configurable: true, value: new URL("https://test.satarobo.vn/disc") });
    await chayToiEmail();
    const man = screen.getByTestId("disc-v2-email");
    const h1 = man.querySelector(".dv2-email-luoi h1")!;
    const theEmail = man.querySelector(".dv2-email-khoi")!;
    const khuQua = man.querySelector(".dv2-khu-qua")!;
    expect(h1.textContent).toContain("Hành trình khám phá đã hoàn thành!");
    expect(theEmail.contains(screen.getByLabelText("Email nhận hồ sơ"))).toBe(true);
    expect(within(theEmail as HTMLElement).getByRole("button", { name: "Xem bản tóm tắt kết quả" })).toBeTruthy();
    const sau = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(sau(h1, theEmail)).toBe(true);
    expect(sau(theEmail, khuQua)).toBe(true);
    // Khu quà là con TRỰC TIẾP của khung (lớp riêng `.dv2-khu-qua`, không rơi vào luật kẹp cột 720), chứa khối dùng chung có hình + CTA.
    expect(khuQua.parentElement).toBe(man);
    const khoi = within(khuQua as HTMLElement).getByTestId("khoi-kham-pha-qua");
    expect(khoi.querySelectorAll("img").length).toBeGreaterThan(0);
    const cta = within(khoi).getByRole("link", { name: /Khám phá bộ quà tặng/ });
    expect(cta.getAttribute("href")).toBe("https://test.satarobo.vn/login?callbackUrl=%2Fportal%2Fqua-tang");
  }, 30_000);
});

describe("[BE-DISC] «bé đang chọn» dùng chung: DISC ghi LỚP, và hỏi xác nhận khi đã có", () => {
  const toiBuocLop = async () => {
    dung();
    await qua1();
    await qua2();
  };

  it("chọn «Lớp 5» ⇒ ghi lop=5 (nguồn disc), KHÔNG có ngày sinh/tuổi", async () => {
    await toiBuocLop();
    await qua3("Lớp 5");
    expect(docBe()).toMatchObject({ lop: 5, nguon: "disc" });
    expect(docBe()?.ns).toBeUndefined();
    expect(window.sessionStorage.getItem("sata.be-dang-chon.v1")).not.toMatch(/tuoi|tuổi|"ns"/);
  });

  it("lớp 3: ghi lop=3 ngay khi chọn lớp; trả lời «đã đủ 8 tuổi» KHÔNG đổi thành tuổi", async () => {
    await toiBuocLop();
    await bam("Lớp 3");
    await screen.findByTestId("disc-v2-du8");
    expect(docBe()).toMatchObject({ lop: 3, nguon: "disc" });
    await bam("Con đã đủ 8 tuổi");
    await screen.findByTestId("disc-v2-lam-bai");
    expect(JSON.parse(window.sessionStorage.getItem("sata.be-dang-chon.v1")!)).toMatchObject({ v: 1, lop: 3, nguon: "disc" });
    expect(Object.keys(JSON.parse(window.sessionStorage.getItem("sata.be-dang-chon.v1")!)).sort()).toEqual(["lop", "luc", "nguon", "v"]);
  });

  it("Mầm non: không có lớp 1–12 ⇒ bỏ lớp cũ, không ghi «MN»", async () => {
    ghiBe({ lop: 5, nguon: "tu-sach" });
    await toiBuocLop();
    await bam("Mầm non");
    await screen.findByTestId("disc-v2-lam-bai");
    expect(docBe()).toBeNull();
  });

  it("chưa có bé nào ⇒ không hiện câu xác nhận", async () => {
    await toiBuocLop();
    expect(screen.queryByTestId("disc-v2-be-dang-chon")).toBeNull();
  });

  it("đã có lop=5 từ công cụ khác ⇒ «Bé lớp 5 — đúng không?», KHÔNG tự vào bài; nút xác nhận nhanh vào đúng lớp 5", async () => {
    ghiBe({ lop: 5, nguon: "tu-sach" });
    await toiBuocLop();
    const khung = await screen.findByTestId("disc-v2-be-dang-chon");
    expect(khung.textContent).toContain("Bé lớp 5 — đúng không?");
    expect(screen.queryByTestId("disc-v2-lam-bai")).toBeNull();
    expect(layBoDe).not.toHaveBeenCalled();
    await bam("Đúng rồi, bắt đầu");
    await screen.findByTestId("disc-v2-lam-bai");
    expect(layBoDe.mock.calls.map((c) => c[0].bacHoc)).toEqual(["5"]);
  });

  it("vẫn đổi được: bấm «Lớp 7» thay vì xác nhận ⇒ bé đang chọn đổi sang lớp 7", async () => {
    ghiBe({ lop: 5, nguon: "tu-sach" });
    await toiBuocLop();
    await screen.findByTestId("disc-v2-be-dang-chon");
    await qua3("Lớp 7");
    expect(docBe()).toMatchObject({ lop: 7, nguon: "disc" });
    expect(layBoDe.mock.calls.map((c) => c[0].bacHoc)).toEqual(["7"]);
  });

  it("xác nhận lớp 3 vẫn phải đi qua câu «đủ 8 tuổi chưa»", async () => {
    ghiBe({ lop: 3, nguon: "tu-sach" });
    await toiBuocLop();
    await screen.findByTestId("disc-v2-be-dang-chon");
    await bam("Đúng rồi, bắt đầu");
    await screen.findByTestId("disc-v2-du8");
    expect(screen.queryByTestId("disc-v2-lam-bai")).toBeNull();
  });

  it("hồ sơ chỉ có ngày sinh (Sức khỏe) ⇒ lớp suy ra có nhãn «ước tính theo ngày sinh»", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.parse("2026-12-03T03:00:00Z"));
    ghiBe({ ns: "2016-05-20", lop: null, nguon: "suc-khoe" });
    await toiBuocLop();
    const khung = await screen.findByTestId("disc-v2-be-dang-chon");
    expect(khung.textContent).toContain("Bé lớp 5 (ước tính theo ngày sinh) — đúng không?");
  });

  it("không gọi mạng nào cho «bé đang chọn» (chỉ các cổng tiêm của DISC)", async () => {
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    ghiBe({ lop: 5, nguon: "tu-sach" });
    await toiBuocLop();
    await screen.findByTestId("disc-v2-be-dang-chon");
    expect(f).not.toHaveBeenCalled();
  });
});

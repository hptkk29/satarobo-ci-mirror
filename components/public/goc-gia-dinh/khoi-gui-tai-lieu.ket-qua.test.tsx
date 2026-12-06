// @vitest-environment jsdom
/**
 * [GGD-KQ-UI-*] L5-B T1 — đáp án/số đo của trẻ chỉ lên máy chủ khi PH ĐÃ đăng nhập ∧ có email đã xác minh (dấu dương do máy chủ phát) ∧ CHỦ ĐỘNG bấm nút «Gửi kết quả của bé».
 * Test bắt trực tiếp lời gọi `fetch`: khách ⇒ KHÔNG có `ketQua` trong body, kể cả khi bấm nút mặc định.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { KhoiGuiTaiLieu } from "./khoi-gui-tai-lieu";
import { renderToString } from "react-dom/server";
import { DanhDauPhNhanDuocKetQua, usePhNhanDuocKetQuaQuaEmail } from "./ph-nhan-ket-qua-tin-hieu";
import { KHOA_DA_NHAN } from "@/lib/goc-gia-dinh/dau-da-nhan";

let kho: Map<string, string>;
let fetchMock: ReturnType<typeof vi.fn>;
const res = (status: number, body: unknown) => ({ ok: status >= 200 && status < 300, status, json: async () => body }) as Response;
const DAU_VAO = { ma: "giac-ngu", thang: 108, gt: "nu", mt: false, tl: { ngu_gio: 7.5, bi_mat: "tam-su-rieng" } };

beforeEach(() => {
  kho = new Map([[KHOA_DA_NHAN, JSON.stringify(["suc-khoe"])]]);
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: { getItem: (k: string) => kho.get(k) ?? null, setItem: (k: string, v: string) => void kho.set(k, v), removeItem: (k: string) => void kho.delete(k) },
  });
  fetchMock = vi.fn(async () => res(200, { ok: true, trangThai: "da-gui" }));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const gõ = (v: string) => fireEvent.change(screen.getByLabelText("Email"), { target: { value: v } });
const bam = async (ten: string | RegExp) => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: ten }));
  });
};
const bodyLanGoi = (i = 0) => (fetchMock.mock.calls[i]![1] as RequestInit).body as string;

describe("[GGD-KQ-UI-01] KHÁCH / chưa đủ điều kiện: KHÔNG có payload kết quả", () => {
  it("không có dấu máy chủ ⇒ không vẽ nút «Gửi kết quả của bé»; «Gửi cho tôi» gửi body CŨ, không `ketQua`, không đáp án, không số đo", async () => {
    render(<KhoiGuiTaiLieu loai="suc-khoe" ketQua={DAU_VAO} />);
    await screen.findByLabelText("Email");
    expect(screen.queryByRole("button", { name: /Gửi kết quả của bé/ })).toBeNull();
    gõ("a@b.vn");
    await bam("Gửi cho tôi");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const body = bodyLanGoi();
    expect(JSON.parse(body)).toEqual({ loai: "suc-khoe", email: "a@b.vn", khongCoCanhBao: true });
    expect(body).not.toMatch(/ketQua|dongYGuiKetQua|ngu_gio|7\.5|tam-su-rieng|108|giac-ngu/);
  });

  it("dấu máy chủ bị gỡ (đăng xuất / hết điều kiện) ⇒ nút kết quả biến mất ngay", async () => {
    const { rerender } = render(
      <>
        <DanhDauPhNhanDuocKetQua />
        <KhoiGuiTaiLieu loai="suc-khoe" ketQua={DAU_VAO} />
      </>,
    );
    await screen.findByLabelText("Email");
    expect(screen.getByRole("button", { name: /Gửi kết quả của bé/ })).toBeTruthy();
    rerender(<KhoiGuiTaiLieu loai="suc-khoe" ketQua={DAU_VAO} />);
    expect(screen.queryByRole("button", { name: /Gửi kết quả của bé/ })).toBeNull();
  });

  it("Tủ sách (không có `ketQua`) ⇒ body y như cũ dù có dấu máy chủ; không nút kết quả", async () => {
    kho.set(KHOA_DA_NHAN, JSON.stringify(["tu-sach"]));
    render(
      <>
        <DanhDauPhNhanDuocKetQua />
        <KhoiGuiTaiLieu loai="tu-sach" />
      </>,
    );
    await screen.findByLabelText("Email");
    expect(screen.queryByRole("button", { name: /Gửi kết quả của bé/ })).toBeNull();
    gõ("a@b.vn");
    await bam("Gửi cho tôi");
    expect(JSON.parse(bodyLanGoi())).toEqual({ loai: "tu-sach", email: "a@b.vn", khongCoCanhBao: true });
  });
});

describe("[GGD-KQ-UI-00] mặc định an toàn của dấu dương", () => {
  it("lượt vẽ MÁY CHỦ / hydrate (getServerSnapshot) luôn là `false`, kể cả khi trên trình duyệt đã có dấu — không bao giờ «gửi» theo mặc định", () => {
    const Do = () => <span>{String(usePhNhanDuocKetQuaQuaEmail())}</span>;
    expect(renderToString(<Do />)).toContain("false");
    // Dấu đang gắn ở client không làm đổi lượt vẽ máy chủ (HTML máy chủ không có dữ liệu người dùng).
    render(<DanhDauPhNhanDuocKetQua />);
    expect(renderToString(<Do />)).toContain("false");
  });
});

describe("[GGD-KQ-UI-02] PH đủ điều kiện: chỉ nút riêng + câu đồng ý mới mang payload", () => {
  const dung = () =>
    render(
      <>
        <DanhDauPhNhanDuocKetQua />
        <KhoiGuiTaiLieu loai="suc-khoe" ketQua={DAU_VAO} />
      </>,
    );

  it("câu đồng ý nằm NGAY tại nút; nút mặc định «Gửi cho tôi» VẪN không mang payload", async () => {
    dung();
    await screen.findByLabelText("Email");
    expect(screen.getByTestId("cau-dong-y-ket-qua").textContent).toContain("Kết quả của bé sẽ được gửi tới email đã xác minh của bạn");
    gõ("a@b.vn");
    await bam("Gửi cho tôi");
    expect(bodyLanGoi()).not.toMatch(/ketQua|dongYGuiKetQua|ngu_gio/);
  });

  it("bấm «Gửi kết quả của bé» ⇒ body có `ketQua` + `dongYGuiKetQua:true`; máy chủ nhận `ket-qua` ⇒ «Đã gửi thư cho ba mẹ.»", async () => {
    fetchMock.mockResolvedValue(res(200, { ok: true, trangThai: "da-gui", loaiThu: "ket-qua" }));
    dung();
    await screen.findByLabelText("Email");
    gõ("a@b.vn");
    await bam(/Gửi kết quả của bé/);
    expect(JSON.parse(bodyLanGoi())).toEqual({ loai: "suc-khoe", email: "a@b.vn", khongCoCanhBao: true, ketQua: DAU_VAO, dongYGuiKetQua: true });
    expect(screen.getByText("Đã gửi thư cho ba mẹ.")).toBeTruthy();
  });

  it("máy chủ trả `lien-ket` (email không phải email đã xác minh) ⇒ nói THẬT «chưa gửi kết quả của bé», không giả «đã gửi kết quả»", async () => {
    fetchMock.mockResolvedValue(res(200, { ok: true, trangThai: "da-gui", loaiThu: "lien-ket" }));
    dung();
    await screen.findByLabelText("Email");
    gõ("khac@b.vn");
    await bam(/Gửi kết quả của bé/);
    expect(screen.getByText("Đã gửi liên kết, chưa gửi kết quả của bé.")).toBeTruthy();
    expect(screen.queryByText("Đã gửi thư cho ba mẹ.")).toBeNull();
  });
});

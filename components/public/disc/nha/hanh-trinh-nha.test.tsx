// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Hai lời gọi mạng đi thẳng vào động cơ THẬT: màn hình hiện đúng thứ máy chủ trả, không có kết quả dựng sẵn. */
const goiLuu = vi.hoisted(() => ({ doc: vi.fn(), luu: vi.fn() }));
const taiKhoan = vi.hoisted(() => ({ v: null as unknown }));
const suKien = vi.hoisted(() => vi.fn());
const nhanQua = vi.hoisted(() => vi.fn(async () => ({ ok: true })));
vi.mock("@/lib/disc/vao-so-goi", () => ({ docSoCuaToi: goiLuu.doc, luuBaiVaoSo: goiLuu.luu }));
vi.mock("@/components/public/goc-gia-dinh/tai-khoan-context", () => ({ useTaiKhoanTrang: () => taiKhoan.v }));
vi.mock("@/lib/goc-gia-dinh/su-kien", () => ({ ghiSuKien: suKien }));
vi.mock("@/lib/goc-gia-dinh/dung-qua-tai-khoan", () => ({ nhanQuaVaoTaiKhoan: nhanQua }));
vi.mock("@/components/public/goc-gia-dinh/v2/phong", () => ({ LOP_GGD2: "ggd2" }));
vi.mock("./goi", async () => {
  const { layEngine } = await import("@/lib/disc/engine");
  const { ensureDiscEngine } = await import("@/lib/disc/engine-dang-ky");
  const { chamNha, layDeNha, yeuCauNhaSchema } = await import("@/lib/disc/hieu-nhau/cham-nha");
  const goi = (d: unknown) => {
    ensureDiscEngine();
    return { d: yeuCauNhaSchema.parse(d), e: layEngine()! };
  };
  return {
    layDe: async (b: object) => {
      const { d, e } = goi({ viec: "de", ...b });
      return { ok: true, de: layDeNha(d as never, e, 2026, true) };
    },
    xemKetQua: async (b: object) => {
      const { d, e } = goi({ viec: "xem", ...b });
      return { ok: true, ketQua: chamNha(d as never, e, 2026) };
    },
  };
});

import { VAN_BAN_LUU_CA_CAU, PHIEN_BAN_LUU_CA_CAU, PHIEN_BAN_LUU_VAO_SO, luuVaoSoSchema } from "@/lib/disc/vao-so-hop-dong";
import { HanhTrinhNha } from "./hanh-trinh-nha";
import { KHOA_NHA, docMay } from "./may";

const GOOGLE = { kieu: "khach", google: { kieu: "gui" }, email: true };
const kho = () => docMay(window.sessionStorage, Date.now())!;

async function lamHet(mau: readonly number[]) {
  for (let i = 0; i < 16; i++) {
    await screen.findByText(`Câu ${i + 1} / 16`, undefined, { timeout: 3000 });
    const o = within(screen.getByTestId("disc-v3-lam-bai")).getByRole("group");
    const nut = within(o).getAllByRole("button");
    fireEvent.click(nut[Math.min(nut.length - 1, mau[i % mau.length]!)]!);
  }
  fireEvent.click(await screen.findByTestId("disc-v3-xem"));
  await screen.findByTestId("disc-v3-ket-qua");
}
const lamCon = async (mau: readonly number[] = [0, 3, 1, 2]) => {
  fireEvent.click(await screen.findByRole("button", { name: /^Con/ }));
  fireEvent.click(screen.getByRole("button", { name: "Lớp 4" }));
  await lamHet(mau);
};
const lamMe = async (mau: readonly number[] = [4, 0, 3, 1]) => {
  fireEvent.click(screen.getByRole("button", { name: "Làm phần của ba mẹ" }));
  fireEvent.click(await screen.findByRole("button", { name: "Mẹ" }));
  await lamHet(mau);
};

beforeEach(() => {
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/disc/bat-dau");
  taiKhoan.v = GOOGLE;
  window.scrollTo = vi.fn() as never;
  Element.prototype.scrollIntoView = vi.fn();
  goiLuu.doc.mockResolvedValue({ ok: true, so: { coSo: false, nguoi: [] } });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("[DISC-V3-HT] hành trình công khai", () => {
  it("một người vẫn có kết quả; không ô nhập nào, không hỏi SĐT/email; nút Google về đúng trang kết quả", async () => {
    const { container } = render(<HanhTrinhNha coQua />);
    await lamCon();
    expect(container.querySelectorAll("input, select, textarea")).toHaveLength(0);
    expect(screen.getByRole("heading", { name: "Hiểu con là bước đầu. Hiểu cách cả gia đình kết nối mới là điều quan trọng." })).toBeTruthy();
    const form = container.querySelector("form")!;
    expect(form.getAttribute("action")).toBe(`/api/dang-nhap-google?${new URLSearchParams({ callbackUrl: "/disc/bat-dau" })}`);
    expect(form.textContent).toContain("Khám phá DISC của cả gia đình");
    expect(container.textContent).not.toMatch(/\d+\s?%|tương thích|Lan\b|Minh\b/);
    expect(suKien.mock.calls.map((c) => c[0])).toEqual(expect.arrayContaining(["experience_start", "experience_complete", "result_view"]));
  }, 30_000);

  it("vào từ liên kết «Con»: mở thẳng màn chọn lớp, xoá neo khỏi địa chỉ, tải lại vẫn đúng màn", async () => {
    window.history.replaceState(null, "", "/disc/bat-dau#con");
    const r = render(<HanhTrinhNha coQua={false} />);
    await screen.findByRole("button", { name: "Lớp 4" });
    expect(screen.queryByText("Ai làm trước?")).toBeNull();
    expect(window.location.hash).toBe("");
    r.unmount();
    render(<HanhTrinhNha coQua={false} />);
    await screen.findByRole("button", { name: "Lớp 4" });
  });

  it("đang làm dở phần con mà bấm lại «Con»: giữ nguyên bài và câu đang dở", async () => {
    const r = render(<HanhTrinhNha coQua={false} />);
    fireEvent.click(await screen.findByRole("button", { name: /^Con/ }));
    fireEvent.click(screen.getByRole("button", { name: "Lớp 4" }));
    await screen.findByText("Câu 1 / 16");
    const de = kho().con!.de;
    r.unmount();
    window.history.replaceState(null, "", "/disc/bat-dau#con");
    render(<HanhTrinhNha coQua={false} />);
    await screen.findByText("Câu 1 / 16");
    expect(kho().con!.de).toEqual(de);
  });

  it("nghỉ rồi mở lại: đúng câu, đúng đề, đúng câu trả lời", async () => {
    const r = render(<HanhTrinhNha coQua={false} />);
    fireEvent.click(await screen.findByRole("button", { name: /^Con/ }));
    fireEvent.click(screen.getByRole("button", { name: "Lớp 4" }));
    await screen.findByText("Câu 1 / 16");
    fireEvent.click(within(screen.getByRole("group")).getAllByRole("button")[1]!);
    await screen.findByText("Câu 2 / 16");
    const cau2 = screen.getByRole("heading", { level: 1 }).textContent;
    const de = kho().con!.de;
    r.unmount();
    render(<HanhTrinhNha coQua={false} />);
    await screen.findByText("Câu 2 / 16");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(cau2);
    expect(kho().con!.de).toEqual(de);
    expect(Object.keys(kho().con!.tl)).toHaveLength(1);
  });

  it("làm lại: 16 câu khác hẳn lần trước", async () => {
    render(<HanhTrinhNha coQua={false} />);
    await lamCon();
    const cu = new Set(kho().con!.de.cau.map((c) => c.id));
    fireEvent.click(screen.getByRole("button", { name: /Làm lại phần của con/ }));
    fireEvent.click(screen.getByRole("button", { name: "Lớp 4" }));
    await screen.findByText("Câu 1 / 16");
    expect(kho().con!.de.cau.filter((c) => cu.has(c.id))).toEqual([]);
  }, 30_000);

  it("đăng nhập xong quay lại: kết quả còn nguyên, ghi quà một lần, lưu cả hai bài với tên theo vai, hợp lệ theo lược đồ máy chủ", async () => {
    const r = render(<HanhTrinhNha coQua />);
    await lamCon();
    await lamMe();
    for (const x of ["Tình huống dễ xảy ra", "Nên tránh nói", "Hành động"]) expect(screen.getAllByText(x).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByTestId("disc-v3-dem-tren").textContent).toMatch(/^Tính trên (cả )?\d khía cạnh/);
    const tieuDe = screen.getByRole("heading", { level: 1 }).textContent;
    fireEvent.click(within(screen.getByTestId("disc-v3-google")).getByRole("button"));
    r.unmount();

    taiKhoan.v = { kieu: "phu-huynh", daCo: [], conThe: false };
    goiLuu.luu.mockResolvedValue({ ok: false, ma: "CHUA_GHI_DUOC", thongBao: "Chưa lưu được." });
    render(<HanhTrinhNha coQua />);
    await screen.findByTestId("disc-v3-ket-qua");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(tieuDe);
    expect(nhanQua).toHaveBeenCalledTimes(1);
    expect(nhanQua).toHaveBeenCalledWith("disc");
    expect(await screen.findByText(VAN_BAN_LUU_CA_CAU)).toBeTruthy();
    expect(goiLuu.luu).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Đồng ý và mở bản đồ cả nhà" }));
    await waitFor(() => expect(goiLuu.luu).toHaveBeenCalledTimes(1));
    const than = goiLuu.luu.mock.calls[0]![0];
    expect(luuVaoSoSchema.safeParse(than).success).toBe(true);
    expect(than).toMatchObject({ dongY: PHIEN_BAN_LUU_CA_CAU, nguoiLon: { cach: "moi", ten: "Mẹ", vai: "me" }, con: { ai: { cach: "moi", ten: "Bé" }, bacHoc: "4" } });

    // Không muốn lưu câu trả lời vẫn lưu được kết quả.
    await screen.findByText("Chưa lưu được.");
    fireEvent.click(screen.getByRole("button", { name: /Chỉ lưu kết quả bốn nhóm/ }));
    await waitFor(() => expect(goiLuu.luu).toHaveBeenCalledTimes(2));
    expect(goiLuu.luu.mock.calls[1]![0].dongY).toBe(PHIEN_BAN_LUU_VAO_SO);
  }, 40_000);

  it("Sổ đã có người: phải tự chọn, không ghép theo tên", async () => {
    render(<HanhTrinhNha coQua={false} />);
    await lamCon();
    cleanup();
    taiKhoan.v = { kieu: "phu-huynh", daCo: ["disc"], conThe: false };
    goiLuu.doc.mockResolvedValue({ ok: true, so: { coSo: true, nguoi: [{ id: "m1", ten: "Mẹ", laTre: false, lop: null }, { id: "b1", ten: "Bé", laTre: true, lop: "4" }] } });
    render(<HanhTrinhNha coQua={false} />);
    await screen.findByTestId("disc-v3-ket-qua");
    // [DISC-01] Chưa bấm nút thì trang kết quả không có ô nhập, không có câu đồng ý.
    expect(screen.queryByTestId("disc-v3-luu")).toBeNull();
    expect(screen.queryByText(VAN_BAN_LUU_CA_CAU)).toBeNull();
    expect(goiLuu.doc).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Khám phá DISC của cả gia đình" }));
    const luu = await screen.findByTestId("disc-v3-luu");
    // Phần lưu đứng SAU kết luận, biểu đồ và khối cả gia đình.
    for (const truoc of [screen.getByRole("heading", { level: 1 }), document.getElementById("ca-nha")!]) expect(truoc.compareDocumentPosition(luu) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: "Đồng ý và mở bản đồ cả nhà" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(goiLuu.luu).not.toHaveBeenCalled();
  }, 30_000);

  it("trả lời phẳng: nói thật là chưa đọc ra, có lối xem lại", async () => {
    render(<HanhTrinhNha coQua={false} />);
    await lamCon([1]);
    expect(screen.getAllByRole("button", { name: "Xem lại câu trả lời" }).length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByRole("button", { name: "Xem lại câu trả lời" })[0]!);
    await screen.findByText("Câu 1 / 16");
    expect(Object.keys(kho().con!.tl)).toHaveLength(16);
  }, 30_000);

  it("[DISC-V3-HT-CR] chọn mức trung tính: qua Google về còn nguyên câu trả lời, được báo thật và LƯU được, không bị bắt làm lại", async () => {
    const r = render(<HanhTrinhNha coQua />);
    await lamCon([1, 1, 1, 2]);
    expect(screen.getByTestId("disc-v3-chua-xac-dinh").textContent).toBe("Bé: kết quả chưa xác định được xu hướng nổi trội.");
    // Không có biểu đồ bốn nhóm cho phần không có điểm.
    expect(screen.queryByText("Biểu đồ DISC")).toBeNull();
    const tl = kho().con!.tl;
    const nut = screen.getByTestId("disc-v3-google");
    expect(nut.textContent).toContain("Giữ nguyên kết quả vừa làm");
    fireEvent.click(within(nut).getByRole("button"));
    r.unmount();

    taiKhoan.v = { kieu: "phu-huynh", daCo: [], conThe: false };
    goiLuu.luu.mockResolvedValue({ ok: false, ma: "CHUA_GHI_DUOC", thongBao: "Chưa lưu được." });
    render(<HanhTrinhNha coQua />);
    const khoi = within(await screen.findByTestId("disc-v3-luu"));
    expect((await khoi.findByTestId("disc-v3-chua-ro")).textContent).toContain("chưa xác định được xu hướng nổi trội");
    // Phần này không có «kết quả bốn nhóm» nên không mời lưu riêng thứ đó.
    expect(khoi.queryByRole("button", { name: /Chỉ lưu kết quả bốn nhóm/ })).toBeNull();
    expect(screen.queryByText("Mở bản đồ cả nhà")).toBeNull();
    expect(kho().con!.tl).toEqual(tl);
    fireEvent.click(khoi.getByRole("button", { name: "Đồng ý và mở bản đồ cả nhà" }));
    await waitFor(() => expect(goiLuu.luu).toHaveBeenCalledTimes(1));
    const than = goiLuu.luu.mock.calls[0]![0];
    expect(luuVaoSoSchema.safeParse(than).success).toBe(true);
    expect(than).toMatchObject({ dongY: PHIEN_BAN_LUU_CA_CAU, con: { bai: { traLoi: tl } } });
  }, 30_000);

  it("một phần rõ, một phần chưa rõ: «Chỉ lưu kết quả bốn nhóm» gửi đúng phần có kết quả, phần kia ở lại", async () => {
    render(<HanhTrinhNha coQua={false} />);
    await lamCon([1, 1, 1, 2]);
    await lamMe();
    cleanup();
    taiKhoan.v = { kieu: "phu-huynh", daCo: ["disc"], conThe: false };
    goiLuu.luu.mockResolvedValue({ ok: false, ma: "CHUA_GHI_DUOC", thongBao: "Chưa lưu được." });
    render(<HanhTrinhNha coQua={false} />);
    await screen.findByTestId("disc-v3-ket-qua");
    fireEvent.click(screen.getByRole("button", { name: "Khám phá DISC của cả gia đình" }));
    fireEvent.click(await screen.findByRole("button", { name: /Chỉ lưu kết quả bốn nhóm/ }));
    await waitFor(() => expect(goiLuu.luu).toHaveBeenCalledTimes(1));
    const than = goiLuu.luu.mock.calls[0]![0];
    expect(luuVaoSoSchema.safeParse(than).success).toBe(true);
    expect(than.con).toBeUndefined();
    expect(than.baiNguoiLon).toBeTruthy();
  }, 40_000);

  it("kho trong tab không có tên, SĐT, email, năm sinh", async () => {
    render(<HanhTrinhNha coQua={false} />);
    await lamCon();
    const o = JSON.parse(window.sessionStorage.getItem(KHOA_NHA)!) as object;
    expect(Object.keys(o).sort()).toEqual(["chon", "con", "dang", "gap", "khoa", "lon", "luc", "v", "vuaGoogle"]);
    expect(Object.keys((o as { con: object }).con).sort()).toEqual(["bacHoc", "cau", "daLuu", "de", "tl", "xong"]);
  }, 30_000);
});

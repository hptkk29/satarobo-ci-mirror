// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const a = vi.hoisted(() => ({ dauVet: vi.fn(async (_: unknown) => ({ ok: true })), them: vi.fn(async (_: unknown) => ({ ok: true, id: "moi1" })), push: vi.fn(), refresh: vi.fn(), xoa: vi.fn(async (_: unknown) => ({ ok: true })) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: a.push, refresh: a.refresh }) }));
vi.mock("@/app/(portal)/portal/disc/_actions-so", () => ({ ghiDauVetAction: a.dauVet, luuThanhVienAction: a.them, xoaBaiLamAction: a.xoa }));
vi.mock("@/components/public/goc-gia-dinh/v2/phong", () => ({ LOP_GGD2: "ggd2" }));

import { dungGoiY, dungKeHoachTuan } from "@/lib/disc/hieu-nhau/goi-y";
import { dungChanDung, dungNguoi, moiCap } from "@/lib/disc/hieu-nhau/ghep";
import { rutChungCu } from "@/lib/disc/hieu-nhau/khia-canh";
import type { NhaVM } from "@/lib/disc/hieu-nhau/kieu";
import { dungTinhHuong } from "@/lib/disc/hieu-nhau/tinh-huong";
import { cauRutGon } from "@/lib/disc/engine-that";
import { BanDoNha } from "./ban-do-nha";

type Vai = "me" | "bo" | "con";
const nguoi = (id: string, ten: string, vaiTro: Vai, mau: readonly number[]) => {
  const boDe = vaiTro === "con" ? "TH" : "PH";
  return dungNguoi({ id, ten, vaiTro, laTre: vaiTro === "con", tuoi: null, lop: vaiTro === "con" ? "4" : null, boDe, chungCu: rutChungCu(boDe, Object.fromEntries([...cauRutGon(boDe)].map((m, i) => [m, mau[i % mau.length]!]))) });
};
const ME = () => nguoi("me", "Mẹ", "me", [5, 1, 4, 2]);
const BO = () => nguoi("bo", "Bố", "bo", [1, 5, 2, 4]);
const BE1 = () => nguoi("b1", "Bé 1", "con", [3, 1, 2, 1]);
const BE2 = () => nguoi("b2", "Bé 2", "con", [1, 3, 1, 3]);

function nha(du: ReturnType<typeof nguoi>[], keHoach: string[] = [], chua: { id: string; ten: string; vai: string; laTre: boolean }[] = []): NhaVM {
  const cap = moiCap(du);
  const kh = new Set(keHoach);
  const vai: Record<string, string> = { me: "me", bo: "bo", b1: "con", b2: "con" };
  const ds = [...du.map((n) => ({ id: n.id, ten: n.ten, laTre: n.laTre, vai: vai[n.id]!, daLam: true })), ...chua.map((c) => ({ ...c, daLam: false }))];
  return {
    nguoi: ds.map(({ daLam, ...n }) => ({ ...n, trangThai: daLam ? "du" : "chua", ketQuaCu: null, chuaRo: [] })), capCu: [],
    chanDung: Object.fromEntries(du.map((n) => [n.id, dungChanDung(n, du.find((x) => !x.laTre) ?? null)])),
    cap, tinhHuong: dungTinhHuong(du, cap), goiY: dungGoiY(ds, cap, { daXem: new Set(), daAn: new Set(), keHoach: kh }),
    keHoach: cap.filter((c) => kh.has(c.khoa)).map(dungKeHoachTuan).filter((k) => k !== null), daThu: [], phanHoi: {},
  };
}
const panel = (c: HTMLElement) => c.querySelector<HTMLElement>(".dn-panel")!;

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
Element.prototype.scrollIntoView = vi.fn();

describe("[BDN] bản đồ nhà mình", () => {
  it("[BDN-CR] chưa xác định được xu hướng: chạm là đọc giải thích, không bị đẩy vào bài; đánh giá lại là tuỳ chọn; xoá được; cặp nói chưa đủ dữ liệu", async () => {
    const vm = nha([ME(), nguoi("b1", "Bé 1", "con", [2])]);
    const n = { ...vm, nguoi: vm.nguoi.map((x) => (x.id === "b1" ? { ...x, trangThai: "chua-ro" as const, chuaRo: [{ id: "r1", ngay: "31/12/2026", gocNhin: false }] } : x)) };
    const { container } = render(<BanDoNha nha={n} />);
    expect(container.textContent).toContain("Chưa rõ xu hướng");
    fireEvent.click(within(container.querySelector("#ban-do")!).getAllByRole("button", { name: /Bé 1/ })[0]!);
    const p = within(panel(container));
    expect(p.getByText("Kết quả chưa xác định được xu hướng nổi trội")).toBeTruthy();
    expect(panel(container).textContent).not.toMatch(/Quyết đoán|Ảnh hưởng|Kiên định|Chuẩn xác|trên 100/);
    expect(a.push).not.toHaveBeenCalled();
    fireEvent.click(within(p.getByTestId("lan-chua-ro")).getByRole("button", { name: /Xoá/ }));
    fireEvent.click(p.getByRole("button", { name: "Xoá lần làm" }));
    await waitFor(() => expect(a.xoa).toHaveBeenCalledWith("r1"));
    fireEvent.click(within(container.querySelector("#ban-do")!).getAllByRole("button", { name: /^Mẹ/ })[0]!);
    expect(panel(container).textContent).toContain("Chưa đủ dữ liệu để phân tích kết nối");
    fireEvent.click(within(container.querySelector("#ban-do")!).getAllByRole("button", { name: /^Mẹ/ })[0]!);
    const lai = () => within(panel(container)).getByRole<HTMLButtonElement>("button", { name: "Đánh giá lại phần của bé 1" });
    await waitFor(() => expect(lai().disabled).toBe(false));
    fireEvent.click(lai());
    await waitFor(() => expect(a.push).toHaveBeenCalledWith("/portal/disc/lam-bai?nguoi=b1&mo=1"));
  });
  it("sổ mới, chưa ai làm: không gia đình giả; bấm Mẹ mới tạo Mẹ rồi vào thẳng bài của Mẹ", async () => {
    render(<BanDoNha nha={nha([])} />);
    expect(screen.getByText(/Chưa ai có hồ sơ/)).toBeTruthy();
    expect(a.them).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole("button", { name: "Bắt đầu phần của mẹ" })[0]!);
    await waitFor(() => expect(a.push).toHaveBeenCalledWith("/portal/disc/lam-bai?nguoi=moi1&mo=1"));
    expect(a.them).toHaveBeenCalledWith(expect.objectContaining({ ten: "Mẹ", vaiTro: "me" }));
  });
  it("người đã có trong sổ mà chưa làm: vào thẳng bài, không tạo trùng", async () => {
    render(<BanDoNha nha={nha([ME()], [], [{ id: "b9", ten: "Bé", vai: "con", laTre: true }])} />);
    fireEvent.click(screen.getAllByRole("button", { name: /Bắt đầu phần của bé/ })[0]!);
    await waitFor(() => expect(a.push).toHaveBeenCalledWith("/portal/disc/lam-bai?nguoi=b9&mo=1"));
    expect(a.them).not.toHaveBeenCalled();
  });
  it("bốn người: sáu cặp, mỗi cặp mở ra có lời khuyên cho CẢ HAI chiều và hai chiều khác nhau", () => {
    const n = nha([ME(), BO(), BE1(), BE2()]);
    const { container } = render(<BanDoNha nha={n} />);
    expect(n.cap).toHaveLength(6);
    const ds = container.querySelectorAll<HTMLElement>(".dn-sau-cap button");
    expect(ds).toHaveLength(6);
    let chieu = 0;
    ds.forEach((b, i) => {
      fireEvent.click(b);
      const c = n.cap[i]!;
      if (!c.chinh) return;
      const hai = panel(container).querySelectorAll(".dn-chieu > *");
      expect(hai.length, c.khoa).toBeGreaterThanOrEqual(2);
      expect(hai[0]!.textContent).not.toBe(hai[1]!.textContent);
      chieu += 2;
    });
    expect(chieu).toBe(12);
    expect(container.textContent).not.toMatch(/undefined|NaN|\d+\s?%|tương thích/);
    expect(a.dauVet.mock.calls.filter(([d]) => (d as { loai: string }).loai === "XEM")).toHaveLength(6);
  });
  it("gợi ý dẫn đúng màn và đúng hai người; ẩn được", () => {
    const n = nha([ME(), BO(), BE1(), BE2()]);
    const { container } = render(<BanDoNha nha={n} />);
    const g = n.goiY[0]!;
    if (g.loai === "lam-bai") throw new Error("đủ bốn người thì không còn mời làm bài");
    fireEvent.click(within(panel(container)).getByRole("button", { name: g.nut }));
    for (const x of [g.a, g.b]) expect(panel(container).textContent).toContain(x.ten);
    cleanup();
    render(<BanDoNha nha={n} />);
    fireEvent.click(screen.getByRole("button", { name: "Ẩn gợi ý này" }));
    expect(screen.queryByRole("heading", { name: g.tieuDe })).toBeNull();
    expect(a.dauVet).toHaveBeenLastCalledWith({ loai: "AN", khoa: g.ma });
  });
  it("tình huống đổi nội dung theo tình huống; phản hồi và «đã thử» ghi vào sổ", () => {
    const m = moiCap([ME(), BE1()])[0]!;
    const n = nha([ME(), BE1()], [m.khoa]);
    const { container } = render(<BanDoNha nha={n} />);
    const l = () => container.querySelector(".dn-th-l")!.textContent;
    const thay = n.tinhHuong.map((t) => (fireEvent.click(screen.getByRole("button", { name: t.ten })), l()));
    expect(new Set(thay).size).toBe(n.tinhHuong.length);
    for (const t of thay) for (const m of ["Điều có thể đang xảy ra", "Cách nên thử", "Câu nói có thể dùng", "Điều nên tránh"]) expect(t).toContain(m);
    fireEvent.click(screen.getAllByRole("button", { name: "Chưa hợp" })[0]!);
    expect(a.dauVet).toHaveBeenLastCalledWith(expect.objectContaining({ loai: "PHAN_HOI", giaTri: "CHUA_HOP" }));
    fireEvent.click(screen.getByRole("button", { name: "Tối nay: đánh dấu đã thử" }));
    expect(a.dauVet).toHaveBeenLastCalledWith({ loai: "DA_THU", khoa: `${m.khoa}:0` });
    fireEvent.click(screen.getByRole("button", { name: "Tối nay: đã thử" }));
    expect(a.dauVet).toHaveBeenLastCalledWith({ loai: "DA_THU", khoa: `${m.khoa}:0`, bo: true });
  });
  it("[DISC-04] cả nhà đã có kết quả cũ: xem được ngay, không ai «chưa làm»; chỉ vào bài khi bấm cập nhật", async () => {
    const cu = { nhan: "Quyết đoán", ngay: "27/12/2026", gocNhin: false, diem: [{ ten: "Quyết đoán", v: 72 }] };
    const ng = (id: string, ten: string, laTre: boolean) => ({ id, ten, laTre, vai: laTre ? "con" : "me", trangThai: "cu" as const, ketQuaCu: cu, chuaRo: [] });
    const [m, l] = [ng("m", "Mẹ", false), ng("l", "Nguyễn Hoàng Bảo Lan", true)];
    const vm: NhaVM = { ...nha([]), nguoi: [m, l], capCu: [{ khoa: "l~m", a: m, b: l, canCapNhat: [m, l] }], goiY: dungGoiY([m, l].map(({ chuaRo: _, ...n }) => ({ ...n, daLam: true, cu: true })), [], { daXem: new Set(), daAn: new Set(["them:vai-bo"]), keHoach: new Set() }) };
    const { container } = render(<BanDoNha nha={vm} />);
    expect(container.textContent).not.toMatch(/Chưa làm|Chưa ai|chưa có hồ sơ|làm bài mới/);
    fireEvent.click(container.querySelectorAll<HTMLElement>("button.dn-diem")[0]!);
    expect(a.push).not.toHaveBeenCalled();
    expect(panel(container).textContent).toContain("Cập nhật DISC để khám phá thêm");
    expect(within(panel(container)).getByRole("link", { name: "Xem báo cáo của mẹ" }).getAttribute("href")).toBe("/portal/disc?muc=ca-nhan&nguoi=m");
    fireEvent.click(container.querySelectorAll<HTMLElement>("button.dn-diem")[1]!);
    expect(within(panel(container)).getByRole("link", { name: "Xem thẻ cặp" }).getAttribute("href")).toBe("/portal/disc?muc=the-cap&a=m&b=l");
    fireEvent.click(within(panel(container)).getByRole("button", { name: "Cập nhật phần của mẹ" }));
    await waitFor(() => expect(a.push).toHaveBeenCalledWith("/portal/disc/lam-bai?nguoi=m&mo=1"));
  });
});

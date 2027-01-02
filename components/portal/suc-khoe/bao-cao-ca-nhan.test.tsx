// @vitest-environment jsdom
/**
 * [SK-BCC-*] Báo cáo cá nhân trong Cổng, dựng thật cả hai nhánh cờ lưu máy chủ.
 *   01 bấm chọn hết ⇒ báo cáo đúng như `taoBaoCao` · 02 đổi thành viên không lẫn câu trả lời · 03 dị ứng loại món, bỏ câu dị ứng thì không gợi ý món
 *   04 xoá người ⇒ xoá câu trả lời · 05 tài khoản, máy mới: không đoán giới tính/bệnh nền · 06 không gọi mạng · 07 lấy sẵn câu trùng từ khảo sát
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { datHomNay } from "@/lib/suc-khoe/dong-co-goc";
import { HO_SO_MAU_1, HO_SO_MAU_2 } from "@/lib/suc-khoe/bao-cao/ho-so-mau";
import { cauCho, type MaCau, type TraLoiBaoCao } from "@/lib/suc-khoe/bao-cao/cau-hoi";
import { taoBaoCao, type HoSoBaoCao } from "@/lib/suc-khoe/bao-cao/tao-bao-cao";
import { soSanhBaoCao } from "@/lib/suc-khoe/bao-cao/so-sanh";
import type { NguoiCong } from "@/lib/suc-khoe/so-cong";
import { PHIEN_BAN_DONG_Y } from "@/lib/suc-khoe/so-may-chu";
import { ghiSoCong, KHOA_LUU_CONG } from "./luu-tru";
import { boSoDo, docKho, ghiLan, KHOA_BAO_CAO, TOI_DA_LAN, tuKhaoSat, type LanBaoCao } from "./tra-loi-tren-may";
import { SucKhoeCong } from "./suc-khoe-cong";
import { SucKhoeCongV2 } from "./suc-khoe-cong-v2";

const HOM_NAY = "2026-12-29";
const mang = vi.fn();
beforeEach(() => {
  datHomNay(HOM_NAY);
  window.localStorage.clear();
  mang.mockReset();
  vi.stubGlobal("fetch", mang);
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  window.scrollTo = vi.fn() as never;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const nguoi = (id: string, h: HoSoBaoCao, them: Partial<NguoiCong> = {}): NguoiCong => ({
  id, ten: h.ten, vt: "Con", ns: h.ns, gt: h.gt ?? "nu", hoatDong: "vua", mt: false, benhNen: false, ks: null, ban: [{ id: `b-${id}`, eo: null, ...h.do! }], ...them,
});
const LAN = nguoi("n-lan", HO_SO_MAU_1);
const MINH = nguoi("n-minh", HO_SO_MAU_2);
const nap = (ds: NguoiCong[]) => window.localStorage.setItem(KHOA_LUU_CONG, ghiSoCong({ ds, thu: {}, dongY: false }));
const napTraLoi = (o: Record<string, TraLoiBaoCao>) => window.localStorage.setItem(KHOA_BAO_CAO, JSON.stringify(Object.fromEntries(Object.entries(o).map(([k, tl]) => [k, { tl, ngay: HOM_NAY }]))));
const khu = (ten: string) => fireEvent.click(within(screen.getByRole("navigation", { name: "Mục sức khỏe" })).getByRole("button", { name: ten }));
const baoCao = () => screen.findByTestId("bao-cao-suc-khoe");

/** Bấm từng lựa chọn như phụ huynh, qua đủ các phần. */
async function traLoi(ten: string, tl: TraLoiBaoCao) {
  fireEvent.click(await screen.findByRole("button", { name: /^Bắt đầu$/ }));
  for (const g of cauCho(true)) {
    for (const c of g.cau) {
      const o = within(screen.getByRole("group", { name: c.hoi.replaceAll("{ten}", ten) }));
      for (const ma of tl[c.id] ?? []) fireEvent.click(o.getByRole("button", { name: c.o.find((x) => x[0] === ma)![1] }));
    }
    fireEvent.click(screen.getByRole("button", { name: /^(Tiếp|Bỏ qua phần này|Xem báo cáo)$/ }));
  }
}
const phaiGiong = (chu: string, h: HoSoBaoCao) => {
  const bc = taoBaoCao({ ...h, canHoiBacSi: false }, HOM_NAY)!;
  for (const x of [...bc.chuY.map((d) => d.tieuDe), ...bc.theThao.muc.map((m) => m.ten), ...bc.giaDinh.muc.map((m) => m.ten), ...bc.bua.muc.flatMap((b) => b.mon.map((m) => m.ten))]) expect(chu).toContain(x);
};

describe("[SK-BCC-01] Cổng dựng được đúng báo cáo mẫu ngoài trang công khai", () => {
  it("nhập như hồ sơ mẫu 1 ⇒ ra đúng báo cáo của Hồ sơ mẫu 1; tải lại vẫn còn; không gọi mạng", async () => {
    nap([LAN]);
    const { unmount } = render(<SucKhoeCong />);
    await traLoi("Hồ sơ mẫu 1", HO_SO_MAU_1.tl);
    phaiGiong((await baoCao()).textContent!, HO_SO_MAU_1);
    expect(docKho(window.localStorage.getItem(KHOA_BAO_CAO))["n-lan"]!.tl).toEqual(HO_SO_MAU_1.tl);
    unmount();
    render(<SucKhoeCong />);
    phaiGiong((await baoCao()).textContent!, HO_SO_MAU_1);
    expect(mang).not.toHaveBeenCalled();
  });
});

describe("[SK-BCC-02] chuyển thành viên", () => {
  it("mỗi bé giữ câu trả lời và báo cáo của mình", async () => {
    nap([LAN, MINH]);
    napTraLoi({ "n-lan": HO_SO_MAU_1.tl, "n-minh": HO_SO_MAU_2.tl });
    render(<SucKhoeCong />);
    phaiGiong((await baoCao()).textContent!, HO_SO_MAU_1);
    // Cả màn, kể cả gợi ý chung cũ đang gập: không emoji nào lọt ra từ dữ liệu.
    expect(document.body.textContent).not.toMatch(/\p{Extended_Pictographic}/u);
    fireEvent.click(screen.getByRole("button", { name: /Hồ sơ mẫu 2.*9 tuổi/ }));
    await waitFor(async () => expect((await baoCao()).getAttribute("aria-label")).toContain("Hồ sơ mẫu 2"));
    const chu = (await baoCao()).textContent!;
    phaiGiong(chu, HO_SO_MAU_2);
    expect(chu).not.toContain("Nhảy hiện đại");
    expect(chu).not.toMatch(/tôm(?!, cua, mực)/i);
  });
  it("xoá người khỏi sổ ⇒ câu trả lời của người đó bị xoá theo", async () => {
    nap([LAN]);
    napTraLoi({ "n-lan": HO_SO_MAU_1.tl, "n-minh": HO_SO_MAU_2.tl });
    render(<SucKhoeCong />);
    await baoCao();
    await waitFor(() => expect(Object.keys(docKho(window.localStorage.getItem(KHOA_BAO_CAO)))).toEqual(["n-lan"]));
  });
});

describe("[SK-BCC-03] thiếu dữ liệu thì nói thiếu", () => {
  it("chưa trả lời dị ứng ⇒ không gợi ý món; nút «Trả lời thêm» mở đúng câu dị ứng", async () => {
    const { diUng: _bo, ...tl } = HO_SO_MAU_1.tl;
    nap([LAN]);
    napTraLoi({ "n-lan": tl });
    render(<SucKhoeCong />);
    const bua = within(await baoCao()).getByRole("region", { name: "Gợi ý món cho một ngày" });
    expect(bua.textContent).toContain("Cần biết dị ứng thực phẩm");
    expect(bua.textContent).not.toContain("Bữa sáng");
    fireEvent.click(within(bua).getByRole("button", { name: "Trả lời thêm" }));
    expect(document.getElementById("bc-diUng" satisfies `bc-${MaCau}`)).not.toBeNull();
  });
  it("sổ trống ⇒ mời làm báo cáo đầu tiên, mở form người mới", async () => {
    render(<SucKhoeCong />);
    fireEvent.click(await screen.findByRole("button", { name: /Bắt đầu với con/ }));
    expect(document.querySelector("#form-sk")).not.toBeNull();
  });
});

describe("[SK-BCC-05] sổ trong tài khoản, mở ở máy mới", () => {
  const so = (n: { id: string; ten: string; thangSinh: string; cao: number; nang: number }) => ({
    dongY: { phienBan: PHIEN_BAN_DONG_Y, luc: "2026-12-01T00:00:00.000Z" },
    nguoi: [{ id: n.id, khoa: n.id, ten: n.ten, thangSinh: n.thangSinh, lanDo: [{ id: "d", ngay: HOM_NAY, cao: n.cao, nang: n.nang, bmi: 16 }], khaoSat: [], baoCao: [] }],
  });
  it("bé: hỏi giới tính rồi mới so bảng WHO; câu trả lời không gửi lên máy chủ", async () => {
    render(<SucKhoeCongV2 soBanDau={so({ id: "m1", ten: "Hồ sơ mẫu 1", thangSinh: "2017-12", cao: 132, nang: 28 })} />);
    expect((await baoCao()).textContent).toContain("Cần biết giới tính để so với bảng WHO");
    fireEvent.click(screen.getByRole("button", { name: /^Bắt đầu$/ }));
    fireEvent.click(screen.getByRole("button", { name: "Bé gái" }));
    for (let i = 0; i < 4; i++) fireEvent.click(screen.getByRole("button", { name: /^(Bỏ qua phần này|Tiếp|Xem báo cáo)$/ }));
    expect((await baoCao()).textContent).toMatch(/Trung vị WHO của bé gái/);
    expect(mang).not.toHaveBeenCalled();
  });
  it("người lớn chưa rõ bệnh nền ⇒ không gợi ý môn hay món", async () => {
    napTraLoi({ m2: { diUng: ["khong"], thich: ["nhac"], hanChe: ["khong"], cho: ["trong"] } });
    render(<SucKhoeCongV2 soBanDau={so({ id: "m2", ten: "Mẹ", thangSinh: "1988-04", cao: 160, nang: 56 })} />);
    const chu = (await baoCao()).textContent!;
    expect(chu.match(/chưa biết Mẹ có bệnh nền/g)).toHaveLength(2);
    expect(chu).not.toContain("Bữa sáng");
  });
});

describe("[SK-BCC-09] «Cập nhật báo cáo» chỉ hỏi mục ba mẹ chọn", () => {
  it("chọn dị ứng ⇒ đúng một trang có câu dị ứng và món không ăn, câu khác giữ nguyên; «Không có gì đổi» ⇒ về báo cáo", async () => {
    nap([LAN]);
    napTraLoi({ "n-lan": HO_SO_MAU_1.tl });
    render(<SucKhoeCong />);
    await baoCao();
    khu("Hồ sơ và lưu trữ");
    fireEvent.click(screen.getByRole("button", { name: "Cập nhật báo cáo" }));
    expect((screen.getByRole("button", { name: /Trả lời mục đã chọn/ }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Dị ứng, món không ăn" }));
    fireEvent.click(screen.getByRole("button", { name: /Trả lời mục đã chọn/ }));
    expect([...document.querySelectorAll("fieldset")].map((x) => x.id)).toEqual(["bc-diUng", "bc-khongAn"]);
    fireEvent.click(screen.getByRole("button", { name: /Xem báo cáo/ }));
    phaiGiong((await baoCao()).textContent!, HO_SO_MAU_1);
    fireEvent.click(screen.getByRole("button", { name: "Cập nhật báo cáo" }));
    fireEvent.click(screen.getByRole("button", { name: "Không có gì đổi" }));
    phaiGiong((await baoCao()).textContent!, HO_SO_MAU_1);
    expect(docKho(window.localStorage.getItem(KHOA_BAO_CAO))["n-lan"]!.tl).toEqual(HO_SO_MAU_1.tl);
  });
});

describe("[SK-BCC-08] lịch sử các lần làm báo cáo (FIX-05)", () => {
  const NGAY_CU = "2026-10-01";
  const lanCu: LanBaoCao = { ngay: NGAY_CU, v: "bao-cao/2026-12-30", tl: { ...HO_SO_MAU_1.tl, rau: ["6-7"], thich: ["bong"] }, gt: "nu", can: false, do: { ngay: NGAY_CU, cao: 130, nang: 27 } };
  const napKho = (o: unknown) => window.localStorage.setItem(KHOA_BAO_CAO, JSON.stringify(o));
  const doc = () => docKho(window.localStorage.getItem(KHOA_BAO_CAO));

  it("dữ liệu cũ (chưa có lịch sử) vẫn mở được; xem báo cáo thì hôm nay thành lần đầu, mở lại không đẻ thêm", async () => {
    nap([LAN]);
    napTraLoi({ "n-lan": HO_SO_MAU_1.tl });
    const { unmount } = render(<SucKhoeCong />);
    await baoCao();
    await waitFor(() => expect(doc()["n-lan"]!.lan).toHaveLength(1));
    expect(doc()["n-lan"]!.lan![0]).toMatchObject({ ngay: HOM_NAY, tl: HO_SO_MAU_1.tl, do: { cao: HO_SO_MAU_1.do!.cao } });
    expect(window.localStorage.getItem(KHOA_BAO_CAO)).not.toContain("Hồ sơ mẫu 1");
    khu("Thay đổi");
    expect(screen.getByTestId("bao-cao-truoc").textContent).toContain("Mới có một báo cáo");
    unmount();
    render(<SucKhoeCong />);
    await baoCao();
    expect(doc()["n-lan"]!.lan).toHaveLength(1);
  });

  it("so với lần trước, mở lại đúng báo cáo hôm đó rồi quay về; bé khác không thấy lịch sử của Hồ sơ mẫu 1", async () => {
    nap([LAN, MINH]);
    napKho({ "n-lan": { tl: HO_SO_MAU_1.tl, ngay: HOM_NAY, lan: [lanCu] }, "n-minh": { tl: HO_SO_MAU_2.tl, ngay: HOM_NAY } });
    render(<SucKhoeCong />);
    await baoCao();
    khu("Thay đổi");
    const truoc = await screen.findByTestId("bao-cao-truoc");
    expect(truoc.textContent).toMatch(/130 cm.*132 cm/);
    // Mỗi dòng có gợi ý đổi theo.
    const dong = within(truoc).getAllByRole("row").slice(1);
    expect(dong.length).toBeGreaterThan(3);
    for (const d of dong) expect(d.textContent).toMatch(/Gợi ý:\S/);
    expect(truoc.textContent).toContain("Mới xuất hiện lần này: Rau mới có mặt trong 0–2 ngày mỗi tuần");
    fireEvent.click(screen.getByRole("button", { name: "Mở lại báo cáo ngày 01/10/2026" }));
    const cu = taoBaoCao({ ten: "Hồ sơ mẫu 1", ns: LAN.ns, gt: "nu", canHoiBacSi: false, do: lanCu.do, tl: lanCu.tl }, NGAY_CU)!;
    const chu = screen.getByTestId("bao-cao-cu").textContent!;
    for (const m of cu.theThao.muc) expect(chu).toContain(m.ten);
    expect(chu).toContain("130 cm");
    expect(chu).not.toContain("Nhảy hiện đại");
    fireEvent.click(screen.getByRole("button", { name: "Về báo cáo mới nhất" }));
    phaiGiong((await baoCao()).textContent!, HO_SO_MAU_1);
    fireEvent.click(screen.getByRole("button", { name: /Hồ sơ mẫu 2.*9 tuổi/ }));
    await waitFor(async () => expect((await baoCao()).getAttribute("aria-label")).toContain("Hồ sơ mẫu 2"));
    khu("Thay đổi");
    expect(document.body.textContent).not.toContain("01/10/2026");
    expect(mang).not.toHaveBeenCalled();
  });

  it("sổ trong tài khoản (nhánh cờ bật): cũng có lịch sử trên máy, không gửi lên máy chủ, nói rõ đang nằm trên máy này", async () => {
    napKho({ m1: { tl: HO_SO_MAU_1.tl, gt: "nu", ngay: HOM_NAY, lan: [lanCu] } });
    const so = { dongY: { phienBan: PHIEN_BAN_DONG_Y, luc: "2026-12-01T00:00:00.000Z" }, nguoi: [{ id: "m1", khoa: "m1", ten: "Hồ sơ mẫu 1", thangSinh: "2017-12", lanDo: [{ id: "d", ngay: HOM_NAY, cao: 132, nang: 28, bmi: 16 }], khaoSat: [], baoCao: [] }] };
    render(<SucKhoeCongV2 soBanDau={so} />);
    await waitFor(() => expect(doc().m1!.lan).toHaveLength(2));
    expect(screen.getByTestId("noi-luu-bao-cao").textContent).toContain("Chỉ trên máy này");
    khu("Thay đổi");
    expect(within(screen.getByRole("region", { name: "Các báo cáo đã làm" })).getByRole("listitem").textContent).toMatch(/01\/10\/2026Trên máy này/);
    expect(mang).not.toHaveBeenCalled();
  });

  it("xoá một lần đo ⇒ lịch sử bỏ số đo của lần đó, giữ câu trả lời; ngày khác không đổi", () => {
    const kho = docKho(JSON.stringify({ a: { tl: {}, lan: [{ ...lanCu, ngay: "2026-11-01", do: { ngay: "2026-11-01", cao: 131, nang: 27 } }, lanCu] } }));
    const sau = boSoDo(kho, "a", new Set([NGAY_CU])).a!.lan!;
    expect(sau.map((l) => l.do?.cao ?? null)).toEqual([131, null]);
    expect(sau[1]!.tl).toEqual(lanCu.tl);
    expect(boSoDo(kho, "a", new Set(["2026-01-01"]))).toBe(kho);
  });

  it("mỗi ngày một lần, giữ 12 lần gần nhất; dữ liệu hỏng bị bỏ", () => {
    let kho = docKho(JSON.stringify({ a: { tl: {}, ngay: "" } }));
    for (let i = 1; i <= 15; i++) kho = ghiLan(kho, "a", { ...lanCu, ngay: `2026-11-${String(i).padStart(2, "0")}`, tl: { ngu: [i % 2 ? "9" : "8"] } });
    expect(kho.a!.lan).toHaveLength(TOI_DA_LAN);
    expect(kho.a!.lan![0]!.ngay).toBe("2026-11-15");
    kho = ghiLan(kho, "a", { ...lanCu, ngay: "2026-11-15", tl: { ngu: ["7"] } });
    expect(kho.a!.lan!.filter((l) => l.ngay === "2026-11-15")).toHaveLength(1);
    expect(docKho(JSON.stringify({ a: { tl: {}, lan: [{ ngay: "x" }, null, { ...lanCu, do: { ngay: NGAY_CU, cao: "a" } }] } })).a!.lan).toEqual([{ ...lanCu, do: null }]);
  });

  it("chỉ nói «không còn» khi lần này có câu trả lời để xét", () => {
    const b = (tl: TraLoiBaoCao) => taoBaoCao({ ...HO_SO_MAU_1, tl }, HOM_NAY)!;
    const { rau: _r, ...boRau } = HO_SO_MAU_1.tl;
    expect(soSanhBaoCao(b(HO_SO_MAU_1.tl), b(boRau)).hetChuY).toEqual([]);
    expect(soSanhBaoCao(b(HO_SO_MAU_1.tl), b({ ...HO_SO_MAU_1.tl, rau: ["6-7"] })).hetChuY).toEqual(["Rau mới có mặt trong 0–2 ngày mỗi tuần"]);
  });
});

describe("[SK-BCC-07] không hỏi lại câu đã trả lời ở khảo sát thói quen", () => {
  it("chỉ lấy câu trùng y hệt lựa chọn", () => {
    const ks = (tl: Record<string, number>) => ({ ngay: HOM_NAY, ai: "Mẹ", tl });
    expect(tuKhaoSat({ ns: HO_SO_MAU_1.ns, ks: ks({ "4": 2, "17": 0 }) })).toEqual({ rau: ["0-2"], mh: ["2-3"] });
    expect(tuKhaoSat({ ns: "1988-04-01", ks: ks({ "0": 2, "4": 2 }) })).toEqual({ rau: ["6-7"] });
    expect(tuKhaoSat({ ns: "1988-04-01", ks: ks({ "2": 1 }) })).toEqual({ vdTuan: ["60-149"] });
    // Khảo sát hồi 17 tuổi, nay 18: số câu trỏ sang bộ khác, không lấy.
    expect(tuKhaoSat({ ns: "2008-12-20", ks: { ngay: "2026-11-01", ai: "", tl: { "4": 2, "17": 0 } } })).toEqual({});
    expect(tuKhaoSat({ ns: HO_SO_MAU_1.ns, ks: null })).toEqual({});
  });
});

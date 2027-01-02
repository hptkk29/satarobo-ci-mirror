// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://satarobo.vn/goc-gia-dinh"}
/** [GGD3-TT-*] Trang tổng `/goc-gia-dinh` (Owner 27/12/2026): dựng TRANG THẬT, chỉ giả cấu hình quản trị và thẻ quà. */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";

const h = vi.hoisted(() => ({ daNhan: [] as string[], moi: {} as Record<string, unknown>, tk: null as unknown, ghi: [] as unknown[][] }));
vi.mock("@/lib/goc-gia-dinh/server/tai-khoan-trang", () => ({ docTaiKhoanTrang: async () => h.tk }));
vi.mock("@/lib/goc-gia-dinh/su-kien", () => ({ ghiSuKien: (...a: unknown[]) => void h.ghi.push(a) }));
vi.mock("next/link", () => ({ default: ({ prefetch: _boQua, ...p }: { prefetch?: boolean; href: string; children?: ReactNode }) => <a {...p}>{p.children}</a> }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  usePathname: () => "/goc-gia-dinh",
}));
vi.mock("@/lib/goc-gia-dinh/cau-hinh", () => ({ boQuaDeMoiVaCapMoi: async (n: string) => h.moi[n] ?? null }));
vi.mock("@/lib/goc-gia-dinh/qua-da-nhan", () => ({ cacBoQuaMoLaiDuoc: async () => h.daNhan }));
vi.mock("@/components/public/disc/v2/landing-qua-may-chu", () => ({ KhoiQuaLandingDiscMayChu: () => null }));

import DiscLandingPage from "@/app/(public)/disc/page";
import Trang from "@/app/(public)/goc-gia-dinh/page";
import { ghiKetQuaMay, KHOA_KET_QUA_V2 } from "@/components/disc/may-v2";
import { ghiNhapPP, KHOA_NHAP_PP } from "@/components/public/disc/v2/may-pp";
import { rutTomTat } from "@/lib/disc/ket-qua-cong-khai/tom-tat";
import { ketQuaMau } from "@/lib/goc-gia-dinh/qua/disc-ho-so.mau";
import { KHOA_CONG_CU } from "@/components/public/suc-khoe/kho-bai-do";
import { datAnLoiMoi } from "@/components/public/suc-khoe/an-loi-moi";
import { ensureDiscEngine } from "@/lib/disc/engine-dang-ky";
import { AN_LOI_HUA_QUA } from "@/lib/goc-gia-dinh/an-loi-hua-qua";
import { NGUON_QUA, THONG_BAO_MUC_DICH_NHAN_QUA, type NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";
import { SO_CAU_SUC_KHOE_NHIEU_NHAT, thoiLuongBaBo } from "@/lib/goc-gia-dinh/thoi-luong";
import { cauHoiCongCu, dungDuocChoTuoi, MA_CONG_CU, nsTuThang } from "@/lib/suc-khoe/cong-cu/adapter";
import { coBaiDo, KHOA_TRO_CHOI, KHOA_VUA_XEM } from "./bai-do";
import { EBOOKS } from "@/lib/tu-sach/ebook";
import { SGK } from "@/lib/tu-sach/sgk";
import { LOI_MOI_TAI_KHOAN } from "@/lib/goc-gia-dinh/qua-tai-khoan-hop-dong";

const doc = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
const CO: Record<NguonQua, string> = { disc: "DISC_ENABLED", "suc-khoe": "SUC_KHOE_ENABLED", "tu-sach": "TU_SACH_ENABLED" };
const bat = (...ds: NguonQua[]) => {
  vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true");
  for (const n of NGUON_QUA) vi.stubEnv(CO[n], ds.includes(n) ? "true" : "false");
};
const moi = (...ds: NguonQua[]) => {
  h.moi = Object.fromEntries(ds.map((n) => [n, boQuaDangBat(n)]));
};
const ve = async () => render(await Trang()).container;
const bo = (c: ParentNode, n: NguonQua) => c.querySelector<HTMLElement>(`article[data-bo="${n}"]`);
const h1 = () => screen.getByRole("heading", { level: 1 }).textContent;

beforeEach(() => {
  bat(...NGUON_QUA);
  moi(...NGUON_QUA);
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  window.sessionStorage.clear();
  window.localStorage.clear();
  h.daNhan = [];
  h.moi = {};
  h.tk = null;
  h.ghi.length = 0;
});

describe("[GGD3-TT-01] màn đầu và ba bộ", () => {
  it("nói ngay «Ba bộ quà miễn phí cho cả gia đình», có nút bắt đầu trỏ tới đúng mục trên trang; thứ tự DISC · Tủ sách · Sức khỏe", async () => {
    const c = await ve();
    expect(h1()).toBe("Ba bộ quà miễn phí cho cả gia đình");
    const nut = screen.getByTestId("tq3-cta-dau");
    expect(nut.textContent).toBe("Bắt đầu trải nghiệm");
    expect(c.querySelector(nut.getAttribute("href")!)).not.toBeNull();
    expect(Array.from(c.querySelectorAll("article[data-bo]"), (a) => a.getAttribute("data-bo"))).toEqual(["disc", "tu-sach", "suc-khoe"]);
  });

  it("mỗi bộ: tên bộ, số món, từng món và quy mô đọc từ cấu hình đang dùng (quản trị bỏ bớt món thì trang đổi theo)", async () => {
    const disc = boQuaDangBat("disc")!;
    h.moi.disc = { ...disc, mon: disc.mon.slice(1, 4) };
    const c = await ve();
    expect(bo(c, "disc")!.textContent).toContain(`Bộ quà «${disc.ten}» gồm 3 món`);
    expect(bo(c, "disc")!.textContent).not.toContain(disc.mon[4]!.ten);
    // Không còn món hồ sơ ⇒ không nhắc email.
    expect(bo(c, "disc")!.textContent).not.toMatch(/email/);
    for (const n of ["suc-khoe", "tu-sach"] as const) {
      for (const m of boQuaDangBat(n)!.mon) {
        expect(bo(c, n)!.textContent).toContain(m.ten);
        expect(bo(c, n)!.textContent).toContain(m.quyMo);
      }
    }
  });

  it("nút «Bắt đầu» mang `data-ggd-the` đúng bộ và đúng đích", async () => {
    const c = await ve();
    expect(Array.from(c.querySelectorAll("[data-ggd-the]"), (a) => [a.getAttribute("data-ggd-the"), a.getAttribute("href"), a.textContent])).toEqual([
      ["disc", "/disc/bat-dau", "Bắt đầu"],
      ["tu-sach", "/tu-sach", "Bắt đầu"],
      ["suc-khoe", "/suc-khoe", "Bắt đầu"],
    ]);
  });

  it("điều kiện nói đúng mã: cả ba làm ngay không cần đăng nhập hay số điện thoại; số chỉ hỏi ở phiếu nhận quà và hồ sơ của DISC cũ", async () => {
    const c = await ve();
    expect(c.querySelector(".tq3-dau")!.textContent).toContain("làm ngay, không cần đăng nhập hay số điện thoại");
    for (const n of NGUON_QUA) {
      expect(bo(c, n)!.textContent, n).toMatch(/không cần số điện thoại/);
    }
    expect(bo(c, "disc")!.textContent).toMatch(/Phiếu nhận quà nằm .*để lại số điện thoại là nhận được/);
    // Sức khỏe khi cờ báo cáo mới tắt: công cụ cũ, quà theo phiếu số điện thoại, không hứa lưu.
    expect(bo(c, "suc-khoe")!.textContent).toMatch(/Phiếu nhận quà nằm .*để lại số điện thoại là nhận được/);
    expect(bo(c, "suc-khoe")!.textContent).not.toMatch(/lưu lại|đăng nhập/);
    // Tủ sách (30/12/2026): không phiếu số điện thoại, đăng nhập là nhận.
    expect(bo(c, "tu-sach")!.textContent).toContain("Muốn nhận quà, ba mẹ bấm «Khám phá Tủ sách gia đình» rồi đăng nhập.");
    expect(bo(c, "tu-sach")!.textContent).not.toMatch(/Phiếu nhận quà|để lại số điện thoại/);
    expect(bo(c, "disc")!.textContent).toContain("Riêng hồ sơ Robot cần làm xong bài, số điện thoại và email");
    expect(c.textContent).not.toMatch(/bước đầu/);
    // Hành vi nguồn: hành trình DISC mở ở bước xưng hô, không phải bước số điện thoại.
    expect(doc("components/public/disc/v2/hanh-trinh-v2.tsx")).toMatch(/useState<Buoc>\("vai"\)/);
  });

  it("Sức khỏe báo cáo mới: chỉ hứa lưu vào tài khoản khi cờ lưu máy chủ bật", async () => {
    vi.stubEnv("SUC_KHOE_BAO_CAO_MOI_ENABLED", "true");
    vi.stubEnv("SUC_KHOE_LUU_MAY_CHU_ENABLED", "false");
    const may = bo(await ve(), "suc-khoe")!.textContent;
    expect(may).toContain("Kết quả chỉ lưu trên máy này.");
    expect(may).not.toMatch(/Muốn lưu lại|Phiếu nhận quà|để lại số/);
    cleanup();
    vi.stubEnv("SUC_KHOE_LUU_MAY_CHU_ENABLED", "true");
    const tk = bo(await ve(), "suc-khoe")!.textContent;
    expect(tk).toContain("Muốn lưu lại và khám phá tiếp cho cả nhà, ba mẹ đăng nhập ngay dưới kết quả.");
    expect(tk).not.toMatch(/chỉ lưu trên máy|để lại số/);
  });

  it("DISC «Hiểu nhau trong nhà» bật: không hứa hồ sơ Robot, không nhắc phiếu số điện thoại hay email", async () => {
    vi.stubEnv("DISC_GIA_DINH_V3_ENABLED", "true");
    const c = await ve();
    expect(bo(c, "disc")!.textContent).toContain("ba mẹ đăng nhập ngay dưới kết quả");
    expect(bo(c, "disc")!.textContent).toContain("Khoảng 4–6 phút mỗi người, 16 câu.");
    // Cùng số với trang DISC mới.
    expect(doc("components/public/disc/nha/landing.tsx")).toMatch(/16 câu hỏi[\s\S]*Mỗi người 4–6 phút/);
    expect(bo(c, "disc")!.textContent).not.toMatch(/32 câu|ba mẹ trước|[Hh]ồ sơ Robot|Phiếu nhận quà|để lại số|email/);
    cleanup();
    h.tk = { kieu: "phu-huynh", daCo: [] };
    expect(bo(await ve(), "disc")!.textContent).toContain("lưu được vào tài khoản");
  });
});

describe("[GGD3-TT-09] thẻ Tủ sách chỉ nói về sách, không rủ sang trò chơi", () => {
  it("nút chính vào trang sách, số cuốn đọc từ danh mục; không có lối vào trò Robot (Owner 31/12/2026)", async () => {
    const c = await ve();
    const the = bo(c, "tu-sach")!;
    expect(the.textContent).toContain(`${EBOOKS.length} cẩm nang cho ba mẹ và con, ${SGK.length} sách giáo khoa lớp 1–12.`);
    expect(the.querySelector(".tq3-loi-ich")!.textContent).not.toMatch(/Robot|câu đố/);
    expect(the.textContent).not.toMatch(/Chơi (thử|tiếp)|xếp lệnh/);
  });
  it("Robot chơi dở trên máy ⇒ thẻ không đổi chữ", async () => {
    window.localStorage.setItem(KHOA_TRO_CHOI, JSON.stringify({ xong: [1, 2], dang: 3 }));
    const c = await ve();
    const the = bo(c, "tu-sach")!;
    expect(the.querySelector("[data-ggd-the]")!.textContent).toBe("Bắt đầu");
    expect(the.textContent).not.toMatch(/Chơi (thử|tiếp)/);
    expect(the.textContent).not.toContain("Đang làm dở");
  });
});

describe("[GGD3-TT-02] cờ tính năng và cấu hình quản trị", () => {
  it.each([
    [["disc", "tu-sach"], "suc-khoe", "Hai bộ quà"],
    [["suc-khoe"], "disc", "Một bộ quà"],
  ] as const)("bật %j ⇒ ẩn %s, con số trên tiêu đề theo số bộ thật", async (ds, tat, dau) => {
    bat(...ds);
    const c = await ve();
    expect(bo(c, tat)).toBeNull();
    expect(h1()).toMatch(new RegExp(`^${dau}`));
    expect(c.querySelectorAll("article")).toHaveLength(ds.length);
    expect(c.textContent).not.toMatch(/\b[Bb]a bộ|làm cả ba/);
  });

  it("cờ V2 tắt hoặc cả ba công cụ tắt ⇒ 404 như trước", async () => {
    bat();
    await expect(Trang()).rejects.toThrow("NOT_FOUND");
    bat(...NGUON_QUA);
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "");
    await expect(Trang()).rejects.toThrow("NOT_FOUND");
  });

  it("quản trị tắt quà một bộ ⇒ trải nghiệm vẫn còn, không hứa quà bộ đó, mẫu số giảm", async () => {
    moi("disc", "suc-khoe");
    const c = await ve();
    expect(h1()).toMatch(/^Hai bộ quà/);
    expect(screen.getByTestId("tq3-tien-do").textContent).toContain("0/2");
    expect(bo(c, "tu-sach")!.textContent).not.toMatch(/quà/i);
    expect(bo(c, "tu-sach")!.querySelector("[data-ggd-the]")).not.toBeNull();
    expect(c.textContent).not.toContain(boQuaDangBat("tu-sach")!.ten);
  });

  it("quản trị tắt HẾT quà ⇒ cả trang không còn chữ «quà», không thanh tiến độ, không tờ xem trước", async () => {
    moi();
    const c = await ve();
    expect(c.textContent).not.toMatch(/quà/i);
    expect(screen.queryByTestId("tq3-tien-do")).toBeNull();
    expect(c.querySelector('img[src^="/ggd-xem-truoc/"]')).toBeNull();
  });

  it("tắt quà DISC ⇒ vẫn «Bắt đầu» được (làm bài và nhận hồ sơ không phụ thuộc quà), không nhắc quà, không nói tạm ngừng", async () => {
    moi("suc-khoe", "tu-sach");
    const c = await ve();
    expect(bo(c, "disc")!.querySelector("[data-ggd-the]")!.getAttribute("href")).toBe("/disc/bat-dau");
    expect(bo(c, "disc")!.textContent).toContain("Muốn gửi hồ sơ về email");
    expect(bo(c, "disc")!.textContent).not.toMatch(/quà|tạm ngừng/i);
  });
});

describe("[GGD3-TT-03] tiến độ theo bộ quà đã nhận thật", () => {
  it.each([
    [[], "0/3"],
    [["tu-sach"], "1/3"],
    [["tu-sach", "disc"], "2/3"],
    [["tu-sach", "disc", "suc-khoe"], "3/3"],
  ] as [NguonQua[], string][])("đã nhận %j ⇒ %s, đúng bộ đổi sang «Mở lại quà»", async (da, chu) => {
    h.daNhan = da;
    const c = await ve();
    expect(screen.getByTestId("tq3-tien-do").textContent).toContain(`Bộ quà đã nhận: ${chu}`);
    for (const n of NGUON_QUA) {
      const mo = bo(c, n)!.querySelector(`a[href="/goc-gia-dinh/qua/${n}"]`);
      expect(mo !== null, n).toBe(da.includes(n));
      if (mo) expect(mo.hasAttribute("data-loi-vao-qua")).toBe(true);
      // Nhận quà không có nghĩa đã làm bài ⇒ không nói «Làm lại».
      expect(bo(c, n)!.querySelector("[data-ggd-the]")!.textContent).toBe(da.includes(n) ? "Vào trải nghiệm" : "Bắt đầu");
    }
    expect(screen.queryByTestId("tq3-du-bo") !== null).toBe(da.length === 3);
  });

  it("một bộ tắt cờ ⇒ mẫu số x/2; thẻ còn ghi bộ đã tắt thì không tính", async () => {
    bat("disc", "tu-sach");
    h.daNhan = ["suc-khoe", "disc"];
    await ve();
    expect(screen.getByTestId("tq3-tien-do").textContent).toContain("1/2");
  });

  it("đã nhận rồi quản trị mới tắt lời mời ⇒ vẫn mở lại được và vẫn tính là đã nhận", async () => {
    moi("disc", "suc-khoe");
    h.daNhan = ["tu-sach"];
    const c = await ve();
    expect(screen.getByTestId("tq3-tien-do").textContent).toContain("1/3");
    expect(bo(c, "tu-sach")!.querySelector('a[href="/goc-gia-dinh/qua/tu-sach"]')).not.toBeNull();
    expect(screen.queryByTestId("tq3-qua-tu-sach")).toBeNull();
  });

  it("đủ bộ ⇒ màn tổng kết dẫn vào quà trên máy và kho quà trong Cổng (host thật)", async () => {
    h.daNhan = [...NGUON_QUA];
    await ve();
    const du = within(screen.getByTestId("tq3-du-bo"));
    expect(h1()).toBe("Nhà mình đã nhận đủ ba bộ quà");
    expect(du.getByRole("link", { name: "Mở quà trên máy này" }).getAttribute("href")).toBe("/goc-gia-dinh/qua");
    expect(du.getByRole("link", { name: "Vào kho quà trong tài khoản" }).getAttribute("href")).toBe("https://hocvien.satarobo.vn/qua-tang");
  });
});

describe("[GGD3-TT-07] phụ huynh đang đăng nhập", () => {
  const ph = (...daCo: NguonQua[]) => {
    h.tk = { kieu: "phu-huynh", daCo, conThe: false };
  };
  const KHO = "https://hocvien.satarobo.vn/qua-tang";

  it("tiến độ và «Đã nhận» là HỢP của thẻ trên máy và tài khoản; bộ chỉ có ở tài khoản mở trong kho quà, bộ có thẻ mở ngay trên máy", async () => {
    ph("disc", "tu-sach");
    h.daNhan = ["tu-sach"];
    const c = await ve();
    expect(screen.getByTestId("tq3-tien-do").textContent).toContain("Bộ quà đã nhận: 2/3");
    for (const n of ["disc", "tu-sach"] as const) expect(bo(c, n)!.textContent, n).toContain("Đã nhận quà");
    expect(bo(c, "suc-khoe")!.textContent).not.toContain("Đã nhận quà");
    expect(within(bo(c, "disc")!).getByTestId("tq3-mo-tai-khoan").getAttribute("href")).toBe(KHO);
    expect(bo(c, "disc")!.querySelector('a[href^="/goc-gia-dinh/qua"]')).toBeNull();
    expect(bo(c, "tu-sach")!.querySelector('a[href="/goc-gia-dinh/qua/tu-sach"]')).not.toBeNull();
    expect(within(bo(c, "tu-sach")!).queryByTestId("tq3-mo-tai-khoan")).toBeNull();
  });

  it("đủ bộ chỉ nhờ tài khoản ⇒ màn tổng kết không hứa «mở trên máy này»", async () => {
    ph(...NGUON_QUA);
    await ve();
    const lk = within(screen.getByTestId("tq3-du-bo")).getAllByRole("link");
    expect(lk.map((a) => [a.textContent, a.getAttribute("href")])).toEqual([["Vào kho quà trong tài khoản", KHO]]);
  });

  it("không mời tạo tài khoản; điều kiện nói một lần bấm, không đòi để lại số", async () => {
    ph();
    const c = await ve();
    expect(screen.queryByTestId("tq3-tai-khoan")).toBeNull();
    expect(bo(c, "tu-sach")!.textContent).toContain("bấm «Khám phá Tủ sách gia đình» là quà vào tài khoản");
    for (const n of NGUON_QUA) {
      if (n !== "tu-sach") expect(bo(c, n)!.textContent, n).toContain("bấm một lần là quà vào tài khoản");
      expect(bo(c, n)!.textContent, n).not.toContain("để lại số điện thoại là nhận được");
    }
    cleanup();
    h.tk = { kieu: "khach", google: null, email: true };
    await ve();
    expect(screen.getByTestId("tq3-tai-khoan")).toBeTruthy();
  });
});

describe("[GGD3-TT-08] đo", () => {
  it("một lượt xem; bấm nút của từng bộ ⇒ gift_card_click đúng bộ; bấm tạo tài khoản ⇒ auth_start; liên kết khác không đếm", async () => {
    const c = await ve();
    expect(h.ghi).toEqual([["gift_hub_view", { tinhNang: "chung" }]]);
    for (const a of c.querySelectorAll("[data-ggd-the]")) fireEvent.click(a);
    fireEvent.click(screen.getByTestId("tq3-cta-dau"));
    fireEvent.click(screen.getByRole("link", { name: "Tạo tài khoản miễn phí" }));
    expect(h.ghi.slice(1)).toEqual([
      ["gift_card_click", { tinhNang: "disc" }],
      ["gift_card_click", { tinhNang: "tu-sach" }],
      ["gift_card_click", { tinhNang: "suc-khoe" }],
      ["auth_start", { tinhNang: "chung" }],
    ]);
  });
});

describe("[GGD3-TT-04] đang làm dở và mốc ẩn lời mời: chỉ đọc máy, không lệch hydrate", () => {
  const ghiSucKhoe = (tl: object) => window.sessionStorage.setItem(KHOA_CONG_CU, JSON.stringify({ v: 1, cc: { bmi: { tl } } }));

  it("Sức khỏe: có câu đã trả lời ⇒ «Làm tiếp»; mở mà chưa trả lời ⇒ «Bắt đầu»; HTML máy chủ luôn là «Bắt đầu»", async () => {
    ghiSucKhoe({});
    expect(coBaiDo("suc-khoe")).toBe(false);
    ghiSucKhoe({ cao: "987654" });
    expect(coBaiDo("suc-khoe")).toBe(true);
    expect(renderToString(await Trang())).not.toMatch(/Làm tiếp|Đang làm dở/);
    const c = await ve();
    expect(bo(c, "suc-khoe")!.querySelector("[data-ggd-the]")!.textContent).toBe("Làm tiếp");
    expect(bo(c, "disc")!.querySelector("[data-ggd-the]")!.textContent).toBe("Bắt đầu");
    expect(c.innerHTML).not.toContain("987654");
  });

  it("Tủ sách: có màn đã qua mà chưa hết ⇒ dở; qua hết ⇒ không; dữ liệu hỏng ⇒ không", () => {
    const ghi = (x: unknown) => window.localStorage.setItem(KHOA_TRO_CHOI, typeof x === "string" ? x : JSON.stringify(x));
    ghi({ xong: [1, 2], dang: 3 });
    expect(coBaiDo("tu-sach")).toBe(true);
    ghi({ xong: Array.from({ length: 60 }, (_, i) => i + 1), dang: 1 });
    expect(coBaiDo("tu-sach")).toBe(false);
    ghi("{hỏng");
    expect(coBaiDo("tu-sach")).toBe(false);
    expect(doc("components/public/tu-sach/v2/kho-kham-pha.tsx")).toContain(`KHOA_TIEN_DO_CONG_KHAI = "${KHOA_TRO_CHOI}"`);
  });

  it("DISC: nháp hỏng ⇒ không nói dở", () => {
    window.sessionStorage.setItem(KHOA_NHAP_PP, "{}");
    expect(coBaiDo("disc")).toBe(false);
  });

  it("DISC: còn nháp mà chưa có kết quả ⇒ dở; đã có kết quả ⇒ không dở dù nháp còn; kết quả bị xoá (làm lại) ⇒ dở", () => {
    const kho = window.sessionStorage;
    ghiNhapPP(kho, { bacHoc: "4", maBoDe: { PH: "a", HS: "b" }, phan: "PH", traLoi: { PH: { x: 1 }, HS: {} }, cau: { PH: 1, HS: 0 } }, Date.now());
    expect(coBaiDo("disc")).toBe(true);
    ghiKetQuaMay(kho, rutTomTat(ketQuaMau("don-C")));
    expect(coBaiDo("disc")).toBe(false);
    kho.removeItem(KHOA_KET_QUA_V2);
    expect(coBaiDo("disc")).toBe(true);
  });

  it("Sức khỏe: công cụ vừa xem kết quả không tính là dở; công cụ khác còn câu trả lời thì vẫn dở", () => {
    const ghi = (cc: object) => window.sessionStorage.setItem(KHOA_CONG_CU, JSON.stringify({ v: 1, cc }));
    window.sessionStorage.setItem(KHOA_VUA_XEM, JSON.stringify({ v: 1, kq: "giac-ngu", t: Date.now() }));
    ghi({ "giac-ngu": { tl: { ngu_gio: 8 } } });
    expect(coBaiDo("suc-khoe")).toBe(false);
    ghi({ "giac-ngu": { tl: { ngu_gio: 8 } }, bmi: { tl: { cao: "120" } } });
    expect(coBaiDo("suc-khoe")).toBe(true);
    // Đã xem kết quả rồi về danh sách (hết dấu «vừa xem») ⇒ vẫn là đã xong.
    window.sessionStorage.removeItem(KHOA_VUA_XEM);
    ghi({ "giac-ngu": { tl: { ngu_gio: 8 }, xong: true } });
    expect(coBaiDo("suc-khoe")).toBe(false);
    ghi({ "giac-ngu": { tl: { ngu_gio: 8 }, xong: true }, bmi: { tl: { cao: "120" } } });
    expect(coBaiDo("suc-khoe")).toBe(true);
    expect(doc("components/public/suc-khoe/v2/dang-mo.ts")).toContain(`KHOA_DANG_MO = "${KHOA_VUA_XEM}"`);
  });

  it("OD-06: máy còn mốc ẩn lời mời ⇒ không mời quà nào, trải nghiệm và quà ĐÃ nhận vẫn mở được", async () => {
    datAnLoiMoi();
    h.daNhan = ["disc"];
    const c = await ve();
    expect(h1()).toBe("Trải nghiệm miễn phí cho cả gia đình");
    expect(c.querySelector('[data-testid^="tq3-qua-"]')).toBeNull();
    expect(screen.queryByTestId("tq3-tien-do")).toBeNull();
    expect(bo(c, "disc")!.querySelector("a[data-loi-vao-qua]")).not.toBeNull();
    expect(c.querySelectorAll("[data-ggd-the]").length).toBeGreaterThanOrEqual(2);
  });
});

describe("[GGD3-TT-05] thời lượng, ảnh, liên kết, chữ", () => {
  it("phút và số câu DISC TRÙNG trang /disc; Sức khỏe và Tủ sách theo số câu thật", async () => {
    vi.stubEnv("DISC_MOI_ENABLED", "true"); // `main`: trang /disc chỉ in thời lượng luồng mới khi cờ DISC MỚI bật (PROD đang bật)
    ensureDiscEngine();
    const t = thoiLuongBaBo({ disc: true, "suc-khoe": true, "tu-sach": true });
    const disc = render(DiscLandingPage()).container.textContent!;
    expect(disc).toContain(`${t.disc!.phut} phút`);
    expect(disc).toContain(t.disc!.viec.split(" câu")[0]!);
    cleanup();
    expect(t["suc-khoe"]).toEqual({ phut: "2–3", viec: "cho một công cụ, 3–7 câu. Có 6 công cụ, chọn điều nhà mình đang quan tâm" });
    expect(t["tu-sach"]).toEqual({ phut: "4–8", viec: "cho 4 câu đố. Trò chơi Robot có 12 màn, chơi bao lâu tùy con" });
    const c = await ve();
    for (const n of ["disc", "suc-khoe"] as const) expect(bo(c, n)!.textContent).toContain(`Khoảng ${t[n]!.phut} phút`);
    // Thẻ Tủ sách nói về đọc sách ⇒ không in thời lượng câu đố.
    expect(bo(c, "tu-sach")!.textContent).not.toMatch(/Khoảng \d|câu đố/);
  });

  it("Sức khỏe: dò động cơ qua mọi mức đáp án (kể cả câu hỏi sâu) ⇒ nhiều nhất đúng bằng hằng đang in", () => {
    let nhieu = 0;
    for (const ma of MA_CONG_CU) {
      for (const thang of [48, 84, 120, 160, 400, 800]) {
        if (!dungDuocChoTuoi(ma, thang)) continue;
        // Câu số: hai đầu và vài mức giữa; câu chọn: cùng một vị trí đáp án cho mọi câu.
        for (let muc = 0; muc < 6; muc += 1) {
          for (const [can, cao] of [["15", "150"], ["120", "120"], ["25", "120"]] as const) {
            const a: Record<string, string | number> = {};
            for (let vong = 0; vong < 4; vong += 1) {
              const cau = cauHoiCongCu(ma, { ns: nsTuThang(thang), gt: "nu", mt: false }, a).flatMap((n) => n.cau);
              nhieu = Math.max(nhieu, cau.length);
              for (const c of cau) a[c.id] = c.t === "so" ? (c.id === "can" ? can : cao) : c.o![Math.min(muc, c.o!.length - 1)]![1];
            }
          }
        }
      }
    }
    expect(nhieu).toBe(SO_CAU_SUC_KHOE_NHIEU_NHAT);
  });

  it("mọi ảnh trong trang có thật trên đĩa, có alt và kích thước; mỗi bộ có ảnh xem trước quà", async () => {
    const quet = (c: ParentNode) => {
      for (const i of c.querySelectorAll("img")) {
        const src = i.getAttribute("src")!;
        const goc = src.startsWith("/_next/image") ? new URL(src, "https://x.vn").searchParams.get("url")! : src;
        if (goc.startsWith("/")) expect(existsSync(resolve(process.cwd(), "public", decodeURIComponent(goc.split("?")[0]!).slice(1))), goc).toBe(true);
        expect(i.hasAttribute("alt"), src).toBe(true);
        expect(Number(i.getAttribute("width")) > 0 || i.getAttribute("data-nimg") === "fill", src).toBe(true);
      }
    };
    const c = await ve();
    quet(c);
    for (const n of NGUON_QUA) {
      const anh = Array.from(bo(c, n)!.querySelectorAll<HTMLImageElement>('img[src^="/ggd-xem-truoc/"]'));
      expect(anh.length, n).toBeGreaterThan(0);
      for (const a of anh) expect(a.alt).toMatch(/^Xem trước «.+»$/);
    }
    cleanup();
    moi();
    quet(await ve());
  });

  it("không liên kết chết: mọi đích nội bộ có trang thật, mọi neo có phần tử / màn thật", async () => {
    h.daNhan = ["disc"];
    const c = await ve();
    const lk = new Set(Array.from(c.querySelectorAll("a"), (a) => a.getAttribute("href")!));
    expect(lk).toContain("/goc-gia-dinh/tao-tai-khoan");
    for (const x of lk) {
      if (x.startsWith("https://")) {
        expect(x).toBe("https://hocvien.satarobo.vn/qua-tang");
        continue;
      }
      const [duong, neo] = x.split("#");
      const that = duong!.replace(/^\/goc-gia-dinh\/qua\/(disc|suc-khoe|tu-sach)$/, "/goc-gia-dinh/qua/[nguon]");
      if (duong) expect(["page.tsx", "[...muc]/page.tsx"].some((t) => existsSync(resolve(process.cwd(), "app/(public)", that.slice(1), t))) || existsSync(resolve(process.cwd(), "app/(public)", duong.slice(1), "page.tsx")), x).toBe(true);
      else expect(c.querySelector(`#${neo}`), x).not.toBeNull();
    }
    expect(doc("components/public/suc-khoe/v2/trang-dau.tsx")).toContain('MUC_LUC = "sk-cong-cu"');
    expect(doc("components/public/tu-sach/v2/khu.ts")).toMatch(/HASH_DON = \[[^\]]*"kham-pha"/);
  });

  it("chữ: không từ cấm, không gạch ngang dài, không dấu ba chấm giả; câu Owner nguyên văn; mục đích số điện thoại đúng hằng của phiếu", async () => {
    for (const da of [[], [...NGUON_QUA]]) {
      h.daNhan = da;
      const c = await ve();
      const chu = `${c.textContent} ${Array.from(c.querySelectorAll("[alt],[aria-label]"), (e) => `${e.getAttribute("alt")} ${e.getAttribute("aria-label")}`).join(" ")}`;
      expect(chu).not.toMatch(/—|chẩn đoán|\bIQ\b|trí tuệ|chỉ còn|sắp hết|số lượng có hạn|hôm nay thôi|nhanh tay|cam kết|100%|học thử/i);
      expect(chu).toContain(LOI_MOI_TAI_KHOAN);
      expect(chu).toContain(THONG_BAO_MUC_DICH_NHAN_QUA);
      cleanup();
    }
    expect(LOI_MOI_TAI_KHOAN).toBe(
      "Hành trình cùng con chỉ mới bắt đầu. SataRobo dành tặng gia đình bạn một tài khoản miễn phí để lưu giữ những kết quả này và tiếp tục đồng hành cùng con mỗi ngày.",
    );
  });

  it("hỏi đáp: ba câu «không» và câu số điện thoại", async () => {
    const c = await ve();
    const ds = Array.from(c.querySelectorAll("details"), (d) => [d.querySelector("summary")!.textContent, d.querySelector("p")!.textContent!]);
    expect(ds.map((d) => d[0])).toEqual(["Có cần mua khóa học không?", "Có cần cài ứng dụng không?", "Có phải làm cả ba không?", "Có phải để lại số điện thoại không?"]);
    for (const d of ds.slice(0, 3)) expect(d[1]).toMatch(/^Không\. /);
  });
});

describe("[GGD3-TT-06] ranh giới", () => {
  it("lệnh ẩn 05/12 vẫn bật cho các trang khác; trang tổng không import hằng đó", () => {
    expect(AN_LOI_HUA_QUA).toBe(true);
    expect(doc("components/public/goc-gia-dinh/v3/trang-tong.tsx")).not.toMatch(/import[^;]*an-loi-hua-qua/);
  });

  it("CSS: mọi bộ chọn nằm dưới `.page .pub3` và chỉ khai lớp `tq3-*`; không màu cứng ngoài giấy trắng và bóng", () => {
    const css = doc("components/public/goc-gia-dinh/v3/trang-tong.css").replace(/\/\*[\s\S]*?\*\//g, "");
    const chon = [...css.matchAll(/([^{}]+)\{/g)].map((m) => m[1]!.trim()).filter((x) => !x.startsWith("@")).flatMap((x) => x.split(/,(?![^(]*\))/).map((y) => y.trim()));
    expect(chon.length).toBeGreaterThan(40);
    for (const s of chon) {
      expect(s).toMatch(/^\.page \.pub3\.tq3( |$)/);
      for (const l of s.match(/\.[a-z][\w-]*/g)!) expect(l === ".page" || l === ".pub3" || l === ".tq3" || l.startsWith(".tq3-"), `${s}: ${l}`).toBe(true);
    }
    expect(css.match(/#[0-9a-f]{3,8}\b/gi)).toEqual(["#ffffff"]);
    // Mọi lớp `tq3-` dùng trong TSX mà cần luật thì có luật; lớp trong CSS đều có người dùng.
    const tsx = doc("components/public/goc-gia-dinh/v3/trang-tong.tsx") + doc("components/public/goc-gia-dinh/v3/dao-trang-tong.tsx");
    for (const l of new Set(css.match(/\.tq3-[a-z-]+/g))) expect(tsx.includes(l.slice(1)) || /^\.tq3-bo--/.test(l), l).toBe(true);
  });
});

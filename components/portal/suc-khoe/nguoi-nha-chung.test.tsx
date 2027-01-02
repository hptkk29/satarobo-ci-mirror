// @vitest-environment jsdom
/**
 * [NNC-*] Hồ sơ người nhà dùng chung DISC ↔ Sức khỏe (Owner 28/12/2026): chọn thì điền sẵn, chưa bấm lưu thì KHÔNG ghi gì; chiều sang DISC chỉ có tên gọi, vai, năm sinh.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

vi.mock("next/navigation", () => ({ usePathname: () => "/portal/suc-khoe", useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/app/(portal)/portal/disc/_actions-so", () => ({ datPinAction: vi.fn(), luuThanhVienAction: vi.fn(), xoaThanhVienAction: vi.fn() }));

import { ManThanhVien } from "@/components/disc-portal/so/man-thanh-vien";
import { dauVaoNha } from "@/lib/disc/so-gia-dinh/fixture";
import { dungManThanhVien } from "@/lib/disc/so-gia-dinh/man-hinh";
import { laTreEm } from "@/lib/disc/so-gia-dinh/vai";
import { guiSangDisc, KHOA_CHUYEN_SANG_DISC, nhanTuSucKhoe, tenGoiNgan, type NguoiNha } from "@/lib/portal/nguoi-nha";
import { datHomNay } from "@/lib/suc-khoe/dong-co-goc";
import type { NguoiCong } from "@/lib/suc-khoe/so-cong";
import { PHIEN_BAN_DONG_Y } from "@/lib/suc-khoe/so-may-chu";
import { docSoCong, ghiSoCong, KHOA_LUU_CONG } from "./luu-tru";
import { SucKhoeCong } from "./suc-khoe-cong";
import { SucKhoeCongV2 } from "./suc-khoe-cong-v2";

const DS: NguoiNha[] = [
  { ten: "Phạm Nguyễn Bảo Châu Anh", vai: "con", namSinh: 2016, ngaySinh: "2016-06-11", lop: 5 },
  { ten: "Bố Nam", vai: "bo", namSinh: 1985, ngaySinh: null, lop: null },
];
const chung = (ds = DS, coDisc = true) => ({ ds, coDisc });
const MAI: NguoiCong = { id: "n1", ten: "Mai", vt: "Mẹ", ns: "1988-04-09", gt: "nu", hoatDong: "it", mt: true, benhNen: true, ban: [{ id: "b", ngay: "2026-11-02", cao: 160, nang: 70, eo: 81 }], ks: { ngay: "2026-11-02", ai: "", tl: { "2": 1 } } };
const mang = vi.fn();
const o = (nhan: RegExp) => [...document.querySelectorAll<HTMLLabelElement>("#form-sk label")].find((x) => nhan.test((x.textContent ?? "").trim()))!.querySelector("input,select") as HTMLInputElement;
const moForm = () => fireEvent.click(screen.getByRole("button", { name: /Bắt đầu với con/ }));
const goiY = () => within(screen.getByRole("group", { name: "Chọn người đã có trong gia đình" }));

beforeEach(() => {
  datHomNay("2026-11-08");
  window.localStorage.clear();
  window.sessionStorage.clear();
  mang.mockReset();
  vi.stubGlobal("fetch", mang);
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  window.scrollTo = vi.fn() as never;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("[NNC-01] DISC / hồ sơ con → form Sức khỏe", () => {
  it("sổ trên máy: chọn con đã khai ngày sinh ⇒ điền tên gọi ngắn, vai, ngày sinh; chưa ghi, chưa gọi mạng", () => {
    render(<SucKhoeCong nguoiNha={chung()} />);
    moForm();
    fireEvent.click(goiY().getByRole("button", { name: /Bảo Châu Anh/ }));
    expect([o(/^Tên/).value, o(/^Vai trò/).value, o(/^Ngày sinh/).value]).toEqual(["Anh", "Con", "2016-06-11"]);
    expect(docSoCong(window.localStorage.getItem(KHOA_LUU_CONG))?.ds ?? []).toEqual([]);
    expect(mang).not.toHaveBeenCalled();
  });
  it("chỉ biết năm sinh ⇒ không bịa ngày: ô ngày sinh để trống và lưu bị chặn", () => {
    render(<SucKhoeCong nguoiNha={chung()} />);
    moForm();
    fireEvent.click(goiY().getByRole("button", { name: /Bố Nam/ }));
    expect([o(/^Tên/).value, o(/^Vai trò/).value, o(/^Ngày sinh/).value, o(/^Giới tính/).value]).toEqual(["Bố Nam", "Bố", "", "nam"]);
    fireEvent.click(screen.getByRole("button", { name: "Lưu số đo" }));
    expect(screen.getByRole("alert").textContent).toContain("ngày sinh hợp lệ");
  });
  it("sổ trong tài khoản: điền tháng, năm; chưa bấm lưu thì không có yêu cầu nào", () => {
    render(<SucKhoeCongV2 soBanDau={{ dongY: { phienBan: PHIEN_BAN_DONG_Y, luc: "2026-11-01T02:00:00.000Z" }, nguoi: [] }} nguoiNha={chung()} />);
    moForm();
    fireEvent.click(goiY().getByRole("button", { name: /Bảo Châu Anh/ }));
    expect([o(/^Tháng sinh/).value, o(/^Năm sinh/).value]).toEqual(["06", "2016"]);
    fireEvent.click(goiY().getByRole("button", { name: /Bố Nam/ }));
    expect([o(/^Tháng sinh/).value, o(/^Năm sinh/).value]).toEqual(["", "1985"]);
    expect(mang).not.toHaveBeenCalled();
  });
  it("«Bé» đang có tên chung ở DISC: thêm bé nữa là «Bé 2», bé đầu giữ tên và không bị mời thêm lại", async () => {
    const be: NguoiCong = { ...MAI, id: "n2", ten: "Bé", vt: "Con", ns: "2017-04-09", mt: false, benhNen: false, ks: null };
    window.localStorage.setItem(KHOA_LUU_CONG, ghiSoCong({ ds: [be], thu: {}, dongY: true }));
    render(<SucKhoeCong nguoiNha={chung([{ ten: "Bé", vai: "con", namSinh: 2017, ngaySinh: null, lop: 4 }, DS[1]!])} />);
    fireEvent.click(await screen.findByRole("button", { name: "Thêm người" }));
    fireEvent.change(o(/^Ngày sinh/), { target: { value: "2020-05-01" } });
    fireEvent.change(o(/Cân nặng/), { target: { value: "20" } });
    fireEvent.change(o(/Chiều cao/), { target: { value: "115" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu số đo" }));
    await waitFor(() => expect(docSoCong(window.localStorage.getItem(KHOA_LUU_CONG))?.ds.map((n) => n.ten).sort()).toEqual(["Bé", "Bé 2"]));
    fireEvent.click(screen.getByRole("button", { name: "Thêm người" }));
    expect(goiY().queryByRole("button", { name: "Bé" })).toBeNull();
  });
  it("không có danh sách chung ⇒ không có khối chọn", () => {
    render(<SucKhoeCong />);
    moForm();
    expect(screen.queryByText("Chọn người đã có trong gia đình")).toBeNull();
  });
});

describe("[NNC-02] Sức khỏe → Sổ gia đình DISC", () => {
  const nap = () => window.localStorage.setItem(KHOA_LUU_CONG, ghiSoCong({ ds: [MAI], thu: {}, dongY: true }));
  it("bấm chuyển ⇒ chỉ tên gọi, vai, năm sinh; không số đo, giới tính, thai kỳ, bệnh nền, khảo sát", async () => {
    nap();
    render(<SucKhoeCong nguoiNha={chung()} />);
    fireEvent.click(await screen.findByRole("button", { name: "Hồ sơ và lưu trữ" }));
    const l = screen.getByRole("link", { name: "Thêm vào Sổ gia đình" });
    expect(l.getAttribute("href")).toBe("/portal/disc?muc=thanh-vien");
    expect(window.sessionStorage.getItem(KHOA_CHUYEN_SANG_DISC)).toBeNull();
    l.addEventListener("click", (e) => e.preventDefault());
    fireEvent.click(l);
    expect(JSON.parse(window.sessionStorage.getItem(KHOA_CHUYEN_SANG_DISC)!)).toEqual({ ten: "Mai", vaiTro: "me", namSinh: "1988" });
    expect(mang).not.toHaveBeenCalled();
  });
  it("đã có người trùng tên gọi, DISC tắt, hoặc không có danh sách chung ⇒ không mời", async () => {
    for (const nn of [chung([{ ...DS[1]!, ten: " mai " }]), chung(DS, false), null]) {
      nap();
      render(<SucKhoeCong nguoiNha={nn} />);
      fireEvent.click(await screen.findByRole("button", { name: "Hồ sơ và lưu trữ" }));
      expect(screen.queryByRole("link", { name: "Thêm vào Sổ gia đình" })).toBeNull();
      cleanup();
    }
  });
  it("form DISC điền sẵn một lần, chưa lưu", () => {
    guiSangDisc({ ten: "Mai", vt: "Mẹ", ns: "1988-04-09" });
    render(<ManThanhVien vm={dungManThanhVien(dauVaoNha("du-ca-nha"), "Nhà thử", [], false, laTreEm, 8)} />);
    expect((screen.getByLabelText(/Tên gọi trong nhà/) as HTMLInputElement).value).toBe("Mai");
    expect(screen.getByRole("radio", { name: "Mẹ" }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByDisplayValue("1988")).toBeTruthy();
    expect(nhanTuSucKhoe()).toBeNull();
  });
  it("dữ liệu hỏng trong sessionStorage ⇒ bỏ qua", () => {
    for (const x of ["{", "null", '{"ten":"","vaiTro":"me"}', '{"ten":"A","vaiTro":"admin"}']) {
      window.sessionStorage.setItem(KHOA_CHUYEN_SANG_DISC, x);
      expect(nhanTuSucKhoe()).toBeNull();
    }
    expect(tenGoiNgan("  Su ")).toBe("Su");
  });
});

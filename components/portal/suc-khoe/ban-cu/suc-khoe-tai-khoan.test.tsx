// @vitest-environment jsdom
/**
 * [SKTK-UI-*] Sổ sức khỏe trong TÀI KHOẢN ở cổng phụ huynh. Dựng thật màn + localStorage; máy chủ là bản giả nhớ sổ và GHI LẠI từng yêu cầu.
 *   01 mặc định chỉ trên máy: ô đồng ý không tích, không gọi mạng · 02 chưa tích thì không gửi · 03 bật không đưa sổ lên (mặc định)
 *   04 đưa lên: đúng dữ liệu tối thiểu, sổ trên máy còn nguyên · 05 hỏng mạng · 06 thêm người/số đo qua tài khoản · 07 gửi lại cùng mã
 *   08 máy mới chưa có bổ sung ⇒ không phân loại · 09 thôi lưu có xác nhận · 10 chữ nơi lưu nói đúng · 11 khảo sát mới · 12 biểu đồ, bảng, so sánh
 *   13 bản sao · 14 nhắc mặc định tắt · 15 nút ≥ 44px · 16 văn bản đổi phiên bản
 */
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const D = vi.hoisted(() => ({ duong: "/portal" }));
vi.mock("next/navigation", () => ({ usePathname: () => D.duong }));

import { datHomNay } from "@/lib/suc-khoe/dong-co-goc";
import { KHAO_SAT_CONG } from "@/lib/suc-khoe/khao-sat-cong";
import type { NguoiCong } from "@/lib/suc-khoe/so-cong";
import { PHIEN_BAN_DONG_Y, VAN_BAN_DONG_Y, yeuCauSoSchema, type SoTaiKhoan, type ThanhVien } from "@/lib/suc-khoe/so-may-chu";
import { docSoCong, ghiSoCong, KHOA_LUU_CONG } from "../luu-tru";
import { congThang, denHan, docNhac, KHOA_NHAC } from "../nhac-lich";
import { NhacSucKhoe } from "../nhac-tren-man";
import { chuanBiNhap, KHOA_BO_SUNG } from "../so-tren-may";
import { SucKhoeCong } from "./suc-khoe-cong";
import { SucKhoeCongV2 } from "./suc-khoe-cong-v2";

type Goi = Record<string, unknown> & { viec: string };
let goi: Goi[] = [];
let mang: "tot" | "mat" | "mat-sau-khi-luu" = "tot";
let so: SoTaiKhoan;
const DY = { phienBan: PHIEN_BAN_DONG_Y, luc: "2026-11-01T02:00:00.000Z" };

const BIN: ThanhVien = {
  id: "m-bin", khoa: "n-bin", ten: "Bin", thangSinh: "2016-06",
  lanDo: [{ id: "d3", ngay: "2026-11-02", cao: 140, nang: 34, bmi: 17.3 }, { id: "d2", ngay: "2026-08-12", cao: 138, nang: 33, bmi: 17.3 }, { id: "d1", ngay: "2026-05-01", cao: 136, nang: 32, bmi: 17.3 }],
  khaoSat: [
    { id: "k2", ngay: "2026-11-02", bo: "tre", docDuoc: true, tl: { "2": 2, "3": 2, "4": 1 } },
    { id: "k1", ngay: "2026-08-12", bo: "tre", docDuoc: true, tl: { "2": 1, "3": 2, "4": 2 } },
  ],
  baoCao: [],
};
const ME: ThanhVien = { id: "m-me", khoa: "n-me", ten: "Mẹ", thangSinh: "1988-04", lanDo: [{ id: "e1", ngay: "2026-11-02", cao: 160, nang: 70, bmi: 27.3 }], khaoSat: [], baoCao: [] };
const MAY: NguoiCong[] = [
  { id: "n-bin", ten: "Bin", vt: "Con", ns: "2016-06-11", gt: "nam", hoatDong: "vua", mt: false, benhNen: false, ban: [{ id: "c1", ngay: "2026-08-12", cao: 138, nang: 33, eo: null }], ks: { ngay: "2026-08-12", ai: "ba mẹ trả lời cho Bin", tl: { "3": 2, "5": [] } } },
  { id: "n-me", ten: "Mẹ", vt: "Mẹ", ns: "1988-04-09", gt: "nu", hoatDong: "it", mt: true, benhNen: true, ban: [{ id: "c2", ngay: "2026-08-12", cao: 160, nang: 70, eo: 81 }], ks: null },
];
const napMay = (ds = MAY) => window.localStorage.setItem(KHOA_LUU_CONG, ghiSoCong({ ds, thu: { "n-bin": [true, false, false] }, dongY: true }));

/** Máy chủ giả: kiểm bằng ĐÚNG schema thật rồi nhớ. */
const mayChu = vi.fn(async (_u: string, o: RequestInit) => {
  const yc = JSON.parse(String(o.body)) as Goi;
  goi.push(yc);
  if (mang === "mat") throw new TypeError("Failed to fetch");
  const p = yeuCauSoSchema.safeParse(yc);
  if (!p.success) return Response.json({ ok: false, loi: "DU_LIEU_SAI" }, { status: 400 });
  const d = p.data;
  if (d.viec === "bat") so = { dongY: DY, nguoi: (d.nhap ?? []).map((n, i) => ({ id: `sv-${i}`, khoa: n.khoa, ten: n.ten, thangSinh: n.thangSinh, lanDo: n.lanDo.map((x, j) => ({ id: `sd-${i}-${j}`, ngay: x.ngay, cao: x.cao, nang: x.nang, bmi: 0 })), khaoSat: [], baoCao: [] })) };
  if (d.viec === "rut") so = { dongY: null, nguoi: [] };
  if (d.viec === "xoa-het") so = { ...so, nguoi: [] };
  if (d.viec === "them-nguoi" && !so.nguoi.some((n) => n.khoa === d.khoa)) so = { ...so, nguoi: [...so.nguoi, { id: "sv-moi", khoa: d.khoa, ten: d.ten, thangSinh: d.thangSinh, lanDo: [{ id: "sd-moi", ngay: d.lanDo.ngay, cao: d.lanDo.cao, nang: d.lanDo.nang, bmi: 0 }], khaoSat: [], baoCao: [] }] };
  if (d.viec === "them-khao-sat") so = { ...so, nguoi: so.nguoi.map((n) => (n.id === d.nguoiId ? { ...n, khaoSat: [{ id: "k-moi", ngay: d.khaoSat.ngay, bo: d.khaoSat.bo, docDuoc: true, tl: d.khaoSat.tl }, ...n.khaoSat] } : n)) };
  if (d.viec === "sua-nguoi") {
    if (d.thangSinh < "2000") return Response.json({ ok: false, loi: "THANG_SINH_SAI" }, { status: 409 });
    so = { ...so, nguoi: so.nguoi.map((n) => (n.id === d.id ? { ...n, ten: d.ten, thangSinh: d.thangSinh } : n)) };
  }
  if (d.viec === "xoa-do") so = { ...so, nguoi: so.nguoi.map((n) => ({ ...n, lanDo: n.lanDo.filter((x) => x.id !== d.id) })) };
  if (mang === "mat-sau-khi-luu") throw new TypeError("Failed to fetch");
  return Response.json({ ok: true, so });
});

beforeEach(() => {
  datHomNay("2026-11-08");
  window.localStorage.clear();
  goi = [];
  mang = "tot";
  so = { dongY: null, nguoi: [] };
  D.duong = "/portal";
  mayChu.mockClear();
  vi.stubGlobal("fetch", mayChu);
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  window.scrollTo = vi.fn() as never;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const dung = (dau: SoTaiKhoan = so) => {
  so = dau;
  return render(<SucKhoeCongV2 soBanDau={dau} />);
};
const nut = (ten: string | RegExp) => screen.getByRole("button", { name: ten });
const bam = (ten: string | RegExp) => fireEvent.click(nut(ten));
const truong = (nhan: RegExp) => {
  const l = [...document.querySelectorAll<HTMLLabelElement>("#form-sk label")].find((x) => nhan.test((x.textContent ?? "").trim()));
  if (!l) throw new Error("không thấy ô " + nhan);
  return l.querySelector("input,select") as HTMLInputElement;
};
const dien = (nhan: RegExp, value: string) => fireEvent.change(truong(nhan), { target: { value } });
const mayConNguyen = () => docSoCong(window.localStorage.getItem(KHOA_LUU_CONG))?.ds;

describe("[SKTK-UI] mặc định và bật lưu", () => {
  it("[SKTK-UI-01] mở trang: sổ chỉ trên máy, KHÔNG gọi mạng; mở văn bản: đủ nguyên văn, ô đồng ý KHÔNG tích, mặc định KHÔNG đưa sổ lên", async () => {
    napMay();
    dung();
    await screen.findByRole("heading", { name: "Chi tiết: Bin" });
    expect(screen.getByText("Chỉ trên máy này.")).toBeTruthy();
    bam("Xem cách lưu trong tài khoản");
    for (const d of [VAN_BAN_DONG_Y.tieuDe, ...VAN_BAN_DONG_Y.doan, VAN_BAN_DONG_Y.xacNhan]) expect(screen.getByText(d)).toBeTruthy();
    expect((screen.getByRole("checkbox", { name: VAN_BAN_DONG_Y.xacNhan }) as HTMLInputElement).checked).toBe(false);
    // Đường tương đối bị cổng viết lại thành /portal/… (404) ⇒ phải là liên kết tuyệt đối của trang công khai.
    expect(screen.getByRole("link", { name: /Chính sách bảo vệ dữ liệu/ }).getAttribute("href")).toMatch(/^https?:\/\/.+\/chinh-sach-bao-mat$/);
    expect((screen.getByRole("radio", { name: /Không đưa lên/ }) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByRole("radio", { name: /^Đưa sổ trên máy/ }) as HTMLInputElement).checked).toBe(false);
    expect(goi).toEqual([]);
  });

  it("[SKTK-UI-02] chưa tích ⇒ báo bằng lời, không gửi gì; «giữ như hiện tại» ⇒ cũng không gửi", async () => {
    dung();
    bam("Xem cách lưu trong tài khoản");
    bam("Đồng ý và lưu trong tài khoản");
    expect(screen.getByRole("alert").textContent).toMatch(/tích vào ô đồng ý/);
    bam("Không, giữ như hiện tại");
    expect(goi).toEqual([]);
    expect(screen.getByText("Chỉ trên máy này.")).toBeTruthy();
  });

  it("[SKTK-UI-03] bật với lựa chọn mặc định ⇒ nhap = null, tài khoản trống, sổ trên máy còn nguyên", async () => {
    napMay();
    dung();
    await screen.findByRole("heading", { name: "Chi tiết: Bin" });
    bam("Xem cách lưu trong tài khoản");
    fireEvent.click(screen.getByRole("checkbox", { name: VAN_BAN_DONG_Y.xacNhan }));
    bam("Đồng ý và lưu trong tài khoản");
    await screen.findByText("Trong tài khoản của ba mẹ");
    expect(goi).toEqual([{ viec: "bat", dongY: true, phienBan: PHIEN_BAN_DONG_Y, nhap: null }]);
    expect(screen.queryByRole("heading", { name: /^Chi tiết:/ })).toBeNull();
    expect(mayConNguyen()).toEqual(MAY);
  });

  it("[SKTK-UI-04] chọn đưa lên ⇒ chỉ tên gọi, tháng sinh, cao/nặng, câu trả lời; giới tính, thai kỳ, bệnh nền, vòng eo, vai, ngày sinh đủ Ở LẠI máy", async () => {
    napMay();
    dung();
    await screen.findByRole("heading", { name: "Chi tiết: Bin" });
    bam("Xem cách lưu trong tài khoản");
    fireEvent.click(screen.getByRole("checkbox", { name: VAN_BAN_DONG_Y.xacNhan }));
    fireEvent.click(screen.getByRole("radio", { name: /^Đưa sổ trên máy/ }));
    fireEvent.change(screen.getByRole("textbox", { name: /Tên gọi của Bin/ }), { target: { value: "Cu Bin" } });
    bam("Đồng ý và lưu trong tài khoản");
    await screen.findByRole("heading", { name: "Chi tiết: Cu Bin" });
    expect(goi[0]!.nhap).toEqual([
      { khoa: "n-bin", ten: "Cu Bin", thangSinh: "2016-06", lanDo: [{ khoa: "c1", ngay: "2026-08-12", cao: 138, nang: 33 }], khaoSat: expect.objectContaining({ ngay: "2026-08-12", bo: "tre", tl: { "3": 2 } }) },
      { khoa: "n-me", ten: "Mẹ", thangSinh: "1988-04", lanDo: [{ khoa: "c2", ngay: "2026-08-12", cao: 160, nang: 70 }], khaoSat: null },
    ]);
    expect(JSON.stringify(goi)).not.toMatch(/"(gt|mt|benhNen|eo|vt|ns|ai|hoatDong|thu)"|2016-06-11|1988-04-09/);
    // Bổ sung nối đúng người bằng id trong tài khoản, không kèm tên.
    const bs = await waitFor(() => {
      const v = window.localStorage.getItem(KHOA_BO_SUNG);
      expect(v, "ghi sau khi vẽ xong, chờ thay vì đọc ngay").not.toBeNull();
      return v!;
    });
    expect(JSON.parse(bs)).toMatchObject({ boSung: { "sv-1": { gt: "nu", mt: true, benhNen: true, hoatDong: "it" } }, thu: { "sv-0": [true, false, false] } });
    expect(bs).not.toMatch(/Bin|"ten"/);
    expect(mayConNguyen()).toEqual(MAY);
  });

  it("[SKTK-UI-05] mất mạng lúc bật ⇒ báo lỗi, ô tích + lựa chọn còn, vẫn là sổ trên máy, dữ liệu nguyên; bấm lại thì được", async () => {
    napMay();
    dung();
    await screen.findByRole("heading", { name: "Chi tiết: Bin" });
    bam("Xem cách lưu trong tài khoản");
    fireEvent.click(screen.getByRole("checkbox", { name: VAN_BAN_DONG_Y.xacNhan }));
    fireEvent.click(screen.getByRole("radio", { name: /^Đưa sổ trên máy/ }));
    mang = "mat";
    bam("Đồng ý và lưu trong tài khoản");
    expect((await screen.findByRole("alert")).textContent).toMatch(/Chưa kết nối được.*Sổ trên máy vẫn còn nguyên/);
    expect(screen.getByText("Chỉ trên máy này.")).toBeTruthy();
    expect(mayConNguyen()).toEqual(MAY);
    mang = "tot";
    bam("Đồng ý và lưu trong tài khoản");
    await screen.findByText("Trong tài khoản của ba mẹ");
    expect(goi[1]).toEqual(goi[0]); // cùng mã chống trùng ⇒ gửi lại không nhân đôi
  });

  it("[SKTK-UI-05b] mục trên máy không đúng khuôn bị bỏ qua và ĐẾM được; tên không hợp lệ ⇒ không gửi", () => {
    const xau = { ...MAY[0]!, ban: [...MAY[0]!.ban, { id: "c9", ngay: "2030-01-01", cao: 138, nang: 33, eo: null }] };
    expect(chuanBiNhap([xau], {}, "2026-11-08")).toMatchObject({ boQua: 1, nguoi: [{ lanDo: [{ khoa: "c1" }] }] });
    expect(chuanBiNhap(MAY, { "n-bin": "0900000000" }, "2026-11-08")).toBeNull();
  });
});

describe("[SKTK-UI] dùng sổ trong tài khoản", () => {
  it("[SKTK-UI-06] thêm người: form hỏi tháng/năm, không hỏi vòng eo; gửi đúng phần tối thiểu; giới tính ở lại máy", async () => {
    dung({ dongY: DY, nguoi: [] });
    bam(/Thêm số đo mới/);
    expect(() => truong(/Vòng eo/)).toThrow();
    expect(() => truong(/^Ngày sinh/)).toThrow();
    dien(/Tên hoặc biệt danh/, "Bố");
    dien(/^Tháng sinh/, "03");
    dien(/^Năm sinh/, "1985");
    dien(/^Giới tính/, "nam");
    dien(/Cân nặng/, "72");
    dien(/Chiều cao/, "172");
    bam(/Lưu và xem cùng Sata Robo/);
    await screen.findByRole("heading", { name: "Chi tiết: Bố" });
    expect(goi).toEqual([{ viec: "them-nguoi", khoa: expect.any(String), ten: "Bố", thangSinh: "1985-03", lanDo: { khoa: "dau", ngay: "2026-11-08", cao: 172, nang: 72 } }]);
    // Tiêu đề hiện theo `so`, còn bổ sung ghi xuống máy ở effect sau đó ⇒ chờ ghi xong rồi mới kiểm.
    await waitFor(() => expect(JSON.parse(window.localStorage.getItem(KHOA_BO_SUNG)!).boSung["sv-moi"]).toMatchObject({ gt: "nam" }));
    expect(screen.getAllByText("Thừa cân (châu Á)").length).toBeGreaterThan(0);
    // Sổ trên máy KHÔNG nhận bản chép.
    expect(mayConNguyen() ?? []).toEqual([]);
  });

  it("[SKTK-UI-06b] bé sinh trong tháng này: thêm được, vẫn là trẻ em, không phân loại BMI", async () => {
    dung({ dongY: DY, nguoi: [] });
    bam(/Thêm số đo mới/);
    dien(/Tên hoặc biệt danh/, "Bi");
    dien(/^Tháng sinh/, "11");
    dien(/^Năm sinh/, "2026");
    dien(/Cân nặng/, "3.5");
    dien(/Chiều cao/, "51");
    bam(/Lưu và xem cùng Sata Robo/);
    await screen.findByRole("heading", { name: "Chi tiết: Bi" });
    expect(goi[0]).toMatchObject({ thangSinh: "2026-11" });
    expect(document.body.textContent).not.toMatch(/\(châu Á\)|Năng lượng ≈/);
    expect(screen.queryByRole("heading", { name: /^Bổ sung cho/ })).toBeNull();
  });

  it("[SKTK-UI-07] phản hồi mất SAU khi máy chủ đã lưu: form còn nguyên, bấm lại dùng CÙNG mã ⇒ một người", async () => {
    dung({ dongY: DY, nguoi: [] });
    bam(/Thêm số đo mới/);
    dien(/Tên hoặc biệt danh/, "Na");
    dien(/^Tháng sinh/, "03");
    dien(/^Năm sinh/, "2018");
    dien(/Cân nặng/, "24");
    dien(/Chiều cao/, "125");
    mang = "mat-sau-khi-luu";
    bam(/Lưu và xem cùng Sata Robo/);
    expect((await screen.findByRole("alert")).textContent).toMatch(/Chưa kết nối được/);
    expect(truong(/Cân nặng/).value).toBe("24");
    mang = "tot";
    bam(/Lưu và xem cùng Sata Robo/);
    await screen.findByRole("heading", { name: "Chi tiết: Na" });
    expect(goi[1]!.khoa).toBe(goi[0]!.khoa);
    expect(so.nguoi).toHaveLength(1);
  });

  it("[SKTK-UI-08] máy mới chưa có bổ sung của người lớn ⇒ KHÔNG phân loại, không năng lượng; bổ sung (thai kỳ) ⇒ vẫn không phân loại; không gọi mạng", async () => {
    dung({ dongY: DY, nguoi: [ME] });
    await screen.findByRole("heading", { name: "Chi tiết: Mẹ" });
    const khongPhanLoai = () => {
      expect(screen.queryByText(/\(châu Á\)/)).toBeNull();
      expect(screen.queryByText("Năng lượng ≈")).toBeNull();
    };
    khongPhanLoai();
    await screen.findByRole("heading", { name: "Bổ sung cho Mẹ trên máy này" });
    fireEvent.click(screen.getByRole("checkbox", { name: /mang thai/ }));
    bam("Lưu trên máy này");
    await waitFor(() => expect(screen.queryByRole("heading", { name: /^Bổ sung cho/ })).toBeNull());
    khongPhanLoai();
    expect(goi).toEqual([]);
  });

  it("[SKTK-UI-09] thôi lưu: hỏi lại TRONG TRANG, nói rõ sẽ xoá; «Giữ lại» không gửi; đồng ý ⇒ gửi rut, bỏ luôn bổ sung trên máy", async () => {
    const hoi = vi.spyOn(window, "confirm");
    dung({ dongY: DY, nguoi: [BIN] });
    await screen.findByRole("heading", { name: "Chi tiết: Bin" });
    bam("Thôi lưu trong tài khoản");
    const h = within(screen.getByRole("alertdialog", { name: /Thôi lưu và xoá sổ/ }));
    expect(h.getByText(/xoá ngay 1 thành viên.*Không lấy lại được/)).toBeTruthy();
    fireEvent.click(h.getByRole("button", { name: "Giữ lại" }));
    expect(goi).toEqual([]);
    bam("Thôi lưu trong tài khoản");
    bam("Thôi lưu và xoá");
    await screen.findByText("Chỉ trên máy này.");
    expect(goi).toEqual([{ viec: "rut" }]);
    await waitFor(() => expect(window.localStorage.getItem(KHOA_BO_SUNG)).toBeNull());
    expect(hoi).not.toHaveBeenCalled();
  });

  it("[SKTK-UI-10] ở chế độ tài khoản, không chỗ nào còn nói số đo «chỉ nằm trên máy» hay «Sata Robo không nhận»", async () => {
    dung({ dongY: DY, nguoi: [BIN] });
    await screen.findByRole("heading", { name: "Chi tiết: Bin" });
    bam(/Thêm số đo mới/);
    const chu = document.body.textContent!;
    expect(chu).not.toMatch(/Số đo (và câu trả lời )?(chỉ )?nằm trên máy|Sata Robo không nhận|được lưu trên máy|tối đa 3 bản|giữ 3 bản/);
    expect(chu).toContain("Hồ sơ này được lưu trong tài khoản");
    expect(chu).toContain("3/60");
  });

  it("[SKTK-UI-11] khảo sát trong tài khoản là lần MỚI: bắt đầu trống, không hỏi câu «trên thiết bị này»; hỏng mạng ⇒ ở lại, câu trả lời còn", async () => {
    dung({ dongY: DY, nguoi: [BIN] });
    await screen.findByRole("heading", { name: "Chi tiết: Bin" });
    bam("Làm khảo sát lần nữa");
    expect(document.body.textContent).not.toMatch(/trên thiết bị này/);
    expect(document.body.textContent).toContain("Câu trả lời được lưu trong tài khoản của anh chị");
    fireEvent.click([...document.querySelectorAll("button")].find((b) => /^Bắt đầu/.test(b.textContent ?? ""))!);
    const chon = screen.getAllByRole("radio").filter((x) => KHAO_SAT_CONG.tre[0]![4].some((l) => (x.textContent ?? "").endsWith(l)));
    expect(chon.map((x) => x.getAttribute("aria-checked"))).toEqual(["false", "false", "false", "false"]);
    fireEvent.click(chon[0]!);
    for (let i = 0; i < 40 && !screen.queryByText(/Lưu và nhận khuyến nghị|Lưu hồ sơ/); i++) {
      const n = [...document.querySelectorAll("button")].find((b) => /^(Bỏ qua|Câu tiếp|Tiếp|Xem)/.test((b.textContent ?? "").trim()));
      if (!n) break;
      fireEvent.click(n);
    }
    const luu = [...document.querySelectorAll<HTMLElement>("a,button")].find((b) => /^Lưu/.test((b.textContent ?? "").trim()))!;
    mang = "mat";
    fireEvent.click(luu);
    expect(await screen.findByText(/Chưa kết nối được/)).toBeTruthy();
    mang = "tot";
    fireEvent.click(luu);
    await screen.findByRole("heading", { name: "Bin qua các lần" });
    const ks = goi.filter((g) => g.viec === "them-khao-sat");
    expect(ks).toHaveLength(2);
    expect(ks[1]).toEqual(ks[0]);
    expect((ks[0]!.khaoSat as { tl: object }).tl).toEqual({ "0": 0 });
    expect(so.nguoi[0]!.khaoSat).toHaveLength(3); // lịch sử giữ đủ
  });
});

describe("[SKTK-UI] tạm dừng lưu mới, sửa thành viên", () => {
  it("[SKTK-UI-17] cờ tắt mà còn sổ: nói rõ tạm dừng, không lối ghi nào mở được; tải, xoá, rút vẫn có; rút xong về màn cũ", async () => {
    render(<SucKhoeCongV2 soBanDau={(so = { dongY: DY, nguoi: [BIN] })} tamDung />);
    await screen.findByRole("heading", { name: "Chi tiết: Bin" });
    expect(screen.getByText("Đang tạm dừng lưu mới trong tài khoản.")).toBeTruthy();
    bam(/Thêm số đo mới/);
    expect(document.querySelector("#form-sk")).toBeNull();
    expect(screen.getByText(/đang tạm dừng lưu mới trong tài khoản nên chưa thêm được/)).toBeTruthy();
    fireEvent.click([...document.querySelectorAll("a")].find((a) => a.textContent === "Làm lại")!);
    expect(screen.getByRole("heading", { name: "Chi tiết: Bin" })).toBeTruthy(); // không sang màn khảo sát
    for (const x of [/Làm khảo sát/, /Sửa tên/, /Đưa sổ/, /Đọc văn bản/, /Xem cách lưu/]) expect(screen.queryByRole("button", { name: x }), String(x)).toBeNull();
    expect(screen.queryByRole("combobox", { name: /Nhắc cập nhật/ })).toBeNull();
    expect(goi).toEqual([]);
    for (const x of ["Tải bản sao", "Xoá hết sổ trong tài khoản", "Thôi lưu trong tài khoản", "Xoá người này"]) expect(nut(x)).toBeTruthy();
    bam("Thôi lưu trong tài khoản");
    bam("Thôi lưu và xoá");
    await screen.findByText(/Đã thôi lưu và xoá sổ trong tài khoản/);
    expect(goi).toEqual([{ viec: "rut" }]);
    expect(screen.queryByRole("heading", { name: "Nơi lưu sổ" })).toBeNull();
    bam(/Thêm số đo mới/);
    expect(document.querySelector("#form-sk")).not.toBeNull(); // sổ trên máy dùng lại bình thường
  });

  it("[SKTK-UI-18] cờ bị tắt lúc trang đang mở (404 rỗng) ⇒ câu báo đúng, không đổ cho mạng", async () => {
    dung({ dongY: DY, nguoi: [BIN] });
    await screen.findByRole("heading", { name: "Chi tiết: Bin" });
    mayChu.mockImplementationOnce(async () => new Response(null, { status: 404 }));
    bam("Tải bản sao");
    expect(await screen.findByText(/việc lưu mới đang tạm dừng hoặc phiên đăng nhập đã hết/)).toBeTruthy();
  });

  it("[SKTK-UI-19] sửa tên + tháng sinh: bị từ chối thì nói rõ lý do và giữ ô nhập; được thì màn đổi, lịch sử còn", async () => {
    dung({ dongY: DY, nguoi: [BIN] });
    await screen.findByRole("heading", { name: "Chi tiết: Bin" });
    bam("Sửa tên, tháng sinh");
    const f = within(screen.getByRole("group", { name: "Sửa Bin" }));
    const dat = (vai: "textbox" | "combobox", name: RegExp, value: string) => fireEvent.change(f.getByRole(vai, { name }), { target: { value } });
    dat("textbox", /Tên gọi/, "0900000000");
    bam("Lưu thay đổi");
    expect(goi).toEqual([]);
    dat("textbox", /Tên gọi/, "Cu Bin");
    dat("combobox", /Năm sinh/, "1990");
    bam("Lưu thay đổi");
    expect((await f.findByText(/không khớp với lịch sử đã lưu/)).getAttribute("role")).toBe("alert");
    expect((f.getByRole("textbox") as HTMLInputElement).value).toBe("Cu Bin");
    dat("combobox", /Năm sinh/, "2015");
    bam("Lưu thay đổi");
    await screen.findByRole("heading", { name: "Chi tiết: Cu Bin" });
    expect(goi.at(-1)).toEqual({ viec: "sua-nguoi", id: "m-bin", ten: "Cu Bin", thangSinh: "2015-06" });
    expect(screen.getByText("Bảng số đo (3 lần)")).toBeTruthy();
  });

  it("[SKTK-UI-20] link chính sách trong màn khảo sát là link tuyệt đối (đường tương đối ra 404 trên host cổng)", async () => {
    napMay();
    window.localStorage.setItem(KHOA_LUU_CONG, ghiSoCong({ ds: [{ ...MAY[0]!, ks: null }], thu: {}, dongY: false }));
    render(<SucKhoeCong />);
    await screen.findByRole("heading", { name: "Chi tiết: Bin" });
    fireEvent.click(screen.getByText("Bắt đầu khảo sát cho Bin"));
    expect([...document.querySelectorAll("a[href*='chinh-sach']")].map((a) => a.getAttribute("href"))).toEqual(["https://satarobo.vn/chinh-sach-bao-mat"]);
  });
});

describe("[SKTK-UI] theo dõi, bản sao, nhắc", () => {
  it("[SKTK-UI-12] năm biểu đồ có tên đọc được + bảng số; so sánh chỉ nêu câu đổi; xoá một lần đo qua xác nhận", async () => {
    dung({ dongY: DY, nguoi: [BIN] });
    await screen.findByRole("heading", { name: "Bin qua các lần" });
    const hinh = screen.getAllByRole("img").map((x) => x.getAttribute("aria-label") ?? "").filter((x) => /lần, từ/.test(x));
    expect(hinh.map((x) => x.split(/[ ,(]{1,2}(?=cm|kg|2 lần)/)[0])).toEqual(["Chiều cao", "Cân nặng", "Giấc ngủ", "Vận động", "Màn hình"]);
    expect(hinh[0]).toMatch(/3 lần, từ 136 cm .* đến 140 cm/);
    const bang = within(screen.getByRole("table", { hidden: true }));
    expect(bang.getAllByRole("row", { hidden: true })).toHaveLength(4);
    expect(bang.getAllByText("+2")).toHaveLength(2);
    const ss = within(screen.getByRole("heading", { name: "So sánh hai lần khảo sát" }).parentElement!);
    expect(ss.getAllByRole("listitem")).toHaveLength(2); // câu 2 và 4 đổi, câu 3 giữ nguyên
    expect(ss.getByText("1 câu còn lại không đổi.")).toBeTruthy();
    // Trẻ em: không nhãn phân loại BMI.
    expect(document.body.textContent).not.toMatch(/Thừa cân|Béo phì|Thiếu cân|Gầy/);
    fireEvent.click(screen.getByRole("button", { name: /^Xoá lần đo 02\/11\/2026/, hidden: true }));
    expect(goi).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Xoá hẳn", hidden: true }));
    await waitFor(() => expect(goi).toEqual([{ viec: "xoa-do", id: "d3" }]));
  });

  it("[SKTK-UI-13] bản sao: đọc lại từ máy chủ, gồm phần tài khoản (kèm chữ), bổ sung và sổ trên máy", async () => {
    napMay();
    let tep: Blob | null = null;
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: (b: Blob) => ((tep = b), "blob:x"), revokeObjectURL: () => {} }));
    vi.spyOn(window.HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    dung({ dongY: DY, nguoi: [BIN] });
    await screen.findByRole("heading", { name: "Chi tiết: Bin" });
    bam("Tải bản sao");
    await waitFor(() => expect(tep).not.toBeNull());
    expect(goi).toEqual([{ viec: "doc" }]);
    const chu = await new Promise<string>((ok) => {
      const r = new FileReader();
      r.onload = () => ok(String(r.result));
      r.readAsText(tep!);
    });
    const j = JSON.parse(chu);
    expect(j.v).toBe(2);
    expect(j.trongTaiKhoan.nguoi[0].lanDo).toHaveLength(3);
    expect(j.trongTaiKhoan.nguoi[0].khaoSat[0].bangChu).toHaveLength(3);
    expect(j.trongTaiKhoan.nguoi[0].khaoSat[0].bangChu[0].cau).toContain("Bin");
    expect(j.trenMayNay.so.ds).toHaveLength(2);
  });

  it("[SKTK-UI-14] nhắc: mặc định TẮT, không ghi gì; bật thì chỉ nhớ nhịp + ngày; tới hạn mới hiện, không nêu tên/số đo; ở trang sổ không hiện; tắt được", async () => {
    dung({ dongY: DY, nguoi: [BIN] });
    await screen.findByRole("heading", { name: "Chi tiết: Bin" });
    const o = screen.getByRole("combobox", { name: /Nhắc cập nhật sổ/ }) as HTMLSelectElement;
    expect(o.value).toBe("");
    expect(window.localStorage.getItem(KHOA_NHAC)).toBeNull();
    fireEvent.change(o, { target: { value: "3" } });
    expect(JSON.parse(window.localStorage.getItem(KHOA_NHAC)!)).toEqual({ thang: 3, moc: "2026-11-02", hoanToi: null });
    expect(goi).toEqual([]);
    cleanup();

    const { container: chua } = render(<NhacSucKhoe />);
    expect(chua.textContent).toBe("");
    cleanup();
    datHomNay("2027-02-02");
    render(<NhacSucKhoe />);
    expect((await screen.findByRole("region", { name: "Nhắc cập nhật sổ sức khỏe" })).textContent).not.toMatch(/Bin|cm|kg/);
    cleanup();
    D.duong = "/portal/suc-khoe";
    const { container: trangSo } = render(<NhacSucKhoe />);
    expect(trangSo.textContent).toBe("");
    cleanup();
    D.duong = "/portal";
    render(<NhacSucKhoe />);
    fireEvent.click(await screen.findByRole("button", { name: "Để tuần sau" }));
    expect(docNhac(window.localStorage.getItem(KHOA_NHAC))?.hoanToi).toBe("2027-02-09");
    cleanup();
    datHomNay("2027-02-09");
    render(<NhacSucKhoe />);
    fireEvent.click(await screen.findByRole("button", { name: "Tắt nhắc" }));
    expect(window.localStorage.getItem(KHOA_NHAC)).toBeNull();
    expect(goi).toEqual([]);
  });

  it("[SKTK-UI-14b] cộng tháng kẹp cuối tháng; chưa bật / chưa có mốc / giá trị lạ ⇒ không nhắc", () => {
    expect(congThang("2026-01-31", 1)).toBe("2026-02-28");
    expect(congThang("2026-11-02", 3)).toBe("2027-02-02");
    expect(denHan(null, "2030-01-01")).toBe(false);
    expect(denHan({ thang: 1, moc: null, hoanToi: null }, "2030-01-01")).toBe(false);
    expect(docNhac('{"thang":2,"moc":"2026-01-01"}')).toBeNull();
    expect(docNhac("hỏng")).toBeNull();
  });

  it("[SKTK-UI-15] mọi nút / ô chọn viết tay của phần mới có vùng chạm ≥ 44px (min-h-11)", async () => {
    napMay();
    dung({ dongY: DY, nguoi: [BIN, ME] });
    await screen.findByRole("heading", { name: "Bin qua các lần" });
    const vung = [...document.querySelectorAll("section[aria-labelledby='theo-doi-sk'],section[aria-labelledby='noi-luu-sk']")];
    expect(vung).toHaveLength(2);
    const cham = vung.flatMap((v) => [...v.querySelectorAll("button,select,summary")]);
    expect(cham.length).toBeGreaterThan(12);
    expect(cham.filter((x) => !x.className.includes("min-h-11")).map((x) => x.textContent)).toEqual([]);
    expect(readFileSync("components/portal/suc-khoe/bieu-do.tsx", "utf8")).not.toMatch(/recharts|d3|chart\.js/i);
  });

  it("[SKTK-UI-16] văn bản đã đổi phiên bản ⇒ báo cần đồng ý lại, ô vẫn KHÔNG tích sẵn; vẫn rút được", async () => {
    dung({ dongY: { ...DY, phienBan: "cu" }, nguoi: [BIN] });
    await screen.findByRole("heading", { name: "Chi tiết: Bin" });
    expect(screen.getByText(/Văn bản đồng ý đã thay đổi/)).toBeTruthy();
    expect(nut("Thôi lưu trong tài khoản")).toBeTruthy();
    bam("Đọc văn bản mới");
    expect((screen.getByRole("checkbox", { name: VAN_BAN_DONG_Y.xacNhan }) as HTMLInputElement).checked).toBe(false);
  });
});

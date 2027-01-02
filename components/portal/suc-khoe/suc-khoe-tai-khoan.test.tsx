// @vitest-environment jsdom
/**
 * [SKTK-UI-*] Sổ sức khỏe trong TÀI KHOẢN ở cổng phụ huynh. Dựng thật màn + localStorage; máy chủ là bản giả nhớ sổ và GHI LẠI từng yêu cầu.
 *   01 mặc định chỉ trên máy: ô đồng ý không tích, không gọi mạng · 02 chưa tích thì không gửi · 03 bật không đưa sổ lên (mặc định)
 *   04 đưa lên: đúng dữ liệu tối thiểu, sổ trên máy còn nguyên · 05 hỏng mạng · 06 thêm người/số đo qua tài khoản · 07 gửi lại cùng mã
 *   08 máy mới chưa có bổ sung ⇒ không phân loại · 09 thôi lưu có xác nhận · 10 chữ nơi lưu nói đúng · 11 lưu báo cáo bằng nút bấm · 12 biểu đồ, bảng, so sánh
 *   13 bản sao · 14 nhắc mặc định tắt · 15 nút ≥ 44px · 16 văn bản đổi phiên bản
 */
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const D = vi.hoisted(() => ({ duong: "/portal" }));
vi.mock("next/navigation", () => ({ usePathname: () => D.duong }));

import { datHomNay } from "@/lib/suc-khoe/dong-co-goc";
import { PHIEN_BAN_CAU_BAO_CAO } from "@/lib/suc-khoe/bao-cao/cau-hoi";
import { PHIEN_BAN_QUY_TAC } from "@/lib/suc-khoe/bao-cao/tao-bao-cao";
import type { NguoiCong } from "@/lib/suc-khoe/so-cong";
import { PHIEN_BAN_DONG_Y, VAN_BAN_DONG_Y, yeuCauSoSchema, type SoTaiKhoan, type LanBaoCaoTk, type ThanhVien } from "@/lib/suc-khoe/so-may-chu";
import { docSoCong, ghiSoCong, KHOA_LUU_CONG } from "./luu-tru";
import { congThang, denHan, docNhac, KHOA_NHAC } from "./nhac-lich";
import { NhacSucKhoe } from "./nhac-tren-man";
import { chuanBiNhap, KHOA_BO_SUNG } from "./so-tren-may";
import { SucKhoeCongChuaKiemDuoc, SucKhoeCongV2 } from "./suc-khoe-cong-v2";
import { KHOA_BAO_CAO } from "./tra-loi-tren-may";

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
  if (d.viec === "them-nguoi" && !so.nguoi.some((n) => n.khoa === d.khoa)) so = { ...so, nguoi: [...so.nguoi, { id: so.nguoi.length ? `sv-moi-${so.nguoi.length}` : "sv-moi", khoa: d.khoa, ten: d.ten, thangSinh: d.thangSinh, lanDo: [{ id: "sd-moi", ngay: d.lanDo.ngay, cao: d.lanDo.cao, nang: d.lanDo.nang, bmi: 0 }], khaoSat: [], baoCao: [] }] };
  if (d.viec === "them-bao-cao") {
    const { khoa, quyTac, phienBanCau: _p, tl, ...con } = d.baoCao;
    so = { ...so, nguoi: so.nguoi.map((n) => (n.id === d.nguoiId && !n.baoCao.some((b) => b.id === khoa) ? { ...n, baoCao: [{ id: khoa, quyTac, docDuoc: true, tl, ...con }, ...n.baoCao] } : n)) };
  }
  if (d.viec === "xoa-bao-cao") so = { ...so, nguoi: so.nguoi.map((n) => ({ ...n, baoCao: n.baoCao.filter((b) => b.id !== d.id) })) };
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
const khu = (ten: "Báo cáo" | "Số đo" | "Thay đổi" | "Hồ sơ và lưu trữ") => fireEvent.click(within(screen.getByRole("navigation", { name: "Mục sức khỏe" })).getByRole("button", { name: ten }));
const mayConNguyen = () => docSoCong(window.localStorage.getItem(KHOA_LUU_CONG))?.ds;

describe("[SKTK-UI] mặc định và bật lưu", () => {
  it("[SKTK-UI-01] mở trang: sổ chỉ trên máy, KHÔNG gọi mạng; mở văn bản: đủ nguyên văn, ô đồng ý KHÔNG tích, mặc định KHÔNG đưa sổ lên", async () => {
    napMay();
    dung();
    await screen.findByRole("heading", { name: "Sức khỏe của Bin" });
    khu("Hồ sơ và lưu trữ");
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
    await screen.findByRole("heading", { name: "Sức khỏe của Bin" });
    khu("Hồ sơ và lưu trữ");
    bam("Xem cách lưu trong tài khoản");
    fireEvent.click(screen.getByRole("checkbox", { name: VAN_BAN_DONG_Y.xacNhan }));
    bam("Đồng ý và lưu trong tài khoản");
    await screen.findByText("Trong tài khoản của ba mẹ");
    expect(goi).toEqual([{ viec: "bat", dongY: true, phienBan: PHIEN_BAN_DONG_Y, nhap: null }]);
    expect(screen.queryByRole("heading", { name: /^Sức khỏe của/ })).toBeNull();
    expect(mayConNguyen()).toEqual(MAY);
  });

  it("[SKTK-UI-04] chọn đưa lên ⇒ chỉ tên gọi, tháng sinh, cao/nặng, câu trả lời; giới tính, thai kỳ, bệnh nền, vòng eo, vai, ngày sinh đủ Ở LẠI máy", async () => {
    napMay();
    dung();
    await screen.findByRole("heading", { name: "Sức khỏe của Bin" });
    khu("Hồ sơ và lưu trữ");
    bam("Xem cách lưu trong tài khoản");
    fireEvent.click(screen.getByRole("checkbox", { name: VAN_BAN_DONG_Y.xacNhan }));
    fireEvent.click(screen.getByRole("radio", { name: /^Đưa sổ trên máy/ }));
    fireEvent.change(screen.getByRole("textbox", { name: /Tên gọi của Bin/ }), { target: { value: "Cu Bin" } });
    bam("Đồng ý và lưu trong tài khoản");
    await screen.findByRole("heading", { name: "Sức khỏe của Cu Bin" });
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
    await screen.findByRole("heading", { name: "Sức khỏe của Bin" });
    khu("Hồ sơ và lưu trữ");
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
    bam(/Bắt đầu với con/);
    expect(() => truong(/Vòng eo/)).toThrow();
    expect(() => truong(/^Ngày sinh/)).toThrow();
    dien(/^Tên gọi/, "Bố");
    dien(/^Tháng sinh/, "03");
    dien(/^Năm sinh/, "1985");
    dien(/^Giới tính/, "nam");
    dien(/Cân nặng/, "72");
    dien(/Chiều cao/, "172");
    bam(/^Lưu số đo$/);
    await screen.findByRole("heading", { name: "Sức khỏe của Bố" });
    expect(goi).toEqual([{ viec: "them-nguoi", khoa: expect.any(String), ten: "Bố", thangSinh: "1985-03", lanDo: { khoa: "dau", ngay: "2026-11-08", cao: 172, nang: 72 } }]);
    // Sổ hiện trước, bổ sung ghi ở lượt vẽ kế tiếp ⇒ chờ phép ghi.
    await waitFor(() => expect(JSON.parse(window.localStorage.getItem(KHOA_BO_SUNG)!).boSung["sv-moi"]).toMatchObject({ gt: "nam" }));
    khu("Số đo");
    expect(screen.getAllByText("Thừa cân (châu Á)").length).toBeGreaterThan(0);
    // Sổ trên máy KHÔNG nhận bản chép.
    expect(mayConNguyen() ?? []).toEqual([]);
  });

  it("[SKTK-UI-06c] bỏ trống tên: bé đầu là «Bé»; thêm bé thứ hai thì tài khoản có «Bé 1», «Bé 2», mỗi bé một lần thêm", async () => {
    dung({ dongY: DY, nguoi: [] });
    const them = async (nam: string, tieuDe: string) => {
      dien(/^Tháng sinh/, "03");
      dien(/^Năm sinh/, nam);
      dien(/Cân nặng/, "24");
      dien(/Chiều cao/, "122");
      bam(/^Lưu số đo$/);
      await screen.findByRole("heading", { name: `Sức khỏe của ${tieuDe}` });
    };
    bam(/Bắt đầu với con/);
    await them("2018", "Bé");
    bam(/Thêm người/);
    await them("2019", "Bé 2");
    await waitFor(() => expect(so.nguoi.map((n) => n.ten)).toEqual(["Bé 1", "Bé 2"]));
    expect(goi.map((g) => g.viec).sort()).toEqual(["sua-nguoi", "them-nguoi", "them-nguoi"]);
    expect(goi.find((g) => g.viec === "sua-nguoi")).toMatchObject({ id: "sv-moi", ten: "Bé 1", thangSinh: "2018-03" });
  });

  it("[SKTK-UI-06b] bé sinh trong tháng này: thêm được, vẫn là trẻ em, không phân loại BMI", async () => {
    dung({ dongY: DY, nguoi: [] });
    bam(/Bắt đầu với con/);
    dien(/^Tên gọi/, "Bi");
    dien(/^Tháng sinh/, "11");
    dien(/^Năm sinh/, "2026");
    dien(/Cân nặng/, "3.5");
    dien(/Chiều cao/, "51");
    bam(/^Lưu số đo$/);
    await screen.findByRole("heading", { name: "Sức khỏe của Bi" });
    expect(goi[0]).toMatchObject({ thangSinh: "2026-11" });
    expect(document.body.textContent).not.toMatch(/\(châu Á\)|Năng lượng ước tính/);
    expect(screen.queryByRole("heading", { name: /^Bổ sung cho/ })).toBeNull();
  });

  it("[SKTK-UI-07] phản hồi mất SAU khi máy chủ đã lưu: form còn nguyên, bấm lại dùng CÙNG mã ⇒ một người", async () => {
    dung({ dongY: DY, nguoi: [] });
    bam(/Bắt đầu với con/);
    dien(/^Tên gọi/, "Na");
    dien(/^Tháng sinh/, "03");
    dien(/^Năm sinh/, "2018");
    dien(/Cân nặng/, "24");
    dien(/Chiều cao/, "125");
    mang = "mat-sau-khi-luu";
    bam(/^Lưu số đo$/);
    expect((await screen.findByRole("alert")).textContent).toMatch(/Chưa kết nối được/);
    expect(truong(/Cân nặng/).value).toBe("24");
    mang = "tot";
    bam(/^Lưu số đo$/);
    await screen.findByRole("heading", { name: "Sức khỏe của Na" });
    expect(goi[1]!.khoa).toBe(goi[0]!.khoa);
    expect(so.nguoi).toHaveLength(1);
  });

  it("[SKTK-UI-08] máy mới chưa có bổ sung của người lớn ⇒ KHÔNG phân loại, không năng lượng; bổ sung (thai kỳ) ⇒ vẫn không phân loại; không gọi mạng", async () => {
    dung({ dongY: DY, nguoi: [ME] });
    await screen.findByRole("heading", { name: "Sức khỏe của Mẹ" });
    const khongPhanLoai = () => {
      expect(screen.queryByText(/\(châu Á\)/)).toBeNull();
      expect(screen.queryByText("Năng lượng ước tính")).toBeNull();
    };
    khu("Số đo");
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
    await screen.findByRole("heading", { name: "Sức khỏe của Bin" });
    khu("Hồ sơ và lưu trữ");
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
    await screen.findByRole("heading", { name: "Sức khỏe của Bin" });
    khu("Số đo");
    bam("Thêm số đo");
    const chuSo = document.body.textContent!;
    khu("Hồ sơ và lưu trữ");
    const chu = chuSo + document.body.textContent!;
    expect(chu).not.toMatch(/Số đo (và câu trả lời )?(chỉ )?nằm trên máy|Sata Robo không nhận|được lưu trên máy|tối đa 3 bản|giữ 3 bản/);
    expect(chu).toMatch(/Trong tài khoản của ba mẹ/);
    expect(chu).toContain("mỗi người 60 lần đo");
    expect(chu).toContain("Bảng số đo (3 lần)");
  });

  const TL = { thich: ["nhac"], diUng: ["khong"], ngu: ["9"] };
  const napTl = (o: Record<string, object>) => window.localStorage.setItem(KHOA_BAO_CAO, JSON.stringify(o));
  const noi = () => within(screen.getByTestId("noi-luu-bao-cao"));

  it("[SKTK-UI-11] báo cáo chỉ lên tài khoản khi BẤM lưu; hỏng mạng ⇒ vẫn trên máy, bấm lại CÙNG mã; gỡ được", async () => {
    napTl({ "m-bin": { tl: TL, gt: "nam", ngay: "2026-11-08" } });
    dung({ dongY: DY, nguoi: [BIN] });
    await screen.findByTestId("bao-cao-ca-nhan");
    expect(noi().getByText(/Chỉ trên máy này/)).toBeTruthy();
    expect(goi).toEqual([]);
    mang = "mat";
    bam("Lưu báo cáo vào tài khoản");
    expect(await screen.findByText(/Chưa kết nối được/)).toBeTruthy();
    expect(noi().getByText(/Chỉ trên máy này/)).toBeTruthy();
    mang = "tot";
    bam("Lưu báo cáo vào tài khoản");
    await waitFor(() => expect(noi().getByText(/Trong tài khoản, từ ngày 08\/11\/2026/)).toBeTruthy());
    expect(goi[1]).toEqual(goi[0]);
    // Câu màn hình (mh) lấy sẵn từ khảo sát cũ; nhãn lựa chọn trùng y hệt.
    expect(goi[1]).toEqual({
      viec: "them-bao-cao",
      nguoiId: "m-bin",
      baoCao: { khoa: expect.any(String), ngay: "2026-11-08", quyTac: PHIEN_BAN_QUY_TAC, phienBanCau: PHIEN_BAN_CAU_BAO_CAO, tl: { ...TL, mh: ["1-2"] }, gt: "nam", canHoiBacSi: null, doId: "d3" },
    });
    bam("Gỡ khỏi tài khoản");
    await waitFor(() => expect(noi().getByText(/Chỉ trên máy này/)).toBeTruthy());
    expect(goi.at(-1)).toMatchObject({ viec: "xoa-bao-cao" });
    expect(so.nguoi[0]!.baoCao).toEqual([]);
  });

  const BC: LanBaoCaoTk = { id: "bc1", ngay: "2026-09-01", quyTac: PHIEN_BAN_QUY_TAC, docDuoc: true, tl: { thich: ["nhac"], diUng: ["trung"], mh: ["tren3"] }, gt: "nam", canHoiBacSi: false, doId: "d2" };
  it("[SKTK-UI-11b] máy mới: báo cáo dựng từ tài khoản, không hỏi lại, không chép xuống máy; sửa thì thành bản trên máy tới khi bấm lưu", async () => {
    dung({ dongY: DY, nguoi: [{ ...BIN, khaoSat: [], lanDo: BIN.lanDo.slice(1), baoCao: [BC] }] });
    expect((await screen.findByTestId("bao-cao-ca-nhan")).textContent).toContain("Còn 13 câu chưa trả lời");
    expect(noi().getByText(/Trong tài khoản, từ ngày 01\/09\/2026/)).toBeTruthy();
    expect(window.localStorage.getItem(KHOA_BAO_CAO)).toBeNull();
    bam("Cập nhật báo cáo");
    bam("Dị ứng, món không ăn");
    bam(/Trả lời mục đã chọn/);
    fireEvent.click(within(document.getElementById("bc-diUng")!).getByRole("button", { name: "Trứng" }));
    bam(/Xem báo cáo/);
    expect(noi().getByText(/Chỉ trên máy này/)).toBeTruthy();
    expect(noi().getByRole("button", { name: "Lưu báo cáo vào tài khoản" })).toBeTruthy();
    // Câu không chọn giữ nguyên.
    await waitFor(() => expect(JSON.parse(window.localStorage.getItem(KHOA_BAO_CAO)!)["m-bin"].tl).toEqual({ thich: ["nhac"], mh: ["tren3"] }));
    expect(goi).toEqual([]);
  });

  it("[SKTK-UI-11c] chưa bật lưu, hoặc mới đồng ý bản cũ ⇒ không gửi gì, nút dẫn tới đúng văn bản đồng ý (ô không tích)", async () => {
    for (const cu of [false, true]) {
      napMay();
      napTl({ "n-bin": { tl: TL, ngay: "2026-11-08" }, "m-bin": { tl: TL, ngay: "2026-11-08" } });
      dung(cu ? { dongY: { ...DY, phienBan: "cu" }, nguoi: [BIN] } : { dongY: null, nguoi: [] });
      await screen.findByTestId("bao-cao-ca-nhan");
      fireEvent.click(noi().getByRole("button", { name: cu ? "Đọc văn bản mới" : "Lưu báo cáo vào tài khoản" }));
      expect((screen.getByRole("checkbox", { name: VAN_BAN_DONG_Y.xacNhan }) as HTMLInputElement).checked).toBe(false);
      expect(goi).toEqual([]);
      cleanup();
      window.localStorage.clear();
    }
  });

  it("[SKTK-UI-11e] đưa sổ trên máy lên ⇒ câu trả lời báo cáo dùng tiếp trên máy này, không hỏi lại và KHÔNG tự gửi lên", async () => {
    napMay([MAY[0]!]);
    napTl({ "n-bin": { tl: TL, ngay: "2026-11-01" } });
    dung();
    await screen.findByTestId("bao-cao-ca-nhan");
    bam("Lưu báo cáo vào tài khoản");
    fireEvent.click(screen.getByRole("checkbox", { name: VAN_BAN_DONG_Y.xacNhan }));
    fireEvent.click(screen.getByRole("radio", { name: /^Đưa sổ trên máy/ }));
    bam("Đồng ý và lưu trong tài khoản");
    await screen.findByText("Trong tài khoản của ba mẹ");
    expect(goi.map((g) => g.viec)).toEqual(["bat"]);
    expect(JSON.stringify(goi)).not.toMatch(/nhac|diUng/);
    khu("Báo cáo");
    expect(screen.getByTestId("bao-cao-ca-nhan").textContent).toContain("Còn 13 câu chưa trả lời");
    expect(noi().getByText(/Chỉ trên máy này/)).toBeTruthy();
    await waitFor(() => expect(JSON.parse(window.localStorage.getItem(KHOA_BAO_CAO)!)["sv-0"].tl).toEqual(TL));
  });

  it("[SKTK-UI-11f] báo cáo làm từ hôm trước, hôm nay mới lưu ⇒ gửi đúng ngày đã làm; «Thay đổi» không so báo cáo với chính nó", async () => {
    const lan = { ngay: "2026-11-05", v: PHIEN_BAN_QUY_TAC, tl: { ...TL, mh: ["1-2"] }, gt: "nam", do: { ngay: "2026-11-02", cao: 140, nang: 34 } };
    napTl({ "m-bin": { tl: lan.tl, gt: "nam", ngay: "2026-11-05", lan: [lan] } });
    dung({ dongY: DY, nguoi: [BIN] });
    await screen.findByTestId("bao-cao-ca-nhan");
    bam("Lưu báo cáo vào tài khoản");
    await waitFor(() => expect(noi().getByText(/Trong tài khoản, từ ngày 05\/11\/2026/)).toBeTruthy());
    expect(goi[0]).toMatchObject({ viec: "them-bao-cao", baoCao: { ngay: "2026-11-05" } });
    khu("Thay đổi");
    expect(screen.queryByRole("heading", { name: /^So với báo cáo ngày/ })).toBeNull();
  });

  it("[SKTK-UI-11g] chưa đọc được sổ trong tài khoản ⇒ câu trả lời của người ở tài khoản vẫn còn nguyên trên máy", async () => {
    napMay([MAY[0]!]);
    napTl({ "n-bin": { tl: TL, ngay: "2026-11-08" }, "m-bin": { tl: TL, ngay: "2026-11-08" } });
    render(<SucKhoeCongChuaKiemDuoc />);
    await screen.findByTestId("bao-cao-ca-nhan");
    await waitFor(() => expect(Object.keys(JSON.parse(window.localStorage.getItem(KHOA_BAO_CAO)!)).sort()).toEqual(["m-bin", "n-bin"]));
  });

  it("[SKTK-UI-11d] «Thay đổi»: báo cáo trong tài khoản đặt cạnh bản hiện tại, có gợi ý đổi theo; xoá từng báo cáo qua xác nhận", async () => {
    napTl({ "m-bin": { tl: { ...TL, mh: ["duoi1"] }, gt: "nam", ngay: "2026-11-08" } });
    dung({ dongY: DY, nguoi: [{ ...BIN, baoCao: [BC] }] });
    await screen.findByTestId("bao-cao-ca-nhan");
    khu("Thay đổi");
    const b = within(screen.getByTestId("bao-cao-truoc"));
    expect(b.getByRole("heading", { name: "So với báo cáo ngày 01/09/2026" })).toBeTruthy();
    expect(b.getByRole("columnheader", { name: "Gợi ý đổi theo", hidden: true })).toBeTruthy();
    const diUng = b.getAllByRole("row").find((x) => /^Dị ứng/.test(x.textContent ?? ""))!;
    expect(diUng.textContent).toMatch(/Trứng.*Đã lọc lại món/);
    bam("Xoá báo cáo ngày 01/09/2026");
    expect(goi).toEqual([]);
    bam("Xoá hẳn");
    await waitFor(() => expect(goi).toEqual([{ viec: "xoa-bao-cao", id: "bc1" }]));
  });
});

describe("[SKTK-UI] tạm dừng lưu mới, sửa thành viên", () => {
  it("[SKTK-UI-17] cờ tắt mà còn sổ: nói rõ tạm dừng, không lối ghi nào mở được; tải, xoá, rút vẫn có; rút xong về màn cũ", async () => {
    render(<SucKhoeCongV2 soBanDau={(so = { dongY: DY, nguoi: [BIN] })} tamDung />);
    await screen.findByRole("heading", { name: "Sức khỏe của Bin" });
    expect(screen.getByText("Đang tạm dừng lưu mới trong tài khoản.")).toBeTruthy();
    bam("Thêm người");
    expect(document.querySelector("#form-sk")).toBeNull();
    expect(screen.getByText(/đang tạm dừng lưu mới trong tài khoản nên chưa thêm được/)).toBeTruthy();
    khu("Số đo");
    expect(screen.queryByRole("button", { name: "Thêm số đo" })).toBeNull();
    khu("Hồ sơ và lưu trữ");
    for (const x of [/Lưu báo cáo/, /Sửa tên/, /Đưa sổ/, /Đọc văn bản/, /Xem cách lưu/]) expect(screen.queryByRole("button", { name: x }), String(x)).toBeNull();
    expect(screen.queryByRole("combobox", { name: /Nhắc cập nhật/ })).toBeNull();
    expect(goi).toEqual([]);
    for (const x of ["Tải bản sao", "Xoá hết sổ trong tài khoản", "Thôi lưu trong tài khoản", "Xoá người này"]) expect(nut(x)).toBeTruthy();
    bam("Thôi lưu trong tài khoản");
    bam("Thôi lưu và xoá");
    await screen.findByText(/Đã thôi lưu và xoá sổ trong tài khoản/);
    expect(goi).toEqual([{ viec: "rut" }]);
    // Về màn chỉ có sổ trên máy: khối «Nơi lưu sổ» còn đó nhưng phải nói đúng là chỉ trên máy này.
    expect(await screen.findByText("Chỉ trên máy này.")).toBeTruthy();
    expect(screen.queryByText("Trong tài khoản của ba mẹ")).toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: /Bắt đầu với con/ }));
    expect(document.querySelector("#form-sk")).not.toBeNull(); // sổ trên máy dùng lại bình thường
  });

  it("[SKTK-UI-18] cờ bị tắt lúc trang đang mở (404 rỗng) ⇒ câu báo đúng, không đổ cho mạng", async () => {
    dung({ dongY: DY, nguoi: [BIN] });
    await screen.findByRole("heading", { name: "Sức khỏe của Bin" });
    mayChu.mockImplementationOnce(async () => new Response(null, { status: 404 }));
    khu("Hồ sơ và lưu trữ");
    bam("Tải bản sao");
    expect(await screen.findByText(/việc lưu mới đang tạm dừng hoặc phiên đăng nhập đã hết/)).toBeTruthy();
  });

  it("[SKTK-UI-19] sửa tên + tháng sinh: bị từ chối thì nói rõ lý do và giữ ô nhập; được thì màn đổi, lịch sử còn", async () => {
    dung({ dongY: DY, nguoi: [BIN] });
    await screen.findByRole("heading", { name: "Sức khỏe của Bin" });
    khu("Hồ sơ và lưu trữ");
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
    await screen.findByRole("heading", { name: "Sức khỏe của Cu Bin" });
    expect(goi.at(-1)).toEqual({ viec: "sua-nguoi", id: "m-bin", ten: "Cu Bin", thangSinh: "2015-06" });
    khu("Số đo");
    expect(screen.getByText("Bảng số đo (3 lần)")).toBeTruthy();
  });
});

describe("[SKTK-UI] theo dõi, bản sao, nhắc", () => {
  it("[SKTK-UI-12] biểu đồ cao, cân + bảng số ở «Số đo»; ba biểu đồ thói quen và so sánh của khảo sát cũ còn ở «Thay đổi»; xoá một lần đo qua xác nhận", async () => {
    dung({ dongY: DY, nguoi: [BIN] });
    await screen.findByRole("heading", { name: "Sức khỏe của Bin" });
    const cacHinh = () => screen.getAllByRole("img", { hidden: true }).map((x) => x.getAttribute("aria-label") ?? "").filter((x) => /lần, từ/.test(x));
    const ten = (ds: string[]) => ds.map((x) => x.split(/[ ,(]{1,2}(?=cm|kg|2 lần)/)[0]);
    khu("Thay đổi");
    expect(ten(cacHinh())).toEqual(["Giấc ngủ", "Vận động", "Màn hình"]);
    const ss = within(screen.getByRole("heading", { name: "So sánh hai lần khảo sát", hidden: true }).parentElement!);
    expect(ss.getAllByRole("listitem", { hidden: true })).toHaveLength(2); // câu 2 và 4 đổi, câu 3 giữ nguyên
    expect(ss.getByText("1 câu còn lại không đổi.")).toBeTruthy();
    khu("Số đo");
    const hinh = cacHinh();
    expect(ten(hinh)).toEqual(["Chiều cao", "Cân nặng"]);
    expect(hinh[0]).toMatch(/3 lần, từ 136 cm .* đến 140 cm/);
    const bang = within(screen.getByRole("table", { hidden: true }));
    expect(bang.getAllByRole("row", { hidden: true })).toHaveLength(4);
    expect(bang.getAllByText("+2")).toHaveLength(2);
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
    await screen.findByRole("heading", { name: "Sức khỏe của Bin" });
    khu("Hồ sơ và lưu trữ");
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
    await screen.findByRole("heading", { name: "Sức khỏe của Bin" });
    khu("Hồ sơ và lưu trữ");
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
    await screen.findByRole("heading", { name: "Sức khỏe của Bin" });
    for (const k of ["Báo cáo", "Số đo", "Thay đổi", "Hồ sơ và lưu trữ"] as const) {
      khu(k);
      const cham = [...document.querySelectorAll("#dau-sk button,#dau-sk select,#dau-sk summary")].filter((x) => !x.closest("[data-testid='bao-cao-suc-khoe']")); // báo cáo tự đặt cỡ nút trong bao-cao.css
      expect(cham.length, k).toBeGreaterThan(6);
      expect(cham.filter((x) => !/\bmin-h-1[124]\b/.test(x.className)).map((x) => x.textContent), k).toEqual([]);
    }
    expect(readFileSync("components/portal/suc-khoe/bieu-do.tsx", "utf8")).not.toMatch(/recharts|d3|chart\.js/i);
  });

  it("[SKTK-UI-16] văn bản đã đổi phiên bản ⇒ báo cần đồng ý lại, ô vẫn KHÔNG tích sẵn; vẫn rút được", async () => {
    dung({ dongY: { ...DY, phienBan: "cu" }, nguoi: [BIN] });
    await screen.findByRole("heading", { name: "Sức khỏe của Bin" });
    khu("Hồ sơ và lưu trữ");
    expect(screen.getByText(/Văn bản đồng ý đã thay đổi/)).toBeTruthy();
    expect(nut("Thôi lưu trong tài khoản")).toBeTruthy();
    bam("Đọc văn bản mới");
    expect((screen.getByRole("checkbox", { name: VAN_BAN_DONG_Y.xacNhan }) as HTMLInputElement).checked).toBe(false);
  });
});

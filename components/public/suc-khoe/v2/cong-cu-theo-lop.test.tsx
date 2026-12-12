// @vitest-environment jsdom
/**
 * [CC-LOP] Đợt 2 — 4 công cụ nhỏ (giấc ngủ, màn hình, vận động, dinh dưỡng) dùng LỚP chung của «bé đang chọn» khi chưa nhập tuổi, theo ĐÚNG nguyên tắc chặt của Sổ
 * (dùng lại `lib/suc-khoe/khoang-tuoi` + `dong-co-theo-khoang`): khoảng chắc ⇒ dùng + nhãn «ước tính theo lớp»; vắt biên ⇒ không ngưỡng/khuyến nghị theo tuổi;
 * tuổi nhập tay luôn THẮNG lớp. BMI và chiều cao so bảng WHO theo tháng/năm sinh nên KHÔNG dùng lớp.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { docBe, ghiBe } from "@/lib/goc-gia-dinh/be-dang-chon";
import { cauHoiCongCu, ketQuaCongCu, type MaCongCu, type TraLoi } from "@/lib/suc-khoe/cong-cu/adapter";
import { datHomNay } from "@/lib/suc-khoe/dong-co-goc";
import { CAU_CHUA_CHAC } from "@/lib/suc-khoe/khoang-tuoi";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import { CongCuView } from "./cong-cu-view";
import { HinhThoiQuen } from "./hinh-ket-qua";
import { BAI_TRONG, docSo, type BaiLam } from "./luu-cong-cu";
import { docTuoi } from "./tuoi";

vi.mock("@/components/public/goc-gia-dinh/khoi-nhan-qua", () => ({ KhoiNhanQua: () => <div /> }));
const propKhoiQuyenLoi = vi.hoisted(() => ({ ds: [] as { phan: string; ketQua?: unknown }[] }));
vi.mock("./khoi-quyen-loi", () => ({
  KhoiQuyenLoi: (p: { phan: string; ketQua?: unknown }) => {
    propKhoiQuyenLoi.ds.push({ phan: p.phan, ketQua: p.ketQua });
    return <div />;
  },
}));

const HOM_NAY = "2026-12-03";
const BO: BoQua = { nguon: "suc-khoe", ten: "b", moTa: "m", phienBan: "1", mon: [] };
const dat = (s: string | null) => (datHomNay as (x: string | null) => void)(s);

beforeAll(() => dat(HOM_NAY));
afterAll(() => dat(null));
beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const bai = (o: Partial<BaiLam>): BaiLam => ({ ...BAI_TRONG, ...o });
const ngDe = (ma: MaCongCu, b: BaiLam) => {
  const t = docTuoi(ma, b, false, HOM_NAY);
  if (!t.ok) throw new Error("tuổi không hợp lệ");
  return t;
};
/** Trả lời mọi câu đang hiện (đáp án đầu), cờ đỏ = «Không»; `chon` ghi đè một số câu. */
function traLoiDay(ma: MaCongCu, b: BaiLam, chon: Record<string, number> = {}): TraLoi {
  const t = ngDe(ma, b);
  const tl: TraLoi = {};
  for (let vong = 0; vong < 8; vong++) {
    for (const c of cauHoiCongCu(ma, t.ng, tl).flatMap((n) => n.cau)) {
      if (tl[c.id] !== undefined) continue;
      if (c.t === "so") tl[c.id] = c.min ?? 1;
      else tl[c.id] = c.o![0]![1];
      if (c.id.startsWith("do")) tl[c.id] = 0;
      if (chon[c.id] !== undefined) tl[c.id] = chon[c.id]!;
    }
  }
  return tl;
}

describe("[CC-LOP-01] docTuoi: lớp thay tuổi, tuổi nhập tay thắng lớp", () => {
  it("lớp 3: ok, ước tính khoảng 8 tuổi, khoảng CHẮC; có cờ ước tính + khoảng ngày sinh trên «người»", () => {
    const t = ngDe("giac-ngu", bai({ lop: "3" }));
    expect(t.theoLop?.lop).toBe(3);
    expect(t.theoLop?.pt.chac).toBe(true);
    expect(Math.floor(t.thang / 12)).toBe(8);
    expect(t.ng).toMatchObject({ nsUocTinh: true, nsTu: "2018-01-01", nsDen: "2018-12-31" });
  });
  it("lớp 8 và lớp 1: khoảng MƠ HỒ", () => {
    expect(ngDe("giac-ngu", bai({ lop: "8" })).theoLop?.pt.chac).toBe(false);
    expect(ngDe("van-dong", bai({ lop: "1" })).theoLop?.pt.chac).toBe(false);
  });
  it("tuổi nhập tay THẮNG lớp: tuổi 10 + lớp 3 ⇒ không có theoLop, người không cờ ước tính", () => {
    const t = ngDe("giac-ngu", bai({ lop: "3", tuoi: "10" }));
    expect(t.theoLop).toBeUndefined();
    expect(t.ng.nsUocTinh).toBeUndefined();
  });
  it("«người lớn» (BMI) hoặc chưa chọn lớp ⇒ không dùng lớp", () => {
    expect(docTuoi("bmi", bai({ doiTuong: "lon", lop: "3" }), false, HOM_NAY).ok).toBe(false);
    expect(docTuoi("giac-ngu", bai({}), false, HOM_NAY).ok).toBe(false);
  });
  it("lưu/đọc: lớp hợp lệ sống qua lưu máy, giá trị lạ bị bỏ", () => {
    const tho = JSON.stringify({ v: 1, cc: { "giac-ngu": { lop: "5", tl: {} }, "van-dong": { lop: "99", tl: {} } } });
    const so = docSo(tho);
    expect(so["giac-ngu"]?.lop).toBe("5");
    expect(so["van-dong"]?.lop).toBe("");
  });
});

describe("[CC-LOP-02] kết quả theo nguyên tắc chặt", () => {
  const ngu = (b: BaiLam, chon: Record<string, number> = {}) => {
    const t = ngDe("giac-ngu", b);
    return ketQuaCongCu("giac-ngu", t.ng, traLoiDay("giac-ngu", b, chon));
  };
  it("lớp 3 (chắc): ngưỡng ngủ 9–12 giờ hiện kèm «(ước tính theo lớp)»", () => {
    const kq = ngu(bai({ lop: "3" }), { ngu_gio: 9 });
    expect(kq?.the?.dong.map((d) => d[0]).join(" | ")).toContain("Khuyến nghị cho tuổi này (ước tính theo lớp): 9–12 giờ");
  });
  it("lớp 8 (vắt ngưỡng 156 tháng) + «Khoảng 8 giờ»: KHÔNG thành «đủ ngủ» theo ngưỡng 8–10; thẻ «chưa đủ thông tin» mời nhập tuổi", () => {
    const kq = ngu(bai({ lop: "8" }), { ngu_gio: 8 });
    expect(kq?.the?.muc).toBe("chua");
    const noi = kq!.the!.dong.map((d) => d[0]).join(" | ");
    expect(noi).toContain(CAU_CHUA_CHAC);
    expect(noi).not.toMatch(/Khuyến nghị cho tuổi này|8–10 giờ|9–12 giờ/);
  });
  it("cùng người nhập tuổi CHÍNH XÁC (13 tuổi) ⇒ ngưỡng thật hiện, không nhãn ước tính", () => {
    const kq = ngu(bai({ tuoi: "13" }), { ngu_gio: 8 });
    const noi = kq!.the!.dong.map((d) => d[0]).join(" | ");
    expect(noi).toContain("Khuyến nghị cho tuổi này: ");
    expect(noi).not.toContain("ước tính theo lớp");
  });
  it("lớp 1 (có thể nhóm 0–5): VẪN hỏi câu dấu hiệu nguy hiểm của cả hai nhóm (do_u5a và do_tre1), không bỏ lặng lẽ", () => {
    const t = ngDe("van-dong", bai({ lop: "1" }));
    const ids = cauHoiCongCu("van-dong", t.ng, {}).flatMap((n) => n.cau.map((c) => c.id));
    expect(ids).toEqual(expect.arrayContaining(["do_u5a", "do_u5b", "do_tre1", "do_tre2"]));
  });
  it("lớp 5 (chắc): không gộp câu của nhóm khác", () => {
    const t = ngDe("van-dong", bai({ lop: "5" }));
    const ids = cauHoiCongCu("van-dong", t.ng, {}).flatMap((n) => n.cau.map((c) => c.id));
    expect(ids).not.toContain("do_u5a");
    expect(ids).toContain("do_tre1");
  });
  it("màn hình/vận động ở lớp mơ hồ: thẻ không kết luận theo ngưỡng tuổi", () => {
    for (const ma of ["man-hinh", "van-dong"] as const) {
      const b = bai({ lop: "7" });
      const kq = ketQuaCongCu(ma, ngDe(ma, b).ng, traLoiDay(ma, b));
      expect(kq?.the?.muc, ma).toBe("chua");
    }
  });
});

describe("[CC-LOP-03] giao diện: chọn sẵn từ bé đang chọn, đổi được, chọn thì ghi lại", () => {
  function Khung({ ma, dau }: { ma: MaCongCu; dau?: BaiLam }) {
    const [b, setB] = useState<BaiLam>(dau ?? BAI_TRONG);
    return <CongCuView ma={ma} bai={b} onDoi={setB} onLamLai={() => setB(BAI_TRONG)} coWho={false} homNay={HOM_NAY} boQua={BO} daLuuDuoc />;
  }
  const oLop = () => document.getElementById("cc-lop") as HTMLSelectElement | null;

  it("hồ sơ có lớp 5 ⇒ ô «lớp» chọn sẵn 5 (sau khi vẽ), ghi chú «chỉ là ước tính»", async () => {
    ghiBe({ lop: 5, nguon: "tu-sach" });
    render(<Khung ma="giac-ngu" />);
    await waitFor(() => expect(oLop()!.value).toBe("5"));
    expect(screen.getByTestId("cc-lop-ghi").textContent).toContain("khoảng 10 tuổi — chỉ là ước tính");
  });
  it("hồ sơ chưa có lớp ⇒ ô lớp trống, không ghi chú", async () => {
    render(<Khung ma="giac-ngu" />);
    expect(oLop()!.value).toBe("");
    expect(screen.queryByTestId("cc-lop-ghi")).toBeNull();
  });
  it("đổi sang lớp 9 ⇒ hồ sơ ghi lớp 9 (nguồn Sức khỏe)", async () => {
    ghiBe({ lop: 5, nguon: "disc" });
    render(<Khung ma="van-dong" />);
    await waitFor(() => expect(oLop()!.value).toBe("5"));
    fireEvent.change(oLop()!, { target: { value: "9" } });
    expect(docBe()).toMatchObject({ lop: 9, nguon: "suc-khoe" });
  });
  it("lớp mơ hồ ⇒ ghi chú nói CHƯA đưa ngưỡng/khuyến nghị theo tuổi và mời nhập tuổi chính xác", async () => {
    ghiBe({ lop: 8, nguon: "disc" });
    render(<Khung ma="man-hinh" />);
    await waitFor(() => expect(oLop()!.value).toBe("8"));
    const g = screen.getByTestId("cc-lop-ghi").textContent!;
    expect(g).toContain("CHƯA đưa ngưỡng hay khuyến nghị theo tuổi");
    expect(g).toContain("Nhập tuổi chính xác");
  });
  it("đã nhập tuổi thì ghi chú theo lớp biến mất (tuổi thắng); giữ ô nhập tuổi chính xác", async () => {
    ghiBe({ lop: 5, nguon: "disc" });
    render(<Khung ma="giac-ngu" />);
    await waitFor(() => expect(oLop()!.value).toBe("5"));
    fireEvent.change(screen.getAllByRole("textbox")[0]!, { target: { value: "12" } });
    expect(screen.queryByTestId("cc-lop-ghi")).toBeNull();
  });
  it("BMI không có ô lớp (so bảng WHO theo tháng/năm sinh) và không chọn sẵn", async () => {
    ghiBe({ lop: 5, nguon: "disc" });
    render(<Khung ma="bmi" />);
    expect(oLop()).toBeNull();
  });
  it("không gọi mạng", async () => {
    ghiBe({ lop: 5, nguon: "disc" });
    render(<Khung ma="giac-ngu" />);
    await waitFor(() => expect(oLop()!.value).toBe("5"));
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("[CC-LOP-04] G-1: khoảng mơ hồ KHÔNG vẽ dải/số khuyến nghị theo tuổi ở bất kỳ hình nào", () => {
  /** Chuỗi/vết của khuyến nghị theo tuổi của nhóm TRẺ (ngưỡng ngủ 9–12 giờ) — không được lọt ra HTML kết quả của người chỉ-lớp mơ hồ. */
  const RO = /9–12 giờ|khuyến nghị[^.<]{0,20}giờ cho tuổi này|Khuyến nghị cho tuổi này|sk2-dai/i;
  const hinh = (ma: MaCongCu, b: BaiLam) => {
    const t = ngDe(ma, b);
    const kq = ketQuaCongCu(ma, t.ng, traLoiDay(ma, b, { ngu_gio: 8 }))!;
    return render(<HinhThoiQuen ma={ma} kq={kq} />).container;
  };
  function Khung({ ma, dau }: { ma: MaCongCu; dau: BaiLam }) {
    const [b, setB] = useState<BaiLam>(dau);
    return <CongCuView ma={ma} bai={b} onDoi={setB} onLamLai={() => setB(BAI_TRONG)} coWho={false} homNay={HOM_NAY} boQua={BO} daLuuDuoc moLaiKetQua />;
  }

  it("hình giấc ngủ, lớp 8 + «Khoảng 8 giờ»: không dải, không vạch 9/12, không «khuyến nghị … cho tuổi này»; còn nhãn «chưa đủ chắc chắn»", () => {
    const b = bai({ lop: "8" });
    const html = hinh("giac-ngu", b).innerHTML;
    expect(html).not.toMatch(RO);
    expect(html).not.toContain("sk2-vach");
    expect(html).toContain("Chưa đủ chắc chắn theo lớp");
    expect(html).toContain("Đã chọn:");
  });
  it("lớp 1 (khoảng vắt nhóm 0–5/6–11) cũng vậy", () => {
    expect(hinh("giac-ngu", bai({ lop: "1" })).innerHTML).not.toMatch(RO);
  });
  it("vận động, màn hình, dinh dưỡng ở lớp mơ hồ: không dải/mốc theo tuổi", () => {
    for (const ma of ["van-dong", "man-hinh", "dinh-duong"] as const) {
      const html = hinh(ma, bai({ lop: "8" })).innerHTML;
      expect(html, ma).not.toMatch(RO);
      expect(html, ma).not.toMatch(/60 phút|150–300/);
    }
  });
  it("ĐỐI CHỨNG — lớp 3 (chắc) vẫn vẽ dải 9–12 giờ; tuổi nhập tay 13 ⇒ vẫn vẽ dải theo tuổi thật", () => {
    const chac = hinh("giac-ngu", bai({ lop: "3" })).innerHTML;
    expect(chac).toContain("9–12 giờ cho tuổi này");
    cleanup();
    const thatTuoi = hinh("giac-ngu", bai({ tuoi: "13" })).innerHTML;
    expect(thatTuoi).toMatch(/khuyến nghị \d+–\d+ giờ cho tuổi này/);
    expect(thatTuoi).not.toContain("Chưa đủ chắc chắn theo lớp");
  });
  it("cả màn kết quả (thẻ + hình + khối nhận quà) của lớp 8 + 8 giờ không chứa chuỗi khuyến nghị theo tuổi", () => {
    const b = bai({ lop: "8" });
    b.tl = traLoiDay("giac-ngu", b, { ngu_gio: 8 });
    const { container } = render(<Khung ma="giac-ngu" dau={b} />);
    const html = container.innerHTML;
    expect(html).toContain("Chưa đủ chắc chắn theo lớp");
    expect(html).not.toMatch(RO);
  });
  it("khối nhận hồ sơ/email KHÔNG nhận chi tiết kết quả khi tuổi chỉ ước tính theo lớp (email dựng lại từ «tháng» như tuổi chính xác)", () => {
    const b = bai({ lop: "8" });
    b.tl = traLoiDay("giac-ngu", b, { ngu_gio: 8 });
    propKhoiQuyenLoi.ds.length = 0;
    render(<Khung ma="giac-ngu" dau={b} />);
    const nhan = propKhoiQuyenLoi.ds.filter((x) => x.phan === "nhan");
    expect(nhan.length).toBeGreaterThan(0);
    for (const x of nhan) expect(x.ketQua).toBeUndefined();
  });
  it("ĐỐI CHỨNG — tuổi nhập tay thì khối nhận hồ sơ vẫn nhận kết quả", () => {
    const b = bai({ tuoi: "13" });
    b.tl = traLoiDay("giac-ngu", b, { ngu_gio: 9 });
    propKhoiQuyenLoi.ds.length = 0;
    render(<Khung ma="giac-ngu" dau={b} />);
    expect(propKhoiQuyenLoi.ds.some((x) => x.phan === "nhan" && x.ketQua !== undefined)).toBe(true);
  });
});

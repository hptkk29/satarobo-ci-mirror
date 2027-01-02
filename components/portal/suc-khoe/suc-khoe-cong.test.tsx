// @vitest-environment jsdom
/**
 * [PSK-UI-*] «Sức khỏe cả nhà» ở CỔNG PHỤ HUYNH (dựng THẬT: bốn khu + view-model + localStorage; fetch bị theo dõi).
 *   [PSK-UI-01] sổ trống: lời mời làm báo cáo đầu tiên, không thành viên giả, không khu; mở form có ô thông tin người mới
 *   [PSK-UI-02] thêm người lớn: BMI đúng (72 kg / 1,72 m ⇒ 24,3), phân loại châu Á, thước + năng lượng ước tính; lưu vào máy
 *   [PSK-UI-03] kiểm số đo: thiếu / ngày tương lai / chiều cao vô lý ⇒ báo lỗi bằng lời và KHÔNG ghi
 *   [PSK-UI-04] bản thứ 4 thay bản cũ nhất (giữ tối đa 3) và báo đúng ngày của bản bị thay
 *   [PSK-UI-05] TRẺ EM: KHÔNG phân loại BMI từ một lần đo, không thước; có «Lớn thêm»
 *   [PSK-UI-06] nhóm gợi ý Ăn uống · Vận động · Nghỉ ngơi đổi nội dung; thử thách tick được và nhớ
 *   [PSK-UI-07] MỘT khảo sát: không còn lối mời khảo sát đời cũ; bản đã làm xem được ở «Thay đổi»
 *   [PSK-UI-08] xoá người (xác nhận 2 bước), xoá bản cũ
 *   [PSK-UI-09] RIÊNG TƯ: cả buổi dùng không có yêu cầu mạng nào
 *   [PSK-UI-11] tên để trống tự điền Mẹ / Bố / Bé, nhiều bé thì Bé 1, Bé 2 · [PSK-UI-12] nhắc đo lại · [PSK-UI-13] sửa tên, giới tính · [PSK-UI-14] bản sao có báo cáo
 *   [PSK-UI-10] đọc lại sổ đã lưu sau khi vẽ; sổ hỏng ⇒ trống, không sập
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { datHomNay } from "@/lib/suc-khoe/dong-co-goc";
import { KHUON_KET_QUA } from "@/lib/suc-khoe/khuon-ket-qua";
import { KHAO_SAT_CONG } from "@/lib/suc-khoe/khao-sat-cong";
import { ghiSoCong, KHOA_LUU_CONG, docSoCong } from "./luu-tru";
import { KHOA_NHAC } from "./nhac-lich";
import { SucKhoeCong } from "./suc-khoe-cong";
import { KHOA_BAO_CAO } from "./tra-loi-tren-may";
import { tenTuDong } from "./vm";
import type { NguoiCong } from "@/lib/suc-khoe/so-cong";

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  datHomNay("2026-11-08"); // luật 19: không đọc đồng hồ thật
  window.localStorage.clear();
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  window.scrollTo = vi.fn() as never;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const BO: NguoiCong = {
  id: "n-bo", ten: "Bố", vt: "Bố", ns: "1985-03-12", gt: "nam", hoatDong: "vua", mt: false, benhNen: false, ks: null,
  ban: [{ id: "b3", ngay: "2026-11-02", cao: 172, nang: 72, eo: null }, { id: "b2", ngay: "2026-08-10", cao: 172, nang: 74, eo: null }, { id: "b1", ngay: "2026-05-05", cao: 172, nang: 75.5, eo: null }],
};
const BIN: NguoiCong = {
  id: "n-bin", ten: "Bin", vt: "Con", ns: "2016-06-01", gt: "nam", hoatDong: "vua", mt: false, benhNen: false, ks: null,
  ban: [{ id: "c2", ngay: "2026-11-02", cao: 140, nang: 34, eo: null }, { id: "c1", ngay: "2026-08-12", cao: 138, nang: 33, eo: null }],
};
const nap = (ds: NguoiCong[], extra: { thu?: Record<string, boolean[]>; dongY?: boolean } = {}) =>
  window.localStorage.setItem(KHOA_LUU_CONG, ghiSoCong({ ds, thu: extra.thu ?? {}, dongY: extra.dongY ?? false }));
const doc = () => docSoCong(window.localStorage.getItem(KHOA_LUU_CONG));

const dung = () => render(<SucKhoeCong />);
/** Ô nhập trong form «Thêm số đo» theo nhãn (nhãn «Cân nặng»… cũng xuất hiện ở khối chi tiết nên không tra toàn trang). */
const truong = (nhan: RegExp) => {
  const l = [...document.querySelectorAll<HTMLLabelElement>("#form-sk label")].find((x) => nhan.test((x.textContent ?? "").trim()));
  if (!l) throw new Error("không thấy ô " + nhan);
  return l.querySelector("input,select") as HTMLInputElement;
};
const doiNap = async (ten: string) => void (await screen.findByRole("heading", { level: 1, name: `Sức khỏe của ${ten}` }));
const khu = (ten: string) => fireEvent.click(within(screen.getByRole("navigation", { name: "Mục sức khỏe" })).getByRole("button", { name: ten }));
const moSoDo = () => (khu("Số đo"), fireEvent.click(screen.getByRole("button", { name: "Thêm số đo" })));
const luuSo = () => fireEvent.click(screen.getByRole("button", { name: "Lưu số đo" }));
const khoiSoDo = () => within(screen.getByRole("heading", { name: /^Số đo của/ }).closest("section")!);

describe("[PSK-UI-01] sổ trống", () => {
  it("lời mời; mở form hiện ô người mới; không khu, không người", () => {
    dung();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Sức khỏe cả nhà");
    expect(screen.queryByRole("navigation", { name: "Mục sức khỏe" })).toBeNull();
    expect(screen.queryByRole("group", { name: "Chọn thành viên" })).toBeNull();
    expect(doc()?.ds ?? []).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: /Bắt đầu với con/ }));
    expect(truong(/^Tên gọi/)).toBeTruthy();
    expect(truong(/Cân nặng/)).toBeTruthy();
    expect(screen.getByText("Thông tin tham khảo, không thay lời khuyên của bác sĩ.")).toBeTruthy();
  });
});

describe("[PSK-UI-01b] «Thêm người» và «Thêm số đo» là hai việc khác nhau (Owner 28/12/2026)", () => {
  it("đang xem Bố: «Thêm người» ⇒ thành viên MỚI, ô trống, không mang dữ liệu của Bố; «Thêm số đo» ⇒ vẫn là Bố", async () => {
    nap([{ ...BO, benhNen: true }, BIN]);
    dung();
    await doiNap("Bố");
    fireEvent.click(screen.getByRole("button", { name: "Thêm người" }));
    expect(truong(/Người trong nhà/).value).toBe("moi");
    expect(truong(/^Tên gọi/).value).toBe("");
    expect([...document.querySelectorAll<HTMLInputElement>("#form-sk input[type=checkbox]")].some((x) => x.checked)).toBe(false);
    expect(document.querySelector("#form-sk h2")!.textContent).toBe("Thêm người mới");
    moSoDo();
    expect(truong(/Người trong nhà/).value).toBe("n-bo");
  });
  it("sổ đủ 6 người ⇒ báo đầy, không mở form của người đang xem", async () => {
    nap(Array.from({ length: 6 }, (_, i) => ({ ...BO, id: `n-${i}`, ten: `Người ${i}` })));
    dung();
    await doiNap("Người 0");
    fireEvent.click(screen.getByRole("button", { name: "Thêm người" }));
    expect(document.querySelector("#form-sk")).toBeNull();
    expect(screen.getByText(/Sổ chứa tối đa 6 người/)).toBeTruthy();
  });
});

describe("[PSK-UI-02] thêm người lớn", () => {
  it("BMI 24,3 · Thừa cân (châu Á) · có thước + năng lượng; ghi vào máy", async () => {
    dung();
    fireEvent.click(screen.getByRole("button", { name: /Bắt đầu với con/ }));
    fireEvent.change(truong(/^Tên gọi/), { target: { value: "Bố" } });
    fireEvent.change(truong(/^Ngày sinh/), { target: { value: "1985-03-12" } });
    expect(truong(/^Giới tính/).value).toBe(""); // không mặc định giới nào
    fireEvent.change(truong(/^Giới tính/), { target: { value: "nam" } });
    fireEvent.change(truong(/Cân nặng/), { target: { value: "72" } });
    fireEvent.change(truong(/Chiều cao/), { target: { value: "172" } });
    luuSo();
    await doiNap("Bố");
    expect(screen.getByTestId("bao-cao-ca-nhan")).toBeTruthy(); // người mới ⇒ mở thẳng khu «Báo cáo»
    khu("Số đo");
    const ct = khoiSoDo();
    expect(ct.getAllByText("24,3").length).toBeGreaterThan(0);
    expect(ct.getAllByText("Thừa cân (châu Á)").length).toBeGreaterThan(0);
    expect(ct.getByText("Năng lượng ước tính")).toBeTruthy();
    const so = doc();
    expect(so?.ds).toHaveLength(1);
    expect(so?.ds[0]).toMatchObject({ ten: "Bố", gt: "nam", hoatDong: "vua" });
    expect(so?.ds[0]?.ban[0]).toMatchObject({ ngay: "2026-11-08", cao: 172, nang: 72 });
  });
});

describe("[PSK-UI-03] kiểm số đo", () => {
  it("thiếu ngày sinh / số đo, ngày tương lai, chiều cao vô lý ⇒ lỗi bằng lời, không ghi", () => {
    dung();
    fireEvent.click(screen.getByRole("button", { name: /Bắt đầu với con/ }));
    const luu = luuSo;
    luu();
    expect(screen.getByRole("alert").textContent).toMatch(/ngày sinh hợp lệ/);
    fireEvent.change(truong(/^Ngày sinh/), { target: { value: "1985-03-12" } });
    luu();
    expect(screen.getByRole("alert").textContent).toMatch(/cân nặng và chiều cao/);
    fireEvent.change(truong(/Cân nặng/), { target: { value: "72" } });
    fireEvent.change(truong(/Chiều cao/), { target: { value: "1720" } });
    luu();
    expect(screen.getByRole("alert").textContent).toMatch(/40–230 cm/);
    fireEvent.change(truong(/Chiều cao/), { target: { value: "172" } });
    fireEvent.change(truong(/^Ngày đo/), { target: { value: "2026-12-01" } });
    luu();
    expect(screen.getByRole("alert").textContent).toMatch(/chưa tới/);
    expect(doc()?.ds ?? []).toHaveLength(0);
  });
});

describe("[PSK-UI-04] giữ tối đa 3 bản", () => {
  it("bản thứ 4 thay bản cũ nhất và báo đúng ngày", async () => {
    nap([BO]);
    dung();
    await doiNap("Bố");
    moSoDo();
    fireEvent.change(truong(/Cân nặng/), { target: { value: "71" } });
    fireEvent.change(truong(/Chiều cao/), { target: { value: "172" } });
    luuSo();
    await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(/Lần cũ nhất \(05\/05\/2026\) đã được thay/));
    expect(doc()?.ds[0]?.ban).toHaveLength(3);
    expect(doc()?.ds[0]?.ban[0]).toMatchObject({ ngay: "2026-11-08", nang: 71 });
  });
});

describe("[PSK-UI-05] trẻ em", () => {
  it("không phân loại BMI, không thước, có «Lớn thêm»", async () => {
    nap([BIN]);
    dung();
    await doiNap("Bin");
    // Chưa đánh giá thì lời chào không được khen «lớn rất ổn» (câu Owner duyệt 28/12).
    expect(document.body.textContent).toContain("Sata Robo cùng con theo dõi mình lớn lên nhé");
    expect(document.body.textContent).not.toContain("rất ổn");
    khu("Số đo");
    const ct = khoiSoDo();
    expect(ct.getAllByText(/Xem trong báo cáo/).length).toBeGreaterThan(0);
    expect(ct.queryByText("Năng lượng ước tính")).toBeNull();
    expect(screen.queryByText("▲")).toBeNull();
    expect(screen.getAllByRole("img", { name: /^(Chiều cao|Cân nặng).*2 lần, từ/ })).toHaveLength(2); // sổ trên máy cũng có biểu đồ
    expect(ct.getByText("Lớn thêm")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/Trong vùng tham khảo thông thường/);
    expect(document.body.textContent).not.toMatch(/Thừa cân|Nhẹ cân|Béo phì|Bình thường \(châu Á\)/);
  });
});

describe("[PSK-UI-06] gợi ý + thử thách", () => {
  it("đổi nhóm đổi nội dung; thử thách tick và nhớ", async () => {
    nap([BO]);
    dung();
    await doiNap("Bố");
    const k = KHUON_KET_QUA["nl-can-chu-y"];
    expect(screen.getByText(k.anUong.tieuDe)).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { hidden: true, name: /Vận động/ }));
    expect(screen.getByText(k.vanDong.tieuDe)).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { hidden: true, name: /Nghỉ ngơi/ }));
    expect(screen.getByText(k.nghiNgoi.tomTat)).toBeTruthy();
    const o = screen.getAllByRole("checkbox", { hidden: true, checked: false });
    fireEvent.click(o[0]!);
    expect(screen.getByText("1/3")).toBeTruthy();
    expect(doc()?.thu["n-bo"]).toEqual([true, false, false]);
  });
});

describe("[PSK-UI-06b] gợi ý theo khảo sát (Owner 28/12/2026)", () => {
  const ks = (tl: Record<string, number>) => ({ ngay: "2026-11-02", ai: "Tôi", tl });
  const the = () => screen.queryAllByText(/^Theo khảo sát/).map((x) => x.parentElement!.textContent!);
  it("ngồi nhiều + ít tập ⇒ đúng hai dòng có sẵn lên đầu nhóm Vận động, có nhãn; chưa khảo sát ⇒ không nhãn", async () => {
    // Bố 72 kg / 1,72 m = 24,3 ⇒ khuôn «nl-can-chu-y» không có dòng «ngồi nhiều»; hạ cân để về khuôn bình thường.
    const bo = { ...BO, ban: [{ ...BO.ban[0]!, nang: 65 }] };
    nap([{ ...bo, ks: ks({ "23": 0, "24": 3 }) }]);
    dung();
    await doiNap("Bố");
    fireEvent.click(screen.getByRole("tab", { hidden: true, name: /Vận động/ }));
    expect(the()).toHaveLength(2);
    expect(the()[0]).toMatch(/2 buổi\/tuần/);
    expect(the()[1]).toMatch(/Ngồi nhiều/);
    cleanup();
    nap([bo]);
    dung();
    await doiNap("Bố");
    fireEvent.click(screen.getByRole("tab", { hidden: true, name: /Vận động/ }));
    expect(the()).toHaveLength(0);
  });
  it("đau ngực chưa đi khám ⇒ câu «đi khám sớm» đứng đầu, có tên, và không còn lịch tập tuần", async () => {
    nap([{ ...BO, ks: ks({ "17": 2, "2": 0 }) }]);
    dung();
    await doiNap("Bố");
    fireEvent.click(screen.getByRole("tab", { hidden: true, name: /Vận động/ }));
    // Câu cảnh báo luôn thấy ở đầu khu «Báo cáo», không nằm trong phần gập.
    expect(screen.getByTestId("dau-hieu-di-kham").textContent).toMatch(/Khảo sát ghi Bố có lúc đau hoặc tức ngực.*đi khám sớm/);
    expect(screen.getByTestId("dau-hieu-di-kham").closest("details")).toBeNull();
    expect(document.body.textContent).not.toMatch(/Đi bộ nhanh 30 phút/);
    expect(document.body.textContent).toMatch(/hãy hỏi bác sĩ/);
  });
});

describe("[PSK-UI-07] một khảo sát, một báo cáo", () => {
  it("không khu nào còn mời khảo sát 28/30 câu; bản đã làm xem đủ câu ở «Thay đổi», câu trùng y hệt đã vào báo cáo", async () => {
    nap([{ ...BO, ks: { ngay: "2026-11-02", ai: "Bố tự trả lời", tl: { "0": 1, "2": 3, "3": 1 } } }]);
    dung();
    await doiNap("Bố");
    expect(screen.getByTestId("bao-cao-ca-nhan").textContent).toContain("Vài câu đã lấy sẵn từ khảo sát ngày 02/11/2026");
    for (const k of ["Báo cáo", "Số đo", "Thay đổi", "Hồ sơ và lưu trữ"]) {
      khu(k);
      for (const vai of ["button", "link"] as const) expect(screen.queryByRole(vai, { name: /khảo sát/i, hidden: true }), k).toBeNull();
    }
    khu("Thay đổi");
    const cu = within(screen.getByTestId("khao-sat-cu"));
    expect(cu.getByText("Khảo sát ngày 02/11/2026")).toBeTruthy();
    expect(cu.getByText(KHAO_SAT_CONG.lon[2]![2].replaceAll("{ten}", "Bố"))).toBeTruthy();
    expect(cu.getByText(KHAO_SAT_CONG.lon[2]![4][3]!)).toBeTruthy();
    expect(doc()?.ds[0]?.ks?.tl).toEqual({ "0": 1, "2": 3, "3": 1 }); // không xoá, không sửa
  });
});

describe("[PSK-UI-11] tên tự điền", () => {
  const them = (ns: string, gi: Record<string, string> = {}) => {
    fireEvent.click(screen.getByRole("button", { name: /^(Bắt đầu với con|Thêm người)$/ }));
    for (const [nhan, v] of Object.entries(gi)) fireEvent.change(truong(new RegExp(`^${nhan}`)), { target: { value: v } });
    fireEvent.change(truong(/^Ngày sinh/), { target: { value: ns } });
    fireEvent.change(truong(/Cân nặng/), { target: { value: "30" } });
    fireEvent.change(truong(/Chiều cao/), { target: { value: "135" } });
    luuSo();
  };
  it("để trống: một bé là «Bé»; thêm bé nữa thành «Bé 1», «Bé 2»; mẹ là «Mẹ»; mỗi bé vẫn đúng sổ của mình", async () => {
    dung();
    them("2017-05-01");
    await doiNap("Bé");
    them("2019-06-01");
    await doiNap("Bé 2");
    them("1990-06-01", { "Vai trò": "Mẹ" });
    await doiNap("Mẹ");
    expect(doc()?.ds.map((n) => [n.ten, n.ns])).toEqual([["Mẹ", "1990-06-01"], ["Bé 2", "2019-06-01"], ["Bé 1", "2017-05-01"]]);
  });
  it("tên ba mẹ tự gõ không bị đụng tới", () => {
    expect(tenTuDong("Con", "2019-06-01", [{ id: "a", ten: "Su" }])).toEqual({ ten: "Bé", doi: null });
    expect(tenTuDong("Con", "2019-06-01", [{ id: "a", ten: "Bé 2" }])).toEqual({ ten: "Bé 1", doi: null });
    expect(tenTuDong("Mẹ", "1990-06-01", [{ id: "a", ten: "mẹ" }])).toEqual({ ten: "Mẹ 2", doi: null });
    expect(tenTuDong("Con", "2000-06-01", [])).toEqual({ ten: "Người lớn", doi: null });
  });
});

describe("[PSK-UI-12] nhắc đo lại dùng được khi sổ chỉ ở trên máy", () => {
  it("mặc định tắt; bật ở «Hồ sơ và lưu trữ»; tới hạn thì nhắc ngay trên màn, hoãn được", async () => {
    nap([BIN]);
    dung();
    await doiNap("Bin");
    expect(window.localStorage.getItem(KHOA_NHAC)).toBeNull();
    khu("Hồ sơ và lưu trữ");
    fireEvent.change(screen.getByRole("combobox", { name: /Nhắc cập nhật sổ/ }), { target: { value: "3" } });
    expect(JSON.parse(window.localStorage.getItem(KHOA_NHAC)!)).toEqual({ thang: 3, moc: "2026-11-02", hoanToi: null });
    expect(screen.queryByRole("region", { name: "Đến lịch đo lại" })).toBeNull();
    cleanup();
    datHomNay("2027-02-02");
    dung();
    const nhac = within(await screen.findByRole("region", { name: "Đến lịch đo lại" }));
    fireEvent.click(nhac.getByRole("button", { name: "Để tuần sau" }));
    expect(screen.queryByRole("region", { name: "Đến lịch đo lại" })).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("[PSK-UI-13] sửa sau", () => {
  it("đổi tên gọi và giới tính của người lớn trên máy; số đo giữ nguyên", async () => {
    nap([{ ...BO, gt: null }]);
    dung();
    await doiNap("Bố");
    expect(doc()?.ds[0]?.gt).toBeNull(); // chưa chọn thì đọc lại vẫn là chưa chọn
    khu("Số đo");
    expect(screen.queryByText("Năng lượng ước tính")).toBeNull();
    khu("Hồ sơ và lưu trữ");
    fireEvent.click(screen.getByRole("button", { name: "Sửa tên, giới tính" }));
    const f = within(screen.getByRole("group", { name: "Sửa Bố" }));
    fireEvent.change(f.getByRole("textbox"), { target: { value: "Ba" } });
    fireEvent.change(f.getByRole("combobox"), { target: { value: "nam" } });
    fireEvent.click(f.getByRole("button", { name: "Lưu thay đổi" }));
    await doiNap("Ba");
    await waitFor(() => expect(doc()?.ds[0]).toMatchObject({ ten: "Ba", gt: "nam", ban: BO.ban }));
  });
});

describe("[PSK-UI-08] xoá", () => {
  it("xoá người cần xác nhận; xoá bản cũ", async () => {
    nap([BO, BIN]);
    dung();
    await doiNap("Bố");
    khu("Số đo");
    fireEvent.click(screen.getByRole("button", { name: /^Xoá lần đo 10\/08\/2026/, hidden: true }));
    expect(doc()?.ds[0]?.ban).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Xoá hẳn", hidden: true }));
    await waitFor(() => expect(doc()?.ds[0]?.ban).toHaveLength(2));
    khu("Hồ sơ và lưu trữ");
    fireEvent.click(screen.getByRole("button", { name: "Xoá người này" }));
    expect(screen.getByRole("alertdialog")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Huỷ" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(doc()?.ds).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Xoá người này" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Xoá" }));
    await waitFor(() => expect(doc()?.ds.map((n) => n.ten)).toEqual(["Bin"]));
  });
});

describe("[PSK-UI-09] riêng tư", () => {
  it("thêm số đo, xem đủ bốn khu, tải bản sao ⇒ không có yêu cầu mạng nào; bản sao có cả báo cáo", async () => {
    nap([BO]);
    window.localStorage.setItem(KHOA_BAO_CAO, JSON.stringify({ "n-bo": { tl: { thich: ["nhac"] }, ngay: "2026-11-01" } }));
    let tep: Blob | null = null;
    URL.createObjectURL = vi.fn((b: Blob) => ((tep = b), "blob:x")) as never;
    URL.revokeObjectURL = vi.fn();
    dung();
    await doiNap("Bố");
    expect(document.body.textContent, "Owner 23/12/2026: bỏ phần gọi 115").not.toMatch(/gọi\s*115/i);
    moSoDo();
    fireEvent.change(truong(/Cân nặng/), { target: { value: "70" } });
    fireEvent.change(truong(/Chiều cao/), { target: { value: "172" } });
    luuSo();
    await waitFor(() => expect(doc()?.ds[0]?.ban[0]?.nang).toBe(70));
    khu("Thay đổi");
    khu("Hồ sơ và lưu trữ");
    // Cờ lưu tắt: nói đúng nơi lưu, không mời lưu vào tài khoản.
    expect(screen.getByTestId("noi-luu-bao-cao").textContent).toContain("Chỉ trên máy này");
    expect(screen.queryByRole("button", { name: /tài khoản/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tải bản sao" }));
    const chu = await new Promise<string>((ok) => {
      const rd = new FileReader();
      rd.onload = () => ok(String(rd.result));
      rd.readAsText(tep!);
    });
    expect(chu).toContain('"nhac"');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("[PSK-UI-10] đọc lại sổ", () => {
  it("sổ hỏng ⇒ trống, không sập; sổ tốt ⇒ hiện sau khi vẽ", async () => {
    window.localStorage.setItem(KHOA_LUU_CONG, "{không phải json");
    dung();
    expect(screen.getByTestId("bao-cao-trong")).toBeTruthy();
    cleanup();
    nap([BIN]);
    dung();
    await act(async () => undefined);
    await doiNap("Bin");
  });
});

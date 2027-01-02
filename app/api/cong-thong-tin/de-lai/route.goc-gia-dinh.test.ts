// @vitest-environment node
/** [GGD-CTT-*] Cổng «để lại thông tin» theo cờ Góc gia đình V2: tải tài liệu không còn kéo theo đồng ý tư vấn. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ rateLimit: vi.fn(), taoLead: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: m.rateLimit }));
vi.mock("@/lib/cong-thong-tin/tao-lead", () => ({ taoLeadTuCong: m.taoLead }));
// Sàn thời gian được giả: chỉ đếm có được gọi ở mỗi nhánh (độ dài sàn đã có test riêng của lib/security).
const san = vi.hoisted(() => ({ goi: vi.fn(async () => true) }));
vi.mock("@/lib/security/dong-deu-thoi-gian", () => ({ phuThuocThoiGianThat: () => ({ now: () => new Date() }), denNguongThoiGian: san.goi }));

import { VAN_BAN_DONG_Y_CTT_V2 } from "@/lib/cong-thong-tin/van-ban-dong-y";
import { GET as diaChi } from "../dia-chi/route";
import { POST } from "./route";

const PHIEU = {
  hoTen: "Nguyễn Thị Lan",
  soDienThoai: "0905123456",
  thanhPho: "Tp Đà Nẵng",
  phuong: "Phường Hải Châu",
  soNha: null,
  dongY: { xuLyHoSo: true, tiepThi: false },
  nguon: "tu-sach",
  nguCanh: null,
};
const gui = (dongY: object) =>
  POST(new Request("http://localhost/api/cong-thong-tin/de-lai", { method: "POST", headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" }, body: JSON.stringify({ ...PHIEU, dongY }) }));

const env0 = { ...process.env };
beforeEach(() => {
  process.env.TU_SACH_ENABLED = "true";
  process.env.NEXTAUTH_SECRET = "r".repeat(48);
  m.rateLimit.mockReset().mockResolvedValue({ success: true, remaining: 1, resetAt: 0 });
  m.taoLead.mockReset().mockResolvedValue({ leadId: "l", laLeadMoi: true });
});
afterEach(() => {
  process.env = { ...env0 };
});

describe("[GGD-CTT-01] cờ BẬT", () => {
  beforeEach(() => {
    process.env.GOC_GIA_DINH_V2_ENABLED = "true";
  });
  it("hộp bản cũ (không có ô tư vấn) ⇒ tuVan false, KHÔNG gắn văn bản V2", async () => {
    expect((await gui({ xuLyHoSo: true, tiepThi: false })).status).toBe(200);
    expect(m.taoLead.mock.calls[0]![3]).toEqual({ nhanTin: false, tuVan: false, nguon: "tu-sach", boQua: null, vanBan: null });
  });
  it("hộp V2 không tích tư vấn ⇒ gắn văn bản V2", async () => {
    await gui({ xuLyHoSo: true, tiepThi: false, tuVan: false });
    expect(m.taoLead.mock.calls[0]![3]).toMatchObject({ tuVan: false, vanBan: VAN_BAN_DONG_Y_CTT_V2 });
  });
  it("tích ô tư vấn ⇒ tuVan true", async () => {
    await gui({ xuLyHoSo: true, tiepThi: true, tuVan: true });
    expect(m.taoLead.mock.calls[0]![3]).toMatchObject({ nhanTin: true, tuVan: true });
  });
  it("danh mục báo bản tách ô và không đệm", async () => {
    const r = await diaChi(new Request("http://localhost/api/cong-thong-tin/dia-chi"));
    expect((await r.json()).gocGiaDinhV2).toBe(true);
    expect(r.headers.get("cache-control")).toBe("no-store");
  });
});

describe("[GGD-CTT-SAN] sàn thời gian đi cùng cờ V2 (W13/F6)", () => {
  beforeEach(() => san.goi.mockClear());
  const dongY = { xuLyHoSo: true, tiepThi: false, tuVan: true };

  it.each([
    ["thành công", () => {}, 200],
    ["lỗi hạ tầng", () => m.taoLead.mockRejectedValue(new Error("db")), 503],
    ["trần theo số", () => m.rateLimit.mockImplementation(async ({ key }: { key: string }) => ({ success: !key.startsWith("ctt:sdt:"), remaining: 0, resetAt: 0 })), 429],
  ] as const)("cờ BẬT, %s ⇒ gọi sàn đúng một lần", async (_t, dung, status) => {
    process.env.GOC_GIA_DINH_V2_ENABLED = "true";
    dung();
    const im = vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await gui(dongY)).status).toBe(status);
    expect(san.goi).toHaveBeenCalledTimes(1);
    im.mockRestore();
  });

  it("cờ TẮT ⇒ không thêm độ trễ nào", async () => {
    process.env.GOC_GIA_DINH_V2_ENABLED = "false";
    expect((await gui(dongY)).status).toBe(200);
    expect(san.goi).not.toHaveBeenCalled();
  });
});

describe("[GGD-CTT-02] cờ TẮT ⇒ y như cũ", () => {
  it("không truyền lời đồng ý V2 dù body có ô tư vấn; danh mục không có cờ", async () => {
    delete process.env.GOC_GIA_DINH_V2_ENABLED;
    await gui({ xuLyHoSo: true, tiepThi: false, tuVan: true });
    expect(m.taoLead.mock.calls[0]).toHaveLength(2);
    const r = await diaChi(new Request("http://localhost/api/cong-thong-tin/dia-chi"));
    expect((await r.json()).gocGiaDinhV2).toBeUndefined();
  });
});

/** W2-18: hộp tải tài liệu V2 chỉ đòi SĐT + đồng ý xử lý; MÁY CHỦ quyết theo cờ, không theo thân yêu cầu. */
const TOI_THIEU = { hoTen: "", soDienThoai: "0905123456", thanhPho: "Tp Đà Nẵng", phuong: "", soNha: null, dongY: { xuLyHoSo: true, tiepThi: false, tuVan: false }, nguon: "tu-sach", nguCanh: null };
const guiThan = (than: object) =>
  POST(new Request("http://localhost/api/cong-thong-tin/de-lai", { method: "POST", headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" }, body: JSON.stringify(than) }));
const truongLoi = async (r: Response) => ((await r.json()) as { loi: { truong: string }[] }).loi.map((l) => l.truong).sort();

describe("[GGD-CTT-03] cờ BẬT: chỉ SĐT + đồng ý xử lý bắt buộc", () => {
  beforeEach(() => {
    process.env.GOC_GIA_DINH_V2_ENABLED = "true";
  });
  it("chỉ SĐT + đồng ý ⇒ 200; phiếu không tên, KHÔNG địa chỉ (không ghi tỉnh chọn sẵn), không đồng ý tư vấn", async () => {
    expect((await guiThan(TOI_THIEU)).status).toBe(200);
    expect(m.taoLead.mock.calls[0]![0]).toMatchObject({ hoTen: "", soDienThoai: "84905123456", diaChi: null });
    expect(m.taoLead.mock.calls[0]![3]).toMatchObject({ tuVan: false, nhanTin: false });
  });
  it("bỏ hẳn các khoá tuỳ chọn cũng được", async () => {
    const than: Record<string, unknown> = { ...TOI_THIEU };
    for (const k of ["hoTen", "thanhPho", "phuong", "soNha"]) delete than[k];
    expect((await guiThan(than)).status).toBe(200);
  });
  it.each([
    ["thiếu SĐT", { soDienThoai: "" }, ["soDienThoai"]],
    ["SĐT sai", { soDienThoai: "12345" }, ["soDienThoai"]],
    ["không tích xử lý (dù tích tư vấn)", { dongY: { xuLyHoSo: false, tiepThi: false, tuVan: true } }, ["dongY"]],
    ["đã khai họ tên thì vẫn kiểm", { hoTen: "A" }, ["hoTen"]],
    ["đã chọn phường thì phải thuộc tỉnh", { phuong: "Phường Không Có" }, ["phuong"]],
  ])("%s ⇒ 400 đúng trường, không tạo lead", async (_ten, doi, truong) => {
    const r = await guiThan({ ...TOI_THIEU, ...doi });
    expect(r.status).toBe(400);
    expect(await truongLoi(r)).toEqual(truong);
    expect(m.taoLead).not.toHaveBeenCalled();
  });
  it("khai đủ thì địa chỉ đi vào phiếu như cũ", async () => {
    await guiThan({ ...TOI_THIEU, hoTen: "Nguyễn Thị Lan", phuong: "Phường Hải Châu" });
    expect(m.taoLead.mock.calls[0]![0]).toMatchObject({ hoTen: "Nguyễn Thị Lan", diaChi: { thanhPho: "Tp Đà Nẵng", phuong: "Phường Hải Châu" } });
  });
});

describe("[GGD-CTT-04] cờ TẮT: CÙNG thân yêu cầu tối thiểu bị từ chối như cũ", () => {
  it("400 ở họ tên + phường, không tạo lead (thân yêu cầu không tự mở được bản tối thiểu)", async () => {
    delete process.env.GOC_GIA_DINH_V2_ENABLED;
    const r = await guiThan({ ...TOI_THIEU, lienHeToiThieu: true });
    expect(r.status).toBe(400);
    expect(await truongLoi(r)).toEqual(["hoTen", "phuong"]);
    expect(m.taoLead).not.toHaveBeenCalled();
  });
});

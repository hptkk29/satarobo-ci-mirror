// @vitest-environment node
//
// [KT-HD4] Ba đoạn mã THẬT của bản sao kế toán mà các ca khác đã mock: chuẩn bị đính kèm, tra địa chỉ theo cơ sở,
// và khoá "chỉ nhận @satarobo.vn" — thứ giữ cho tệp hoá đơn (PII người mua) không đi ra ngoài.
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  findHoaDon: vi.fn(),
  findOrg: vi.fn(),
  getSetting: vi.fn(),
}));
vi.mock("@/lib/db", () => ({ db: { hoaDonDienTu: { findUnique: h.findHoaDon }, orgUnit: { findFirst: h.findOrg } } }));
vi.mock("./kho-tep", () => ({ kyUrlTaiVeHoaDon: vi.fn(async (k: string) => `https://r2.example.invalid/${k}`) }));
vi.mock("@/lib/settings/service", () => ({ getSetting: h.getSetting }));

import { SETTINGS } from "@/lib/settings/registry";
import { chuanBiGuiThuKeToan } from "./dinh-kem-email";
import { docEmailKeToanCoSo } from "./feature";

const hoaDon = (o: Record<string, unknown> = {}) => ({
  trangThai: "DA_XAC_NHAN",
  tepPdfKey: "hoa-don/a.pdf",
  tepPdfTen: "a.pdf",
  tepXmlKey: "hoa-don/a.xml",
  tepXmlTen: "a.xml",
  kyHieu: "1C26MNV",
  soHoaDon: "1",
  ...o,
});

beforeEach(() => vi.clearAllMocks());

describe("[KT-HD4] đính kèm của thư kế toán", () => {
  it("PDF + XML, khoá chống gửi đôi RIÊNG theo hoá đơn", async () => {
    h.findHoaDon.mockResolvedValue(hoaDon());
    const r = await chuanBiGuiThuKeToan("hd1");
    expect(r).toMatchObject({ ok: true, idempotencyKey: "hoa-don-ke-toan:hd1" });
    expect(r.ok && r.attachments.map((a) => a.filename)).toEqual(["a.pdf", "a.xml"]);
  });

  it("hoá đơn đã bị thay ⇒ chặn dứt điểm", async () => {
    h.findHoaDon.mockResolvedValue(hoaDon({ trangThai: "THAY_THE" }));
    expect(await chuanBiGuiThuKeToan("hd1")).toMatchObject({ ok: false, chan: true });
  });
});

describe("[KT-HD5] địa chỉ theo ĐÚNG cơ sở", () => {
  it("tra đơn vị tổ chức của cơ sở rồi đọc cài đặt theo đơn vị đó", async () => {
    h.findOrg.mockResolvedValue({ id: "ou-cs2" });
    h.getSetting.mockResolvedValue(" ketoan.cs2@satarobo.vn ");
    expect(await docEmailKeToanCoSo("c2")).toBe("ketoan.cs2@satarobo.vn");
    expect(h.findOrg).toHaveBeenCalledWith(expect.objectContaining({ where: { centerId: "c2", deletedAt: null } }));
    expect(h.getSetting).toHaveBeenCalledWith("hoaDon.emailKeToan", { orgUnitId: "ou-cs2" });
  });
});

describe("[KT-HD6] chỉ nhận địa chỉ @satarobo.vn", () => {
  const schema = SETTINGS["hoaDon.emailKeToan"].schema;

  it.each(["", "ketoan.cs1@satarobo.vn", "ketoan.cs2@satarobo.vn"])("nhận %j", (v) => {
    expect(schema.safeParse(v).success).toBe(true);
  });

  it.each(["x@gmail.com", "a@satarobo.vn.evil.com", "a@evilsatarobo.vn", "a@satarobo.vn, b@gmail.com", "b@gmail.com\na@satarobo.vn", " "])(
    "từ chối %j",
    (v) => {
      expect(schema.safeParse(v).success).toBe(false);
    },
  );
});

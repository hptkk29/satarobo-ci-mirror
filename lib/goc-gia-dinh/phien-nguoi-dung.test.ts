/**
 * «Người này đã cho gì» (P0-04): cookie hợp lệ / hết hạn / giả / sai miền; không lộ SĐT đầy đủ; `daCoSdt` không bao giờ suy từ thẻ quà.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: vi.fn(async () => ({ success: true })) }));
const m = vi.hoisted(() => ({ gop: vi.fn(async () => ({ vuaVaoTuyenSinh: false })) }));
vi.mock("./server/dong-y", () => ({ gopDongYLeadCu: m.gop }));
vi.mock("./cau-hinh", () => ({ boQuaChoNguoiDaNhan: vi.fn(async () => null) }));
vi.mock("@/lib/flags", () => ({ isDiscEnabled: () => true, isSucKhoeEnabled: () => true, isTuSachEnabled: () => false }));

import { kyPhien } from "@/lib/disc/tien-trinh/phien";
import { kyTheQua } from "./the-qua";
import { docNguoiDung, nhanQuyenLoiChoLeadPhien } from "./phien-nguoi-dung";
import { DUONG_DAN_API_PHIEN, NGUOI_DUNG_TRONG } from "./phien-nguoi-dung-hop-dong";

const KHOA = "k".repeat(48);
const bayGio = new Date("2026-12-02T02:00:00Z");
const SDT = "84900000123";
const timSdt = vi.fn(async (id: string) => (id === "lead_song" ? SDT : null));
const tt = (ma: string, p: { khoa?: string; tuoiGiay?: number } = {}) => `sr_disc_tt=${kyPhien("tt", ma, { bayGio, khoa: p.khoa ?? KHOA, tuoiGiay: p.tuoiGiay })}`;
const qua = (ds: Parameters<typeof kyTheQua>[0]["boQua"]) => `sr_qua=${kyTheQua({ boQua: ds, bayGio, khoa: KHOA })}`;
const conMon = vi.fn(async (n: string) => n !== "disc-het-mon");
const doc = (cookie: string | null, khoa: string | null = KHOA) => docNguoiDung(cookie, { bayGio, khoa }, timSdt, conMon);
const ql = (ma: string, tuoiGiay?: number) => `sr_ggd_ql=${kyPhien("ql", ma, { bayGio, khoa: KHOA, tuoiGiay })}`;

beforeEach(() => {
  timSdt.mockClear();
  m.gop.mockClear();
});

describe("docNguoiDung", () => {
  it("không cookie ⇒ rỗng, không tra DB", async () => {
    expect(await doc(null)).toEqual(NGUOI_DUNG_TRONG);
    expect(timSdt).not.toHaveBeenCalled();
  });

  it("cookie lead hợp lệ + lead sống ⇒ daCoSdt, CHỈ 4 số cuối, không email/SĐT/id trong phản hồi", async () => {
    const r = await doc(tt("lead_song"));
    expect(r).toEqual({ daCoSdt: true, daNhanQuyenLoi: false, boQuaDaNhan: [], soCuoi4: "0123", daCoEmail: false });
    const json = JSON.stringify(r);
    expect(json).not.toContain(SDT);
    expect(json).not.toContain("900000");
    expect(json).not.toContain("lead_song");
    expect(Object.keys(r).sort()).toEqual(["boQuaDaNhan", "daCoEmail", "daCoSdt", "daNhanQuyenLoi", "soCuoi4"]);
  });

  it("cookie hết hạn ⇒ chưa có SĐT (fail-closed)", async () => {
    expect((await doc(tt("lead_song", { tuoiGiay: -1 }))).daCoSdt).toBe(false);
    expect(timSdt).not.toHaveBeenCalled();
  });

  it("cookie giả (khoá khác) / sửa payload / sai miền ký (thẻ quà đặt vào chỗ cookie lead) ⇒ chưa có", async () => {
    expect((await doc(tt("lead_song", { khoa: "x".repeat(48) }))).daCoSdt).toBe(false);
    const that = kyPhien("tt", "lead_song", { bayGio, khoa: KHOA });
    const [p, s] = that.split(".");
    const sua = Buffer.from(Buffer.from(p!, "base64url").toString().replace("lead_song", "lead_khac")).toString("base64url");
    expect((await doc(`sr_disc_tt=${sua}.${s}`)).daCoSdt).toBe(false);
    expect((await doc(`sr_disc_tt=${kyPhien("hs", "lead_song", { bayGio, khoa: KHOA })}`)).daCoSdt).toBe(false);
    expect((await doc(`sr_disc_tt=${kyTheQua({ boQua: ["disc"], bayGio, khoa: KHOA })}`)).daCoSdt).toBe(false);
    expect(timSdt).not.toHaveBeenCalled();
  });

  it("lead đã xoá/gộp ⇒ chưa có SĐT; lỗi DB ⇒ chưa có, không ném", async () => {
    expect((await doc(tt("lead_da_xoa"))).daCoSdt).toBe(false);
    timSdt.mockRejectedValueOnce(new Error("db"));
    expect(await doc(tt("lead_song"))).toEqual(NGUOI_DUNG_TRONG);
  });

  it("chỉ có thẻ quà ⇒ daNhanQuyenLoi nhưng KHÔNG daCoSdt; bộ của tính năng đang tắt bị lọc", async () => {
    const r = await doc(qua(["suc-khoe", "tu-sach"]));
    expect(r).toEqual({ daCoSdt: false, daNhanQuyenLoi: true, boQuaDaNhan: ["suc-khoe"], soCuoi4: null, daCoEmail: false });
  });

  it("phiên nhận quyền lợi sr_ggd_ql hợp lệ ⇒ daCoSdt; hết hạn ⇒ chưa có", async () => {
    expect(await doc(ql("lead_song"))).toMatchObject({ daCoSdt: true, soCuoi4: "0123" });
    expect((await doc(ql("lead_song", -1))).daCoSdt).toBe(false);
  });

  it("bộ trong thẻ nhưng cấu hình không còn món ⇒ không liệt kê; lỗi đọc cấu hình ⇒ không liệt kê (fail-closed)", async () => {
    conMon.mockImplementationOnce(async () => false);
    expect(await doc(qua(["suc-khoe"]))).toMatchObject({ daNhanQuyenLoi: false, boQuaDaNhan: [] });
    conMon.mockRejectedValueOnce(new Error("cfg"));
    expect(await doc(qua(["suc-khoe"]))).toMatchObject({ daNhanQuyenLoi: false, boQuaDaNhan: [] });
  });

  it("hằng đường dẫn khớp chuỗi tương đối trong hook client", () => {
    expect(DUONG_DAN_API_PHIEN).toBe("/api/goc-gia-dinh/phien");
  });

  it("thiếu khoá ký ⇒ rỗng", async () => {
    expect(await doc(`${tt("lead_song")}; ${qua(["disc"])}`, null)).toEqual(NGUOI_DUNG_TRONG);
  });
});

describe("nhanQuyenLoiChoLeadPhien", () => {
  const p = { loai: "suc-khoe" as const, phienBanBoQua: "v1", bayGio, maLuot: "phien:x" };

  it("lead sống ⇒ gộp vào lead CŨ: không nhận tin, không tư vấn, bộ quà đúng loại, kênh nhan-theo-phien; không tạo lead", async () => {
    expect(await nhanQuyenLoiChoLeadPhien("lead_song", p, timSdt)).toBe(true);
    expect(m.gop).toHaveBeenCalledTimes(1);
    const [leadId, dongY, , luot] = m.gop.mock.calls[0] as unknown as [string, Record<string, unknown>, Date, Record<string, unknown>];
    expect(leadId).toBe("lead_song");
    expect(dongY).toMatchObject({ nhanTin: false, tuVan: false, nguon: "suc-khoe", boQua: { nguon: "suc-khoe", phienBan: "v1" } });
    expect(luot).toEqual({ kenh: "nhan-theo-phien", maLuot: "phien:x" });
    // Không có dữ liệu sức khỏe / DISC / sách nào đi vào lõi CRM — chỉ loại bộ quà.
    expect(JSON.stringify(dongY)).not.toMatch(/bmi|chieuCao|canNang|diem|cauTraLoi|tenSach/i);
  });

  it("lead không còn ⇒ false, không ghi gì", async () => {
    expect(await nhanQuyenLoiChoLeadPhien("lead_da_xoa", p, timSdt)).toBe(false);
    expect(m.gop).not.toHaveBeenCalled();
  });

  it("lỗi ghi đồng ý ⇒ NÉM (nơi gọi không được báo đã nhận)", async () => {
    m.gop.mockRejectedValueOnce(new Error("tx"));
    await expect(nhanQuyenLoiChoLeadPhien("lead_song", p, timSdt)).rejects.toThrow();
  });
});

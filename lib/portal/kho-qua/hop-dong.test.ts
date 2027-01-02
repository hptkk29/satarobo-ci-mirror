import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { NGUON_QUA } from "@/lib/goc-gia-dinh/hop-dong";
import { CATALOG_QUA, boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";
import {
  duongMonKho,
  duongTaiGocKho,
  duongTaiKho,
  gopQuyenKhoQua,
  laTenTepHopLe,
  laUrlTaiKyHopLe,
  duongXacMinhSdt,
  MON_CAN_MAN_CONG,
  nguonTuFamilyGifts,
  quyenMon,
  type QuyenKhoQua,
} from "./hop-dong";
import { TAI_KHO_QUA } from "./tai";
import { KHO_QUA_CONG, manMonKho } from "@/components/portal/kho-qua/registry";

describe("kho quà Cổng PH — hợp đồng", () => {
  it("catalog có đủ 15 món đang bật (5/bộ) — kho dùng CHÍNH catalog, không thêm quà", () => {
    const dem = NGUON_QUA.map((n) => boQuaDangBat(n)?.mon.length ?? 0);
    expect(dem).toEqual([5, 5, 5]);
  });

  it("mọi món đang bật đều có màn xem trong kho (màn Cổng PH hoặc renderer công khai)", () => {
    for (const n of NGUON_QUA) for (const m of boQuaDangBat(n)!.mon) expect(manMonKho(n, m.id), `${n}/${m.id}`).not.toBeNull();
  });

  it("id lạ / khoá prototype ⇒ không có màn (trang chi tiết 404)", () => {
    expect(manMonKho("disc", "khong-co")).toBeNull();
    expect(manMonKho("disc", "constructor")).toBeNull();
    expect(manMonKho("disc", "__proto__")).toBeNull();
  });

  it("registry của từng bộ chỉ chứa id có trong catalog của bộ đó (W1/W2/W3 không đăng ký món ngoài catalog)", () => {
    for (const n of NGUON_QUA) {
      const ids = new Set(CATALOG_QUA[n].mon.map((m) => m.id));
      for (const id of Object.keys(KHO_QUA_CONG[n])) expect(ids.has(id), `màn ${n}/${id}`).toBe(true);
      for (const id of Object.keys(TAI_KHO_QUA[n])) expect(ids.has(id), `tải ${n}/${id}`).toBe(true);
    }
  });

  it("MON_CAN_MAN_CONG: mọi id có trong catalog; chưa có màn cổng ⇒ «đang chuyển» (không dùng renderer công khai vòng lại); đã có ⇒ màn cổng thắng", () => {
    for (const k of MON_CAN_MAN_CONG) {
      const [n, id] = k.split("/") as [(typeof NGUON_QUA)[number], string];
      expect(boQuaDangBat(n)?.mon.some((m) => m.id === id), `${k} có trong catalog`).toBe(true);
      expect(manMonKho(n, id)?.loai, k).toBe(Object.hasOwn(KHO_QUA_CONG[n], id) ? "cong" : "dang-chuyen");
    }
  });

  it("link xác minh SĐT: cờ tắt ⇒ null (không link chết); đích ngoài /portal ⇒ về kho", () => {
    expect(duongXacMinhSdt(false)).toBeNull();
    expect(duongXacMinhSdt(true)).toBe("/portal/xac-minh-sdt?callbackUrl=%2Fportal%2Fqua-tang");
    expect(duongXacMinhSdt(true, "/portal/qua-tang/disc/hinh-nen")).toBe("/portal/xac-minh-sdt?callbackUrl=%2Fportal%2Fqua-tang%2Fdisc%2Fhinh-nen");
    expect(duongXacMinhSdt(true, "https://evil.com")).toBe("/portal/xac-minh-sdt?callbackUrl=%2Fportal%2Fqua-tang");
    expect(duongXacMinhSdt(true, "/portalx")).toBe("/portal/xac-minh-sdt?callbackUrl=%2Fportal%2Fqua-tang");
  });

  it("URL chuyển hướng tải chỉ nhận https không kèm thông tin đăng nhập", () => {
    expect(laUrlTaiKyHopLe("https://r2.example.com/a.pdf?X-Amz-Signature=x")).toBe(true);
    for (const xau of ["http://x/a.pdf", "javascript:alert(1)", "/api/x", "https://u:p@x/a", "khong-phai-url"]) expect(laUrlTaiKyHopLe(xau), xau).toBe(false);
  });

  it("mọi tên tệp tải đăng ký đều đúng khuôn URL an toàn", () => {
    for (const n of NGUON_QUA) for (const [id, nt] of Object.entries(TAI_KHO_QUA[n])) for (const t of nt.tep) expect(laTenTepHopLe(t), `${n}/${id}/${t}`).toBe(true);
  });

  it("tên tệp: chặn duyệt thư mục, mã hoá, chữ hoa", () => {
    for (const xau of ["../a", "a/b", "%2e%2e", "", ".pdf", "A.pdf", "a..pdf", "a.pdf/x"]) expect(laTenTepHopLe(xau), xau).toBe(false);
    for (const tot of ["robot-giay.pdf", "trang-1", "thuoc-do-a4.pdf"]) expect(laTenTepHopLe(tot), tot).toBe(true);
    expect(() => duongTaiKho("/api/portal/qua-tang/tai/disc/x", "../x")).toThrow();
    expect(duongTaiKho(duongTaiGocKho("tu-sach", "robot-giay"), "robot-giay.pdf")).toBe("/api/portal/qua-tang/tai/tu-sach/robot-giay/robot-giay.pdf");
  });

  it("đường dẫn món nằm trong /portal/qua-tang, không mang dữ liệu cá nhân", () => {
    expect(duongMonKho("suc-khoe", "thuoc-do")).toBe("/portal/qua-tang/suc-khoe/thuoc-do");
  });
});

describe("kho quà Cổng PH — gộp quyền", () => {
  const moHet = () => true;

  it("hợp của thẻ trên máy và quà theo tài khoản — PH đã nhận ở một nơi không mất quyền", () => {
    expect(gopQuyenKhoQua({ theQua: ["disc"], taiKhoan: [], daCap: [], dangMo: moHet })).toEqual(["disc"]);
    expect(gopQuyenKhoQua({ theQua: [], taiKhoan: ["tu-sach"], daCap: [], dangMo: moHet })).toEqual(["tu-sach"]);
    expect(gopQuyenKhoQua({ theQua: [], taiKhoan: [], daCap: ["suc-khoe"], dangMo: moHet })).toEqual(["suc-khoe"]);
    expect(gopQuyenKhoQua({ theQua: ["tu-sach", "disc"], taiKhoan: ["disc", "suc-khoe"], daCap: [], dangMo: moHet })).toEqual(["disc", "suc-khoe", "tu-sach"]);
  });

  it("chưa nhận gì ⇒ rỗng; bộ tắt cờ / bị gỡ hết món ⇒ loại", () => {
    expect(gopQuyenKhoQua({ theQua: [], taiKhoan: [], daCap: [], dangMo: moHet })).toEqual([]);
    expect(gopQuyenKhoQua({ theQua: ["disc"], taiKhoan: ["suc-khoe"], daCap: [], dangMo: (n) => n !== "disc" })).toEqual(["suc-khoe"]);
  });

  it("familyGifts rác trong DB bị bỏ", () => {
    expect(nguonTuFamilyGifts(["tu-sach", "xyz", "DISC", "disc"])).toEqual(["disc", "tu-sach"]);
    expect(nguonTuFamilyGifts(null)).toEqual([]);
  });

  it("quyền món: không có bộ ⇒ null; có bộ ⇒ xem, tải chỉ khi có nguồn tải", () => {
    const q: QuyenKhoQua = { duocCap: ["disc"], daXacMinhSdt: true };
    expect(quyenMon(q, "tu-sach", "robot-giay", true)).toBeNull();
    expect(quyenMon(q, "disc", "hinh-nen", false)).toEqual({ xem: true, tai: false, duongTaiGoc: null });
    expect(quyenMon(q, "disc", "hinh-nen", true)).toEqual({ xem: true, tai: true, duongTaiGoc: "/api/portal/qua-tang/tai/disc/hinh-nen" });
  });
});

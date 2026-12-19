// @vitest-environment node
/**
 * [DISC-THOAT-*] Rà ESCAPE của các thư thuộc luồng DISC / Góc gia đình (E01 hồ sơ · E02 cẩm nang · E03 tài liệu): mọi chữ/URL đi vào HTML phải qua `thoatHtml` hoặc bị TỪ CHỐI.
 * Hai thư này không nhận chữ người gõ (chỉ liên kết do máy chủ dựng); lưới này canh việc một ngày nào đó có người đưa chuỗi bẩn vào.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { dungThuTaiLieu } from "../../app/api/goc-gia-dinh/gui-tai-lieu/mau-thu";
import { mauThuHoSo } from "./email-ho-so-mau";

const HET = new Date("2026-12-16T00:00:00Z");
const DOC_HAI = [
  'https://x.vn/disc/xem#v2.a.b"><script>alert(1)</script>',
  "javascript:alert(1)",
  "https://x.vn/disc/xem#v2.a.b onmouseover=alert(1)",
  "https://x.vn/disc/xem#v2.a.b'><img src=x onerror=alert(1)>",
  "https://u:p@x.vn/disc/xem#v2.a.b",
  "http://x.vn/disc/xem#v2.a.b",
  "https://x.vn/disc/xem#v2.a.b\r\nBcc: ke-tan-cong@x.vn",
  "https://x.vn/disc/xem#v2.a.b`",
  "//x.vn/disc/xem#v2.a.b",
  "",
];

describe("[DISC-THOAT-01] E01: liên kết bẩn bị TỪ CHỐI (ném) — không bao giờ lọt vào HTML", () => {
  it.each(DOC_HAI)("link %j ⇒ ném", (link) => {
    expect(() => mauThuHoSo({ link, hetHan: HET, goc: "https://x.vn" })).toThrow();
  });
  it("gốc quà tặng bẩn cũng bị từ chối", () => {
    expect(() => mauThuHoSo({ link: "https://x.vn/disc/xem#v2.a.bbbbbbbbbbbbbbbbbbbb", hetHan: HET, goc: 'https://x.vn"><script>' })).toThrow();
  });
  it("liên kết sạch ⇒ HTML không có <script>, mọi href là https tuyệt đối", () => {
    const m = mauThuHoSo({ link: "https://x.vn/disc/xem#v2.sub1.AbC-_9bbbbbbbbbbbbbbb", hetHan: HET, goc: "https://x.vn" });
    expect(m.html).not.toMatch(/<script|javascript:|\son[a-z]+\s*=/i);
    for (const h of m.html.matchAll(/href="([^"]*)"/g)) expect(h[1]!.startsWith("https://") || h[1]!.startsWith("tel:") || h[1]!.startsWith("mailto:"), h[1]).toBe(true);
  });
});

describe("[DISC-THOAT-02] E02/E03: cùng luật", () => {
  it.each(DOC_HAI.filter((x) => x !== ""))("linkMo %j ⇒ ném (E02 và E03)", (linkMo) => {
    expect(() => dungThuTaiLieu({ loai: "suc-khoe", linkMo, linkKhamPha: "https://x.vn/goc-gia-dinh", kemGoiY: false, canhBaoNghiemTrong: false })).toThrow();
    expect(() => dungThuTaiLieu({ loai: "tu-sach", linkMo, linkKhamPha: "https://x.vn/goc-gia-dinh", kemGoiY: false, canhBaoNghiemTrong: false })).toThrow();
  });
  it("linkKhamPha bẩn (khi bật lời mời quà) ⇒ ném", () => {
    expect(() => dungThuTaiLieu({ loai: "tu-sach", linkMo: "https://x.vn/goc-gia-dinh/qua/mo?t=abc.def", linkKhamPha: 'https://x.vn"><script>', kemGoiY: true, canhBaoNghiemTrong: false })).toThrow();
  });
  it("bản CẢNH BÁO NGHIÊM TRỌNG không nhận bất kỳ liên kết nào của bộ quà — kể cả bẩn (không có chỗ để lọt)", () => {
    const t = dungThuTaiLieu({ loai: "suc-khoe", linkMo: "https://x.vn/goc-gia-dinh/qua/mo?t=abc.def", linkKhamPha: "https://x.vn/goc-gia-dinh", kemGoiY: true, canhBaoNghiemTrong: true });
    expect(t.html + t.text).not.toMatch(/goc-gia-dinh|qua\/mo/);
  });
});

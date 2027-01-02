import { describe, expect, it } from "vitest";
import { sanitizeCallbackUrl } from "@/lib/auth/route-policy";
import { DUONG_QUA_TANG_TRONG_APP, urlCongPhuHuynh, urlCongPhuHuynhTuGoc, urlXemBoQuaTuGoc } from "./duong-dan-cong";
import { urlHttpsTuyetDoi } from "./thanh-phan";

describe("[EGD-CONG] URL vào cổng phụ huynh — theo môi trường, không bịa link", () => {
  it("PROD: host satarobo.vn / www / chính host cổng ⇒ URL tuyệt đối tới host cổng (giữ nguyên hành vi cũ)", () => {
    expect(urlCongPhuHuynh("satarobo.vn", "/qua-tang")).toBe("https://hocvien.satarobo.vn/qua-tang");
    expect(urlCongPhuHuynh("WWW.satarobo.vn:443", "/kich-hoat")).toBe("https://hocvien.satarobo.vn/kich-hoat");
    expect(urlCongPhuHuynh("hocvien.satarobo.vn", "/qua-tang")).toBe("https://hocvien.satarobo.vn/qua-tang");
  });

  it("module Tủ sách / Sức khỏe / DISC: PROD ở host cổng, TEST ở /portal/* (người gọi đã có phiên phụ huynh)", () => {
    for (const m of ["/tu-sach", "/suc-khoe", "/disc"] as const) {
      expect(urlCongPhuHuynh("satarobo.vn", m)).toBe(`https://hocvien.satarobo.vn${m}`);
      expect(urlCongPhuHuynh("test.satarobo.vn", m)).toBe(`https://test.satarobo.vn/portal${m}`);
      expect(urlCongPhuHuynh("localhost", m)).toBeNull();
    }
  });

  it("TEST (một host, cổng ở /portal/*): quà ⇒ /login?callbackUrl=/portal/qua-tang; kích hoạt ⇒ /kich-hoat (đích đã đo 200)", () => {
    expect(urlCongPhuHuynh("test.satarobo.vn", "/qua-tang")).toBe("https://test.satarobo.vn/login?callbackUrl=%2Fportal%2Fqua-tang");
    expect(urlCongPhuHuynh("TEST.satarobo.vn.", "/kich-hoat")).toBe("https://test.satarobo.vn/kich-hoat");
    // KHÔNG trỏ thẳng /portal/qua-tang trên TEST: page redirect TRẦN về /login, mất đích.
    expect(urlCongPhuHuynh("test.satarobo.vn", "/qua-tang")).not.toMatch(/^https:\/\/test\.satarobo\.vn\/portal\//);
  });

  it("TEST: callbackUrl đọc lại qua URLSearchParams đúng /portal/qua-tang và SỐNG QUA sanitizeCallbackUrl (login-form dùng nó)", () => {
    const u = new URL(urlCongPhuHuynh("test.satarobo.vn", "/qua-tang") as string);
    expect(u.pathname).toBe("/login");
    const cb = u.searchParams.get("callbackUrl");
    expect(cb).toBe(DUONG_QUA_TANG_TRONG_APP);
    expect(sanitizeCallbackUrl(cb as string)).toBe("/portal/qua-tang");
  });

  it("mọi URL trả về đều qua được urlHttpsTuyetDoi của thư (https tuyệt đối, sạch ký tự lạ)", () => {
    for (const h of ["satarobo.vn", "hocvien.satarobo.vn", "test.satarobo.vn"]) {
      for (const d of ["/qua-tang", "/kich-hoat"] as const) {
        const url = urlCongPhuHuynh(h, d) as string;
        expect(urlHttpsTuyetDoi(url, "x")).toBe(url);
      }
    }
  });

  it("dev/preview/host lạ/giả mạo/rỗng ⇒ null (bên gọi ẩn nút, không dựng link giả)", () => {
    for (const h of ["localhost", "127.0.0.1", "x.vercel.app", "evil-satarobo.vn", "satarobo.vn.evil.com", "test.satarobo.vn.evil.com", "eviltest.satarobo.vn", "admin.satarobo.vn", "", null, undefined]) {
      expect(urlCongPhuHuynh(h as string | null | undefined, "/qua-tang")).toBeNull();
      expect(urlCongPhuHuynh(h as string | null | undefined, "/kich-hoat")).toBeNull();
    }
  });

  it("từ gốc URL: PROD/TEST hợp lệ ⇒ như trên; gốc hỏng/rỗng/localhost ⇒ null, không ném lỗi", () => {
    expect(urlCongPhuHuynhTuGoc("https://satarobo.vn", "/qua-tang")).toBe("https://hocvien.satarobo.vn/qua-tang");
    expect(urlCongPhuHuynhTuGoc("https://test.satarobo.vn", "/qua-tang")).toBe("https://test.satarobo.vn/login?callbackUrl=%2Fportal%2Fqua-tang");
    expect(urlCongPhuHuynhTuGoc("https://test.satarobo.vn", "/kich-hoat")).toBe("https://test.satarobo.vn/kich-hoat");
    expect(urlCongPhuHuynhTuGoc("http://localhost:3000", "/qua-tang")).toBeNull();
    expect(urlCongPhuHuynhTuGoc("không phải url", "/qua-tang")).toBeNull();
    expect(urlCongPhuHuynhTuGoc(null, "/qua-tang")).toBeNull();
  });
});

describe("[EGD-XEM-BO-QUA] [ĐẢO HF5 §3, Owner 19/12/2026] CTA quà trong thư về /goc-gia-dinh của Public Site", () => {
  it("PROD (kể cả gốc là host cổng) ⇒ https://satarobo.vn/goc-gia-dinh; www giữ www; TEST ⇒ test.satarobo.vn/goc-gia-dinh", () => {
    expect(urlXemBoQuaTuGoc("https://satarobo.vn")).toBe("https://satarobo.vn/goc-gia-dinh");
    expect(urlXemBoQuaTuGoc("https://www.satarobo.vn/")).toBe("https://www.satarobo.vn/goc-gia-dinh");
    expect(urlXemBoQuaTuGoc("https://hocvien.satarobo.vn")).toBe("https://satarobo.vn/goc-gia-dinh");
    expect(urlXemBoQuaTuGoc("https://test.satarobo.vn")).toBe("https://test.satarobo.vn/goc-gia-dinh");
  });
  it("dev / host lạ / giả mạo / gốc hỏng ⇒ null (bên gọi ẩn khối, không dựng link giả)", () => {
    for (const g of [null, undefined, "", "http://localhost:3000", "https://evil-satarobo.vn", "https://satarobo.vn.evil.com", "khong-phai-url"]) expect(urlXemBoQuaTuGoc(g), String(g)).toBeNull();
  });
  it("không bao giờ trỏ vào Cổng PH", () => {
    for (const g of ["https://satarobo.vn", "https://hocvien.satarobo.vn", "https://test.satarobo.vn"]) expect(urlXemBoQuaTuGoc(g)).not.toMatch(/hocvien|qua-tang|login|portal/);
  });
});

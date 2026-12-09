import { describe, expect, it } from "vitest";
import { HOSTS_DANG_NHAP_HOP_LE } from "./hosts";
import { kiemTraNguonGoc } from "./nguon-goc-dang-nhap";

const h = (o: Record<string, string>) => new Headers(o);
const HOSTS = HOSTS_DANG_NHAP_HOP_LE;

describe("kiemTraNguonGoc", () => {
  it("[NGDN-01] Origin thuộc tập cho phép (http/https, có cổng khai trong tập) ⇒ qua", () => {
    expect(kiemTraNguonGoc(h({ origin: "https://hocvien.satarobo.vn" }), HOSTS)).toEqual({ ok: true });
    expect(kiemTraNguonGoc(h({ origin: "https://admin.satarobo.vn" }), HOSTS)).toEqual({ ok: true });
    expect(kiemTraNguonGoc(h({ origin: "http://localhost:3000" }), new Set(["localhost:3000"]))).toEqual({ ok: true });
  });

  it("[NGDN-02] Origin lạ / giả tiền tố / giả hậu tố / sai cổng ⇒ chặn", () => {
    for (const o of [
      "https://ke-xau.test",
      "https://hocvien.satarobo.vn.ke-xau.test",
      "https://ke-xau.test/hocvien.satarobo.vn",
      "https://hocvien.satarobo.vn:8443",
      "https://xhocvien.satarobo.vn",
    ]) {
      expect(kiemTraNguonGoc(h({ origin: o }), HOSTS).ok, o).toBe(false); // lý do có thể là origin-la HOẶC origin-khong-doc-duoc (có path) — cả hai đều là chặn
    }
  });

  it("[NGDN-03] Origin: null / không đọc được / scheme lạ ⇒ chặn, KHÔNG rơi về Referer", () => {
    const ref = "https://hocvien.satarobo.vn/login";
    expect(kiemTraNguonGoc(h({ origin: "null", referer: ref }), HOSTS)).toEqual({ ok: false, lyDo: "origin-null" });
    expect(kiemTraNguonGoc(h({ origin: "khong-phai-url", referer: ref }), HOSTS)).toEqual({ ok: false, lyDo: "origin-khong-doc-duoc" });
    expect(kiemTraNguonGoc(h({ origin: "file:///x", referer: ref }), HOSTS)).toEqual({ ok: false, lyDo: "origin-khong-doc-duoc" });
  });

  it("[NGDN-04] Origin lạ + Referer đúng ⇒ vẫn chặn (Origin có mặt thì Origin quyết định)", () => {
    expect(kiemTraNguonGoc(h({ origin: "https://ke-xau.test", referer: "https://hocvien.satarobo.vn/login" }), HOSTS).ok).toBe(false);
  });

  it("[NGDN-05] không có Origin ⇒ xét Referer: đúng host qua, lạ chặn, hỏng chặn", () => {
    expect(kiemTraNguonGoc(h({ referer: "https://satarobo.vn/login?x=1" }), HOSTS)).toEqual({ ok: true });
    expect(kiemTraNguonGoc(h({ referer: "https://ke-xau.test/login" }), HOSTS)).toEqual({ ok: false, lyDo: "referer-la" });
    expect(kiemTraNguonGoc(h({ referer: "///" }), HOSTS)).toEqual({ ok: false, lyDo: "referer-khong-doc-duoc" });
  });

  it("[NGDN-06] thiếu CẢ HAI (hoặc rỗng) ⇒ từ chối — fail-closed", () => {
    expect(kiemTraNguonGoc(h({}), HOSTS)).toEqual({ ok: false, lyDo: "thieu-ca-hai" });
    expect(kiemTraNguonGoc(h({ origin: "", referer: "" }), HOSTS)).toEqual({ ok: false, lyDo: "thieu-ca-hai" });
  });

  it("[NGDN-07] Sec-Fetch-Site: cross-site ⇒ chặn dù Origin đúng; same-origin/same-site/không có ⇒ không ảnh hưởng", () => {
    const o = "https://hocvien.satarobo.vn";
    expect(kiemTraNguonGoc(h({ origin: o, "sec-fetch-site": "cross-site" }), HOSTS)).toEqual({ ok: false, lyDo: "cross-site" });
    expect(kiemTraNguonGoc(h({ origin: o, "sec-fetch-site": "same-origin" }), HOSTS).ok).toBe(true);
    expect(kiemTraNguonGoc(h({ origin: o, "sec-fetch-site": "same-site" }), HOSTS).ok).toBe(true);
  });

  it("[NGDN-08] tập host cho phép dựng từ hosts.ts: đủ 4 khu + www + e-learning, không có host lạ", () => {
    expect([...HOSTS].sort()).toEqual(
      ["admin.satarobo.vn", "e-learning.satarobo.vn", "giaovien.satarobo.vn", "hocvien.satarobo.vn", "satarobo.vn", "www.satarobo.vn"].sort(),
    );
  });

  it("[NGDN-09] Origin: scheme lạ, userinfo, dấu chấm cuối, cổng thừa, path, chữ hoa, khoảng trắng bên trong ⇒ chặn (fail-closed)", () => {
    for (const o of [
      "ftp://hocvien.satarobo.vn",
      "javascript://hocvien.satarobo.vn",
      "wss://hocvien.satarobo.vn",
      "https://ke-xau@hocvien.satarobo.vn", // userinfo: URL.host vẫn đọc ra host đúng — phải chặn riêng
      "https://hocvien.satarobo.vn@ke-xau.test",
      "https://user:mk@hocvien.satarobo.vn",
      "https://hocvien.satarobo.vn.", // dấu chấm cuối
      "https://hocvien.satarobo.vn:443", // cổng mặc định: trình duyệt không bao giờ gửi
      "https://hocvien.satarobo.vn:99999",
      "https://hocvien.satarobo.vn/login", // path: không phải Origin
      "https://hocvien.satarobo.vn/?a=1",
      "https://hocvien.satarobo.vn#x",
      "https://HOCVIEN.satarobo.vn",
      "https:hocvien.satarobo.vn",
      "//hocvien.satarobo.vn",
      "hocvien.satarobo.vn",
      "https://hocvien.satarobo.vn\\ke-xau.test",
    ]) {
      expect(kiemTraNguonGoc(h({ origin: o }), HOSTS).ok, JSON.stringify(o)).toBe(false);
    }
  });

  it("[NGDN-10] Referer cũng không được có userinfo / scheme lạ / host gần giống; có path/query thì vẫn qua", () => {
    for (const r of ["https://ke-xau@hocvien.satarobo.vn/login", "ftp://hocvien.satarobo.vn/login", "https://hocvien.satarobo.vn./login", "https://hocvien.satarobo.vn.ke-xau.test/login"]) {
      expect(kiemTraNguonGoc(h({ referer: r }), HOSTS).ok, r).toBe(false);
    }
    expect(kiemTraNguonGoc(h({ referer: "https://hocvien.satarobo.vn/login?callbackUrl=%2Fportal#x" }), HOSTS).ok).toBe(true);
  });

  it("[NGDN-11] tập host phải khớp CHÍNH XÁC cả cổng: cổng khác tập ⇒ chặn, cổng khai trong tập ⇒ qua", () => {
    expect(kiemTraNguonGoc(h({ origin: "http://localhost:3100" }), new Set(["localhost:3000"])).ok).toBe(false);
    expect(kiemTraNguonGoc(h({ origin: "http://localhost" }), new Set(["localhost:3000"])).ok).toBe(false);
    expect(kiemTraNguonGoc(h({ origin: "http://localhost:3000" }), new Set(["localhost:3000"])).ok).toBe(true);
  });
});

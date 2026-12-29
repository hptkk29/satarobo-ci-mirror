// @vitest-environment node
/** [BM-NGUON-*] Cổng «chỉ nhận yêu cầu từ chính trang của mình» (W13/F1, F3). Hành vi trên route thật: `tests/disc-db/goc-gia-dinh-bao-mat.test.ts`. */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { DUONG_DAN_API_NHAN_QUA } from "../goc-gia-dinh/hop-dong";
import { chanYeuCauNgoaiTrang, laNoiDungJson, lyDoKhongCungNguon } from "./cung-nguon";

const h = (o: Record<string, string>) => new Headers(o);
const HOST = { host: "satarobo.vn" };

describe("[BM-NGUON-01] cùng nguồn gốc", () => {
  it.each([
    ["Sec-Fetch-Site same-origin", { "sec-fetch-site": "same-origin" }],
    ["Origin trùng Host", { ...HOST, origin: "https://satarobo.vn" }],
    ["host máy dev có cổng", { host: "localhost:3300", origin: "http://localhost:3300" }],
    ["host xem trước bất kỳ", { host: "xem-truoc.example.test", origin: "https://xem-truoc.example.test" }],
    ["proxy đổi Host, nối X-Forwarded-Host", { host: "app:3000", "x-forwarded-host": "satarobo.vn", origin: "https://satarobo.vn" }],
  ] as const)("NHẬN · %s", (_t, o) => {
    expect(lyDoKhongCungNguon(h(o))).toBeNull();
  });

  it.each([
    ["cross-site", { "sec-fetch-site": "cross-site", ...HOST, origin: "https://satarobo.vn" }, "KHAC_NGUON_THEO_TRINH_DUYET"],
    ["same-site (subdomain anh em)", { "sec-fetch-site": "same-site" }, "KHAC_NGUON_THEO_TRINH_DUYET"],
    ["none", { "sec-fetch-site": "none" }, "KHAC_NGUON_THEO_TRINH_DUYET"],
    ["thiếu cả hai", HOST, "THIEU_ORIGIN"],
    ["Origin «null»", { ...HOST, origin: "null" }, "ORIGIN_KHONG_KHOP"],
    ["Origin lạ", { ...HOST, origin: "https://ke-xau.example" }, "ORIGIN_KHONG_KHOP"],
    ["đuôi giống", { ...HOST, origin: "https://satarobo.vn.ke-xau.example" }, "ORIGIN_KHONG_KHOP"],
    ["X-Forwarded-Host khách chèn ở ĐẦU không được tin", { ...HOST, "x-forwarded-host": "ke-xau.example, satarobo.vn", origin: "https://ke-xau.example" }, "ORIGIN_KHONG_KHOP"],
  ] as const)("CHẶN · %s", (_t, o, ly) => {
    expect(lyDoKhongCungNguon(h(o))).toBe(ly);
  });
});

describe("[BM-NGUON-02] kiểu nội dung và mã trả về", () => {
  it("chỉ application/json (kèm tham số được)", () => {
    expect(laNoiDungJson(h({ "content-type": "application/json" }))).toBe(true);
    expect(laNoiDungJson(h({ "content-type": "Application/JSON; charset=utf-8" }))).toBe(true);
    for (const k of ["text/plain", "application/x-www-form-urlencoded", "multipart/form-data; boundary=x", "text/plain; application/json", ""]) {
      expect(laNoiDungJson(h({ "content-type": k })), k).toBe(false);
    }
  });

  it("415 khi không phải JSON, 403 khi khác nguồn, null khi đạt", () => {
    const im = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(chanYeuCauNgoaiTrang(h({ "content-type": "text/plain", "sec-fetch-site": "same-origin" }), "x")).toEqual({ status: 415 });
    expect(chanYeuCauNgoaiTrang(h({ "content-type": "application/json", "sec-fetch-site": "cross-site" }), "x")).toEqual({ status: 403 });
    expect(chanYeuCauNgoaiTrang(h({ "content-type": "application/json", "sec-fetch-site": "same-origin" }), "x")).toBeNull();
    expect(im.mock.calls.map((c) => c[0])).toEqual(["[x] từ chối yêu cầu: KHONG_PHAI_JSON", "[x] từ chối yêu cầu: KHAC_NGUON_THEO_TRINH_DUYET"]);
    im.mockRestore();
  });
});

describe("[BM-NGUON-03] mọi nơi trong giao diện gọi ba route có cổng đều gửi JSON bằng đường dẫn TƯƠNG ĐỐI", () => {
  const doc = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

  it.each([
    ["components/public/goc-gia-dinh/khoi-nhan-qua.tsx", "DUONG_DAN_API_NHAN_QUA"],
    ["components/public/cong-thong-tin/hop-de-lai-thong-tin.tsx", "/api/cong-thong-tin/de-lai"],
    ["components/disc/api-client.ts", "/api/disc/luu"],
    ["lib/goc-gia-dinh/dung-nguoi-dung.ts", "/api/goc-gia-dinh/phien"],
    ["lib/goc-gia-dinh/bao-dung-qua.ts", "/api/goc-gia-dinh/qua-su-dung"],
    ["lib/goc-gia-dinh/dung-qua-tai-khoan.ts", "/api/goc-gia-dinh/tai-khoan"],
    ["lib/disc/vao-so-goi.ts", "/api/disc/vao-so"],
    ["lib/goc-gia-dinh/su-kien.ts", "/api/goc-gia-dinh/su-kien"],
    ["components/portal/tu-sach/dung-ke-sach.ts", "/api/portal/tu-sach/ke-sach"],
    ["components/portal/tu-sach/vm.ts", "/api/portal/tu-sach/phuong"],
    ["components/portal/suc-khoe/dung-so-tai-khoan.ts", "/api/portal/suc-khoe/so"],
    // /api/leads không bị cổng này chặn tạo lead, nhưng NÂNG BẬC chỉ khi cùng nguồn gốc ⇒ phải gọi tương đối.
    ["components/public/lien-he-form.tsx", "/api/leads"],
    ["components/public/khoa-hoc/dang-ky-hoc-thu.tsx", "/api/leads"],
    ["components/public/chatbot/chatbot-widget.tsx", "/api/leads"],
  ] as const)("%s", (tep, duong) => {
    const ma = doc(tep);
    const laHang = duong === "DUONG_DAN_API_NHAN_QUA";
    if (laHang) expect(DUONG_DAN_API_NHAN_QUA).toBe("/api/goc-gia-dinh/nhan-qua");
    expect(ma).toMatch(laHang ? /fetch\(DUONG_DAN_API_NHAN_QUA,/ : new RegExp(`['"\`]${duong}['"\`]`));
    expect(ma).not.toMatch(new RegExp(`https?://[^'"\`\\s]+${duong}`));
    expect(ma).toMatch(/['"]content-type['"]:\s*['"]application\/json['"]/i);
  });
});

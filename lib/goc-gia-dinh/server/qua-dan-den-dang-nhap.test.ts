// @vitest-environment node
/** [GGD-QN] Lượt đăng nhập này do món quà nào dẫn tới: đọc trang quay về sau đăng nhập, không đoán theo trang đã xem. */
import { describe, expect, it } from "vitest";
import { dichVaoCong } from "../vao-cong";
import { DUONG_DAN_QUA, NGUON_QUA } from "../hop-dong";
import { duongKemDich } from "@/lib/auth/route-policy";
import { dichCuaLuotDangNhap, quaTuDich } from "./su-kien-may-chu";

/** Hai tên miền của PROD: đăng nhập nằm trọn ở host công khai. */
const HOST = "satarobo.vn";
const h = (o: { referer?: string; cookie?: string }) => new Headers({ host: HOST, ...o });
const ck = (duong: string, tien = "__Secure-") => `a=1; ${tien}authjs.callback-url=${encodeURIComponent(`https://${HOST}${duong}`)}; b=2`;

describe("[GGD-QN]", () => {
  it.each(NGUON_QUA)("%s: mọi đích các nút của quà đang dùng đều quy về đúng quà", (q) => {
    for (const d of [dichVaoCong(q), dichVaoCong(q, { sach: 12 }), DUONG_DAN_QUA(q), `/${q}`]) expect(quaTuDich(d), d).toBe(q);
  });
  it("không phải trang của một món quà ⇒ null, không đoán", () => {
    for (const d of [null, undefined, "", "/", "/dashboard", "/goc-gia-dinh", "/portal/disc", "/disc-la", "/khoa-hoc/disc", "https://la.vn/disc"]) expect(quaTuDich(d), String(d)).toBeNull();
    expect(quaTuDich("/disc/bat-dau")).toBe("disc");
  });
  it("Google trả về (Referer là Google hoặc không có) ⇒ đọc đích Auth.js đã ghi", () => {
    for (const referer of ["https://accounts.google.com/", undefined]) expect(quaTuDich(dichCuaLuotDangNhap(h({ cookie: ck(dichVaoCong("tu-sach")), ...(referer ? { referer } : {}) })))).toBe("tu-sach");
    expect(quaTuDich(dichCuaLuotDangNhap(h({ cookie: ck("/disc?vao=cong", "") })))).toBe("disc");
  });
  it("gửi từ /login hoặc /kich-hoat ⇒ đích trên URL trang đó; KHÔNG lấy cookie của lượt Google bỏ dở", () => {
    const cookie = ck("/disc?vao=cong");
    for (const trang of ["/login", "/kich-hoat"] as const) {
      expect(quaTuDich(dichCuaLuotDangNhap(h({ cookie, referer: `https://${HOST}${duongKemDich(trang, dichVaoCong("suc-khoe"))}` })))).toBe("suc-khoe");
      expect(dichCuaLuotDangNhap(h({ cookie, referer: `https://${HOST}${trang}` }))).toBeNull();
    }
  });
  it("cookie hỏng, trỏ host khác, hoặc không có gì ⇒ null, không ném", () => {
    for (const c of ["authjs.callback-url=%E0%A4%A", "authjs.callback-url=https%3A%2F%2Fla.vn%2Fdisc", ""]) expect(dichCuaLuotDangNhap(h({ cookie: c }))).toBeNull();
    expect(dichCuaLuotDangNhap(new Headers())).toBeNull();
  });
});

// @vitest-environment node
/**
 * [XEM-SOM-*] Token hồ sơ rời URL NGAY lúc tải (trước Sentry.init) và chỉ còn trong biến bộ nhớ. + tracker GA4/Meta không nhận `/disc/xem` kể cả khi có hash.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { BIEU_THUC_JS_LA_RIENG_TU, DUONG_DAN_RIENG_TU, laDuongRiengTu } from "./rieng-tu-duong-dan";
import { giuTokenXemSom, layTokenXem, quenTokenXem } from "./xem-token-som";

const TOK = "v2.cmabc123def456ghi789jkl0.AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-";
const lichSu = () => {
  const replaceState = vi.fn();
  return { state: { n: 1 }, replaceState };
};

afterEach(() => quenTokenXem());

describe("[XEM-SOM-01] giuTokenXemSom", () => {
  it("trên /disc/xem#token ⇒ cất token vào biến, XOÁ fragment (giữ nguyên pathname + search, state)", () => {
    const ls = lichSu();
    giuTokenXemSom({ pathname: "/disc/xem", search: "?a=1", hash: `#${TOK}` }, ls);
    expect(layTokenXem()).toBe(TOK);
    expect(ls.replaceState).toHaveBeenCalledTimes(1);
    expect(ls.replaceState).toHaveBeenCalledWith({ n: 1 }, "", "/disc/xem?a=1");
    expect(JSON.stringify(ls.replaceState.mock.calls)).not.toContain(TOK);
  });
  it("gọi lần hai (fragment đã gỡ) ⇒ KHÔNG mất token đã cất, không replaceState nữa", () => {
    const ls = lichSu();
    giuTokenXemSom({ pathname: "/disc/xem", search: "", hash: `#${TOK}` }, ls);
    giuTokenXemSom({ pathname: "/disc/xem", search: "", hash: "" }, ls);
    expect(layTokenXem()).toBe(TOK);
    expect(ls.replaceState).toHaveBeenCalledTimes(1);
  });
  it.each([["#ngan"], ["#v2.a b.c"], [`#${"x".repeat(300)}`], ["#<script>"]])("fragment hỏng hình dạng %j ⇒ KHÔNG cất, nhưng VẪN xoá khỏi URL (không để rác)", (hash) => {
    const ls = lichSu();
    giuTokenXemSom({ pathname: "/disc/xem", search: "", hash }, ls);
    expect(layTokenXem()).toBeNull();
    expect(ls.replaceState).toHaveBeenCalledTimes(1);
  });
  it.each([["/"], ["/disc"], ["/disc/bat-dau"], ["/goc-gia-dinh"], ["/disc/xemxyz"], ["/portal/disc/xem"]])("đường khác %j ⇒ không đụng URL, không cất gì", (pathname) => {
    const ls = lichSu();
    giuTokenXemSom({ pathname, search: "", hash: `#${TOK}` }, ls);
    expect(layTokenXem()).toBeNull();
    expect(ls.replaceState).not.toHaveBeenCalled();
  });
  it("`/disc/xem/` (dấu / cuối) vẫn là trang này; không fragment ⇒ không làm gì", () => {
    const ls = lichSu();
    giuTokenXemSom({ pathname: "/disc/xem/", search: "", hash: "" }, ls);
    giuTokenXemSom({ pathname: "/disc/xem", search: "", hash: "#" }, ls);
    expect(ls.replaceState).not.toHaveBeenCalled();
    giuTokenXemSom({ pathname: "/disc/xem/", search: "", hash: `#${TOK}` }, ls);
    expect(layTokenXem()).toBe(TOK);
  });
  it("replaceState ném ⇒ KHÔNG ném ra ngoài, token vẫn trong biến", () => {
    const ls = { state: null, replaceState: vi.fn(() => { throw new Error("bị chặn"); }) };
    expect(() => giuTokenXemSom({ pathname: "/disc/xem", search: "", hash: `#${TOK}` }, ls)).not.toThrow();
    expect(layTokenXem()).toBe(TOK);
  });
  it("quenTokenXem xoá biến", () => {
    giuTokenXemSom({ pathname: "/disc/xem", search: "", hash: `#${TOK}` }, lichSu());
    quenTokenXem();
    expect(layTokenXem()).toBeNull();
  });
});

describe("[XEM-SOM-02] tracker GA4/Meta không nhận /disc/xem kể cả khi URL có hash", () => {
  it("danh sách riêng tư có /disc/xem", () => {
    expect(DUONG_DAN_RIENG_TU).toContain("/disc/xem");
  });
  it.each([["/disc/xem"], [`/disc/xem#${TOK}`], [`/disc/xem?x=1#${TOK}`], ["/disc/xem/"], ["/DISC/XEM"]])("laDuongRiengTu(%j) ⇒ true", (p) => {
    expect(laDuongRiengTu(p)).toBe(true);
    expect(laDuongRiengTu(p, "satarobo.vn")).toBe(true);
  });
  it("landing marketing /disc KHÔNG riêng tư (vẫn được đo)", () => {
    expect(laDuongRiengTu("/disc")).toBe(false);
  });
  it("biểu thức inline cho script khởi tạo (chạy trong trình duyệt) cũng true khi pathname=/disc/xem và hash có token", () => {
    const chay = (pathname: string, hash: string) => new Function("location", `return ${BIEU_THUC_JS_LA_RIENG_TU}`)({ hostname: "satarobo.vn", pathname, hash, href: `https://satarobo.vn${pathname}${hash}` });
    expect(chay("/disc/xem", `#${TOK}`)).toBe(true);
    expect(chay("/disc", `#${TOK}`)).toBe(false);
  });
});

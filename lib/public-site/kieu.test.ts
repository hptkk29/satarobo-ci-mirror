// PS-v3 N-2 — khuôn khối/trang và lưới props JSON (ADR-PS-02 §3.2 dòng 1).
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { anhRef, dinhNghiaKhoi, dinhNghiaTrang, dung, timLoiPropsJson, type DinhNghiaKhoi, type KhoiTrongVung } from "./kieu";

const khoiMau = (props: z.ZodType, them: Partial<DinhNghiaKhoi> = {}): DinhNghiaKhoi =>
  dinhNghiaKhoi({
    key: "pub.thu.mau",
    version: 1,
    kind: "SECTION",
    props,
    bindings: [],
    locked: false,
    yeuCau: null,
    Component: () => null,
    ...them,
  });

const heroThu = dinhNghiaKhoi({
  key: "pub.hero.trang-con",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({ tieuDe: z.string().max(120), moTa: z.string().max(300).optional(), anh: anhRef.optional() }),
  bindings: [],
  locked: false,
  yeuCau: null,
  Component: ({ props }) => props.tieuDe,
});

describe("[PUB3-KB-01] dinhNghiaKhoi", () => {
  it("[PUB3-KB-01a] nhận z.strictObject", () => {
    expect(khoiMau(z.strictObject({ a: z.string() })).key).toBe("pub.thu.mau");
    expect(khoiMau(z.strictObject({})).key).toBe("pub.thu.mau");
  });

  it.each([
    ["z.object (lặng lẽ cắt khoá lạ)", z.object({ a: z.string() })],
    ["z.looseObject", z.looseObject({ a: z.string() })],
    ["record", z.record(z.string(), z.unknown())],
    ["z.any", z.any()],
    ["z.string", z.string()],
  ])("[PUB3-KB-01b] từ chối %s", (_ten, schema) => {
    expect(() => khoiMau(schema)).toThrow("props phải là z.strictObject");
  });

  it.each(["hero", "pub", "pub.", "pub.hero", "pub.linh-vat-3d", "Pub.hero", "pub.Hero", "pub.hero_con", "admin.hero"])("[PUB3-KB-01c] từ chối key «%s»", (key) => {
    expect(() => khoiMau(z.strictObject({}), { key })).toThrow("key phải có dạng");
  });

  it.each([0, -1, 1.5, Number.NaN])("[PUB3-KB-01d] từ chối version %s", (version) => {
    expect(() => khoiMau(z.strictObject({}), { version })).toThrow("version");
  });

  it("[PUB3-KB-01e] từ chối khoá binding lặp", () => {
    expect(() => khoiMau(z.strictObject({}), { bindings: ["tin.moi", "tin.moi"] })).toThrow("binding bị lặp");
  });
});

describe("[PUB3-KB-02] dung — lưới props JSON", () => {
  it("[PUB3-KB-02a] props hợp lệ đi qua nguyên vẹn", () => {
    const props = { tieuDe: "Về chúng tôi", anh: { loai: "thiet-ke", id: "029a284702854cdb0fb142cbce5bc3fb" } } as const;
    expect(dung(heroThu, props).props).toStrictEqual(props);
  });

  it("[PUB3-KB-02b] khoá lạ ở gốc ⇒ ném", () => {
    const them = { tieuDe: "a", khac: 1 };
    expect(() => dung(heroThu, them)).toThrow("props không hợp lệ");
  });

  it("[PUB3-KB-02c] z.object LỒNG cắt mất khoá ⇒ ném", () => {
    const khoi = khoiMau(z.strictObject({ the: z.array(z.object({ ten: z.string() })) }));
    expect(() => dung(khoi, { the: [{ ten: "a", thua: 1 }] })).toThrow("props.the.0.thua bị schema cắt bỏ");
  });

  it("[PUB3-KB-02d] trường tuỳ chọn khai rõ `undefined` ⇒ ném (JSON làm rơi khoá)", () => {
    expect(() => dung(heroThu, { tieuDe: "a", moTa: undefined })).toThrow("props.moTa: kiểu «undefined»");
  });

  const mangThungCoThem = () => {
    const a: unknown[] = new Array(3);
    a[0] = 1;
    a[2] = 3;
    return Object.assign(a, { x: 1 }); // 2 chỉ số + 1 thuộc tính = đúng bằng length
  };
  class MangCon extends Array<number> {}

  it.each([
    ["khoá symbol", { [Symbol("k")]: 1 }, "props.x: có khoá symbol (JSON bỏ khoá này)"],
    ["mảng thủng kèm thuộc tính thêm", mangThungCoThem(), "props.x[1]: mảng thưa (ô thủng)"],
    ["mảng đặc kèm thuộc tính thêm", Object.assign([1], { x: 1 }), "props.x: mảng có thuộc tính ngoài chỉ số"],
    ["lớp con của Array", MangCon.from([1, 2]), "props.x: không phải mảng thuần (lớp con của Array)"],
  ])("[PUB3-KB-02h] đúng nhánh, đúng câu báo: %s", (_ten, giaTri, cau) => {
    expect(timLoiPropsJson({ x: giaTri })).toBe(cau);
  });

  const vong: Record<string, unknown> = {};
  vong.minh = vong;
  it.each([
    ["hàm", () => 1],
    ["React element", createElement("div")],
    ["Date", new Date(0)],
    ["Map", new Map()],
    ["bigint", BigInt(1)],
    ["symbol", Symbol("x")],
    ["khoá symbol", { [Symbol("k")]: 1 }],
    ["NaN", Number.NaN],
    ["Infinity", Number.POSITIVE_INFINITY],
    ["-0", -0],
    ["mảng thưa", new Array(2)],
    ["undefined trong mảng", [undefined]],
    ["tham chiếu vòng", vong],
    ["className lồng", { a: [{ className: "x" }] }],
    ["style", { style: {} }],
    ["thẻ HTML", "xin <b>chào</b>"],
    ["thẻ tự đóng", "a<br/>b"],
    ["thẻ script có thuộc tính", "<script src=x>"],
    ["chú thích HTML", "<!-- ẩn -->"],
  ])("[PUB3-KB-02e] schema lỏng cũng không lọt: %s", (_ten, giaTri) => {
    const khoi = khoiMau(z.strictObject({ x: z.custom<unknown>(() => true) }));
    expect(() => dung(khoi, { x: giaTri })).toThrow(/^Khối «pub\.thu\.mau»: props\.x/);
  });

  it.each(["**đậm** và [liên kết](/khoa-hoc)", "<https://satarobo.vn>", "<a@satarobo.vn>", "5 < 7 > 3", "> trích dẫn"])(
    "[PUB3-KB-02f] Markdown thường không bị coi là HTML: %s",
    (chuoi) => {
      expect(timLoiPropsJson({ x: chuoi })).toBeNull();
    },
  );

  it("[PUB3-KB-02g] cùng một đối tượng dùng hai chỗ KHÔNG phải vòng", () => {
    const chung = { a: 1 };
    expect(timLoiPropsJson({ x: chung, y: chung })).toBeNull();
  });
});

describe("[PUB3-KB-03] anhRef chỉ nhận tham chiếu", () => {
  it.each([
    { loai: "thiet-ke", id: "659c303937fe76b0d2be11b04c59889e" },
    { loai: "noi-dung", khoa: "tin-tuc/2026/bia-01.webp" },
  ])("[PUB3-KB-03a] nhận %o", (v) => {
    expect(anhRef.safeParse(v).success).toBe(true);
  });

  it.each([
    { loai: "thiet-ke", id: "https://x.vn/a.png" },
    { loai: "thiet-ke", id: "../a" },
    { loai: "noi-dung", khoa: "https://x.vn/a.png" },
    { loai: "noi-dung", khoa: "//x.vn/a.png" },
    { loai: "noi-dung", khoa: "/a.png" },
    { loai: "noi-dung", khoa: "data:image/png;base64,AA" },
    { loai: "noi-dung", khoa: "a/../b" },
    { loai: "noi-dung", khoa: "a//b" },
    { loai: "noi-dung", khoa: "a.png", url: "https://x.vn" },
    { loai: "url", khoa: "a.png" },
  ])("[PUB3-KB-03b] từ chối %o", (v) => {
    expect(anhRef.safeParse(v).success).toBe(false);
  });
});

describe("[PUB3-KB-04] dinhNghiaTrang", () => {
  const trang = () =>
    dinhNghiaTrang({
      key: "ve-chung-toi",
      route: "/ve-chung-toi",
      zones: { main: [dung(heroThu, { tieuDe: "Một" }), dung(heroThu, { tieuDe: "Hai", moTa: "**Markdown**" })] },
    });

  // KB-04a đi HAI đường với cùng bộ props xấu. Đường tự dựng do DẤU chặn; đường qua `dung()` (schema lỏng) chỉ còn LƯỚI
  // trong `dung` chặn ⇒ gỡ `timLoiPropsJson` / `timKhoaBiCat` ở đó là ca này đỏ.
  const khoiLong = khoiMau(z.strictObject({ x: z.custom<unknown>(() => true) }));
  const khoiLongObject = khoiMau(z.strictObject({ x: z.object({ a: z.number() }) }));

  it.each([
    ["hàm", khoiLong, { x: () => 1 }, "props.x: kiểu «function» không phải JSON"],
    ["chuỗi HTML", khoiLong, { x: "<b>đậm</b>" }, "props.x: chuỗi chứa HTML"],
    ["hàm + chuỗi HTML", khoiLong, { x: { bam: (): number => 1, chu: "<b>đậm</b>" } }, "props.x.bam: kiểu «function» không phải JSON"],
    ["khoá thừa trong object lồng", khoiLongObject, { x: { a: 1, bam: (): number => 1 } }, "props.x.bam bị schema cắt bỏ"],
  ])("[PUB3-KB-04a] props xấu không vào được trang: %s", (_ten, khoi, props, cauCuaLuoi) => {
    const trangVoi = (muc: () => KhoiTrongVung) => () => dinhNghiaTrang({ key: "a", route: "/a", zones: { main: [muc()] } });
    expect(trangVoi(() => ({ khoi, props }))).toThrow("mục main[0] không do dung() tạo");
    expect(trangVoi(() => dung(khoi, props))).toThrow(cauCuaLuoi);
  });

  it("[PUB3-KB-04e] trang hợp lệ: JSON round-trip props của mọi khối bằng đúng bản gốc", () => {
    const ds = trang().zones.main;
    expect(ds).toHaveLength(2);
    // `toStrictEqual`, không `toEqual`: `toEqual` coi khoá mang `undefined` như vắng mặt ⇒ xanh giả.
    for (const o of ds) expect(JSON.parse(JSON.stringify(o.props))).toStrictEqual(o.props);
  });

  it("[PUB3-KB-04b] vùng lạ (header…) ⇒ ném", () => {
    const zones = { main: [], header: [] };
    expect(() => dinhNghiaTrang({ key: "a", route: "/a", zones })).toThrow("chỉ có vùng «main»");
  });

  it("[PUB3-KB-04c] hai khối KHÁC nhau cùng key trong một trang ⇒ ném", () => {
    const a = khoiMau(z.strictObject({}));
    const b = khoiMau(z.strictObject({}), { version: 2 });
    expect(() => dinhNghiaTrang({ key: "a", route: "/a", zones: { main: [dung(a, {}), dung(b, {})] } })).toThrow("cùng key");
  });

  it("[PUB3-KB-04d] key trang sai dạng, route thiếu «/» ⇒ ném", () => {
    expect(() => dinhNghiaTrang({ key: "*", route: "/a", zones: { main: [] } })).toThrow("key");
    expect(() => dinhNghiaTrang({ key: "a", route: "a" as `/${string}`, zones: { main: [] } })).toThrow("route");
  });
});

describe("[PUB3-KB-05] chỉ thứ đã qua cổng mới đi tiếp", () => {
  const khongDau: DinhNghiaKhoi = {
    key: "pub.thu.tu-dung",
    version: 1,
    kind: "SECTION",
    props: z.strictObject({}),
    bindings: [],
    locked: false,
    yeuCau: null,
    Component: () => null,
  };

  it("[PUB3-KB-05a] dung từ chối định nghĩa tự dựng, dù nội dung hợp lệ", () => {
    expect(() => dung(khongDau, {})).toThrow("định nghĩa khối chưa qua dinhNghiaKhoi");
  });

  it("[PUB3-KB-05b] dung từ chối BẢN CHÉP của định nghĩa đã kiểm", () => {
    expect(() => dung({ ...heroThu }, { tieuDe: "a" })).toThrow("định nghĩa khối chưa qua dinhNghiaKhoi");
  });

  const trangVoi = (muc: KhoiTrongVung) => () =>
    dinhNghiaTrang({ key: "a", route: "/a", zones: { main: [dung(heroThu, { tieuDe: "đầu" }), muc] } });

  it("[PUB3-KB-05c] dinhNghiaTrang từ chối entry tự dựng, dù props tốt và khối đã kiểm", () => {
    expect(trangVoi({ khoi: dung(heroThu, { tieuDe: "a" }).khoi, props: { tieuDe: "a" } })).toThrow("mục main[1] không do dung() tạo");
  });

  it("[PUB3-KB-05d] dinhNghiaTrang từ chối BẢN CHÉP của entry (kể cả thay props)", () => {
    const that = dung(heroThu, { tieuDe: "a" });
    expect(trangVoi({ ...that })).toThrow("không do dung() tạo");
    expect(trangVoi({ ...that, props: { tieuDe: () => 1 } })).toThrow("không do dung() tạo");
  });

  it("[PUB3-KB-05e] ô thủng trong main cũng bị từ chối", () => {
    const main: KhoiTrongVung[] = new Array(1);
    expect(() => dinhNghiaTrang({ key: "a", route: "/a", zones: { main } })).toThrow("mục main[0] không do dung() tạo");
  });
});

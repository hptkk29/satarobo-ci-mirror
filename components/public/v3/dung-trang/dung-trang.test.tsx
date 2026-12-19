// PS-v3 N-3 — DungTrang: thứ tự vùng, gom + khử trùng binding, một Promise.all, cờ, loader thiếu, props bị sửa.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { dinhNghiaKhoi, dinhNghiaTrang, dung, type DuLieuKhoi } from "@/lib/public-site/kieu";
import { DungTrang, type BangNapBinding } from "./index";

const nhatKy: { key: string; data: DuLieuKhoi }[] = [];

function khoiGia(key: string, bindings: string[] = [], yeuCau: (() => boolean) | null = null) {
  return dinhNghiaKhoi({
    key,
    version: 1,
    kind: "SECTION",
    props: z.strictObject({ chu: z.string() }),
    bindings,
    locked: false,
    yeuCau,
    Component: ({ props, data }) => {
      nhatKy.push({ key, data });
      return <p>{props.chu}</p>;
    },
  });
}

const A = khoiGia("pub.thu.a", ["tin.moi", "co-so.tat-ca"]);
const B = khoiGia("pub.thu.b", ["tin.moi"]);
const C = khoiGia("pub.thu.c");

const trangCua = (...main: ReturnType<typeof dung>[]) => dinhNghiaTrang({ key: "thu", route: "/thu", zones: { main } });

const loaderDem = () => {
  const dem = {
    "tin.moi": vi.fn(async () => ["tin"]),
    "co-so.tat-ca": vi.fn(async () => ["co-so"]),
    "thua.khong-ai-dung": vi.fn(async () => null),
  };
  return dem;
};

const ve = async (trang: ReturnType<typeof trangCua>, nap?: BangNapBinding) => {
  nhatKy.length = 0;
  return renderToStaticMarkup(<>{await DungTrang({ trang, nap })}</>);
};

describe("[PUB3-DT-01] thứ tự vùng", () => {
  it("[PUB3-DT-01a] vẽ đúng thứ tự khai trong zones.main, kể cả khối lặp", async () => {
    const html = await ve(trangCua(dung(C, { chu: "một" }), dung(A, { chu: "hai" }), dung(C, { chu: "ba" }), dung(B, { chu: "bốn" })), loaderDem());
    expect([...html.matchAll(/<p>([^<]+)<\/p>/g)].map((m) => m[1])).toEqual(["một", "hai", "ba", "bốn"]);
    expect([...html.matchAll(/data-pub3-khoi="([^"]+)"/g)].map((m) => m[1])).toEqual(["pub.thu.c", "pub.thu.a", "pub.thu.c", "pub.thu.b"]);
  });

  it("[PUB3-DT-01b] gốc bọc .pub3 và mang data-pub3 = khoá trang", async () => {
    const html = await ve(trangCua(dung(C, { chu: "x" })));
    expect(html).toMatch(/^<div class="pub3[^"]*" data-pub3="thu">/);
  });
});

describe("[PUB3-DT-02] binding", () => {
  it("[PUB3-DT-02a] mỗi khoá duy nhất được gọi đúng MỘT lần; số lượt gọi = số khoá khác nhau", async () => {
    const nap = loaderDem();
    await ve(trangCua(dung(A, { chu: "1" }), dung(B, { chu: "2" }), dung(A, { chu: "3" })), nap);
    expect(nap["tin.moi"]).toHaveBeenCalledTimes(1);
    expect(nap["co-so.tat-ca"]).toHaveBeenCalledTimes(1);
    expect(nap["thua.khong-ai-dung"]).not.toHaveBeenCalled();
    expect(Object.values(nap).reduce((s, f) => s + f.mock.calls.length, 0)).toBe(2);
  });

  it("[PUB3-DT-02b] loader nhận ngữ cảnh site làm đối số đầu", async () => {
    const nap = loaderDem();
    await ve(trangCua(dung(B, { chu: "1" })), nap);
    expect(nap["tin.moi"]!.mock.calls[0]).toEqual([{ siteKey: "satarobo" }]);
  });

  it("[PUB3-DT-02c] mỗi khối chỉ nhận dữ liệu của khoá nó khai", async () => {
    await ve(trangCua(dung(A, { chu: "1" }), dung(B, { chu: "2" }), dung(C, { chu: "3" })), loaderDem());
    expect(nhatKy).toEqual([
      { key: "pub.thu.a", data: { "tin.moi": ["tin"], "co-so.tat-ca": ["co-so"] } },
      { key: "pub.thu.b", data: { "tin.moi": ["tin"] } },
      { key: "pub.thu.c", data: {} },
    ]);
  });

  it("[PUB3-DT-02d] hai khối khoá rời nhau: MỌI loader được gọi trước khi cái nào xong (một Promise.all, không nối đuôi)", async () => {
    const G = khoiGia("pub.thu.g", ["khac.rieng"]);
    const daGoi: string[] = [];
    const mo: (() => void)[] = [];
    const cho = (ten: string) => () => {
      daGoi.push(ten);
      return new Promise<string>((xong) => mo.push(() => xong(ten)));
    };
    const chay = DungTrang({
      trang: trangCua(dung(A, { chu: "1" }), dung(G, { chu: "2" })),
      nap: { "tin.moi": cho("tin"), "co-so.tat-ca": cho("co-so"), "khac.rieng": cho("khac") },
    });
    // Để vi tác vụ + macrotask chạy hết: nếu nạp nối đuôi thì chỉ loader đầu đã được gọi vì nó chưa resolve.
    await new Promise((r) => setTimeout(r, 0));
    expect(daGoi.sort()).toEqual(["co-so", "khac", "tin"]);
    expect(mo).toHaveLength(3);
    mo.forEach((f) => f());
    await chay;
  });

  it("[PUB3-DT-02e] thiếu loader ⇒ ném, và không loader nào chạy", async () => {
    const tin = vi.fn(async () => 1);
    await expect(ve(trangCua(dung(A, { chu: "1" })), { "tin.moi": tin })).rejects.toThrow("thiếu loader cho binding co-so.tat-ca");
    expect(tin).not.toHaveBeenCalled();
  });

  it("[PUB3-DT-02f] khoá trùng tên thuộc tính của Object.prototype không được coi là đã có loader", async () => {
    const D = khoiGia("pub.thu.d", ["toString"]);
    await expect(ve(trangCua(dung(D, { chu: "1" })))).rejects.toThrow("thiếu loader cho binding toString");
  });

  it("[PUB3-DT-02g] lỗi của loader đi thẳng ra ngoài", async () => {
    await expect(ve(trangCua(dung(B, { chu: "1" })), { "tin.moi": async () => Promise.reject(new Error("hỏng nguồn")) })).rejects.toThrow("hỏng nguồn");
  });
});

describe("[PUB3-DT-03] cờ và kiểm lại props", () => {
  it("[PUB3-DT-03a] yeuCau() sai: không vẽ khối và không nạp binding của nó", async () => {
    const co = vi.fn(() => false);
    const E = khoiGia("pub.thu.e", ["an.rieng"], co);
    const rieng = vi.fn(async () => 1);
    const html = await ve(trangCua(dung(E, { chu: "ẩn" }), dung(C, { chu: "hiện" })), { "an.rieng": rieng });
    expect(html).not.toContain("ẩn");
    expect(html).toContain("hiện");
    expect(rieng).not.toHaveBeenCalled();
    expect(co).toHaveBeenCalledTimes(1);
  });

  it("[PUB3-DT-03b] yeuCau() đúng: vẽ bình thường", async () => {
    const F = khoiGia("pub.thu.f", [], () => true);
    expect(await ve(trangCua(dung(F, { chu: "bật" })))).toContain("bật");
  });

  it("[PUB3-DT-03c] props bị sửa SAU dung() thành thứ không phải JSON ⇒ ném", async () => {
    const lerng = dinhNghiaKhoi({
      key: "pub.thu.long",
      version: 1,
      kind: "SECTION",
      props: z.strictObject({ x: z.custom<unknown>(() => true) }),
      bindings: [],
      locked: false,
      yeuCau: null,
      Component: () => null,
    });
    const muc = dung(lerng, { x: "ổn" });
    (muc.props as { x: unknown }).x = "<b>chèn sau</b>";
    await expect(ve(trangCua(muc))).rejects.toThrow("chuỗi chứa HTML");
  });

  it("[PUB3-DT-03d] trang tự dựng (không qua dinhNghiaTrang) với props sai schema ⇒ ném", async () => {
    const gia = { key: "thu", route: "/thu" as const, zones: { main: [{ khoi: C, props: { chu: 5 } }] } };
    await expect(ve(gia)).rejects.toThrow("không còn hợp lệ");
  });
});

// PS-v3 N-3 — mọi khối chung có props mẫu: JSON round-trip, khoá không trùng, trang mẫu vẽ được.
import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DungTrang } from "@/components/public/v3/dung-trang";
import type { DinhNghiaKhoi } from "@/lib/public-site/kieu";
import { metadata } from "./page";
import { trangMau } from "./mau";

// Chỉ khối CHUNG (làn NỀN). Khối của làn miền có props mẫu và lưới của làn đó.
const THU_MUC = resolve(process.cwd(), "components/public/v3/sections/chung");
const TEP = readdirSync(THU_MUC, { recursive: true, encoding: "utf8" })
  .map((f) => f.replace(/\\/g, "/"))
  .filter((f) => f.endsWith("/dinh-nghia.ts"));

/** Nạp THẬT mọi `dinh-nghia.ts` đang có trên đĩa ⇒ khối mới thêm vào mà quên props mẫu là đỏ. */
async function moiKhoi(): Promise<DinhNghiaKhoi[]> {
  const mo = await Promise.all(TEP.map((f) => import(/* @vite-ignore */ resolve(THU_MUC, f)) as Promise<Record<string, unknown>>));
  return mo.flatMap((m) => Object.values(m) as DinhNghiaKhoi[]);
}

describe("[PUB3-MAU-01] khối chung", () => {
  it("[PUB3-MAU-01a] khoá không trùng, dạng pub.<nhóm>.<tên>", async () => {
    const khoa = (await moiKhoi()).map((k) => k.key);
    expect(khoa.length).toBe(TEP.length);
    expect(new Set(khoa).size).toBe(khoa.length);
    expect([...khoa].sort()).toEqual(["pub.chung.dau-trang", "pub.chung.hoi-dap", "pub.chung.keu-goi", "pub.chung.luoi-the"]);
  });

  it("[PUB3-MAU-01b] khối nào cũng có mặt trong trang mẫu", async () => {
    const trongMau = new Set(trangMau.zones.main.map((m) => m.khoi.key));
    expect((await moiKhoi()).map((k) => k.key).filter((k) => !trongMau.has(k))).toEqual([]);
  });

  it("[PUB3-MAU-01c] JSON round-trip props mẫu của mọi khối", () => {
    expect(trangMau.zones.main.length).toBeGreaterThanOrEqual(4);
    // `toStrictEqual`: `toEqual` coi khoá mang `undefined` như vắng mặt.
    for (const m of trangMau.zones.main) expect(JSON.parse(JSON.stringify(m.props)), m.khoi.key).toStrictEqual(m.props);
  });
});

/** Mọi đường tới một trường `href` (chuỗi) trong props. */
function duongToiHref(v: unknown, duong: (string | number)[] = []): (string | number)[][] {
  if (Array.isArray(v)) return v.flatMap((x, i) => duongToiHref(x, [...duong, i]));
  if (v && typeof v === "object") {
    return Object.entries(v).flatMap(([k, x]) => (k === "href" && typeof x === "string" ? [[...duong, k]] : duongToiHref(x, [...duong, k])));
  }
  return [];
}

function thayTai(goc: unknown, duong: (string | number)[], giaTri: string): unknown {
  const ban = structuredClone(goc) as Record<string | number, unknown>;
  let con = ban;
  for (const k of duong.slice(0, -1)) con = con[k] as Record<string | number, unknown>;
  con[duong[duong.length - 1]!] = giaTri;
  return ban;
}

describe("[PUB3-NG-05] props liên kết của từng khối", () => {
  it("[PUB3-NG-05a] chèn «javascript:alert(1)» vào TỪNG trường href của props mẫu ⇒ safeParse lỗi", async () => {
    const khoi = await moiKhoi();
    let tong = 0;
    for (const k of khoi) {
      const mau = trangMau.zones.main.filter((m) => m.khoi.key === k.key);
      expect(mau.length, `${k.key} có props mẫu`).toBeGreaterThan(0);
      for (const m of mau) {
        expect(k.props.safeParse(m.props).success, `${k.key}: props mẫu hợp lệ`).toBe(true);
        for (const d of duongToiHref(m.props)) {
          tong++;
          expect(k.props.safeParse(thayTai(m.props, d, "javascript:alert(1)")).success, `${k.key} ${d.join(".")}`).toBe(false);
        }
      }
    }
    expect(tong).toBeGreaterThanOrEqual(8);
  });

  it("[PUB3-NG-05b] có ảnh mà thiếu anhAlt ⇒ lỗi; kem-anh thiếu ảnh ⇒ lỗi; gon kèm ảnh ⇒ lỗi", async () => {
    const khoi = new Map((await moiKhoi()).map((k) => [k.key, k]));
    const lt = khoi.get("pub.chung.luoi-the")!;
    const kg = khoi.get("pub.chung.keu-goi")!;
    const mauCua = (key: string) => trangMau.zones.main.filter((m) => m.khoi.key === key).map((m) => m.props as Record<string, unknown>);
    const the = (mauCua("pub.chung.luoi-the")[0]!.the as Record<string, unknown>[]).find((t) => t.anh)!;
    const luoi = mauCua("pub.chung.luoi-the")[0]!;
    const boAlt = { ...luoi, the: [{ ...the, anhAlt: undefined }] };
    expect(lt.props.safeParse(boAlt).success).toBe(false);
    expect(lt.props.safeParse({ ...luoi, the: [{ ...the, anhAlt: "" }] }).success).toBe(false);
    expect(lt.props.safeParse({ ...luoi, the: [the] }).success).toBe(true);

    const kemAnh = mauCua("pub.chung.keu-goi").find((p) => p.bienThe === "kem-anh")!;
    const gon = mauCua("pub.chung.keu-goi").find((p) => p.bienThe === "gon")!;
    expect(kg.props.safeParse(kemAnh).success).toBe(true);
    expect(kg.props.safeParse({ ...kemAnh, anhAlt: undefined }).success).toBe(false);
    expect(kg.props.safeParse({ ...kemAnh, anh: undefined, anhAlt: undefined }).success).toBe(false);
    expect(kg.props.safeParse({ ...gon, anh: kemAnh.anh, anhAlt: "x" }).success).toBe(false);
    expect(kg.props.safeParse(gon).success).toBe(true);
  });
});

describe("[PUB3-MAU-02] trang mẫu vẽ ra HTML", () => {
  const html = async () => renderToStaticMarkup(<>{await DungTrang({ trang: trangMau })}</>);

  it("[PUB3-MAU-02a] đúng một h1; mỗi khối còn lại có h2", async () => {
    const s = await html();
    expect(s.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(s.match(/<h2[\s>]/g)).toHaveLength(4);
  });

  it("[PUB3-MAU-02b] hỏi đáp: dùng <details>, chỉ câu đầu mở sẵn", async () => {
    const s = await html();
    expect(s.match(/<details[^>]*>/g)).toHaveLength(4);
    expect(s.match(/<details[^>]*\sopen=""/g)).toHaveLength(1);
  });

  it("[PUB3-MAU-02c] đường dẫn: mục cuối mang aria-current, không phải liên kết", async () => {
    expect(await html()).toContain('<span aria-current="page">Trang mẫu</span>');
  });

  it("[PUB3-MAU-02d] thẻ không có ảnh hiện ô giữ chỗ; ảnh thiết kế đi qua PubAnh", async () => {
    const s = await html();
    expect(s.match(/Ảnh đang cập nhật/g)).toHaveLength(2); // hai thẻ không ảnh; khối kêu gọi kèm ảnh có ảnh thật
    expect(s).toContain("2e4a9309e1a6bfcb633b68ee102428e9");
  });

  it("[PUB3-MAU-02e] trang kiểm khai noindex", () => {
    expect(metadata.robots).toStrictEqual({ index: false, follow: false });
  });
});

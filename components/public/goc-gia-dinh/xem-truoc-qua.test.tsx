// @vitest-environment jsdom
/**
 * [GGD-XT] Ảnh xem trước trong lời mời còn khớp món quà ĐANG CÓ. Mỗi món được dựng lại bằng component thật; «vân tay» = chữ và danh sách ảnh
 * của đúng phần được chụp. Lệch ⇒ chạy lại `node scripts/goc-gia-dinh/sinh-anh-xem-truoc.mjs` (kịch bản đó dùng chính tệp này để xuất DOM:
 * đặt `RA_XEM_TRUOC=<thư mục>` thì ca đầu ghi HTML + vân tay ra đó thay vì so).
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { NGUON_QUA } from "@/lib/goc-gia-dinh/hop-dong";
import { CATALOG_QUA } from "@/lib/goc-gia-dinh/qua/catalog";
import { duongDanAnhXemTruoc, KICH_XEM_TRUOC, MON_CO_ANH_XEM_TRUOC, PHAN_CHUP_THU } from "@/lib/goc-gia-dinh/xem-truoc";
import { RENDERER_QUA } from "./qua/registry";
import vanTayDaLuu from "./xem-truoc-van-tay.json";

afterEach(cleanup);

/** Phần được chụp: trang in đầu tiên, hoặc ô xem của thẻ / hình nền. */
const PHAN_CHUP = ".ggd-trang-in, .dv2-the-xem, .dv2-nen-xem";
const DS = NGUON_QUA.flatMap((nguon) => MON_CO_ANH_XEM_TRUOC[nguon].map((id) => ({ nguon, id, khoa: `${nguon}-${id}` })));

function dungMon(nguon: (typeof NGUON_QUA)[number], id: string) {
  const mon = CATALOG_QUA[nguon].mon.find((m) => m.id === id)!;
  const R = RENDERER_QUA[nguon][id]!;
  const { container } = render(<R mon={mon} />);
  const phan = container.querySelectorAll(PHAN_CHUP)[PHAN_CHUP_THU[`${nguon}-${id}`] ?? 0]!;
  const anh = [...phan.querySelectorAll("img")].map((i) => decodeURIComponent(i.getAttribute("src") ?? "").replace(/&.*$/, ""));
  const noiDung = `${(phan.textContent ?? "").replace(/\s+/g, " ").trim()}|${anh.join(",")}`;
  return { html: container.innerHTML, vanTay: createHash("sha256").update(noiDung).digest("hex").slice(0, 16), noiDung };
}

/** Kích thước ghi trong tệp WebP (VP8 lossy — đúng loại kịch bản xuất ra). */
function kichThuocWebp(b: Buffer): { rong: number; cao: number } {
  expect(b.toString("ascii", 0, 4)).toBe("RIFF");
  expect(b.toString("ascii", 8, 12)).toBe("WEBP");
  const i = b.indexOf("VP8 ", 12, "ascii");
  expect(i, "không phải WebP lossy").toBeGreaterThan(0);
  return { rong: b.readUInt16LE(i + 14) & 0x3fff, cao: b.readUInt16LE(i + 16) & 0x3fff };
}

describe("[GGD-XT-01] vân tay phần được chụp", () => {
  it("mỗi ảnh còn khớp nội dung món hiện tại", () => {
    const ra = process.env.RA_XEM_TRUOC;
    const hienTai: Record<string, string> = {};
    for (const { nguon, id, khoa } of DS) {
      const m = dungMon(nguon, id);
      expect(m.noiDung.length, khoa).toBeGreaterThan(5);
      hienTai[khoa] = m.vanTay;
      if (ra) writeFileSync(`${ra}/${khoa}.html`, m.html);
      cleanup();
    }
    if (ra) {
      writeFileSync(`${ra}/van-tay.json`, `${JSON.stringify(hienTai, null, 2)}\n`);
      writeFileSync(`${ra}/phan-chup.json`, JSON.stringify(PHAN_CHUP_THU));
      return;
    }
    expect(hienTai).toEqual(vanTayDaLuu);
  });
});

describe("[GGD-XT-02] danh sách ảnh khớp danh mục và tệp thật", () => {
  it("chỉ món ĐANG BẬT trong danh mục, không phải trò chơi, không phải hồ sơ dựng từ kết quả của bé", () => {
    for (const { nguon, id, khoa } of DS) {
      const mon = CATALOG_QUA[nguon].mon.find((m) => m.id === id);
      expect(mon, khoa).toBeDefined();
      expect(mon!.bat, khoa).toBe(true);
      expect(mon!.loai, khoa).not.toBe("choi");
      expect(id).not.toBe("ho-so-robot");
    }
  });
  it("tệp có thật, đúng 300×400, mỗi tệp không quá 30 KB", () => {
    for (const { nguon, id, khoa } of DS) {
      const duong = resolve(process.cwd(), `public${duongDanAnhXemTruoc(nguon, id)}`);
      expect(existsSync(duong), khoa).toBe(true);
      const b = readFileSync(duong);
      expect(kichThuocWebp(b), khoa).toEqual({ rong: KICH_XEM_TRUOC.rong, cao: KICH_XEM_TRUOC.cao });
      expect(b.length, khoa).toBeLessThanOrEqual(30 * 1024);
    }
  });
});

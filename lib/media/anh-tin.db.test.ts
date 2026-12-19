// lib/media/anh-tin.db.test.ts — kho ảnh tin tức + phục vụ công khai trên Postgres THẬT (cục bộ, KHÔNG tunnel). Chạy: `pnpm test:news-db`.
// Chỉ tạo rồi xoá hàng/tệp của chính nó (thư mục tạm riêng + tiền tố slug riêng) — không TRUNCATE, không resetDb.
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { RUN_DB_TESTS } from "../../tests/_helpers/db-gate";
import { GET as GET_CONG_KHAI } from "@/app/api/news-media/[...key]/route";
import { db } from "@/lib/db";
import { donDepNews } from "@/lib/news/don-dep";
import { createNews, saveNews, transitionNews, type Principal } from "@/lib/news/service";
import { chayViec, luuAnhTin } from "./anh-tin";
import { khoMacDinh } from "./local-disk-store";
import { MediaError, type MediaStore } from "./store";

const RUN = `tmedia-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const nguoi: Principal = { kind: "user", id: "test-user-1", name: "Người Soạn" };
const duyetVien: Principal = { kind: "user", id: "test-user-2", name: "Người Duyệt" };
const dir = mkdtempSync(path.join(tmpdir(), "news-media-db-"));
const batDau = new Date();

async function anh(mau: number, w = 120, h = 80, exif = false): Promise<Buffer> {
  let s = sharp({ create: { width: w, height: h, channels: 3, background: { r: mau % 256, g: (mau * 7) % 256, b: (mau * 13) % 256 } } }).jpeg();
  if (exif) s = s.withExif({ IFD0: { Copyright: "BI-MAT-TAC-GIA" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "16/1 3/1 0/1" } });
  return s.toBuffer();
}
const loi = async (fn: () => unknown): Promise<MediaError> => {
  try {
    await fn();
  } catch (e) {
    if (e instanceof MediaError) return e;
    throw e;
  }
  throw new Error("đáng lẽ phải ném MediaError");
};
async function tt(p: Principal, action: "approve" | "publish", id: string) {
  const v = (await db.news.findUniqueOrThrow({ where: { id }, select: { currentVersion: true } })).currentVersion;
  return transitionNews(p, action, id, { expectedVersion: v });
}
const noiDung = (src: string | null, alt = "Ảnh thử") => ({
  version: 1,
  blocks: [
    { type: "paragraph", children: [{ type: "text", text: "nội dung" }] },
    ...(src ? [{ type: "image", src, alt }] : []),
  ],
});
const bai = (suffix: string, src: string | null, extra: Record<string, unknown> = {}) => ({ title: `${RUN} ${suffix}`, excerpt: "Tóm tắt", content: noiDung(src), ...extra });
const goiCongKhai = (key: string, headers: Record<string, string> = {}) =>
  GET_CONG_KHAI(new Request(`http://localhost/api/news-media/${key}`, { headers }), { params: Promise.resolve({ key: key.split("/") }) });

describe.skipIf(!RUN_DB_TESTS)("Kho ảnh tin tức — DB thật", () => {
  const ids: string[] = [];
  beforeAll(() => {
    process.env.NEWS_MEDIA_LOCAL = "true";
    process.env.NEWS_MEDIA_DIR = dir;
  });
  beforeEach(() => {
    process.env.NEWS_MEDIA_LOCAL = "true";
    process.env.NEWS_MEDIA_DIR = dir;
  });
  afterAll(async () => {
    delete process.env.NEWS_MEDIA_LOCAL;
    delete process.env.NEWS_MEDIA_DIR;
    await db.auditLog.deleteMany({ where: { entityType: "News", entityId: { in: ids } } });
    await db.news.deleteMany({ where: { slug: { startsWith: RUN } } });
    await db.newsMedia.deleteMany({ where: { createdAt: { gte: batDau }, uploadedBy: { startsWith: "t-media" } } });
    await db.$disconnect();
    rmSync(dir, { recursive: true, force: true });
  });
  const up = (b: Buffer | Uint8Array, opt: { quotaBytes?: number } = {}) => luuAnhTin(b, { uploadedBy: "t-media-1", ...opt });
  async function tao(suffix: string, src: string | null, extra: Record<string, unknown> = {}) {
    const r = await createNews(nguoi, bai(suffix, src, extra));
    ids.push(r.id);
    return r;
  }

  it("lưu ảnh: WebP đã mã hoá lại, khoá NGẪU NHIÊN do máy chủ sinh, EXIF/GPS không còn trong tệp lưu, byte gốc không được giữ", async () => {
    const goc = await anh(1, 300, 200, true);
    const r = await up(goc);
    expect(r.key).toMatch(/^news\/[0-9a-f]{2}\/[0-9a-f]{32}\.webp$/);
    expect(r.src).toBe(`media:${r.key}`);
    const luu = (await khoMacDinh().get(r.key))!;
    const meta = await sharp(Buffer.from(luu)).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(["webp", 300, 200]);
    expect(meta.exif).toBeUndefined();
    expect(Buffer.from(luu).toString("latin1")).not.toContain("BI-MAT-TAC-GIA");
    expect(Buffer.from(luu).equals(goc)).toBe(false);
    const row = await db.newsMedia.findUniqueOrThrow({ where: { key: r.key } });
    expect([row.mime, row.bytes, row.uploadedBy]).toEqual(["image/webp", luu.length, "t-media-1"]);
  });

  it("[CẤY-ĐỎ staging] tệp CHƯA vào kho cho tới khi giao dịch commit; ROLLBACK sau khi đã ghi tệp ⇒ staging bị huỷ, kho + DB sạch (không tệp mồ côi)", async () => {
    const kv = khoMacDinh();
    const stagingCua = (k: string) => path.join(dir, ".staging", ...k.split("/"));
    // 1) rollback sau khi tệp đã được ghi
    const sauCommit: Array<() => Promise<void>> = [];
    const sauHuy: Array<() => Promise<void>> = [];
    let key = "";
    await expect(
      db.$transaction(async (tx) => {
        const r = await luuAnhTin(await anh(901, 140, 90), { uploadedBy: "t-media-1", tx, hauCommit: (f) => void sauCommit.push(f), hauHuy: (f) => void sauHuy.push(f) });
        key = r.key;
        expect(await kv.exists(key)).toBe(false); // CHƯA vào kho
        expect(existsSync(stagingCua(key))).toBe(true); // đang nằm ở staging
        throw new Error("sập sau khi đã ghi tệp");
      }),
    ).rejects.toThrow("sập sau khi đã ghi tệp");
    await chayViec(sauHuy, "huỷ staging (test)");
    expect(await db.newsMedia.findUnique({ where: { key } })).toBeNull();
    expect(await kv.exists(key)).toBe(false);
    expect(existsSync(stagingCua(key))).toBe(false);
    expect(sauCommit.length).toBe(1); // đã đăng ký nhưng KHÔNG được chạy khi rollback

    // 2) commit: tệp vẫn ở staging cho tới khi chạy việc sau-commit
    const c2: Array<() => Promise<void>> = [];
    const h2: Array<() => Promise<void>> = [];
    const goc2 = await anh(902, 150, 90);
    const r2 = await db.$transaction((tx) => luuAnhTin(goc2, { uploadedBy: "t-media-1", tx, hauCommit: (f) => void c2.push(f), hauHuy: (f) => void h2.push(f) }));
    expect(await db.newsMedia.findUnique({ where: { key: r2.key } })).not.toBeNull(); // hàng DB đã commit
    expect(await kv.exists(r2.key)).toBe(false); // nhưng tệp CHƯA chuyển vào kho (chờ việc sau-commit)
    await chayViec(c2, "chuyển staging (test)");
    expect(await kv.exists(r2.key)).toBe(true);
    expect(existsSync(stagingCua(r2.key))).toBe(false);
  });

  it("ảnh giống hệt ⇒ dùng lại (không tốn thêm chỗ); ảnh khác ⇒ khoá khác; khoá không suy ra từ nội dung/tên", async () => {
    const a = await up(await anh(2));
    const a2 = await up(await anh(2));
    const b = await up(await anh(3));
    expect([a2.trung, a2.key]).toEqual([true, a.key]);
    expect(b.key).not.toBe(a.key);
    expect(await db.newsMedia.count({ where: { key: { in: [a.key, b.key] } } })).toBe(2);
  });

  it("[CẤY-ĐỎ magic bytes giả] chữ ký PNG + thân rác / SVG / GIF / script ⇒ INVALID_FILE, KHÔNG có dòng DB, KHÔNG có tệp", async () => {
    const truoc = await db.newsMedia.count();
    const kv = khoMacDinh();
    const chuKy = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const ihdr = Buffer.alloc(25);
    ihdr.writeUInt32BE(13, 0);
    ihdr.write("IHDR", 4, "ascii");
    ihdr.writeUInt32BE(50, 8);
    ihdr.writeUInt32BE(50, 12);
    for (const gia of [
      Buffer.concat([chuKy, ihdr, Buffer.from("<?php system($_GET[0]); ?>".repeat(8))]),
      Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
      Buffer.from("GIF89a\u0001\u0000\u0001\u0000\u0000\u0000\u0000;"),
      Buffer.from("<script>alert(1)</script>"),
    ]) {
      expect((await loi(() => up(gia))).code).toBe("INVALID_FILE");
    }
    expect(await db.newsMedia.count()).toBe(truoc);
    const dem = { n: 0 };
    for await (const _ of kv.list("news")) dem.n++;
    expect(dem.n).toBe(await db.newsMedia.count()); // mọi tệp trên đĩa đều có dòng — không tệp mồ côi
  });

  it("[CẤY-ĐỎ vượt quota] quota nhỏ: ảnh vượt bị QUOTA, không dòng/tệp; ảnh trùng vẫn được; cảnh báo ≥ 80%", async () => {
    const dung = (await db.newsMedia.aggregate({ _sum: { bytes: true } }))._sum.bytes ?? 0;
    const anhMoi = await anh(40, 500, 400);
    const kichThuoc = (await sharp(anhMoi).webp({ quality: 82 }).toBuffer()).length;
    const quota = dung + kichThuoc + 10; // vừa đủ cho ảnh này, ngay sau đó đã ≥ 80%
    const r = await up(anhMoi, { quotaBytes: quota });
    expect(r.kho.warn).toBe(true);
    expect(r.kho.usedBytes).toBe(dung + r.bytes);
    const truoc = await db.newsMedia.count();
    const lon = await anh(41, 600, 500);
    const e = await loi(() => up(lon, { quotaBytes: quota }));
    expect(e.code).toBe("QUOTA");
    expect(await db.newsMedia.count()).toBe(truoc);
    // ảnh đã có thì vẫn dùng lại được dù kho đầy
    expect((await up(anhMoi, { quotaBytes: quota })).trung).toBe(true);
  });

  it("[CẤY-ĐỎ ảnh bài nháp đọc công khai] ảnh của nháp / chờ duyệt / đã duyệt / đã gỡ / lưu trữ ⇒ 404; chỉ bài PUBLISHED ⇒ 200 + ETag + cache dài; gỡ bài ⇒ 404 ngay", async () => {
    const a = await up(await anh(50, 160, 90));
    const r = await tao("cong-khai", a.src);
    // nháp
    expect((await goiCongKhai(a.key)).status).toBe(404);
    await transitionNews(nguoi, "submit", r.id);
    expect((await goiCongKhai(a.key)).status).toBe(404); // chờ duyệt
    await tt(duyetVien, "approve", r.id);
    expect((await goiCongKhai(a.key)).status).toBe(404); // đã duyệt, chưa đăng
    await tt(duyetVien, "publish", r.id);
    const ok = await goiCongKhai(a.key);
    expect(ok.status).toBe(200);
    expect(ok.headers.get("content-type")).toBe("image/webp");
    expect(ok.headers.get("x-content-type-options")).toBe("nosniff");
    expect(ok.headers.get("content-security-policy")).toContain("sandbox");
    // TÁI XÁC THỰC (không cache dài / SWR / immutable): gỡ bài có hiệu lực trong ≤ 60 giây.
    expect(ok.headers.get("cache-control")).toBe("public, max-age=60, must-revalidate");
    const etag = ok.headers.get("etag")!;
    expect(etag).toMatch(/^"[0-9a-f]{64}"$/);
    expect((await sharp(Buffer.from(await ok.arrayBuffer())).metadata()).format).toBe("webp");
    const dd = await goiCongKhai(a.key, { "if-none-match": etag });
    expect(dd.status).toBe(304);
    // gỡ ⇒ ngừng phát ngay
    await transitionNews(duyetVien, "unpublish", r.id);
    expect((await goiCongKhai(a.key)).status).toBe(404);
    await transitionNews(duyetVien, "archive", r.id);
    expect((await goiCongKhai(a.key)).status).toBe(404);
  });

  it("gỡ ảnh khỏi bài đang đăng lại: ảnh ngừng được phát công khai (bảng liên kết luôn bằng nội dung HIỆN TẠI)", async () => {
    const a = await up(await anh(60, 100, 60));
    const r = await tao("go-anh", a.src);
    await transitionNews(nguoi, "submit", r.id);
    await tt(duyetVien, "approve", r.id);
    await tt(duyetVien, "publish", r.id);
    expect((await goiCongKhai(a.key)).status).toBe(200);
    await transitionNews(duyetVien, "unpublish", r.id);
    await saveNews(nguoi, r.id, bai("go-anh", null)); // sửa: bỏ ảnh
    expect(await db.newsMediaUse.count({ where: { newsId: r.id } })).toBe(0);
    await transitionNews(nguoi, "submit", r.id);
    await tt(duyetVien, "approve", r.id);
    await tt(duyetVien, "publish", r.id);
    expect((await goiCongKhai(a.key)).status).toBe(404);
  });

  it("[CẤY-ĐỎ path traversal] khoá đi ra ngoài / lạ / không có tiền tố news/ ⇒ 404; cờ TẮT ⇒ 404", async () => {
    const a = await up(await anh(70));
    const r = await tao("traversal", a.src);
    await transitionNews(nguoi, "submit", r.id);
    await tt(duyetVien, "approve", r.id);
    await tt(duyetVien, "publish", r.id);
    for (const doan of [["news", "..", "..", "package.json"], ["..", "..", ".env"], ["news", "%2e%2e", "x"], ["news", "ab", "..%2f..%2fx.webp"], ["x", "y.webp"], ["news", "ab", "khong-ton-tai.webp"], ["news", "AB", "X.WEBP"], [""], []]) {
      const res = await GET_CONG_KHAI(new Request("http://localhost/api/news-media/x"), { params: Promise.resolve({ key: doan }) });
      expect(res.status, JSON.stringify(doan)).toBe(404);
    }
    expect((await goiCongKhai(a.key)).status).toBe(200);
    process.env.NEWS_MEDIA_LOCAL = "false";
    expect((await goiCongKhai(a.key)).status).toBe(404);
  });

  it("lưu bài: khoá ảnh bịa ⇒ INVALID; khoá thật ⇒ tự điền width/height và đồng bộ liên kết; xoá bài ⇒ liên kết biến mất", async () => {
    const e = await createNews(nguoi, bai("anh-bia", "media:news/ab/khong-ton-tai.webp")).catch((x) => x);
    expect(e.code).toBe("INVALID");
    const a = await up(await anh(80, 321, 123));
    const r = await tao("anh-that", a.src, { coverImage: a.src });
    const n = await db.news.findUniqueOrThrow({ where: { id: r.id } });
    const khoi = (n.blocks as { blocks: { type: string; width?: number; height?: number }[] }).blocks.find((b) => b.type === "image")!;
    expect([khoi.width, khoi.height]).toEqual([321, 123]);
    expect(await db.newsMediaUse.count({ where: { newsId: r.id, key: a.key } })).toBe(1);
    await db.news.delete({ where: { id: r.id } });
    expect(await db.newsMediaUse.count({ where: { newsId: r.id } })).toBe(0);
  });

  const commitHong = (): MediaStore =>
    ({
      ...khoMacDinh(),
      commitStaged: async () => {
        throw Object.assign(new Error("EBUSY"), { code: "EBUSY" });
      },
    }) as MediaStore;
  const duongStaging = (key: string) => path.join(dir, ".staging", ...key.split("/"));

  it("[CẤY-ĐỎ pending] chuyển staging → kho LỖI sau commit ⇒ dangXuLy=true (không báo xong im lặng), hàng DB có + tệp ở staging chưa vào kho; cron hoàn tất NGAY không chờ 15 phút", async () => {
    const thuc = khoMacDinh();
    const r = await luuAnhTin(await anh(701, 130, 70), { uploadedBy: "t-media-1", store: commitHong() });
    expect(r.dangXuLy).toBe(true);
    expect(await db.newsMedia.findUnique({ where: { key: r.key } })).not.toBeNull(); // giao dịch ĐÃ commit
    expect(await thuc.exists(r.key)).toBe(false); // chưa phát được
    expect(existsSync(duongStaging(r.key))).toBe(true); // trạng thái pending bền: hàng DB + tệp staging
    expect((await goiCongKhai(r.key)).status).toBe(404);
    const kq = await donDepNews(new Date(), thuc); // staging còn MỚI (mtime vừa ghi) nhưng CÓ hàng ⇒ hoàn tất ngay
    expect(kq.stagingHoanTat).toBeGreaterThanOrEqual(1);
    expect(await thuc.exists(r.key)).toBe(true);
    expect(existsSync(duongStaging(r.key))).toBe(false);
  });

  it("promote thành công ⇒ KHÔNG đặt dangXuLy", async () => {
    const r = await luuAnhTin(await anh(702, 131, 71), { uploadedBy: "t-media-1" });
    expect([r.dangXuLy, await khoMacDinh().exists(r.key)]).toEqual([undefined, true]);
  });

  it("tải lại CÙNG ảnh khi lượt trước đang pending (hoặc tệp bị mất) ⇒ tự chữa: tệp vào kho, trung=true, không pending", async () => {
    const goc = await anh(703, 132, 72);
    const dau = await luuAnhTin(goc, { uploadedBy: "t-media-1", store: commitHong() });
    expect(dau.dangXuLy).toBe(true);
    const lai = await luuAnhTin(goc, { uploadedBy: "t-media-1" });
    expect([lai.trung, lai.dangXuLy, lai.key]).toEqual([true, undefined, dau.key]);
    expect(await khoMacDinh().exists(dau.key)).toBe(true);
    // tệp bị mất khỏi kho (xoá tay) ⇒ tải lại cũng chữa
    await khoMacDinh().delete(dau.key);
    const lai2 = await luuAnhTin(goc, { uploadedBy: "t-media-1" });
    expect([lai2.trung, lai2.dangXuLy]).toEqual([true, undefined]);
    expect(await khoMacDinh().exists(dau.key)).toBe(true);
  });
});

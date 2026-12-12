// @vitest-environment node
// Kiểm toán L5 #1356 vòng 5 mục 3: ghi staging KHÔNG được ghi đè tại chỗ (người đọc/promote đúng lúc đó sẽ thấy tệp dở).
import { mkdtempSync, rmSync, mkdirSync, writeFileSync, readdirSync } from "node:fs";
import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { taoKhoDia } from "./local-disk-store";

const dir = mkdtempSync(path.join(tmpdir(), "news-staging-atomic-"));
const kho = taoKhoDia(dir);
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const KHOA = (n: number) => `news/ab/${n.toString(16).padStart(32, "0")}.webp`;
const stagedPath = (key: string) => path.join(dir, ".staging", ...key.split("/"));

describe("staging ghi qua tệp tạm + rename nguyên tử", () => {
  it("[CẤY-ĐỎ ghi đè tại chỗ] ghi đè một tệp staging LỚN đang có: người quan sát liên tục chỉ thấy tệp ĐỦ byte (cũ hoặc mới), không bao giờ 0/dở", async () => {
    const key = KHOA(1);
    const lon = 24 * 1024 * 1024;
    await kho.stage(key, new Uint8Array(lon).fill(1));
    const thay = kho.stage(key, new Uint8Array(lon).fill(2));
    let xong = false;
    void thay.then(() => (xong = true), () => (xong = true));
    const thay_ = new Set<number>();
    let lan = 0;
    while (!xong) {
      try {
        thay_.add((await fs.stat(stagedPath(key))).size);
      } catch (e) {
        thay_.add(-1); // ENOENT cũng là trạng thái sai: tệp phải luôn tồn tại
        void e;
      }
      lan++;
      await new Promise((r) => setImmediate(r));
    }
    await thay;
    expect(lan).toBeGreaterThan(0);
    expect([...thay_].filter((x) => x !== lon), "kích thước lạ quan sát được (tệp dở/biến mất)").toEqual([]);
    expect((await fs.stat(stagedPath(key))).size).toBe(lon);
    expect((await fs.readFile(stagedPath(key)))[0]).toBe(2); // bản mới thắng
  }, 60_000);

  it("ghi lỗi (đích là thư mục ⇒ rename hỏng) ⇒ ném lỗi và KHÔNG để lại tệp .tmp", async () => {
    const key = KHOA(2);
    mkdirSync(stagedPath(key), { recursive: true });
    await expect(kho.stage(key, new Uint8Array([1, 2, 3]))).rejects.toBeTruthy();
    expect(readdirSync(path.dirname(stagedPath(key))).filter((n) => n.endsWith(".tmp"))).toEqual([]);
  });

  it("tệp .tmp sót (crash) CÓ trong listStaged để cron dọn, KHÔNG có trong list kho; discardStaged xoá được", async () => {
    const key = KHOA(3);
    const tmp = `${key}.deadbeefdeadbeef.tmp`;
    mkdirSync(path.dirname(stagedPath(key)), { recursive: true });
    writeFileSync(stagedPath(tmp), new Uint8Array([9]));
    const ds: string[] = [];
    for await (const f of kho.listStaged()) ds.push(f.key);
    expect(ds).toContain(tmp);
    const trongKho: string[] = [];
    for await (const f of kho.list("news")) trongKho.push(f.key);
    expect(trongKho).not.toContain(tmp);
    await kho.discardStaged(tmp);
    const sau: string[] = [];
    for await (const f of kho.listStaged()) sau.push(f.key);
    expect(sau).not.toContain(tmp);
  });
});

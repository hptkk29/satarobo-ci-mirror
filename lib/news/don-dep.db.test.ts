// lib/news/don-dep.db.test.ts — cron dọn (Idempotency hết hạn, cửa sổ rate, ảnh MỒ CÔI, đối soát staging/kho) trên Postgres THẬT. Chỉ đụng hàng/tệp của chính nó.
import { mkdirSync, mkdtempSync, rmSync, utimesSync, existsSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterAll, describe, expect, it } from "vitest";
import { RUN_DB_TESTS } from "../../tests/_helpers/db-gate";
import { db } from "@/lib/db";
import { luuAnhTin } from "@/lib/media/anh-tin";
import { hoanTatStaging } from "@/lib/media/hoan-tat-staging";
import { khoaThamChieuAnh } from "@/lib/media/khoa-anh";
import { khoaNgauNhien } from "@/lib/media/kiem-tra-anh";
import { taoKhoDia } from "@/lib/media/local-disk-store";
import type { MediaStore } from "@/lib/media/store";
// KHÔNG import lib/news/agent/* — thư mục đó không lên gương public (xuat-ban-guong.sh LOAI); dựng hàng agent thẳng bằng Prisma.
import { donDepNews } from "./don-dep";
import { createNews, saveNews, type Principal } from "./service";

const RUN = `tdd-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const nguoi: Principal = { kind: "user", id: "test-user-1", name: "Người Soạn" };
const dir = mkdtempSync(path.join(tmpdir(), "news-dondep-"));
const store = taoKhoDia(dir);
const NGAY = 86400_000;
const batDau = new Date();
const cuNgay = (n: number) => new Date(Date.now() - n * NGAY);

async function anh(mau: number): Promise<Buffer> {
  return sharp({ create: { width: 90 + mau, height: 60, channels: 3, background: { r: mau % 256, g: (mau * 9) % 256, b: (mau * 17) % 256 } } }).jpeg().toBuffer();
}
const up = async (n: number) => luuAnhTin(await anh(n), { uploadedBy: `t-${RUN}`, store });
const nd = (src: string | null) => ({
  version: 1,
  blocks: [{ type: "paragraph", children: [{ type: "text", text: "x" }] }, ...(src ? [{ type: "image", src, alt: "a" }] : [])],
});
const duongTep = (key: string) => path.join(dir, ...key.split("/"));
const duongStaging = (key: string) => path.join(dir, ".staging", ...key.split("/"));
const luiNgay = (p: string, n: number) => utimesSync(p, cuNgay(n), cuNgay(n));

describe.skipIf(!RUN_DB_TESTS)("Cron dọn News — DB thật", () => {
  afterAll(async () => {
    await db.news.deleteMany({ where: { slug: { startsWith: RUN } } });
    await db.newsMedia.deleteMany({ where: { uploadedBy: { startsWith: `t-${RUN}` } } });
    await db.newsAgent.deleteMany({ where: { name: { startsWith: RUN } } });
    await db.newsAgentAuthBudget.deleteMany({ where: { ipKey: { startsWith: RUN } } });
    await db.auditLog.deleteMany({ where: { module: { in: ["news", "news-agent"] }, createdAt: { gte: batDau } } });
    await db.$disconnect();
    rmSync(dir, { recursive: true, force: true });
  });

  it("ảnh mồ côi: chỉ xoá khi QUÁ 7 ngày (touchedAt) + chưa bài nào dùng + không phiên bản cũ nhắc tới; còn lại giữ nguyên", async () => {
    const moCoiCu = await up(1);
    const moCoiMoi = await up(2);
    const dangDung = await up(3);
    const phienBanCu = await up(4);
    const b1 = await createNews(nguoi, { title: `${RUN} dung`, excerpt: "x", content: nd(dangDung.src) });
    const b2 = await createNews(nguoi, { title: `${RUN} cu`, excerpt: "x", content: nd(phienBanCu.src) });
    await saveNews(nguoi, b2.id, { title: `${RUN} cu`, excerpt: "x", content: nd(null) }); // chỉ còn phiên bản cũ nhắc tới
    await db.newsMedia.updateMany({ where: { key: { in: [moCoiCu.key, dangDung.key, phienBanCu.key] } }, data: { touchedAt: cuNgay(8) } });

    const kq = await donDepNews(new Date(), store);
    expect(kq.anhMoCoi).toBeGreaterThanOrEqual(1);
    expect(await db.newsMedia.findUnique({ where: { key: moCoiCu.key } })).toBeNull();
    expect(await store.exists(moCoiCu.key)).toBe(false);
    for (const g of [moCoiMoi, dangDung, phienBanCu]) {
      expect(await db.newsMedia.findUnique({ where: { key: g.key } }), g.key).not.toBeNull();
      expect(await store.exists(g.key), g.key).toBe(true);
    }
    expect(b1.id).not.toBe(b2.id);
  });

  it("tải lại ảnh trùng làm mới touchedAt ⇒ ảnh cũ KHÔNG còn bị coi là mồ côi", async () => {
    const a = await up(11);
    await db.newsMedia.update({ where: { key: a.key }, data: { touchedAt: cuNgay(30) } });
    const lai = await up(11);
    expect([lai.trung, lai.key]).toEqual([true, a.key]);
    await donDepNews(new Date(), store);
    expect(await db.newsMedia.findUnique({ where: { key: a.key } })).not.toBeNull();
    expect(await store.exists(a.key)).toBe(true);
  });

  it("[CẤY-ĐỎ khoá/claim] bài đang GIỮ khoá ảnh (lưu bài chưa commit) ⇒ cron CHỜ rồi thấy liên kết và KHÔNG xoá; bài lưu không vỡ khoá ngoại", async () => {
    const a = await up(21);
    await db.newsMedia.update({ where: { key: a.key }, data: { touchedAt: cuNgay(30) } });
    const bai = await createNews(nguoi, { title: `${RUN} dua`, excerpt: "x", content: nd(null) });
    // Giao dịch "lưu bài": giữ khoá ảnh, ngủ một lúc, rồi chèn liên kết — đúng thứ tự media-ref.ts (khoá → đọc → ghi liên kết).
    const giu = db.$transaction(async (tx) => {
      await khoaThamChieuAnh(tx, [a.key]);
      await new Promise((r) => setTimeout(r, 600));
      await tx.newsMediaUse.create({ data: { newsId: bai.id, key: a.key } });
    });
    await new Promise((r) => setTimeout(r, 150)); // chắc chắn giao dịch trên đã nắm khoá
    const [kqGiu, kqCron] = await Promise.allSettled([giu, donDepNews(new Date(), store)]);
    expect(kqGiu.status).toBe("fulfilled"); // không bị cron xoá hàng giữa chừng ⇒ không lỗi FK
    expect(kqCron.status).toBe("fulfilled");
    expect(await db.newsMedia.findUnique({ where: { key: a.key } })).not.toBeNull();
    expect(await store.exists(a.key)).toBe(true);
    expect(await db.newsMediaUse.count({ where: { key: a.key } })).toBe(1);
  });

  it("[CẤY-ĐỎ claim] hàng DB bị xoá TRƯỚC khi unlink; unlink lỗi ⇒ ghi nhận unlinkLoi, tệp mồ côi được ĐỐI SOÁT dọn ở lượt sau", async () => {
    const a = await up(31);
    await db.newsMedia.update({ where: { key: a.key }, data: { touchedAt: cuNgay(30) } });
    luiNgay(duongTep(a.key), 3);
    const hong = {
      ...store,
      delete: async () => {
        throw Object.assign(new Error("EBUSY"), { code: "EBUSY" });
      },
    } as MediaStore;
    const kq1 = await donDepNews(new Date(), hong);
    expect(kq1.anhMoCoi).toBeGreaterThanOrEqual(1);
    expect(kq1.unlinkLoi).toBeGreaterThanOrEqual(1);
    expect(await db.newsMedia.findUnique({ where: { key: a.key } })).toBeNull(); // hàng đã claim
    expect(existsSync(duongTep(a.key))).toBe(true); // tệp còn (unlink hỏng) — không mất dấu vì đối soát theo tệp
    const kq2 = await donDepNews(new Date(), store);
    expect(kq2.tepKhongHangDaXoa).toBeGreaterThanOrEqual(1);
    expect(existsSync(duongTep(a.key))).toBe(false);
  });

  it("[CẤY-ĐỎ staging] đối soát: staging cũ KHÔNG có hàng ⇒ xoá; staging cũ CÓ hàng (commit xong nhưng chưa kịp chuyển) ⇒ hoàn tất; staging mới ⇒ để yên", async () => {
    const khongHang = khoaNgauNhien("webp");
    const coHang = khoaNgauNhien("webp");
    const moi = khoaNgauNhien("webp");
    for (const k of [khongHang, coHang, moi]) await store.stage(k, new Uint8Array([1, 2, 3]));
    luiNgay(duongStaging(khongHang), 1);
    luiNgay(duongStaging(coHang), 1);
    await db.newsMedia.create({ data: { key: coHang, sha256: `${RUN}-${coHang}`.slice(0, 64), mime: "image/webp", ext: "webp", width: 1, height: 1, bytes: 3, uploadedBy: `t-${RUN}` } });
    const kq = await donDepNews(new Date(), store);
    expect(kq.stagingHuy).toBeGreaterThanOrEqual(1);
    expect(kq.stagingHoanTat).toBeGreaterThanOrEqual(1);
    expect(existsSync(duongStaging(khongHang))).toBe(false);
    expect(existsSync(duongStaging(coHang))).toBe(false);
    expect(existsSync(duongTep(coHang))).toBe(true); // đã chuyển vào kho
    expect(existsSync(duongStaging(moi))).toBe(true); // còn mới: có thể đang trong giao dịch
    await store.discardStaged(moi);
  });

  it("đối soát kho: tệp KHÔNG có hàng DB quá 24 giờ ⇒ xoá; tệp mới hoặc có hàng ⇒ giữ", async () => {
    const coHang = await up(41);
    const moCoiCu = khoaNgauNhien("webp");
    const moCoiMoi = khoaNgauNhien("webp");
    for (const k of [moCoiCu, moCoiMoi]) {
      await store.stage(k, new Uint8Array([9, 9]));
      await store.commitStaged(k);
    }
    luiNgay(duongTep(moCoiCu), 3);
    luiNgay(duongTep(coHang.key), 3);
    const kq = await donDepNews(new Date(), store);
    expect(kq.tepKhongHangDaXoa).toBeGreaterThanOrEqual(1);
    expect(existsSync(duongTep(moCoiCu))).toBe(false);
    expect(existsSync(duongTep(moCoiMoi))).toBe(true);
    expect(existsSync(duongTep(coHang.key))).toBe(true);
    await store.delete(moCoiMoi);
  });

  it("Idempotency-Key hết hạn, cửa sổ rate cũ và ngân sách dò khoá cũ bị dọn; bản ghi còn hạn thì giữ", async () => {
    const a = { agentId: (await db.newsAgent.create({ data: { name: `${RUN}-agent`, scopes: ["news:read-own"], rateLimitPerMin: 10, dailyCreateQuota: 1, createdById: "test-admin" } })).id };
    const mk = (key: string, hetHan: Date) => db.newsAgentIdempotency.create({ data: { agentId: a.agentId, key, requestHash: "h", state: "DONE", responseStatus: 201, responseBody: {}, expiresAt: hetHan } });
    await mk("het-han-0000001", new Date(Date.now() - 1000));
    await mk("con-han-0000001", new Date(Date.now() + 3600_000));
    await db.newsAgentRateWindow.createMany({
      data: [
        { agentId: a.agentId, windowStart: new Date(Date.now() - 10 * 60_000), count: 3 },
        { agentId: a.agentId, windowStart: new Date(Date.now() - 5_000), count: 1 },
      ],
    });
    await db.newsAgentAuthBudget.createMany({
      data: [
        { ipKey: `${RUN}-cu`, at: new Date(Date.now() - 10 * 60_000), count: 5 },
        { ipKey: `${RUN}-moi`, at: new Date(Date.now() - 1_000), count: 1 },
      ],
    });
    const kq = await donDepNews(new Date(), store);
    expect(kq.nganSachDoKhoa).toBeGreaterThanOrEqual(1);
    expect(await db.newsAgentAuthBudget.count({ where: { ipKey: `${RUN}-cu` } })).toBe(0);
    expect(await db.newsAgentAuthBudget.count({ where: { ipKey: `${RUN}-moi` } })).toBe(1);
    expect(kq.idempotencyHetHan).toBeGreaterThanOrEqual(1);
    expect(kq.cuaSoRate).toBeGreaterThanOrEqual(1);
    const con = await db.newsAgentIdempotency.findMany({ where: { agentId: a.agentId } });
    expect(con.map((x) => x.key)).toEqual(["con-han-0000001"]);
    expect(await db.newsAgentRateWindow.count({ where: { agentId: a.agentId } })).toBe(1);
  });

  it("chạy lại không đổi gì; thống kê kho ảnh có đủ trường", async () => {
    const kq = await donDepNews(new Date(), store);
    expect(kq.anhMoCoi).toBe(0);
    expect(kq.kho).toMatchObject({ usedBytes: expect.any(Number), limitBytes: expect.any(Number), warn: expect.any(Boolean) });
  });
  // ── Kiểm toán L5 #1356 vòng 4 mục 3: trần mỗi lượt chỉ tính việc ĐÃ LÀM, không tính tệp hợp lệ/bị bỏ qua ──
  const hex = (n: number, len: number) => n.toString(16).padStart(len, "0");
  const taoKhoRieng = () => {
    const d = mkdtempSync(path.join(tmpdir(), "news-dondep-lon-"));
    return { d, kv: taoKhoDia(d), tep: (key: string, ngayCu = 3) => {
      const p = path.join(d, ...key.split("/"));
      mkdirSync(path.dirname(p), { recursive: true });
      writeFileSync(p, new Uint8Array([7, 7, 7]));
      luiNgay(p, ngayCu);
      return p;
    } };
  };

  it("[CẤY-ĐỎ đói hàng đợi] > 500 tệp HỢP LỆ (có hàng DB, đã cũ) đứng đầu ⇒ tệp mồ côi đứng SAU vẫn được dọn; tệp hợp lệ + hàng DB nguyên vẹn", async () => {
    const { d, kv, tep } = taoKhoRieng();
    try {
      const hopLe = Array.from({ length: 1300 }, (_, i) => `news/${hex(i % 120, 2)}/${hex(i, 32)}.webp`); // dir 00..77: đứng TRƯỚC ff/fe theo thứ tự tên
      for (const k of hopLe) tep(k);
      await db.newsMedia.createMany({
        data: hopLe.map((key, i) => ({ key, sha256: `${RUN}-h${String(i).padStart(5, "0")}`.padEnd(64, "0").slice(0, 64), mime: "image/webp", ext: "webp", width: 1, height: 1, bytes: 3, uploadedBy: `t-${RUN}` })),
      });
      const moCoi = Array.from({ length: 8 }, (_, i) => `news/${i % 2 ? "ff" : "fe"}/${hex(i + 1, 32)}.webp`); // đứng SAU (NTFS sắp tên; ext4 thứ tự băm — 8 tệp nên gần như chắc chắn có tệp ngoài 500 đầu)
      for (const k of moCoi) tep(k);
      const kq = await donDepNews(new Date(), kv);
      expect(kq.tepKhongHangDaXoa).toBe(8);
      expect(kq.tepDaQuet).toBeGreaterThanOrEqual(1308);
      for (const k of moCoi) expect(existsSync(path.join(d, ...k.split("/"))), k).toBe(false);
      for (const k of hopLe.filter((_, i) => i % 97 === 0)) expect(existsSync(path.join(d, ...k.split("/"))), k).toBe(true);
      expect(await db.newsMedia.count({ where: { key: { in: hopLe } } })).toBe(1300);
    } finally {
      await db.newsMedia.deleteMany({ where: { uploadedBy: `t-${RUN}`, sha256: { startsWith: `${RUN}-h` } } });
      rmSync(d, { recursive: true, force: true });
    }
  }, 120_000);

  it("tệp mồ côi mà xoá LỖI dai dẳng không chặn các tệp mồ côi khác (lỗi không chiếm trần); tệp lỗi được báo unlinkLoi để lượt sau thử lại", async () => {
    const { d, kv, tep } = taoKhoRieng();
    try {
      const xau = [1, 2, 3].map((i) => `news/00/${hex(i, 32)}.webp`);
      const tot = [4, 5, 6, 7, 8].map((i) => `news/01/${hex(i, 32)}.webp`);
      for (const k of [...xau, ...tot]) tep(k);
      const hong = {
        ...kv,
        delete: async (k: string) => {
          if (xau.includes(k)) throw Object.assign(new Error("EBUSY"), { code: "EBUSY" });
          return kv.delete(k);
        },
      } as MediaStore;
      const kq = await donDepNews(new Date(), hong);
      expect([kq.tepKhongHangDaXoa, kq.unlinkLoi]).toEqual([5, 3]);
      for (const k of tot) expect(existsSync(path.join(d, ...k.split("/"))), k).toBe(false);
      for (const k of xau) expect(existsSync(path.join(d, ...k.split("/"))), k).toBe(true);
      const kq2 = await donDepNews(new Date(), kv); // hết lỗi ⇒ lượt sau dọn nốt
      expect(kq2.tepKhongHangDaXoa).toBe(3);
    } finally {
      rmSync(d, { recursive: true, force: true });
    }
  });

  it("[CẤY-ĐỎ đói claim] > 200 ảnh cũ còn được PHIÊN BẢN CŨ nhắc tới đứng trước ⇒ ảnh mồ côi thật đứng sau vẫn được claim (trang theo con trỏ id, hàng bị bỏ qua không chiếm trần)", async () => {
    const b = await createNews(nguoi, { title: `${RUN} doi-claim`, excerpt: "x", content: nd(null) });
    const keys = Array.from({ length: 210 }, () => khoaNgauNhien("webp"));
    await db.newsMedia.createMany({
      data: keys.map((key, i) => ({ key, sha256: `${RUN}-c${String(i).padStart(5, "0")}`.padEnd(64, "0").slice(0, 64), mime: "image/webp", ext: "webp", width: 1, height: 1, bytes: 3, uploadedBy: `t-${RUN}`, touchedAt: cuNgay(30) })),
    });
    await db.newsVersion.createMany({
      data: keys.map((key, i) => ({ newsId: b.id, version: 1000 + i, slug: `${RUN}-dc-${i}`, title: "t", excerpt: "x", content: "x", blocks: { version: 1, blocks: [{ type: "image", src: `media:${key}`, alt: "a" }] } })),
    });
    const moCoi = await up(901); // tạo SAU ⇒ id lớn nhất
    await db.newsMedia.update({ where: { key: moCoi.key }, data: { touchedAt: cuNgay(30) } });
    const kq = await donDepNews(new Date(), store);
    expect(kq.anhMoCoi).toBeGreaterThanOrEqual(1);
    expect(await db.newsMedia.findUnique({ where: { key: moCoi.key } })).toBeNull();
    expect(await db.newsMedia.count({ where: { key: { in: keys } } })).toBe(210); // còn phiên bản cũ nhắc tới ⇒ giữ hết
  }, 120_000);
  // ── Kiểm toán L5 #1356 vòng 5 mục 3: promote dưới khoá ảnh + con trỏ claim BỀN qua lượt ──
  it("[CẤY-ĐỎ khoá promote] hoanTatStaging CHỜ khoá ảnh của chính khoá đó (cron claim / lượt tải lại đang giữ) rồi mới chuyển staging → kho", async () => {
    const a = await up(951);
    await store.delete(a.key);
    await store.stage(a.key, new Uint8Array([1, 2, 3]));
    const giu = db.$transaction(async (tx) => {
      await khoaThamChieuAnh(tx, [a.key]);
      await new Promise((r) => setTimeout(r, 800));
    });
    await new Promise((r) => setTimeout(r, 150)); // giao dịch trên đã nắm khoá
    const chuyen = hoanTatStaging(a.key, store);
    await new Promise((r) => setTimeout(r, 350));
    expect(await store.exists(a.key), "đang bị khoá chặn ⇒ CHƯA được chuyển").toBe(false);
    expect(existsSync(duongStaging(a.key))).toBe(true);
    await giu;
    expect(await chuyen).toBe("xong");
    expect(await store.exists(a.key)).toBe(true);
    expect(existsSync(duongStaging(a.key))).toBe(false);
  });

  it("[CẤY-ĐỎ hàng DB] promote khi hàng DB KHÔNG còn (vừa bị claim) ⇒ 'khong-hang', tệp KHÔNG được dựng lại trong kho", async () => {
    const key = khoaNgauNhien("webp");
    await store.stage(key, new Uint8Array([4, 5, 6]));
    expect(await hoanTatStaging(key, store)).toBe("khong-hang");
    expect(await store.exists(key)).toBe(false);
    expect(existsSync(duongStaging(key))).toBe(true); // vẫn ở staging để cron xoá khi cũ
    await store.discardStaged(key);
  });

  it("cron: staging CÓ hàng nhưng hàng bị claim mất giữa chừng ⇒ không dựng tệp mồ côi; tệp .tmp sót cũ trong staging bị dọn", async () => {
    const tmp = `${khoaNgauNhien("webp")}.0123456789abcdef.tmp`;
    mkdirSync(path.dirname(duongStaging(tmp)), { recursive: true });
    writeFileSync(duongStaging(tmp), new Uint8Array([1]));
    luiNgay(duongStaging(tmp), 1);
    const kq = await donDepNews(new Date(), store);
    expect(kq.stagingHuy).toBeGreaterThanOrEqual(1);
    expect(existsSync(duongStaging(tmp))).toBe(false);
  });

  it("[CẤY-ĐỎ con trỏ bền] > trần ứng viên mỗi lượt còn được phiên bản cũ nhắc tới đứng trước ⇒ các lượt SAU đi tiếp (ứng viên bị bỏ qua được đẩy ra sau), ảnh mồ côi cuối hàng đợi RỒI CŨNG tới lượt", async () => {
    const b = await createNews(nguoi, { title: `${RUN} con-tro`, excerpt: "x", content: nd(null) });
    const keys = Array.from({ length: 30 }, () => khoaNgauNhien("webp"));
    await db.newsMedia.createMany({
      data: keys.map((key, i) => ({ key, sha256: `${RUN}-p${String(i).padStart(5, "0")}`.padEnd(64, "0").slice(0, 64), mime: "image/webp", ext: "webp", width: 1, height: 1, bytes: 3, uploadedBy: `t-${RUN}`, touchedAt: cuNgay(30) })),
    });
    await db.newsVersion.createMany({
      data: keys.map((key, i) => ({ newsId: b.id, version: 3000 + i, slug: `${RUN}-cp-${i}`, title: "t", excerpt: "x", content: "x", blocks: { version: 1, blocks: [{ type: "image", src: `media:${key}`, alt: "a" }] } })),
    });
    const moCoi = await up(952); // tạo SAU ⇒ id lớn nhất ⇒ đứng CUỐI hàng đợi
    await db.newsMedia.update({ where: { key: moCoi.key }, data: { touchedAt: cuNgay(30) } });
    const moc = new Date(Date.now() - 7 * NGAY);
    const soUngVien = await db.newsMedia.count({ where: { touchedAt: { lt: moc }, uses: { none: {} } } });
    const opts = { trangUngVien: 5, toiDaTrangUngVien: 2 }; // 10 ứng viên / lượt
    expect(soUngVien).toBeGreaterThan(20);
    const toiDa = Math.ceil(soUngVien / 10) + 3;
    let luot = 0;
    let daClaim = false;
    for (; luot < toiDa && !daClaim; ) {
      luot++;
      await donDepNews(new Date(), store, opts);
      daClaim = (await db.newsMedia.findUnique({ where: { key: moCoi.key } })) === null;
      if (luot === 1) expect(daClaim, "lượt 1 chưa tới ảnh cuối hàng đợi (trần 10 ứng viên/lượt)").toBe(false);
    }
    expect(daClaim, `ảnh mồ côi cuối hàng đợi chưa được dọn sau ${luot} lượt`).toBe(true);
    expect(luot).toBeGreaterThan(1);
    expect(await db.newsMedia.count({ where: { key: { in: keys } } })).toBe(30); // còn phiên bản cũ nhắc tới ⇒ giữ hết
  }, 120_000);
});

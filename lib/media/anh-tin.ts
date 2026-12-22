// lib/media/anh-tin.ts — LƯU ảnh tin tức vào MediaStore (adapter thư mục) + metadata ở DB + HẠN MỨC TỔNG 5 GB (OD-04).
//
// Luồng: kiểm byte → `sharp` mã hoá lại (gỡ EXIF/GPS; có semaphore số lượt đồng thời) → [giao dịch + `pg_advisory_xact_lock` toàn kho: trùng sha256 ⇒ dùng lại + `touchedAt`;
// đếm tổng byte; vượt hạn mức ⇒ QUOTA; GHI TỆP VÀO STAGING với KHOÁ NGẪU NHIÊN do máy chủ sinh; ghi dòng NewsMedia] → SAU KHI giao dịch commit mới chuyển tệp từ staging vào kho.
//
// Vì sao hai bước (kiểm toán L5 #1356 mục 3): ghi thẳng vào kho rồi mới commit ⇒ giao dịch ngoài (Agent API: nghiệp vụ + audit + idempotency) rollback sau khi tệp đã nằm trong kho
// = tệp mồ côi vĩnh viễn, và dòng DB không còn để cron dọn theo. Nay: rollback ⇒ `discardStaged`; crash ⇒ cron đối soát (don-dep.ts) xử lý staging sót.
// Giao dịch NGOÀI (agent) truyền `hauCommit`/`hauHuy` để chay-route chạy sau commit / sau rollback.
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { khoaNgauNhien } from "./kiem-tra-anh";
import { hoanTatStaging } from "./hoan-tat-staging";
import { khoaThamChieuAnh } from "./khoa-anh";
import { khoMacDinh } from "./local-disk-store";
import { MEDIA_QUOTA_BYTES_DEFAULT, MEDIA_QUOTA_WARN_RATIO, MediaError, type MediaStore } from "./store";
import { xuLyAnh } from "./xu-ly-anh";

export function hanMucKho(env: Record<string, string | undefined> = process.env): number {
  const n = Number(env.NEWS_MEDIA_QUOTA_BYTES);
  return Number.isInteger(n) && n > 0 ? n : MEDIA_QUOTA_BYTES_DEFAULT;
}

export type ThongKeKho = { usedBytes: number; limitBytes: number; ratio: number; warn: boolean };

export function tinhThongKe(usedBytes: number, limitBytes: number): ThongKeKho {
  const ratio = limitBytes > 0 ? usedBytes / limitBytes : 1;
  return { usedBytes, limitBytes, ratio, warn: ratio >= MEDIA_QUOTA_WARN_RATIO };
}

export async function thongKeKho(client: Pick<Prisma.TransactionClient, "newsMedia"> = db, limit: number = hanMucKho()): Promise<ThongKeKho> {
  const used = (await client.newsMedia.aggregate({ _sum: { bytes: true } }))._sum.bytes ?? 0;
  return tinhThongKe(used, limit);
}

export type KetQuaLuuAnh = {
  key: string;
  /** Giá trị đưa vào bài: `media:<khoá>`. */
  src: string;
  width: number;
  height: number;
  bytes: number;
  mime: string;
  /** Ảnh giống hệt đã có ⇒ dùng lại, không tốn thêm chỗ. */
  trung: boolean;
  kho: ThongKeKho;
  /**
   * `true` ⇒ giao dịch ĐÃ commit (hàng DB + khoá `src` là thật) nhưng bước chuyển tệp từ staging vào kho LỖI: ảnh ở trạng thái «đang xử lý» (pending) — chưa phát được.
   * Trạng thái pending = có hàng NewsMedia + tệp còn ở `.staging` (không cần cột mới); cron `news-don-dep` hoàn tất NGAY ở lượt kế, tải lại cùng ảnh cũng tự hoàn tất.
   * Chỉ được đặt ở đường giao dịch RIÊNG; ở đường giao dịch ngoài (Agent API) khung `chayAgent` tự đặt sau commit.
   */
  dangXuLy?: boolean;
};

export const THONG_BAO_DANG_XU_LY =
  "Ảnh đã được ghi nhận (khoá/src hợp lệ) nhưng đang xử lý nên chưa phát được ngay; hệ thống tự hoàn tất trong vài phút. Có thể dùng src ngay, hoặc gửi lại cùng ảnh để xác nhận.";

type Viec = () => Promise<void>;
export type MocGiaoDich = { hauCommit: (f: Viec) => void; hauHuy: (f: Viec) => void };

/** Chạy một danh sách việc sau-giao-dịch; lỗi từng việc chỉ log MÃ lỗi (không message), không chặn việc kế. Trả SỐ việc LỖI (0 = xong hết) để người gọi báo «đang xử lý». */
export async function chayViec(ds: readonly Viec[], nhan: string): Promise<number> {
  let loi = 0;
  for (const f of ds) {
    try {
      await f();
    } catch (e) {
      loi++;
      console.error(`[news-media] ${nhan} lỗi:`, (e as { code?: string } | null)?.code ?? (e instanceof Error ? e.name : "unknown"));
    }
  }
  return loi;
}

/**
 * Trạng thái hiện tại của ảnh đã ghi nhận: thử hoàn tất chuyển staging → kho (idempotent) rồi kiểm tệp đã nằm trong kho chưa.
 * `dang-xu-ly` = có hàng DB nhưng tệp CHƯA phát được (còn ở staging / vừa lỗi). Dùng khi phát lại Idempotency-Key.
 */
export async function trangThaiAnh(key: string, store: MediaStore = khoMacDinh()): Promise<"san-sang" | "dang-xu-ly"> {
  if (await store.exists(key)) return "san-sang";
  try {
    await hoanTatStaging(key, store); // dưới khoá ảnh + chỉ khi còn hàng DB
  } catch {
    /* vẫn pending — cron sẽ thử lại */
  }
  return (await store.exists(key)) ? "san-sang" : "dang-xu-ly";
}

export async function luuAnhTin(
  goc: Uint8Array,
  opts: { uploadedBy: string | null; store?: MediaStore; quotaBytes?: number; tx?: Prisma.TransactionClient } & Partial<MocGiaoDich>,
): Promise<KetQuaLuuAnh> {
  if (opts.tx && (!opts.hauCommit || !opts.hauHuy)) throw new Error("luuAnhTin trong giao dịch ngoài phải truyền hauCommit và hauHuy");
  const xl = await xuLyAnh(goc); // CPU + kiểm byte (có semaphore) TRƯỚC khi chiếm khoá toàn kho
  const gioiHan = opts.quotaBytes ?? hanMucKho();
  const store = opts.store ?? khoMacDinh();

  const lam = async (tx: Prisma.TransactionClient, dangKy: MocGiaoDich): Promise<KetQuaLuuAnh> => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${"news-media-quota"}, 0))`;
    const used = (await tx.newsMedia.aggregate({ _sum: { bytes: true } }))._sum.bytes ?? 0;
    const co = await tx.newsMedia.findUnique({ where: { sha256: xl.sha256 } });
    if (co) {
      // Tải lại ảnh trùng: khoá theo khoá ảnh (cron dọn ảnh mồ côi không được xoá hàng này giữa chừng) + làm mới `touchedAt` (không còn bị coi là mồ côi cũ).
      await khoaThamChieuAnh(tx, [co.key]);
      await tx.newsMedia.update({ where: { id: co.id }, data: { touchedAt: new Date() } });
      // Hàng đã có mà TỆP chưa ở trong kho (lượt tải trước lỗi bước chuyển / tệp bị mất) ⇒ tự chữa: ghi lại đúng byte này (sha256 giống hệt) vào staging và chuyển sau commit.
      if (!(await store.exists(co.key))) {
        await store.stage(co.key, xl.bytes);
        dangKy.hauCommit(async () => void (await hoanTatStaging(co.key, store)));
      }
      return { key: co.key, src: `media:${co.key}`, width: co.width, height: co.height, bytes: co.bytes, mime: co.mime, trung: true, kho: tinhThongKe(used, gioiHan) };
    }
    if (used + xl.bytes.length > gioiHan) {
      throw new MediaError("QUOTA", "Kho ảnh tin tức đã đầy (hạn mức tổng). Liên hệ quản trị để dọn hoặc nâng hạn mức.");
    }
    const key = khoaNgauNhien(xl.ext);
    await store.stage(key, xl.bytes); // CHƯA vào kho: người đọc không thấy tệp cho tới khi giao dịch commit
    dangKy.hauHuy(() => store.discardStaged(key));
    await tx.newsMedia.create({
      data: { key, sha256: xl.sha256, mime: xl.mime, ext: xl.ext, width: xl.width, height: xl.height, bytes: xl.bytes.length, uploadedBy: opts.uploadedBy },
    });
    dangKy.hauCommit(async () => void (await hoanTatStaging(key, store)));
    const kho = tinhThongKe(used + xl.bytes.length, gioiHan);
    if (kho.warn && !tinhThongKe(used, gioiHan).warn) {
      console.warn(`[news-media] kho ảnh tin tức đạt ${Math.round(kho.ratio * 100)}% hạn mức (≥ 80%)`);
    }
    return { key, src: `media:${key}`, width: xl.width, height: xl.height, bytes: xl.bytes.length, mime: xl.mime, trung: false, kho };
  };

  if (opts.tx) return lam(opts.tx, { hauCommit: opts.hauCommit!, hauHuy: opts.hauHuy! });

  // Giao dịch RIÊNG: tự quản việc sau commit / sau rollback.
  const sauCommit: Viec[] = [];
  const sauHuy: Viec[] = [];
  let kq: KetQuaLuuAnh;
  try {
    kq = await db.$transaction((tx) => lam(tx, { hauCommit: (f) => void sauCommit.push(f), hauHuy: (f) => void sauHuy.push(f) }), { timeout: 30_000, maxWait: 10_000 });
  } catch (e) {
    await chayViec(sauHuy, "huỷ staging");
    throw e;
  }
  const loi = await chayViec(sauCommit, "chuyển staging vào kho");
  return loi > 0 ? { ...kq, dangXuLy: true } : kq;
}

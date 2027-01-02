// lib/media/store.ts — GIAO DIỆN kho ảnh tin tức (ADR-PS-01 §3.3, OD-04: ảnh lưu trên VPS, KHÔNG R2).
//
// DB và bài viết chỉ lưu KHOÁ (`media:<khoá>`), không lưu URL: đổi nhà cung cấp (đĩa → Bunny/S3) chỉ đổi adapter
// và nơi `MEDIA_PUBLIC_URL` trỏ tới, không sửa bài. C1 chỉ có adapter đĩa cục bộ; hạ tầng VPS (bind mount, Caddy, backup,
// quota 5 GB thật) do MASTER đo/bật — xem `docs/news-agent/` + PR.
export interface MediaStore {
  /** Ghi byte tại `key`. Idempotent: khoá theo nội dung nên ghi lại cùng khoá là không-làm-gì. */
  put(key: string, bytes: Uint8Array, contentType: string): Promise<void>;
  exists(key: string): Promise<boolean>;
  /** Đọc byte; không có ⇒ null. */
  get(key: string): Promise<Uint8Array | null>;
  delete(key: string): Promise<void>;
  /**
   * GHI HAI BƯỚC (kiểm toán L5 #1356 mục 3): tệp được ghi vào vùng STAGING (không ai đọc được qua `get`), chỉ được CHUYỂN vào kho thật bằng
   * `commitStaged` SAU KHI giao dịch DB đã commit; rollback ⇒ `discardStaged`. Staging sót (crash giữa chừng) do cron đối soát xử lý.
   */
  stage(key: string, bytes: Uint8Array): Promise<void>;
  commitStaged(key: string): Promise<void>;
  discardStaged(key: string): Promise<void>;
  listStaged(): AsyncIterable<{ key: string; size: number; mtimeMs: number }>;
  list(prefix: string): AsyncIterable<{ key: string; size: number; mtimeMs: number }>;
  usage(prefix: string): Promise<{ bytes: number; objects: number }>;
}

export class MediaError extends Error {
  constructor(
    readonly code: "INVALID_KEY" | "INVALID_FILE" | "TOO_LARGE" | "QUOTA" | "NOT_CONFIGURED" | "BUSY",
    message: string,
  ) {
    super(message);
    this.name = "MediaError";
  }
}

/** Hạn mức mặc định theo OD-04: 5 GB cho ảnh tin tức; chạm 80% báo, 100% từ chối tải lên. */
export const MEDIA_QUOTA_BYTES_DEFAULT = 5 * 1024 ** 3;
export const MEDIA_QUOTA_WARN_RATIO = 0.8;

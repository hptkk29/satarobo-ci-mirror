// lib/news/loi.ts — lỗi nghiệp vụ của lõi tin tức. Tách riêng để các mô-đun con (media-ref…) import không tạo vòng với service.ts.
export type NewsErrorCode = "NOT_FOUND" | "FORBIDDEN" | "CONFLICT" | "INVALID" | "SLUG_TAKEN" | "STATE";

export class NewsServiceError extends Error {
  constructor(
    readonly code: NewsErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "NewsServiceError";
  }
}

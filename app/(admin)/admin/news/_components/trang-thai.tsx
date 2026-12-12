import type { NewsStatusValue } from "@/lib/news/state-machine";

export const NHAN_TRANG_THAI: Record<NewsStatusValue, string> = {
  DRAFT: "Nháp",
  IN_REVIEW: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  PUBLISHED: "Đã đăng",
  UNPUBLISHED: "Đã gỡ",
  ARCHIVED: "Lưu trữ",
};

const MAU: Record<NewsStatusValue, string> = {
  DRAFT: "bg-muted text-muted-foreground",
  IN_REVIEW: "bg-state-warning-soft text-state-warning-ink",
  APPROVED: "bg-state-info-soft text-state-info-ink",
  PUBLISHED: "bg-state-success-soft text-state-success-ink",
  UNPUBLISHED: "bg-muted text-foreground",
  ARCHIVED: "bg-muted text-muted-foreground",
};

export function HuyHieuTrangThai({ status, daXoa }: { status: NewsStatusValue; daXoa?: boolean }) {
  return (
    <span className={`inline-block rounded-full px-2 py-1 text-xs font-medium ${MAU[status]}`}>
      {daXoa ? "Đã xoá" : NHAN_TRANG_THAI[status]}
    </span>
  );
}

/** Quyền của người xem — CHỈ để ẩn/hiện nút. Mọi action vẫn tự kiểm quyền ở server. */
export type QuyenTinTuc = {
  create: boolean;
  edit: boolean;
  approve: boolean;
  publish: boolean;
  unpublish: boolean;
  delete: boolean;
};

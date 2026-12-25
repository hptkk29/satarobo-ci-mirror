// lib/news/state-machine.ts — MÁY TRẠNG THÁI DUYỆT TIN TỨC (OD-03/OD-09): nguồn DUY NHẤT cho
// "ai được chuyển bài sang đâu". THUẦN (không DB) để test ma trận đầy đủ.
//
//   DRAFT → IN_REVIEW → APPROVED → PUBLISHED → UNPUBLISHED → (PUBLISHED lại nếu nội dung chưa đổi) | ARCHIVED
//
// Bất biến:
//  - `PUBLISHED` chỉ đạt được từ APPROVED/UNPUBLISHED VÀ `approvedVersion === currentVersion`
//    (nội dung đăng = đúng phiên bản đã duyệt).
//  - Bài đang PUBLISHED KHÔNG sửa nội dung: gỡ (UNPUBLISHED) rồi sửa, rồi duyệt lại.
//  - Agent (C2) chỉ: tạo DRAFT, sửa DRAFT do chính nó tạo, gửi duyệt. Không có đường nào tới APPROVED/PUBLISHED.
//  - Mọi khoá quyền ở đây là khoá RBAC (`can()`), không so vai.

export const NEWS_STATUSES = [
  "DRAFT",
  "IN_REVIEW",
  "APPROVED",
  "PUBLISHED",
  "UNPUBLISHED",
  "ARCHIVED",
] as const;
export type NewsStatusValue = (typeof NEWS_STATUSES)[number];

/** Quyền tách theo OD-09: tạo · sửa · duyệt · xuất bản · gỡ · xoá · quản lý agent. */
export const NEWS_PERM = {
  view: "news:view",
  create: "news:create",
  edit: "news:edit",
  approve: "news:approve",
  publish: "news:publish",
  unpublish: "news:unpublish",
  delete: "news:delete",
  agentsManage: "news:agents-manage",
} as const;
export type NewsPerm = (typeof NEWS_PERM)[keyof typeof NEWS_PERM];

export const NEWS_ACTIONS = [
  "submit",
  "request_changes",
  "approve",
  "withdraw_approval",
  "publish",
  "unpublish",
  "archive",
  "restore",
  "delete",
] as const;
export type NewsAction = (typeof NEWS_ACTIONS)[number];

type Rule = { from: readonly NewsStatusValue[]; to: NewsStatusValue; perm: NewsPerm; needNote?: boolean; agent?: boolean };

export const NEWS_TRANSITIONS: Readonly<Record<NewsAction, Rule>> = {
  submit: { from: ["DRAFT"], to: "IN_REVIEW", perm: NEWS_PERM.edit, agent: true },
  request_changes: { from: ["IN_REVIEW"], to: "DRAFT", perm: NEWS_PERM.approve, needNote: true },
  approve: { from: ["IN_REVIEW"], to: "APPROVED", perm: NEWS_PERM.approve },
  withdraw_approval: { from: ["APPROVED"], to: "IN_REVIEW", perm: NEWS_PERM.approve },
  publish: { from: ["APPROVED", "UNPUBLISHED"], to: "PUBLISHED", perm: NEWS_PERM.publish },
  unpublish: { from: ["PUBLISHED"], to: "UNPUBLISHED", perm: NEWS_PERM.unpublish },
  archive: { from: ["DRAFT", "IN_REVIEW", "APPROVED", "UNPUBLISHED"], to: "ARCHIVED", perm: NEWS_PERM.unpublish },
  restore: { from: ["ARCHIVED"], to: "DRAFT", perm: NEWS_PERM.edit },
  // Xoá = xoá MỀM (deletedAt + ARCHIVED); bài đang đăng phải gỡ trước.
  delete: { from: ["DRAFT", "IN_REVIEW", "APPROVED", "UNPUBLISHED", "ARCHIVED"], to: "ARCHIVED", perm: NEWS_PERM.delete },
};

export class ChuyenTrangThaiBiTuChoi extends Error {
  constructor(
    readonly action: NewsAction,
    readonly from: NewsStatusValue,
    message?: string,
  ) {
    super(message ?? `Không thể thực hiện "${action}" khi bài đang ở trạng thái ${from}.`);
    this.name = "ChuyenTrangThaiBiTuChoi";
  }
}

/** Khoá quyền RBAC mà thao tác `action` đòi (dùng ở ĐẦU Server Action/route, trước khi đọc DB). */
export function quyenCuaThaoTac(action: NewsAction): NewsPerm {
  return NEWS_TRANSITIONS[action].perm;
}

export function duocChuyen(action: NewsAction, from: NewsStatusValue): boolean {
  return NEWS_TRANSITIONS[action].from.includes(from);
}

/** Ném nếu không được chuyển; trả trạng thái đích. */
export function yeuCauChuyen(action: NewsAction, from: NewsStatusValue): NewsStatusValue {
  const r = NEWS_TRANSITIONS[action];
  if (!r.from.includes(from)) throw new ChuyenTrangThaiBiTuChoi(action, from);
  return r.to;
}

/**
 * Thao tác QUYẾT ĐỊNH trên một phiên bản cụ thể ⇒ BẮT BUỘC `expectedVersion` (người duyệt/đăng chỉ ký đúng bản mình đã đọc).
 * Thiếu ⇒ từ chối; lệch ⇒ 409. Chặn "duyệt/đăng bản A nhưng nội dung đã đổi sang B giữa chừng".
 */
export const THAO_TAC_DOI_PHIEN_BAN: readonly NewsAction[] = ["approve", "publish"];
export const canExpectedVersion = (action: NewsAction): boolean => THAO_TAC_DOI_PHIEN_BAN.includes(action);

export function canGhiChu(action: NewsAction): boolean {
  return NEWS_TRANSITIONS[action].needNote === true;
}

export function agentDuocLam(action: NewsAction): boolean {
  return NEWS_TRANSITIONS[action].agent === true;
}

/** Trạng thái cho phép SỬA nội dung (khác "chuyển trạng thái"). PUBLISHED/ARCHIVED không sửa. */
export const TRANG_THAI_SUA_DUOC: readonly NewsStatusValue[] = ["DRAFT", "IN_REVIEW", "APPROVED", "UNPUBLISHED"];

/** Agent CHỈ sửa nháp (DRAFT) — IN_REVIEW trở đi là việc của người. */
export const TRANG_THAI_AGENT_SUA_DUOC: readonly NewsStatusValue[] = ["DRAFT"];

/**
 * Sau khi sửa nội dung, bài về đâu. Dấu duyệt luôn bị xoá (phiên bản mới chưa ai duyệt):
 * APPROVED → IN_REVIEW; UNPUBLISHED → DRAFT; còn lại giữ nguyên.
 */
export function trangThaiSauKhiSua(from: NewsStatusValue): NewsStatusValue {
  if (!TRANG_THAI_SUA_DUOC.includes(from)) {
    throw new ChuyenTrangThaiBiTuChoi("submit", from, `Bài ở trạng thái ${from} không được sửa nội dung — gỡ bài rồi sửa, sau đó duyệt lại.`);
  }
  if (from === "APPROVED") return "IN_REVIEW";
  if (from === "UNPUBLISHED") return "DRAFT";
  return from;
}

/** Bài đang công khai khi và chỉ khi PUBLISHED. */
export const laCongKhai = (status: NewsStatusValue): boolean => status === "PUBLISHED";

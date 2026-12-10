// lib/auth/hosts.ts — URL tuyệt đối của từng khu vực (host + trang chủ), dùng cho
// điều hướng CROSS-HOST phía client (F3 Q41 — nút chuyển khu vực admin↔teacher↔portal).
//
// ⚠️ Giá trị host TRÙNG với `proxy.ts` (PUBLIC/ADMIN/PORTAL/TEACHER_HOST). Cố ý nhân
// bản để KHÔNG đụng proxy.ts trong tuần flip RBAC (vùng freeze). Sau flip ổn định nên
// hợp nhất: proxy.ts import từ đây (1 nguồn sự thật) — ghi ở Q41/F3.

import type { HostKind } from "@/lib/auth/route-policy";
import { AREA_META, type SwitchableArea } from "@/lib/auth/switchable-areas";
import { gocXacThuc } from "@/lib/elearning/verify-origin";

const HOST_DOMAIN: Record<SwitchableArea | "public", string> = {
  public: "satarobo.vn",
  admin: "admin.satarobo.vn",
  portal: "hocvien.satarobo.vn",
  teacher: "giaovien.satarobo.vn",
};

/** URL tuyệt đối tới trang chủ của 1 khu vực (VD area "teacher" → https://giaovien.satarobo.vn/). */
export function areaHomeUrl(area: SwitchableArea): string {
  return `https://${HOST_DOMAIN[area]}${AREA_META[area].home}`;
}

/** Phân loại 1 mã vai trò về khu vực host tương ứng (chỉ TEACHER/PARENT lệch admin). */
export function areaForRole(role: string): SwitchableArea {
  if (role === "TEACHER") return "teacher";
  if (role === "PARENT") return "portal";
  return "admin";
}

/**
 * URL khu đào tạo nội bộ + E-learning Online — MỘT NGUỒN DUY NHẤT (Owner chốt 07/12/2026).
 *
 * ĐỊA CHỈ CHÍNH THỨC: `https://satarobo.vn/elearning` (đường dẫn, KHÔNG phải host riêng). Host
 * `e-learning.satarobo.vn` chưa có DNS nên mọi liên kết sinh ra trong code KHÔNG được trỏ về đó
 * (người dùng gặp DNS_PROBE_POSSIBLE). Lưới `[EL-URL-*]` (`lib/elearning/url-chuan.test.ts`) canh việc này.
 *
 * Gốc (origin) theo MÔI TRƯỜNG qua `ELEARNING_VERIFY_ORIGIN` (cùng biến với gốc QR chứng nhận — một nguồn cấu
 * hình, không đẻ biến thứ hai): PROD = `https://satarobo.vn`, TEST = `https://test.satarobo.vn`. Không khai
 * hoặc khai sai ⇒ lùi về PROD. Đọc lúc CHẠY (xem `lib/elearning/verify-origin.ts`) — chỉ gọi từ code máy chủ.
 *
 * KHÔNG nằm trong `SwitchableArea`: đây không phải một "khu vực chuyển được" theo vai —
 * mọi nhân sự đều vào được (QĐ-7: EMP = mọi vai staff), nên nó là một LỐI VÀO thêm
 * trong menu tài khoản chứ không phải một nhánh của bộ chuyển khu.
 */
export const GOC_ELEARNING_MAC_DINH = "https://satarobo.vn";

/** Gốc (không đường dẫn, không `/` cuối) của môi trường hiện tại — dùng cho QR chứng nhận và mọi URL tuyệt đối E-learning. */
export function elearningOrigin(): string {
  return gocXacThuc(GOC_ELEARNING_MAC_DINH);
}

/**
 * URL tuyệt đối trong khu E-learning. `duong` là đường con SAU `/elearning` (vd `/hoc/abc`, `/dao-tao`, `/online`);
 * bỏ trống = trang gốc `https://satarobo.vn/elearning`. Giữ nguyên đích sâu — không bao giờ ép về trang gốc.
 */
export function elearningUrl(duong = ""): string {
  const d = duong === "" || duong === "/" ? "" : duong.startsWith("/") ? duong : `/${duong}`;
  return `${elearningOrigin()}/elearning${d}`;
}

/** Trang gốc khu E-learning (lối vào ở menu tài khoản, thông báo chung…). */
export function elearningHomeUrl(): string {
  return elearningUrl();
}

/** URL admin (dùng cho lối "Về trang quản trị" từ site giáo viên). */
export function adminHomeUrl(): string {
  return areaHomeUrl("admin");
}

/**
 * Tập host mà biểu mẫu đăng nhập được phép gửi từ đó (so với `Origin`/`Referer`, xem `nguon-goc-dang-nhap.ts`).
 * Dựng TỪ `HOST_DOMAIN` + hai host phụ của `proxy.ts` (www, e-learning) — không chép tay danh sách thứ hai.
 * `Host` của chính request được cộng thêm ở nơi gọi (cho test.satarobo.vn / localhost).
 */
export const HOSTS_DANG_NHAP_HOP_LE: ReadonlySet<string> = new Set([
  ...Object.values(HOST_DOMAIN),
  `www.${HOST_DOMAIN.public}`,
  "e-learning.satarobo.vn",
]);

export type { HostKind };

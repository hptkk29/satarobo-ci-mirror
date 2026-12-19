/**
 * FA W4 — LUẬT THUẦN của mật khẩu khởi tạo (cấp bởi luồng «tài khoản gia đình»). Không DB, không đồng hồ, không env.
 *
 * Trạng thái sống ở MỘT dòng `VerificationToken` (phương án B — không migration), cột:
 *   · `identifier` = `fa-tk:<userId>:<trangThai>:<hetHanMs>` — trạng thái + hạn THẬT nằm trong chuỗi (cột `expires` của dòng đặt xa để job dọn bảng
 *     không xoá nhầm; hạn thật KHÔNG đọc từ `expires`);
 *   · `token`      = dấu vân tay sha256(chuỗi bcrypt đã cấp) — unique; gác chỉ áp khi `User.password` HIỆN TẠI còn khớp dấu này ⇒ mọi đường đổi mật khẩu
 *     (đổi ở cổng, quên mật khẩu, admin reset) tự vô hiệu, không dựa vào việc mọi nơi ghi mật khẩu nhớ gọi `voHieuMatKhauKhoiTao`.
 * `trangThai`: `init` (chưa dùng) → `used` (đã dùng MỘT lần đăng nhập) → `done` (đã vô hiệu bởi `voHieuMatKhauKhoiTao`).
 * Dấu BỀN «tài khoản do FA cấp» KHÔNG nằm ở đây mà ở `SitePolicyAcceptance` (`GIA_DINH_TK_KEY`) — dòng này có thể bị dọn, dấu kia thì không.
 */
import { createHash } from "node:crypto";

export const TIEN_TO_VE = "fa-tk";
export const HAN_MAT_KHAU_KHOI_TAO_MS = 48 * 60 * 60_000;
/** `VerificationToken.expires` của dòng vé: xa tới mức job dọn bảng (nếu có) không chạm tới. */
export const HAN_DONG_VE_MS = 3 * 365 * 24 * 60 * 60_000;

export type TrangThaiVe = "init" | "used" | "done";
export type Ve = { userId: string; trangThai: TrangThaiVe; hetHanMs: number; dauVanTay: string };

export const dauVanTayHash = (chuoiBcrypt: string): string => createHash("sha256").update(chuoiBcrypt).digest("hex");

export const maDinhDanhVe = (userId: string, trangThai: TrangThaiVe, hetHanMs: number): string => `${TIEN_TO_VE}:${userId}:${trangThai}:${Math.trunc(hetHanMs)}`;

export const tienToTimVe = (userId: string): string => `${TIEN_TO_VE}:${userId}:`;

/** Đọc `identifier` + `token` của một dòng. Sai khuôn ⇒ null (fail-closed ở nơi gọi). */
export function docVe(identifier: string, token: string): Ve | null {
  const p = identifier.split(":");
  if (p.length !== 4 || p[0] !== TIEN_TO_VE) return null;
  const [, userId, trangThai, hetHan] = p as [string, string, string, string];
  if (!userId || (trangThai !== "init" && trangThai !== "used" && trangThai !== "done")) return null;
  const hetHanMs = Number(hetHan);
  if (!Number.isFinite(hetHanMs) || !token) return null;
  return { userId, trangThai, hetHanMs, dauVanTay: token };
}

export type QuyetDinhDangNhap = "QUA" | "QUA_VA_TIEU" | "CHAN";

/**
 * Gác đăng nhập bằng mật khẩu — gọi SAU khi mật khẩu đã khớp, CHỈ cho PARENT ∧ `mustChangePassword`.
 *   · không có dấu FA ⇒ QUA (PH thường, PH bị admin reset cũng có `mustChangePassword = true` — KHÔNG được gác);
 *   · có dấu FA mà không có vé ⇒ CHAN (fail-closed; phục hồi bằng «Quên mật khẩu», cờ đó đặt `mustChangePassword = false`);
 *   · vân tay không khớp mật khẩu hiện tại ⇒ QUA (mật khẩu đã được đổi bởi đường khác);
 *   · `done` ⇒ QUA · `used` ⇒ CHAN · `init` hết hạn ⇒ CHAN · `init` còn hạn ⇒ QUA_VA_TIEU (lần đăng nhập đầu tiêu vé).
 */
export function quyetDinhDangNhapMatKhauKhoiTao(p: { coDauFa: boolean; ve: Ve | null; dauVanTayHienTai: string; now: number }): QuyetDinhDangNhap {
  if (!p.coDauFa) return "QUA";
  if (!p.ve) return "CHAN";
  if (p.ve.dauVanTay !== p.dauVanTayHienTai) return "QUA";
  if (p.ve.trangThai === "done") return "QUA";
  if (p.ve.trangThai === "used") return "CHAN";
  if (p.ve.hetHanMs <= p.now) return "CHAN";
  return "QUA_VA_TIEU";
}

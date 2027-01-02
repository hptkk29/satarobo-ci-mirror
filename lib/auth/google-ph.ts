/**
 * Đăng nhập bằng Google cho PHỤ HUYNH — LUẬT khớp tài khoản (ADR `docs/tai-khoan/adr/0001-dang-nhap-google.md` §2.3, Owner duyệt 27/12/2026).
 * THUẦN: DB tiêm qua `GoogleDeps` (bản thật ở `google-ph-prisma.ts`).
 *
 * ⚠️ Quyết định + MỌI phép ghi xảy ra Ở ĐÂY, trong callback `signIn`, TRƯỚC khi Auth.js chạm adapter. Vì sao: `handleLoginOrRegister` của
 * @auth/core tự liên kết một `sub` lạ vào user của cookie phiên đang có (giải mã thô, KHÔNG kiểm tokenVersion / vai) ⇒ JWT đã thu hồi hoặc phiên
 * nhân sự + một Google bất kỳ = phiên mới + liên kết vĩnh viễn. `lib/auth.ts` khoá đường đó bằng `khoaAdapterGoogle`.
 *
 * Mọi từ chối trả CÙNG một kết quả (`{ ok: false }`) — nơi gọi hiện một câu duy nhất (không lộ email đã có tài khoản / là nhân sự).
 */
import { chuanHoaHoTen, hoTenDangKyHopLe } from "@/lib/parents/ho-ten-dang-ky";

export const GOOGLE = "google";

/**
 * Đặt lại mật khẩu ⇒ gỡ liên kết Google (Owner 27/12/2026): người đặt lại vì nghi lộ tài khoản muốn mọi lối vào cũ đều chết.
 * Là phép ghi LỒNG trong chính `user.update` đặt mật khẩu ⇒ cùng thành công hoặc cùng hỏng. KHÔNG phụ thuộc cờ: cờ tắt rồi bật lại không được làm sống liên kết cũ.
 */
export const GO_GOOGLE_KHI_DAT_LAI = { accounts: { deleteMany: { provider: GOOGLE } } } as const;

/** Đường về khi từ chối — MÃ cố định, không mang định danh (chữ ở `lib/auth/loi-dang-nhap.ts`). */
export const VE_LOI_GOOGLE = "/login?loi=google";

export type HoSoGoogle = {
  sub: string;
  /** Chữ thường. */
  email: string;
  ten: string | null;
  /** Google là bên CẤP hộp thư này (gmail.com, hoặc Google Workspace có `hd`). Email ngoài gắn vào tài khoản Google có thể đã đổi chủ. */
  googleCapEmail: boolean;
};

export type TaiKhoanGoogle = {
  id: string;
  role: string;
  roles: readonly string[];
  isActive: boolean;
  deletedAt: Date | null;
  accountStatus: string;
  emailVerified: Date | null;
};

export type GoogleDeps = {
  timTheoGoogle: (sub: string) => Promise<TaiKhoanGoogle | null>;
  /** MỌI bản ghi trùng email, không phân biệt hoa thường, KỂ CẢ đã xoá mềm. */
  timTheoEmail: (email: string) => Promise<TaiKhoanGoogle[]>;
  /** `false` = đụng unique / không ghi được. */
  lienKet: (userId: string, sub: string) => Promise<boolean>;
  /** Tạo PARENT + Account trong một giao dịch. `null` = đụng unique. */
  taoPhuHuynh: (hoSo: HoSoGoogle) => Promise<string | null>;
};

export type KetQuaGoogle = { ok: true; userId: string } | { ok: false };

const TU_CHOI: KetQuaGoogle = { ok: false };

function chuoi(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

/** Hồ sơ OIDC thô → hồ sơ đã kiểm. `email_verified` phải ĐÚNG `true` (chuỗi "true" cũng từ chối). */
export function docHoSoGoogle(tho: unknown): HoSoGoogle | null {
  if (typeof tho !== "object" || tho === null) return null;
  const p = tho as Record<string, unknown>;
  const sub = chuoi(p.sub);
  const email = chuoi(p.email).toLowerCase();
  if (p.email_verified !== true) return null;
  if (!/^[0-9]{1,255}$/.test(sub)) return null;
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return {
    sub,
    email,
    ten: hoTenDangKyHopLe(p.name) ? chuanHoaHoTen(p.name) : null,
    googleCapEmail: email.endsWith("@gmail.com") || chuoi(p.hd) !== "",
  };
}

/** PARENT thuần: vai chính PARENT ∧ không kiêm vai nào khác. Nhân sự (mọi vai ≠ PARENT) không bao giờ vào bằng Google. */
export function laPhuHuynhThuan(u: { role: string; roles: readonly string[] }): boolean {
  return u.role === "PARENT" && u.roles.every((r) => r === "PARENT");
}

/** Cùng điều kiện trạng thái với `authorize` (đường mật khẩu). */
export function duocVaoBangGoogle(u: TaiKhoanGoogle): boolean {
  return laPhuHuynhThuan(u) && u.isActive && u.deletedAt === null && u.accountStatus === "ACTIVE";
}

export async function quyetDinhGoogle(tho: unknown, deps: GoogleDeps): Promise<KetQuaGoogle> {
  const hoSo = docHoSoGoogle(tho);
  if (!hoSo) return TU_CHOI;

  // Luật 1 — Google này đã liên kết.
  const daLienKet = await deps.timTheoGoogle(hoSo.sub);
  if (daLienKet) return duocVaoBangGoogle(daLienKet) ? { ok: true, userId: daLienKet.id } : TU_CHOI;

  // Luật 2 + 3 — email trùng tài khoản có sẵn.
  const trung = await deps.timTheoEmail(hoSo.email);
  if (trung.length > 0) {
    const u = trung[0]!;
    if (trung.length !== 1 || !duocVaoBangGoogle(u) || u.emailVerified === null || !hoSo.googleCapEmail) return TU_CHOI;
    return (await deps.lienKet(u.id, hoSo.sub)) ? { ok: true, userId: u.id } : TU_CHOI;
  }

  // Luật 4 — phụ huynh mới.
  const id = await deps.taoPhuHuynh(hoSo);
  return id ? { ok: true, userId: id } : TU_CHOI;
}

/**
 * Khoá các cửa của adapter mà luồng OAuth của Auth.js tự gọi: không tạo user, không tự liên kết, và KHÔNG coi cookie phiên cũ là «đang đăng nhập»
 * (`getUser` chỉ được core gọi ở đúng chỗ đó với chiến lược JWT). Nhờ vậy sau `signIn` = true, core chỉ còn một đường: `getUserByAccount`.
 */
export function khoaAdapterGoogle<A extends object>(adapter: A) {
  const cam = async (): Promise<never> => {
    throw new Error("adapter-bi-khoa");
  };
  return { ...adapter, createUser: cam, linkAccount: cam, getUser: async () => null };
}

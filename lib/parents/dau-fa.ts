import "server-only";
import type { Prisma, PrismaClient } from "@prisma/client";
import { db } from "@/lib/db";
import { phoneVariants } from "@/lib/phone";
import { GIA_DINH_TK_KEY } from "@/lib/legal/gia-dinh-tai-khoan-content";
import { canKiemDauFa } from "./co-giam-sat-dau-fa";

/**
 * FA W4 — VÁ B1: «tài khoản gia đình CHƯA xác minh SĐT» KHÔNG được thành đích của bất kỳ đường nào chọn `User` theo SĐT rồi NỐI học viên / GHI PII vào đó.
 *
 * Vì sao: luồng gia đình tạo `User(phone = SĐT người gõ)` chỉ với bằng chứng EMAIL; `phoneVerifiedAt` để NULL (chỉ Zalo mới set). Kẻ gõ số của người khác
 * chiếm được tên đăng nhập; nếu sau đó trung tâm nhận học viên thật với SĐT đó, các đường dưới đây sẽ NỐI con (và PII phụ huynh) vào tài khoản của kẻ chiếm.
 *
 * MỘT vị từ DUY NHẤT cho mọi đường (không mỗi nơi một kiểu): `laTkFaChuaXacMinhSdt`. Dấu «do luồng gia đình cấp» = `SitePolicyAcceptance` policyKey
 * `GOC_GIA_DINH_TAI_KHOAN` (bền, không bị dọn). Tài khoản cũ (không dấu) KHÔNG đổi hành vi. Dấu còn nguyên khi cờ V2 TẮT ⇒ vẫn được bảo vệ.
 *
 * Danh sách đường ĐÃ GẮN vị từ (mọi nơi GHI `Student.parentUserId` hoặc chọn `User` theo SĐT để nối) — xem báo cáo `W4-bao-cao.md` §B1:
 *   lib/parents/provision.ts · lib/crm/convert-lead-v2.ts · lib/crm/convert-lead.ts · app/(admin)/admin/students/_actions.ts (tạo/nối PH theo SĐT).
 */

export const LY_DO_TK_FA_CHUA_XAC_MINH_SDT = "TK_GIA_DINH_CHUA_XAC_MINH_SDT";
export const THONG_BAO_TK_FA_CHUA_XAC_MINH_SDT =
  "SĐT này đang gắn với tài khoản gia đình CHƯA xác minh số điện thoại. Nhờ chủ số dùng «Quên mật khẩu» bằng SĐT (mã gửi qua Zalo) để lấy lại tài khoản, rồi thử lại.";

/**
 * L5-1 (kiểm toán L5) — đường TIỀN / GHI DANH KHÔNG được chặn vì SĐT bị chiếm: vẫn ghi danh, KHÔNG gắn `parentUserId`, trả mã cố định + cờ để nhân viên xử lý.
 * Học viên được gắn lại khi chủ số lấy lại tài khoản bằng Zalo (F6, `quen-mat-khau`), hoặc nhân viên gắn tay.
 */
export const LY_DO_GHI_DANH_KHONG_NOI_PH = "GHI_DANH_KHONG_NOI_PHU_HUYNH_TK_GIA_DINH";
export const THONG_BAO_GHI_DANH_KHONG_NOI_PH =
  "Đã ghi danh bình thường, nhưng CHƯA gắn học viên vào tài khoản phụ huynh vì SĐT đang thuộc tài khoản gia đình chưa xác minh số. Nhờ chủ số dùng «Quên mật khẩu» bằng SĐT (mã gửi qua Zalo) — học viên sẽ được gắn lại sau đó.";
export type CanhBaoKhongNoiPh = { lyDo: typeof LY_DO_GHI_DANH_KHONG_NOI_PH; thongBao: string };
export const CANH_BAO_KHONG_NOI_PH: CanhBaoKhongNoiPh = { lyDo: LY_DO_GHI_DANH_KHONG_NOI_PH, thongBao: THONG_BAO_GHI_DANH_KHONG_NOI_PH };

/** THUẦN — vị từ dùng chung. */
export function laTkFaChuaXacMinhSdt(p: { coDauFa: boolean; phoneVerifiedAt: Date | null }): boolean {
  return p.coDauFa && p.phoneVerifiedAt === null;
}

type Client = Prisma.TransactionClient;
const nhhan = (c: PrismaClient | Prisma.TransactionClient): Client => c as unknown as Client;

/**
 * Vị từ trên ẢNH CHỤP `phoneVerifiedAt` do nơi gọi đã đọc (FA2 W6 TRUNG-0): nơi gọi đọc SĐT + `phoneVerifiedAt` trong CÙNG câu khoá hàng (`SELECT … FOR UPDATE`) rồi truyền vào đây ⇒ quyết
 * định «tin SĐT hay không» và SĐT được dùng lấy từ MỘT ảnh chụp, không hai câu hở. Cùng cổng N7 (`canKiemDauFa`) và cùng vị từ chung `laTkFaChuaXacMinhSdt` — KHÔNG vị từ thứ hai.
 * Lỗi DB ⇒ ném (fail-closed).
 */
export async function tkFaChuaXacMinhSdtTheoAnhChup(
  client: PrismaClient | Prisma.TransactionClient,
  userId: string,
  phoneVerifiedAt: Date | null,
): Promise<boolean> {
  const c = nhhan(client);
  if (!(await canKiemDauFa(c))) return false; // L5-3 + N7: cờ TẮT ∧ chưa từng cấp ⇒ hành vi cũ; đã từng cấp ⇒ chạy đủ dù cờ tắt
  const dau = await c.sitePolicyAcceptance.findFirst({ where: { userId, policyKey: GIA_DINH_TK_KEY }, select: { id: true } });
  return laTkFaChuaXacMinhSdt({ coDauFa: dau !== null, phoneVerifiedAt });
}

/** Theo id tài khoản. Không có tài khoản ⇒ false (không có gì để chặn). Lỗi DB ⇒ ném (đường gọi phải coi là TỪ CHỐI — fail-closed). */
export async function tkFaChuaXacMinhSdtTheoId(client: PrismaClient | Prisma.TransactionClient, userId: string): Promise<boolean> {
  // L5-3 + N7: cờ TẮT ∧ hệ thống CHƯA TỪNG cấp TK gia đình ⇒ rẽ SỚM về hành vi cũ (không truy vấn theo yêu cầu; có đệm ở `co-giam-sat-dau-fa`).
  // Đã từng cấp ⇒ vị từ vẫn chạy đủ dù cờ tắt (tắt cờ không được làm mất lớp chặn B1).
  const c = nhhan(client);
  if (!(await canKiemDauFa(c))) return false;
  const u = await c.user.findFirst({ where: { id: userId }, select: { phoneVerifiedAt: true } });
  if (!u) return false;
  return tkFaChuaXacMinhSdtTheoAnhChup(client, userId, u.phoneVerifiedAt);
}

/** Theo email (đường chốt lead không có SĐT hợp lệ). Cờ TẮT ⇒ false, 0 truy vấn. Không có tài khoản ⇒ false. Lỗi DB ⇒ ném. */
export async function tkFaChuaXacMinhSdtTheoEmail(client: PrismaClient | Prisma.TransactionClient, email: string): Promise<boolean> {
  const c = nhhan(client);
  if (!(await canKiemDauFa(c))) return false; // L5-3 + N7
  const u = await c.user.findFirst({ where: { email }, select: { id: true } });
  return u ? tkFaChuaXacMinhSdtTheoId(client, u.id) : false;
}

/** Theo SĐT (mọi dạng 84…/0…). Tài khoản xoá mềm vẫn giữ unique ⇒ vẫn tính. */
export async function tkFaChuaXacMinhSdtTheoSdt(client: PrismaClient | Prisma.TransactionClient, phone: string): Promise<boolean> {
  const bien = phoneVariants(phone);
  if (bien.length === 0) return false;
  const c = nhhan(client);
  if (!(await canKiemDauFa(c))) return false; // L5-3 + N7
  const u = await c.user.findFirst({ where: { phone: { in: bien } }, select: { id: true } });
  return u ? tkFaChuaXacMinhSdtTheoId(client, u.id) : false;
}

/** Cho đường KHÔNG được import `db` trần (màn admin dùng `scopedDb`): đọc hệ thống một giá trị boolean, không lộ dữ liệu. Lỗi DB ⇒ ném (fail-closed). */
export async function tkFaChuaXacMinhSdtTheoIdHeThong(userId: string): Promise<boolean> {
  return tkFaChuaXacMinhSdtTheoId(db, userId);
}

/** Tài khoản đang giữ SĐT này có dấu «do luồng gia đình cấp» không (mọi dạng SĐT). Không có tài khoản ⇒ false. Lỗi DB ⇒ ném (nơi gọi chọn phía chặt hơn). */
export async function coDauFaTheoSdtHeThong(phone: string): Promise<boolean> {
  if (!(await canKiemDauFa())) return false; // L5-3 + N7: cờ TẮT ∧ chưa từng cấp ⇒ như bản gốc (đổi SĐT / nhận bài DISC)
  const bien = phoneVariants(phone);
  if (bien.length === 0) return false;
  const c = nhhan(db);
  const u = await c.user.findFirst({ where: { phone: { in: bien } }, orderBy: { createdAt: "asc" }, select: { id: true } });
  if (!u) return false;
  return (await c.sitePolicyAcceptance.findFirst({ where: { userId: u.id, policyKey: GIA_DINH_TK_KEY }, select: { id: true } })) !== null;
}

/** Nhật ký vận hành: CHỈ mã lý do + tên đường (không SĐT/email/id người dùng). */
export function ghiVetChanFa(duong: string): void {
  console.warn(`[fa-b1] ${LY_DO_TK_FA_CHUA_XAC_MINH_SDT} duong=${duong}`);
}

"use server";

/**
 * FA W5 / M2 — Server Action «Lưu hồ sơ gia đình» (bước 2 onboarding PH).
 *
 * Thứ tự cổng (đứng TRƯỚC phép ghi đầu tiên, AUTH-02): cờ GOC_GIA_DINH_V2_ENABLED → `docPhienMienPhi` (= `auth()` + vai quan hệ PARENT + cổng «còn bị buộc đổi mật khẩu»)
 * → không ở chế độ học sinh → rate-limit (người + IP) → Zod `.strict()` → ghi (`lib/portal/gia-dinh/ghi.ts`, kiểm sở hữu trước khi ghi) → ĐỒNG BỘ CRM SAU commit.
 * `userId` luôn từ PHIÊN. Không `can()`: sửa hồ sơ của CHÍNH MÌNH (ownership = userId từ phiên), không có `permissionKey`.
 * Đích sau lưu do TRANG tính (đã lọc `dichCongSauDangNhap`) và form tự đi — action KHÔNG nhận/trả URL ⇒ không có open-redirect ở đây.
 * Không tạo Student/Lead/StudentConsent. Không đồng bộ điểm DISC/sức khỏe/câu trả lời. Không log PII.
 */
import { revalidatePath } from "next/cache";
import { getRequestMetadata } from "@/lib/audit/headers";
import { gopIpChoGioiHan } from "@/lib/disc/phone-key";
import { isGocGiaDinhV2Enabled } from "@/lib/flags";
import { dongBoHoSoGiaDinhVaoCrm } from "@/lib/goc-gia-dinh/server/dong-bo-crm";
import { luuHoSoGiaDinh } from "@/lib/portal/gia-dinh/ghi";
import { hoSoGiaDinhSchema, sangDauVaoCrm } from "@/lib/portal/gia-dinh/thuan";
import { docPhienMienPhi } from "@/lib/portal/phien-mien-phi";
import { dangOCheDoHocSinh } from "@/lib/portal/session";
import { rateLimit } from "@/lib/rate-limit";

/** `ids`: khoá dòng form → id thành viên trong sổ (form nạp lại để lần lưu sau là CẬP NHẬT theo id, không tạo trùng). */
export type KetQuaLuuGiaDinh = { ok: true; soCon: number; ids: Record<string, string> } | { ok: false; error: string };

export async function luuHoSoGiaDinhAction(input: unknown): Promise<KetQuaLuuGiaDinh> {
  if (!isGocGiaDinhV2Enabled()) return { ok: false, error: "Tính năng chưa mở." };
  const phien = await docPhienMienPhi(true);
  if (!phien.ok) {
    return { ok: false, error: phien.loai === "PHAI_DOI_MAT_KHAU" ? "Bạn cần đổi mật khẩu trước khi tiếp tục." : "Bạn cần đăng nhập để thực hiện." };
  }
  if (await dangOCheDoHocSinh()) return { ok: false, error: "Việc này dành cho ba mẹ." };
  const userId = phien.userId;

  const { ip } = await getRequestMetadata();
  const [theoNguoi, theoIp] = await Promise.all([
    rateLimit({ key: `gia-dinh:u:${userId}`, max: 20, windowMs: 10 * 60_000 }),
    rateLimit({ key: `gia-dinh:ip:${gopIpChoGioiHan(ip ?? "unknown")}`, max: 60, windowMs: 10 * 60_000 }),
  ]);
  if (!theoNguoi.success || !theoIp.success) return { ok: false, error: "Thử quá nhiều lần. Vui lòng đợi ít phút rồi thử lại." };

  const p = hoSoGiaDinhSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Thông tin chưa hợp lệ." };

  const bayGio = new Date();
  const kq = await luuHoSoGiaDinh(userId, p.data, bayGio);
  if (!kq.ok) return { ok: false, error: kq.thongBao };

  // SAU commit (giao dịch riêng): đồng bộ hồ sơ CRM phù hợp. Hàm của W6b tự kiểm SĐT đã xác minh/lead đủ điều kiện, KHÔNG ném, KHÔNG tạo lead, KHÔNG hợp nhất khi xung đột;
  // `lyDo` chỉ để nội bộ — UI KHÔNG được hiển thị (không oracle «SĐT này có hồ sơ khác không»), nên không trả ra.
  try {
    await dongBoHoSoGiaDinhVaoCrm(sangDauVaoCrm(userId, p.data, bayGio));
  } catch {
    // đã cam kết không ném; nếu ném cũng không làm hỏng việc lưu (hồ sơ gia đình đã commit).
  }

  revalidatePath("/portal/gia-dinh");
  revalidatePath("/portal/disc");
  return { ok: true, soCon: kq.soCon, ids: { ...kq.ids } };
}

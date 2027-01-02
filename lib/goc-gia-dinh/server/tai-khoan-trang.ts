import "server-only";
/** Trạng thái tài khoản của người đang xem trang Góc gia đình, đọc ở MÁY CHỦ rồi truyền xuống khối nhận quà. Không mang dữ liệu người dùng: chỉ mã bộ quà. */
import { auth } from "@/lib/auth";
import { layNutGoogle } from "@/lib/auth/khoi-google-trang";
import { isParentOnly } from "@/lib/auth/permissions";
import { isGocGiaDinhV2Enabled, isPhTuDangKyEnabled } from "@/lib/flags";
import { maLoiAnToan } from "@/lib/disc/crm";
import { CO_TINH_NANG_QUA } from "@/lib/portal/kho-qua/quyen";
import { theQuaDaNhan } from "../doc-the-qua";
import type { NguonQua } from "../hop-dong";
import type { TaiKhoanTrang } from "../tai-khoan-trang";
import type { BoTrongThe } from "../the-qua";
import { boQuaCuaTaiKhoan } from "./qua-tai-khoan-doc";

/**
 * Các bộ trong thẻ được gắn vào tài khoản: bỏ bộ mở bằng LINK (link chuyển tiếp được, người mở chưa chắc là người đã nhận) và bộ đang tắt cờ.
 * MỘT phép cho cả route gắn lẫn tín hiệu «còn thẻ chưa gắn»: lệch nhau thì trang gọi route ở mọi lượt xem mà không bao giờ gắn xong.
 */
export const boGanDuoc = (the: readonly BoTrongThe[]): NguonQua[] => the.filter((x) => !x.tuLink && CO_TINH_NANG_QUA[x.nguon]()).map((x) => x.nguon);

/** Thẻ trên máy còn bộ nào chưa ghi vào tài khoản không (kho quà ở host dùng chung với trang công khai). Không có thẻ ⇒ không truy vấn. Lỗi ⇒ `false`. */
export async function conTheChuaGan(userId: string): Promise<boolean> {
  try {
    const the = boGanDuoc(await theQuaDaNhan());
    if (the.length === 0) return false;
    const daCo = await boQuaCuaTaiKhoan(userId);
    return the.some((n) => !daCo.includes(n));
  } catch (e) {
    console.error("[goc-gia-dinh] the chua gan:", maLoiAnToan(e));
    return false;
  }
}

/** `null` = không biết / nhân sự / lỗi / cờ V2 tắt ⇒ giao diện giữ phiếu SĐT như cũ. */
export async function docTaiKhoanTrang(): Promise<TaiKhoanTrang | null> {
  if (!isGocGiaDinhV2Enabled()) return null;
  try {
    const phien = await auth();
    if (!phien?.user) {
      const google = await layNutGoogle();
      const email = isPhTuDangKyEnabled();
      return google || email ? { kieu: "khach", google, email } : null;
    }
    if (!isParentOnly(phien.user)) return null;
    const daCo = await boQuaCuaTaiKhoan(phien.user.id);
    return { kieu: "phu-huynh", daCo, conThe: boGanDuoc(await theQuaDaNhan()).some((n) => !daCo.includes(n)) };
  } catch (e) {
    console.error("[goc-gia-dinh] tai khoan trang:", maLoiAnToan(e));
    return null;
  }
}

/**
 * QUYỀN KHO QUÀ của tài khoản phụ huynh đang đăng nhập (HF6 W5, §2). Phía máy chủ; component KHÔNG gọi — nhận kết quả qua props.
 *
 * Ba nguồn, lấy HỢP (`gopQuyenKhoQua`) — PH đã nhận quà không mất quyền:
 *  1. Thẻ `sr_qua` (cookie httpOnly ký HMAC, `lib/goc-gia-dinh/the-qua.ts`) trên trình duyệt này — cùng phép với Public Site.
 *  2. Tài khoản: `User.phone` + `User.phoneVerifiedAt` (đã chứng minh sở hữu SĐT qua OTP) ⇒ các lead còn sống cùng SĐT
 *     (`phoneVariants`) ⇒ `Lead.familyGifts`. SĐT CHƯA xác minh ⇒ KHÔNG liên kết (ai cũng gõ được SĐT người khác ở phiếu quà).
 *     Đây là «đồng bộ khi tài khoản được xác minh»: không ghi gì, đọc lại mỗi lượt ⇒ PH nhận quà bằng SĐT trước hay sau khi xác minh
 *     đều thấy quà. `User.contactPhone` (chưa OTP) KHÔNG BAO GIỜ được dùng ở đây.
 *  3. Quyền ghi thẳng cho tài khoản (`FamilyGiftEntitlement`, Owner 27/12/2026): bấm nhận khi đang đăng nhập, hoặc thẻ phiếu SĐT được gắn
 *     lúc đăng nhập ⇒ theo được sang host cổng và máy khác.
 *  Chỉ đọc mã bộ quà — không trả SĐT, leadId hay dữ liệu cá nhân nào. Lỗi DB ⇒ nguồn 2/3 rỗng (fail-closed), nguồn 1 vẫn giữ. Không log PII.
 */
import "server-only";
import { db } from "@/lib/db";
import { phoneVariants } from "@/lib/phone";
import { isDiscEnabled, isGocGiaDinhV2Enabled, isSucKhoeEnabled, isTuSachEnabled } from "@/lib/flags";
import { maLoiAnToan } from "@/lib/disc/crm";
import { boQuaDaNhan } from "@/lib/goc-gia-dinh/doc-the-qua";
import { boQuaChoNguoiDaNhan } from "@/lib/goc-gia-dinh/cau-hinh";
import { boQuaCuaTaiKhoan } from "@/lib/goc-gia-dinh/server/qua-tai-khoan-doc";
import { NGUON_QUA, type BoQua, type NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { gopQuyenKhoQua, nguonTuFamilyGifts, type QuyenKhoQua } from "./hop-dong";

/**
 * Kho quà là phần của «Góc gia đình» V2 (Owner 06/12: «cờ OFF phải che HẾT đường vào» — FLAG-AUDIT-0512 L1): bộ quà chỉ «đang mở» khi cờ V2 BẬT **và** cờ tính năng của bộ
 * bật. Cờ V2 TẮT ⇒ mọi bộ đóng ⇒ trang kho/trang món/route tải đều 404 và `boQuaTrongKho()` rỗng (không danh mục, không nút «nhận quà» trỏ `/goc-gia-dinh/qua/…` đang 404).
 * Hộp quà 3 công cụ (`lib/portal/qua-tang.ts`) có từ trước V2 và KHÔNG đi qua đây.
 */
const dangMoTheoV2 = (coTinhNang: () => boolean) => (): boolean => isGocGiaDinhV2Enabled() && coTinhNang();
export const CO_TINH_NANG_QUA: Readonly<Record<NguonQua, () => boolean>> = {
  disc: dangMoTheoV2(isDiscEnabled),
  "suc-khoe": dangMoTheoV2(isSucKhoeEnabled),
  "tu-sach": dangMoTheoV2(isTuSachEnabled),
};

/** Trần số lead cùng SĐT đọc (dữ liệu rác cũ có thể trùng số nhiều dòng). */
const TRAN_LEAD = 20;

/** Bộ quà kho đang bày được: cờ tính năng bật VÀ còn món sau cấu hình quản trị (phép «người đã nhận»). Lỗi cấu hình ⇒ null. */
export async function boQuaTrongKho(): Promise<Partial<Record<NguonQua, BoQua>>> {
  const kq: Partial<Record<NguonQua, BoQua>> = {};
  await Promise.all(
    NGUON_QUA.map(async (n) => {
      if (!CO_TINH_NANG_QUA[n]()) return;
      const bo = await boQuaChoNguoiDaNhan(n).catch(() => null);
      if (bo && bo.mon.length > 0) kq[n] = bo;
    }),
  );
  return kq;
}

/** Hai phép đọc DB của nguồn 2 — tiêm được để test. */
export type DocTaiKhoanQua = {
  timUser: (userId: string) => Promise<{ phone: string | null; phoneVerifiedAt: Date | null } | null>;
  timQuaLead: (bienSdt: string[]) => Promise<string[][]>;
};

const docTaiKhoanDb: DocTaiKhoanQua = {
  timUser: (userId) => db.user.findFirst({ where: { id: userId, deletedAt: null }, select: { phone: true, phoneVerifiedAt: true } }),
  timQuaLead: async (bien) =>
    (
      await db.lead.findMany({
        where: { phone: { in: bien }, deletedAt: null, NOT: { familyGifts: { isEmpty: true } } },
        select: { familyGifts: true },
        take: TRAN_LEAD,
      })
    ).map((l) => l.familyGifts),
};

/** Bộ quà theo TÀI KHOẢN (nguồn 2). SĐT chưa xác minh ⇒ không liên kết. Lỗi DB ⇒ rỗng (fail-closed). */
export async function quaTheoTaiKhoan(userId: string, doc: DocTaiKhoanQua = docTaiKhoanDb): Promise<{ daXacMinhSdt: boolean; nguon: NguonQua[] }> {
  try {
    const u = await doc.timUser(userId);
    if (!u?.phone || !u.phoneVerifiedAt) return { daXacMinhSdt: false, nguon: [] };
    const bien = phoneVariants(u.phone);
    if (bien.length === 0) return { daXacMinhSdt: true, nguon: [] };
    return { daXacMinhSdt: true, nguon: nguonTuFamilyGifts((await doc.timQuaLead(bien)).flat()) };
  } catch (e) {
    console.error("[kho-qua] doc qua theo tai khoan:", maLoiAnToan(e));
    return { daXacMinhSdt: false, nguon: [] };
  }
}

/** Nguồn 3. Lỗi DB ⇒ rỗng (fail-closed). */
async function quaDaCapChoTaiKhoan(userId: string): Promise<NguonQua[]> {
  try {
    return await boQuaCuaTaiKhoan(userId);
  } catch (e) {
    console.error("[kho-qua] doc qua da cap:", maLoiAnToan(e));
    return [];
  }
}

/** Quyền kho của `userId` (lấy từ PHIÊN ở nơi gọi, không bao giờ từ URL/form). `bo` = kết quả `boQuaTrongKho()` nếu đã có. */
export async function docQuyenKhoQua(userId: string, bo?: Partial<Record<NguonQua, BoQua>>): Promise<QuyenKhoQua> {
  // Cờ V2 TẮT ⇒ không cấp bộ nào và KHÔNG chạm gì (không đọc thẻ `sr_qua`, không truy vấn `User`/`Lead.familyGifts`/`FamilyGiftEntitlement`).
  if (!isGocGiaDinhV2Enabled()) return { duocCap: [], daXacMinhSdt: false };
  const [theQua, taiKhoan, daCap, dangBay] = await Promise.all([
    boQuaDaNhan().catch(() => [] as NguonQua[]),
    quaTheoTaiKhoan(userId),
    quaDaCapChoTaiKhoan(userId),
    bo ?? boQuaTrongKho(),
  ]);
  return {
    duocCap: gopQuyenKhoQua({ theQua, taiKhoan: taiKhoan.nguon, daCap, dangMo: (n) => dangBay[n] !== undefined }),
    daXacMinhSdt: taiKhoan.daXacMinhSdt,
  };
}

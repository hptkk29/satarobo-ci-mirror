import "server-only";

/**
 * TIẾP NHẬN hồ sơ nhượng quyền từ form công khai (Owner 10/12/2026: TÁCH khỏi /api/leads).
 *
 *  - KHÔNG tạo / đọc / gộp Lead, không chia Sale cơ sở, không cấp mã phụ huynh, không bắn CAPI/GA4 «Lead», không ghi nguồn / hoa hồng.
 *  - Honeypot / gửi quá nhanh ⇒ trả `{ ok: true }` lặng lẽ (không cho bot biết bị chặn), KHÔNG ghi.
 *  - Vượt trần IP ⇒ `ok:false` kèm lời mời thử lại (người thật bị chặn PHẢI biết — không được thấy «cảm ơn» rồi mất hồ sơ; /api/leads cũng trả 429 thấy được).
 *  - Một eventId = một lần ghi (bấm hai lần / mạng gửi lại ⇒ không trùng).
 *  - Cùng SĐT còn hồ sơ MỞ ⇒ KHÔNG tạo hồ sơ thứ hai: tăng `soLanGui`, ghi nhật ký GUI_LAI kèm đúng dữ liệu vừa gửi (không mất tên / tỉnh / ghi chú).
 *    Tuần tự hoá theo SĐT bằng advisory lock trong giao dịch (hai lần gửi song song không đẻ hai hồ sơ).
 *  - Không log SĐT / họ tên.
 *
 * Hồ sơ TOÀN CỤC (không thuộc cơ sở nào) ⇒ ghi bằng `db` (không actor — người gửi là khách ẩn danh).
 */
import { db } from "@/lib/db";
import { canonicalPhone } from "@/lib/phone";
import { rateLimit } from "@/lib/rate-limit";
import { danhSachRouteV3 } from "@/lib/flags";
import { daChuyenV3 } from "@/lib/public-site/cutover";
import { PHIEN_BAN_DONG_Y, hoSoCongKhaiSchema, locNguonChiTiet } from "./thuan";

export type KetQuaTiepNhan = { ok: true } | { ok: false; error: string };
/** Kết quả nội bộ (cho test / đo) — người gửi chỉ thấy `ok`. */
export type CachXuLy = "tao-moi" | "gui-lai" | "trung-event" | "bo-qua-bot" | "vuot-tran" | "sai-du-lieu" | "dong-cua";

const TRAN_IP = { max: 5, windowMs: 10 * 60_000 };
const GIAY_TOI_THIEU = 3;

export async function tiepNhanHoSoNhuongQuyen(input: unknown, ip: string | null): Promise<{ ketQua: KetQuaTiepNhan; cach: CachXuLy }> {
  // Trang /nhuong-quyen chưa công khai: cờ route V3 tắt (trang 404) ⇒ cửa ghi ẩn danh này cũng ĐÓNG, trước mọi việc khác.
  if (!daChuyenV3("nhuong-quyen", danhSachRouteV3())) return { ketQua: { ok: false, error: "Trang nhượng quyền chưa mở nhận hồ sơ." }, cach: "dong-cua" };
  const p = hoSoCongKhaiSchema.safeParse(input);
  if (!p.success) return { ketQua: { ok: false, error: "Thông tin chưa hợp lệ — vui lòng kiểm tra lại họ tên, số điện thoại và ô đồng ý." }, cach: "sai-du-lieu" };
  const v = p.data;
  if ((v.website ?? "") !== "" || (v.timeOnPage !== undefined && v.timeOnPage < GIAY_TOI_THIEU)) return { ketQua: { ok: true }, cach: "bo-qua-bot" };
  const phone = canonicalPhone(v.sdt);
  if (!phone) return { ketQua: { ok: false, error: "Số điện thoại chưa đúng." }, cach: "sai-du-lieu" };

  const gioiHan = await rateLimit({ key: `nq-ho-so:${ip ?? "khong-ro"}`, ...TRAN_IP });
  if (!gioiHan.success) return { ketQua: { ok: false, error: "Bạn đã gửi nhiều lần trong ít phút — vui lòng thử lại sau 10 phút hoặc gọi hotline." }, cach: "vuot-tran" };

  const bay = new Date();
  const nguonChiTiet = locNguonChiTiet(v.nguonChiTiet);
  const ngayGap = v.ngayGap ? new Date(`${v.ngayGap}T00:00:00Z`) : null;
  const duLieuLan = { eventId: v.eventId, hoTen: v.hoTen, tinh: v.tinh ?? null, ghiChu: v.ghiChu ?? null, ngayGap: v.ngayGap ?? null, khungGio: v.khungGio ?? null, nguonChiTiet };

  const cach = await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`nq-ho-so:${phone}`}))`;
    // Idempotency: eventId đã là hồ sơ, hoặc đã là một lần gửi lại.
    if (await tx.franchiseProspect.findUnique({ where: { eventId: v.eventId }, select: { id: true } })) return "trung-event" as const;
    if (await tx.franchiseProspectLog.findFirst({ where: { loai: "GUI_LAI", duLieu: { path: ["eventId"], equals: v.eventId } }, select: { id: true } }))
      return "trung-event" as const;

    const mo = await tx.franchiseProspect.findFirst({
      where: { phone, deletedAt: null, stage: { notIn: ["DA_KY", "TU_CHOI"] } },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });
    if (mo) {
      await tx.franchiseProspect.update({ where: { id: mo.id }, data: { soLanGui: { increment: 1 }, lanGuiCuoi: bay, ...(ngayGap ? { ngayGap } : {}), ...(v.khungGio ? { khungGio: v.khungGio } : {}) } });
      await tx.franchiseProspectLog.create({ data: { prospectId: mo.id, loai: "GUI_LAI", noiDung: "Khách gửi lại form /nhuong-quyen", duLieu: duLieuLan } });
      return "gui-lai" as const;
    }
    const moi = await tx.franchiseProspect.create({
      data: {
        hoTen: v.hoTen,
        phone,
        tinh: v.tinh || null,
        ghiChu: v.ghiChu || null,
        ngayGap,
        khungGio: v.khungGio ?? null,
        nguon: "nhuong-quyen",
        nguonChiTiet: nguonChiTiet ?? undefined,
        dongYLuc: bay,
        dongYPhienBan: PHIEN_BAN_DONG_Y,
        eventId: v.eventId,
        lanGuiCuoi: bay,
      },
      select: { id: true },
    });
    await tx.franchiseProspectLog.create({ data: { prospectId: moi.id, loai: "TAO", denGiaiDoan: "MOI", noiDung: "Hồ sơ từ form /nhuong-quyen", duLieu: { eventId: v.eventId } } });
    return "tao-moi" as const;
  });
  return { ketQua: { ok: true }, cach };
}

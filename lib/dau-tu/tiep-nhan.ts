import "server-only";

/**
 * Tiếp nhận đăng ký gặp 1-1 (biểu mẫu công khai /dau-tu). Khách ẩn danh ⇒ không auth; chống lạm dụng:
 * bẫy ẩn + gửi nhanh hơn 3 giây (trả ok lặng lẽ, không ghi) · trần theo IP · eventId.
 * Cùng email HOẶC SĐT trong 24 giờ ⇒ cập nhật hồ sơ cũ, giá trị cũ giữ trong nhật ký. Không log dữ liệu cá nhân.
 */
import { db } from "@/lib/db";
import { canonicalPhone } from "@/lib/phone";
import { rateLimit } from "@/lib/rate-limit";
import { isDauTuEnabled } from "@/lib/flags";
import { boDau, locNguon, PHIEN_BAN_DONG_Y, taoSchemaDauTu, thongTinGuiSchema } from "./thuan";
import { tenTinhTheoMa } from "./tinh";
import type { HoSoThu } from "./thu-noi-dung";

export type KetQuaDauTu = { ok: true } | { ok: false; error: string; loi?: Record<string, string> };

const TRAN_IP = { max: 5, windowMs: 10 * 60_000 };
const GIAY_TOI_THIEU = 3;
const MOT_NGAY = 24 * 3_600_000;

export async function tiepNhanDangKyDauTu(input: unknown, ip: string | null): Promise<{ ketQua: KetQuaDauTu; sau?: { hoSo: HoSoThu; moi: boolean; eventId: string } }> {
  if (!isDauTuEnabled()) return { ketQua: { ok: false, error: "Trang chưa mở nhận đăng ký." } };
  const meta = thongTinGuiSchema.safeParse(input);
  const form = taoSchemaDauTu().safeParse(input);
  if (!meta.success || !form.success) {
    const loi = Object.fromEntries((form.error?.issues ?? []).map((i) => [String(i.path[0]), i.message]));
    return { ketQua: { ok: false, error: "Thông tin chưa hợp lệ — vui lòng kiểm tra các ô được đánh dấu.", loi } };
  }
  const v = form.data;
  const m = meta.data;
  if ((v.website ?? "") !== "" || m.timeOnPage < GIAY_TOI_THIEU) return { ketQua: { ok: true } };
  const phone = canonicalPhone(v.sdt);
  const tinhTen = tenTinhTheoMa(v.tinh);
  if (!phone || !tinhTen) return { ketQua: { ok: false, error: "Thông tin chưa hợp lệ.", loi: phone ? { tinh: "Vui lòng chọn tỉnh, thành phố" } : { sdt: "Số điện thoại chưa đúng" } } };

  const gioiHan = await rateLimit({ key: `dau-tu:${ip ?? "khong-ro"}`, ...TRAN_IP });
  if (!gioiHan.success) return { ketQua: { ok: false, error: "Bạn đã gửi nhiều lần trong ít phút — vui lòng thử lại sau 10 phút." } };

  const bay = new Date();
  const duLieu = {
    hoTen: v.hoTen,
    hoTenKhongDau: boDau(v.hoTen),
    phone,
    email: v.email,
    tinhMa: v.tinh,
    tinhTen,
    donVi: v.donVi || null,
    ngayGap: new Date(`${v.ngayGap}T00:00:00Z`),
    khungGio: v.khungGio,
    hinhThuc: v.hinhThuc,
    huongDongHanh: v.huongDongHanh || null,
    noiDung: v.noiDung || null,
    ngonNgu: v.ngonNgu,
    dongYLuc: bay,
    dongYPhienBan: PHIEN_BAN_DONG_Y,
  };

  const r = await db.$transaction(async (tx) => {
    // Tuần tự hoá theo SĐT và email: hai lần gửi song song không đẻ hai hồ sơ.
    for (const khoa of [`dau-tu:p:${phone}`, `dau-tu:e:${v.email}`]) await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${khoa}))`;
    if (await tx.investorLead.findUnique({ where: { eventId: m.eventId }, select: { id: true } })) return null;
    const cu = await tx.investorLead.findFirst({
      where: { OR: [{ phone }, { email: v.email }], createdAt: { gte: new Date(bay.getTime() - MOT_NGAY) } },
      orderBy: { createdAt: "desc" },
    });
    if (cu) {
      await tx.investorLeadLog.create({
        data: {
          leadId: cu.id,
          loai: "GUI_LAI",
          noiDung: "Gửi lại biểu mẫu — giá trị trước đó được giữ tại đây",
          duLieu: {
            hoTen: cu.hoTen, phone: cu.phone, email: cu.email, tinhTen: cu.tinhTen, donVi: cu.donVi,
            ngayGap: cu.ngayGap.toISOString().slice(0, 10), khungGio: cu.khungGio, hinhThuc: cu.hinhThuc, huongDongHanh: cu.huongDongHanh, noiDung: cu.noiDung,
          },
        },
      });
      await tx.investorLead.update({ where: { id: cu.id }, data: duLieu });
      return { id: cu.id, moi: false };
    }
    const moi = await tx.investorLead.create({ data: { ...duLieu, nguonChiTiet: locNguon(m.nguon) ?? undefined, eventId: m.eventId }, select: { id: true } });
    await tx.investorLeadLog.create({ data: { leadId: moi.id, loai: "TAO", noiDung: "Đăng ký từ trang /dau-tu" } });
    return { id: moi.id, moi: true };
  });
  if (!r) return { ketQua: { ok: true } };

  return {
    ketQua: { ok: true },
    sau: {
      moi: r.moi,
      eventId: m.eventId,
      hoSo: {
        id: r.id, hoTen: v.hoTen, phone, email: v.email, tinhTen, donVi: duLieu.donVi, ngayGap: v.ngayGap,
        khungGio: v.khungGio, hinhThuc: v.hinhThuc, huongDongHanh: duLieu.huongDongHanh, noiDung: duLieu.noiDung, ngonNgu: v.ngonNgu,
      },
    },
  };
}

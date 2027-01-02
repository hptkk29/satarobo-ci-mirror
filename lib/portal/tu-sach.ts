import "server-only";
/**
 * «Tủ sách gia đình» ở CỔNG PHỤ HUYNH (08/11/2026) — phần máy chủ.
 *
 * Phụ huynh đã đăng nhập ⇒ tải được ngay, không hỏi họ tên / SĐT / phường (Owner 28/12/2026). Hồ sơ (Lead cùng SĐT) chưa có phường/xã thì màn có ô
 * KHÔNG BẮT BUỘC để bổ sung, dùng xếp về cơ sở gần nhà.
 *
 * Việc lưu phường/xã đi qua `taoLeadTuCong` — CÙNG đường với hộp «để lại thông tin» công khai (chống trùng SĐT, chỉ bổ sung địa chỉ còn trống, quy nguồn, chia theo phường).
 */
import { db } from "@/lib/db";
import { phoneVariants, canonicalPhone } from "@/lib/phone";
import { kiemTraPhieu } from "@/lib/cong-thong-tin/phieu";
import { boSungDiaChiLead, taoLeadTuCong } from "@/lib/cong-thong-tin/tao-lead";
import { maLoiAnToan } from "@/lib/disc/crm";
import { isGocGiaDinhV2Enabled } from "@/lib/flags";
import { danhSachPhuongCuaTinh, idTinhTheoTen, TP_MAC_DINH } from "@/lib/lead/phuong-xa";
import { dungKhoQua } from "@/lib/portal/kho-qua/danh-sach";
import type { BoTrongKho } from "@/lib/portal/kho-qua/hop-dong";
import { boQuaTrongKho, docQuyenKhoQua } from "@/lib/portal/kho-qua/quyen";
import { docNguoiNha } from "@/lib/portal/nguoi-nha-may-chu";

export type LopCuaCon = { ten: string; lop: number };

export type NguCanhTuSach = {
  hoTen: string;
  /** SĐT chuẩn hoá `84…`, hoặc null nếu tài khoản chưa có SĐT dùng được. */
  soDienThoai: string | null;
  /** Không cần mời bổ sung phường/xã: hồ sơ đã có, hoặc tài khoản không có SĐT đăng nhập nên hỏi cũng không lưu được vào đâu. KHÔNG phải điều kiện tải. */
  coPhuong: boolean;
  /** Lớp (1–12) của các con có khai lớp, ở hồ sơ học viên hoặc Sổ gia đình — để mở nhanh đúng lớp trong ngăn sách giáo khoa. */
  lopCuaCon: LopCuaCon[];
  tinh: string;
  phuongDs: string[];
};

async function phuHuynhCoPhuong(soDienThoai: string): Promise<boolean> {
  const bien = phoneVariants(soDienThoai);
  if (bien.length === 0) return false;
  const co = await db.lead.findFirst({
    where: { phone: { in: bien }, deletedAt: null, ward: { not: null }, NOT: { ward: "" } },
    select: { id: true },
  });
  return co !== null;
}

export async function docNguCanhTuSach(userId: string): Promise<NguCanhTuSach> {
  const [u, nguoiNha] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { name: true, phone: true } }),
    docNguoiNha(userId),
  ]);
  const sdt = u?.phone ? (canonicalPhone(u.phone) ?? null) : null;
  const tinhId = idTinhTheoTen(TP_MAC_DINH);
  return {
    hoTen: (u?.name ?? "").trim(),
    soDienThoai: sdt,
    coPhuong: sdt === null || (await phuHuynhCoPhuong(sdt)),
    lopCuaCon: nguoiNha.flatMap((n) => (n.lop !== null ? [{ ten: n.ten, lop: n.lop }] : [])),
    tinh: TP_MAC_DINH,
    phuongDs: tinhId ? danhSachPhuongCuaTinh(tinhId) : [],
  };
}

/** Bộ quà Tủ sách như trong kho quà, kèm quyền thật của tài khoản. `null` = kho không bày bộ này (cờ tắt / quản trị gỡ hết món) hoặc lỗi ⇒ màn không vẽ lối vào. */
export async function docBoQuaTuSach(userId: string): Promise<BoTrongKho | null> {
  try {
    const bo = { "tu-sach": (await boQuaTrongKho())["tu-sach"] };
    if (!bo["tu-sach"]) return null;
    return (await dungKhoQua({ bo, quyen: await docQuyenKhoQua(userId, bo), host: null }))[0] ?? null;
  } catch (err) {
    console.error("[portal-tu-sach] bo-qua-trong-kho:", maLoiAnToan(err));
    return null;
  }
}

export type KetQuaLuuPhuong = { ok: true } | { ok: false; ma: "THIEU_THONG_TIN_TAI_KHOAN" | "PHUONG_KHONG_HOP_LE" | "LOI_HE_THONG" };

/** Lưu phường/xã của phụ huynh (một lần). Tên + SĐT lấy từ TÀI KHOẢN, không nhận từ trình duyệt. */
export async function luuPhuongPhuHuynh(userId: string, phuong: string): Promise<KetQuaLuuPhuong> {
  const u = await db.user.findUnique({ where: { id: userId }, select: { name: true, phone: true } });
  const sdt = u?.phone ? canonicalPhone(u.phone) : null;
  const ten = (u?.name ?? "").trim();
  if (!sdt || ten.length < 2) return { ok: false, ma: "THIEU_THONG_TIN_TAI_KHOAN" };

  const kq = kiemTraPhieu({
    hoTen: ten,
    soDienThoai: sdt,
    thanhPho: TP_MAC_DINH,
    phuong,
    soNha: null,
    // Phụ huynh đã là khách của Sata Robo; câu cảm ơn trên màn nói rõ phường/xã dùng để xếp về cơ sở gần nhà. Không tích «nhận tin» thay họ.
    dongY: { xuLyHoSo: true, tiepThi: false },
    nguon: "tu-sach",
    nguCanh: "cong-phu-huynh",
    bay: "",
  });
  if (!kq.ok) return { ok: false, ma: "PHUONG_KHONG_HOP_LE" };
  try {
    // Đã có phiếu lead cùng SĐT (kể cả đã chốt/đóng) ⇒ CHỈ điền phường/xã còn trống vào đúng phiếu đó — không tạo lead thứ hai cho một khách đã có.
    // Chưa có phiếu nào (tài khoản tạo tay) ⇒ đi đường chung của cổng để lại thông tin (tạo lead + chia theo phường).
    const bien = phoneVariants(sdt);
    const lead = await db.lead.findFirst({ where: { phone: { in: bien }, deletedAt: null }, orderBy: { createdAt: "desc" }, select: { id: true } });
    if (lead) await boSungDiaChiLead(lead.id, kq.phieu.diaChi, kq.phieu.nguon, new Date());
    // Lưu phường/xã để tải sách KHÔNG phải đồng ý tư vấn (Owner 27/12/2026): cờ V2 bật ⇒ hồ sơ ở mức TÀI LIỆU, không chia Sale — cùng luật hộp công khai
    // `/api/cong-thong-tin/de-lai`. Màn này không hiện văn bản đồng ý V2 ⇒ `vanBan: null`. Phụ huynh đã đăng nhập: không có lượt bấm link giới thiệu.
    else await taoLeadTuCong(kq.phieu, null, undefined, isGocGiaDinhV2Enabled() ? { nhanTin: false, tuVan: false, nguon: "tu-sach", boQua: null, vanBan: null } : undefined);
    return { ok: true };
  } catch (err) {
    console.error("[portal-tu-sach] luu-phuong:", maLoiAnToan(err));
    return { ok: false, ma: "LOI_HE_THONG" };
  }
}

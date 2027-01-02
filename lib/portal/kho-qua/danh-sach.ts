/**
 * Dữ liệu màn KHO QUÀ `/portal/qua-tang` (HF6 W5). Phía máy chủ. Liệt kê đủ món của catalog (sau cấu hình quản trị), nhóm theo bộ,
 * gắn quyền từng bộ. Bộ chưa được cấp: món chỉ liệt kê (không link tới trang không có quà) + đường nhận quà nếu lời mời đang mở.
 */
import "server-only";
import { boQuaDeMoiVaCapMoi } from "@/lib/goc-gia-dinh/cau-hinh";
import { boMonTrongLuong } from "@/lib/goc-gia-dinh/qua/trong-luong";
import { NGUON_QUA, type BoQua, type NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { duongMonKho, type BoTrongKho, type QuyenKhoQua } from "./hop-dong";
import { duongPhieuNhanQua } from "./duong-nhan";

export async function dungKhoQua(p: { bo: Partial<Record<NguonQua, BoQua>>; quyen: QuyenKhoQua; host: string | null }): Promise<BoTrongKho[]> {
  const kq: BoTrongKho[] = [];
  for (const nguon of NGUON_QUA) {
    const goc = p.bo[nguon];
    const bo = goc && boMonTrongLuong(goc);
    if (!bo?.mon.length) continue;
    const duocCap = p.quyen.duocCap.includes(nguon);
    const moiDangMo = duocCap ? false : (await boQuaDeMoiVaCapMoi(nguon).catch(() => null)) !== null;
    kq.push({
      nguon,
      ten: bo.ten,
      moTa: bo.moTa,
      duocCap,
      mon: bo.mon.map((m) => ({ id: m.id, ten: m.ten, moTa: m.moTa, loai: m.loai, quyMo: m.quyMo, href: duongMonKho(nguon, m.id) })),
      duongNhan: !duocCap && moiDangMo ? duongPhieuNhanQua(p.host, nguon) : null,
    });
  }
  return kq;
}

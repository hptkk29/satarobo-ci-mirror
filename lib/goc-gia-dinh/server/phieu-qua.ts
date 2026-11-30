/**
 * Kiểm phiếu NHẬN QUÀ (hợp đồng `phieuNhanQuaSchema`). `z.object` gỡ khoá lạ ⇒ trình duyệt có gắn kết quả/số đo thì máy chủ cũng không nhận.
 * Chỉ SĐT và ô xử lý dữ liệu bắt buộc. Phường/xã CHỈ nhận khi tích tư vấn (không tích ⇒ bỏ, không lưu).
 * Server-only trong thực tế (kéo danh mục địa chỉ ≈420 KB).
 */
import { canonicalPhone } from "@/lib/phone";
import { kiemTraDiaChi, type DiaChiKhai } from "@/lib/disc/dia-chi";
import { TP_MAC_DINH } from "@/lib/lead/phuong-xa";
import { phieuNhanQuaSchema, type NguonQua, type TruongLoiNhanQua } from "../hop-dong";

export type PhieuQuaHopLe = {
  nguon: NguonQua;
  /** Rỗng = phụ huynh không khai tên. */
  hoTen: string;
  soDienThoai: string;
  nhanTin: boolean;
  tuVan: boolean;
  diaChi: DiaChiKhai | null;
  nguCanh: string | null;
};

export type KetQuaPhieuQua =
  | { ok: true; phieu: PhieuQuaHopLe; laMay: boolean }
  | { ok: false; loi: { truong: TruongLoiNhanQua; thongBao: string }[] };

// eslint-disable-next-line no-control-regex
const KY_TU_DIEU_KHIEN = /[\u0000-\u001f\u007f]+/g;
const NGU_CANH_AN_TOAN = /^[a-z0-9:_-]{1,40}$/i;

export function kiemTraPhieuQua(raw: unknown): KetQuaPhieuQua {
  const p = phieuNhanQuaSchema.safeParse(raw);
  if (!p.success) return { ok: false, loi: [{ truong: "khac", thongBao: "Dữ liệu gửi lên chưa đúng" }] };
  const d = p.data;
  const loi: { truong: TruongLoiNhanQua; thongBao: string }[] = [];

  const hoTen = (d.hoTen ?? "").replace(KY_TU_DIEU_KHIEN, " ").replace(/\s+/g, " ").trim();

  const sdt = d.soDienThoai.replace(/[\s.\-()]/g, "");
  const chuan = canonicalPhone(sdt);
  if (!sdt) loi.push({ truong: "soDienThoai", thongBao: "Anh chị nhập số điện thoại nhé." });
  else if (!chuan) loi.push({ truong: "soDienThoai", thongBao: "Số điện thoại gồm 10 chữ số, bắt đầu bằng 0." });

  if (!d.dongY.xuLy) loi.push({ truong: "dongY", thongBao: "Anh chị cần đồng ý để Sata Robo lưu số điện thoại và cấp quà." });

  let diaChi: DiaChiKhai | null = null;
  const phuong = (d.phuong ?? "").trim();
  if (d.dongY.tuVan && phuong) {
    const dc = kiemTraDiaChi({ thanhPho: (d.thanhPho ?? "").trim() || TP_MAC_DINH, phuong, soNha: null, coSoGanNha: null });
    if (dc.ok) diaChi = dc.diaChi;
    else for (const l of dc.loi) loi.push({ truong: l.truong.endsWith("thanhPho") ? "thanhPho" : "phuong", thongBao: l.thongBao });
  }

  const nguCanh = d.nguCanh ? d.nguCanh.trim() : null;
  if (nguCanh && !NGU_CANH_AN_TOAN.test(nguCanh)) loi.push({ truong: "khac", thongBao: "Dữ liệu gửi lên chưa đúng" });

  if (loi.length > 0 || !chuan) return { ok: false, loi };
  return {
    ok: true,
    laMay: !!(d.bay && d.bay.trim()),
    phieu: { nguon: d.nguon, hoTen, soDienThoai: chuan, nhanTin: d.dongY.nhanTin, tuVan: d.dongY.tuVan, diaChi, nguCanh },
  };
}

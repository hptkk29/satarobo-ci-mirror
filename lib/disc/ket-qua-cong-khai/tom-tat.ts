/**
 * RÚT TÓM TẮT công khai từ `KetQuaCongKhai` (HF4, Owner 02/12/2026 — Public Site chỉ hiển thị tóm tắt).
 * ALLOWLIST: chỉ chép đúng các trường liệt kê dưới đây; thêm trường mới vào `KetQuaCongKhai` KHÔNG tự lọt ra Public Site.
 * Luật chữ-theo-điểm chạy Ở MÁY CHỦ (`docTheoDiem`) nên trình duyệt nhận đúng chữ được phép bày mà KHÔNG nhận điểm.
 * Dùng ở `POST /api/disc/ket-qua` (người ẩn danh). `/api/disc/xem` (liên kết email) vẫn trả hồ sơ đầy đủ.
 */
import { docTheoDiem } from "@/lib/disc/chu-theo-diem";
import type { KetQuaCongKhai, KetQuaMotNguoi, KetQuaTomTat, NhomHienThi, TomTatMotNguoi } from "./kieu";

const nhomGon = (n: NhomHienThi): NhomHienThi => ({ ma: n.ma, ten: n.ten, nhanVat: n.nhanVat, motDong: n.motDong });

export function rutTomTatMotNguoi(k: KetQuaMotNguoi, nhom: readonly NhomHienThi[]): TomTatMotNguoi {
  if (!k.ok) {
    const g = k.gioiHan;
    return { ok: false, vai: k.vai, lyDo: k.lyDo, thongBao: k.thongBao, phanLoai: k.phanLoai, gioiHan: { tieuDe: g.tieuDe, lyDo: g.lyDo, luuY: g.luuY, goiY: g.goiY.map((x) => ({ id: x.id, noiDung: x.noiDung })) } };
  }
  const cd = docTheoDiem(k, nhom);
  const baY = cd.vietPhanMot
    ? [
        { nhan: "Thường trông như thế nào", chu: k.trongNhuTheNao },
        { nhan: "Thế mạnh khi ở đúng chỗ", chu: k.diemManh },
        ...(cd.choCanDeY ? [{ nhan: "Chỗ cần để ý", chu: cd.choCanDeY }] : []),
      ]
    : [];
  return {
    ok: true,
    vai: k.vai,
    loai: k.loai,
    noiBat: k.noiBat.map(nhomGon),
    canhBao: [...k.canhBao],
    cauRao: k.cauRao,
    phanLoai: k.phanLoai,
    tieuDe: cd.tieuDe,
    neuTen: cd.neuTen.map(nhomGon),
    baY,
    cauHoi: [...cd.cauHoi],
    cauThay: cd.cauThay,
    ghiChuDongDinh: cd.ghiChuDongDinh,
    ...(k.goiYChung && k.goiYChung.length > 0 ? { goiYChung: k.goiYChung.map((g) => ({ id: g.id, noiDung: g.noiDung })) } : {}),
  };
}

export function rutTomTat(kq: KetQuaCongKhai): KetQuaTomTat {
  return { nhom: kq.nhom.map(nhomGon), phuHuynh: rutTomTatMotNguoi(kq.phuHuynh, kq.nhom), hocSinh: rutTomTatMotNguoi(kq.hocSinh, kq.nhom) };
}

import "server-only";

import { dinhNghiaTrang, dung } from "@/lib/public-site/kieu";
import { khoiNhuongQuyenCoHoi } from "../sections/nhuong-quyen/co-hoi/dinh-nghia";
import { khoiNhuongQuyenDangKy } from "../sections/nhuong-quyen/dang-ky/dinh-nghia";
import { khoiNhuongQuyenHero } from "../sections/nhuong-quyen/hero/dinh-nghia";
import { khoiNhuongQuyenHoTro } from "../sections/nhuong-quyen/ho-tro/dinh-nghia";
import { khoiNhuongQuyenHoiDap } from "../sections/nhuong-quyen/hoi-dap/dinh-nghia";
import { khoiNhuongQuyenLoTrinh } from "../sections/nhuong-quyen/lo-trinh/dinh-nghia";
import { khoiNhuongQuyenMoHinh } from "../sections/nhuong-quyen/mo-hinh/dinh-nghia";
import { khoiNhuongQuyenPhi } from "../sections/nhuong-quyen/phi/dinh-nghia";
import { khoiNhuongQuyenQuanTri } from "../sections/nhuong-quyen/quan-tri/dinh-nghia";
import { khoiNhuongQuyenSoLieuTinh } from "../sections/nhuong-quyen/so-lieu-tinh/dinh-nghia";
import { khoiNhuongQuyenThongKe } from "../sections/nhuong-quyen/thong-ke/dinh-nghia";

/**
 * Trang `/nhuong-quyen` (PS-v3 B1 · Figma 225:275081 / mobile 225:279086; gói 225:282327; form 225:282424 / 225:282534). Route CHỈ chạy khi cờ route V3 (`danhSachRouteV3`) có khoá `nhuong-quyen`; noindex.
 * ĐÂY LÀ KHUNG: chữ, số, bảng, bước đều đọc từ Admin (`SitePageContent`, binding `nhuong-quyen`) — props chỉ giữ chữ giao diện trung tính và ảnh robot/thiết bị (đã ghi nhóm «Nhượng quyền»
 * trong `lib/pub-anh/vi-tri-dung.ts`; không ảnh trẻ em thật; năm ảnh ở khối «mo-hinh» là ảnh PHỐI CẢNH, Owner duyệt 02/01/2027). Chưa có nội dung từ Admin ⇒ trạng thái rỗng trung tính, KHÔNG chữ giả của Figma.
 */
export const trangNhuongQuyen = dinhNghiaTrang({
  key: "nhuong-quyen",
  route: "/nhuong-quyen",
  zones: {
    main: [
      dung(khoiNhuongQuyenHero, { tenTrang: "Nhượng quyền", anh: { loai: "thiet-ke", id: "9befff8c7810fdf04d94f687c7c23e67", vt: "nhuong-quyen/dau/linh-vat" }, anhAlt: "Linh vật robot Sata Robo" }),
      dung(khoiNhuongQuyenThongKe, {}),
      dung(khoiNhuongQuyenCoHoi, {}),
      dung(khoiNhuongQuyenMoHinh, {}),
      dung(khoiNhuongQuyenHoTro, {}),
      dung(khoiNhuongQuyenPhi, { nhanCotDau: "Gói" }),
      dung(khoiNhuongQuyenQuanTri, {}),
      dung(khoiNhuongQuyenSoLieuTinh, {}),
      dung(khoiNhuongQuyenLoTrinh, {}),
      dung(khoiNhuongQuyenHoiDap, {}),
      dung(khoiNhuongQuyenDangKy, { tieuDeMacDinh: "Để lại thông tin" }),
    ],
  },
});

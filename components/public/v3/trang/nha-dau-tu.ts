import "server-only";

import { dinhNghiaTrang, dung } from "@/lib/public-site/kieu";
import { khoiNhaDauTuChiSo } from "../sections/nha-dau-tu/chi-so/dinh-nghia";
import { khoiNhaDauTuHero } from "../sections/nha-dau-tu/hero/dinh-nghia";
import { khoiNhaDauTuHoSo } from "../sections/nha-dau-tu/ho-so-co-so/dinh-nghia";
import { khoiNhaDauTuTraoDoi } from "../sections/nha-dau-tu/trao-doi/dinh-nghia";

/**
 * Trang `/nha-dau-tu` (PS-v3 B1 · Figma 225:275601 / mobile 225:279675; mở bảng 225:282561 / 225:283854). Route CHỈ chạy khi cờ route V3 (`danhSachRouteV3`) có khoá `nha-dau-tu`; noindex.
 * ĐÂY LÀ KHUNG: hồ sơ cơ sở, bảng chỉ số, lời mời trao đổi đều đọc từ Admin (`SitePageContent`, binding `nha-dau-tu`) — không số liệu/chữ mẫu. Ảnh: robot/thiết bị (nhóm «Nhà đầu tư»).
 */
export const trangNhaDauTu = dinhNghiaTrang({
  key: "nha-dau-tu",
  route: "/nha-dau-tu",
  zones: {
    main: [
      dung(khoiNhaDauTuHero, { tenTrang: "Nhà đầu tư", anh: { loai: "thiet-ke", id: "faf517459b9a7277f3119a2826f3ac7c", vt: "nha-dau-tu/dau/linh-vat" }, anhAlt: "Linh vật robot Sata Robo" }),
      dung(khoiNhaDauTuHoSo, {}),
      dung(khoiNhaDauTuChiSo, {}),
      dung(khoiNhaDauTuTraoDoi, {}),
    ],
  },
});

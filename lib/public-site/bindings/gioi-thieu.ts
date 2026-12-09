import "server-only";

/**
 * PS-v3 — binding miền VỀ CHÚNG TÔI. Dữ liệu THẬT như V2: địa chỉ, giờ, phường, pháp nhân từ `lib/locations` (KHÔNG chép từ Figma: Figma ghi «Trụ sở: 211 Nguyễn Hữu Thọ»
 * nhưng hồ sơ BCT cấm nhãn «Trụ sở» cho địa chỉ kinh doanh ⇒ giữ nhãn «Địa chỉ» của V2). Nguồn tĩnh, không DB ⇒ không có đường lỗi.
 * Bảng đối chiếu ROUTES.tsv ↔ binding: operationalLocations ✔ · SATA_ROBO_CONTACT (pháp nhân) ✔ · THONG_TIN_THEM_CO_SO (ảnh + câu mô tả cơ sở) ✔ ·
 * jsonLd AboutPage + breadcrumb (ở page.tsx, giữ nguyên) ✔. BỎ: `Linh3D`/`fx.js` (Figma là nguồn sự thật, quyết định Owner 01/12).
 */
import { duongDanBanDo, gioMoCua, nhanCoSo, tenCoSoNgan, THONG_TIN_THEM_CO_SO } from "@/lib/gioi-thieu/co-so-thuan";
import { SATA_ROBO_CONTACT, operationalLocations } from "@/lib/locations";
import { vtCoSoGioiThieu } from "@/lib/pub-anh/vi-tri-khoa";
import { gioiThieuCoSoDto, type GioiThieuCoSoDto } from "./gioi-thieu-dto";

export async function docGioiThieuCoSo(): Promise<GioiThieuCoSoDto> {
  const ds = operationalLocations();
  return gioiThieuCoSoDto.parse({
    tieuDe: `${ds.length} CƠ SỞ TẠI ĐÀ NẴNG`,
    moTa: "Phòng Lab Robotics đầy đủ thiết bị, lớp tối đa 12 học viên.",
    coSo: ds.map((loc) => {
      const them = THONG_TIN_THEM_CO_SO[loc.code];
      return {
        nhan: nhanCoSo(loc.code),
        ten: `Sata Robo ${tenCoSoNgan(loc.name)}`,
        diaChi: loc.address,
        quan: loc.district,
        gio: gioMoCua(loc.workingHours),
        moTa: loc.note ?? them?.moTa ?? null,
        anh: them ? { loai: "thiet-ke", id: them.anh, vt: vtCoSoGioiThieu(loc.code) } : null,
        banDo: duongDanBanDo(loc.address),
      };
    }),
    phapNhan: {
      ten: "Công ty Cổ phần Công nghệ Giáo dục Sata Robo",
      maSo: SATA_ROBO_CONTACT.businessCode,
      coQuan: SATA_ROBO_CONTACT.businessCodeIssuer,
      ngayCap: SATA_ROBO_CONTACT.businessCodeIssuedAt,
      diaChi: SATA_ROBO_CONTACT.address,
    },
  });
}

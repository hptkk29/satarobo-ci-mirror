import "server-only";

/**
 * PS-v3 — binding miền LIÊN HỆ. Dữ liệu THẬT như V2: `lib/locations` (cơ sở, giờ, số điện thoại, email, mạng xã hội) — không DB, không ném.
 * Bảng đối chiếu `ROUTES.tsv` ↔ binding: `operationalLocations()` ✔ · `SATA_ROBO_PHONE` ✔ · `SATA_ROBO_CONTACT` ✔ · `CAU_PHAN_HOI`/`GIO_LAM_VIEC` ✔ · JSON-LD (ở page.tsx) ✔.
 * Gửi lead: form V3 gọi `POST /api/leads` y như V2 (hợp đồng `leadCreateSchema` không đổi) — KHÔNG đi qua binding.
 */
import { duongDanBanDo, gioMoCua, nhanCoSo, tachGioMoCua, tenCoSoNgan } from "@/lib/co-so-thuan";
import { CAU_PHAN_HOI, GIO_LAM_VIEC } from "@/lib/gio-lam-viec";
import { SATA_ROBO_CONTACT, SATA_ROBO_PHONE, operationalLocations } from "@/lib/locations";
import { lienHeDto, type LienHeDto } from "./lien-he-dto";

const MO_TA_THEM: Record<string, string> = { CS2: "Ngay trung tâm quận Hải Châu." };

/** «T3 - CN: 8:00 - 21:00» → «8:00 – 21:00 · Thứ 3 – Chủ nhật» (đúng dòng Figma); không tách được thì giữ nguyên văn. */
function gioMotDong(wh: string): string {
  const dong = tachGioMoCua(wh)[0];
  return dong && dong.ngay ? `${dong.gio} · ${dong.ngay}` : gioMoCua(wh);
}

export async function docLienHe(): Promise<LienHeDto> {
  const coSo = operationalLocations();
  return lienHeDto.parse({
    // Giờ làm việc hiện ở dòng «Gọi điện» (đúng Figma): câu dẫn chỉ giữ phần cam kết, bỏ ngoặc giờ.
    phanHoi: CAU_PHAN_HOI.replace(/\s*\(.*\)\s*$/, ""),
    gioLamViec: gioMotDong(GIO_LAM_VIEC),
    dienThoai: SATA_ROBO_PHONE.hien,
    dienThoaiTho: SATA_ROBO_PHONE.tho,
    zaloHref: SATA_ROBO_PHONE.zalo,
    email: SATA_ROBO_CONTACT.emails.general,
    mangXaHoi: [
      { ma: "facebook", nhan: "Facebook", href: SATA_ROBO_CONTACT.facebook },
      { ma: "youtube", nhan: "YouTube", href: SATA_ROBO_CONTACT.youtube },
    ],
    coSo: coSo.map((l) => ({
      ma: l.code,
      nhan: nhanCoSo(l.code),
      ten: `Sata Robo ${tenCoSoNgan(l.name)}`,
      diaChi: l.address,
      quan: l.district,
      moTa: l.note ?? MO_TA_THEM[l.code] ?? null,
      gio: tachGioMoCua(l.workingHours),
      hrefBanDo: duongDanBanDo(l.address),
    })),
  });
}

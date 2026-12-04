// Hàm thuần của trang Giới thiệu — tách khỏi component để test không cần dựng React.

/** "Cơ sở 1 - Nguyễn Hữu Thọ" → "Nguyễn Hữu Thọ" (artifact in "Sata Robo Nguyễn Hữu Thọ"). */
export function tenCoSoNgan(name: string): string {
  return name.replace(/^\s*Cơ sở\s*\d+\s*[-–—]\s*/i, "").trim();
}

/** Liên kết "Chỉ đường Google Maps" dựng từ địa chỉ THẬT của cơ sở (không gõ cứng URL). */
export function duongDanBanDo(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

/**
 * "T2 - T7: 8:00 - 20:00" giữ nguyên; hàm chỉ chuẩn hoá khoảng trắng quanh dấu gạch để dòng giờ
 * đọc đều với artifact ("8:00 – 20:00"). Giờ lấy từ `lib/locations` — repo thắng artifact.
 */
export function gioMoCua(workingHours: string): string {
  return workingHours.replace(/\s*-\s*/g, " – ").replace(/\s+/g, " ").trim();
}

/** Mã cơ sở "CS1" → nhãn thẻ "Cơ sở 1". */
export function nhanCoSo(code: string): string {
  const so = /\d+/.exec(code)?.[0];
  return so ? `Cơ sở ${so}` : code;
}

/**
 * Ảnh + câu mô tả riêng của từng cơ sở trên trang Về chúng tôi / Liên hệ (artifact gắn cứng theo thứ tự).
 * Khoá = `Center.code`; cơ sở mới thêm vào `lib/locations` mà chưa khai ở đây thì không vẽ khung ảnh
 * (test `[PUB-D-04]` canh để không mất ảnh âm thầm).
 */
export const THONG_TIN_THEM_CO_SO: Readonly<Record<string, { anh: string; moTa?: string }>> = {
  CS1: { anh: "13da897c33250d37f7f5ee9047ef2b1b" },
  CS2: { anh: "c677879211312a5ef81bc9af29c69e92", moTa: "Ngay trung tâm quận Hải Châu, thuận tiện đưa đón." },
};

const THU_TRONG_TUAN = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"] as const;
const nhanNgay = (k: string) => (k === "CN" ? "Chủ nhật" : `Thứ ${k.slice(1)}`);

export type DongGioMoCua = { ngay: string; gio: string };

/**
 * "T3 - CN: 8:00 - 21:00" → [{ngay:"Thứ 3 – Chủ nhật", gio:"8:00 – 21:00"}, {ngay:"Thứ 2", gio:"Nghỉ"}] (bảng giờ của Figma trang Liên hệ).
 * Ngày không nằm trong khoảng được coi là NGHỈ (suy từ khoảng ngày mở). Chuỗi không đúng dạng ⇒ một dòng nguyên văn đã chuẩn hoá, không đoán.
 */
export function tachGioMoCua(workingHours: string): DongGioMoCua[] {
  const m = /^\s*(T[2-7]|CN)\s*[-–—]\s*(T[2-7]|CN)\s*:\s*(.+?)\s*$/.exec(workingHours);
  if (!m) return [{ ngay: "", gio: gioMoCua(workingHours) }];
  const tu = THU_TRONG_TUAN.indexOf(m[1] as (typeof THU_TRONG_TUAN)[number]);
  const den = THU_TRONG_TUAN.indexOf(m[2] as (typeof THU_TRONG_TUAN)[number]);
  if (tu < 0 || den < tu) return [{ ngay: "", gio: gioMoCua(workingHours) }];
  const dong: DongGioMoCua[] = [{ ngay: tu === den ? nhanNgay(m[1]!) : `${nhanNgay(m[1]!)} – ${nhanNgay(m[2]!)}`, gio: gioMoCua(m[3]!) }];
  const nghi = THU_TRONG_TUAN.filter((_, i) => i < tu || i > den).map(nhanNgay);
  if (nghi.length > 0) dong.push({ ngay: nghi.join(", "), gio: "Nghỉ" });
  return dong;
}

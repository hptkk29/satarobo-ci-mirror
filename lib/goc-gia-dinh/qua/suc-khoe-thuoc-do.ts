/**
 * Thước đo «Hành trình khôn lớn»: ghép nhiều tờ A4 dọc. THUẦN — toạ độ tính bằng mi-li-mét, SVG vẽ với 1 đơn vị = 1 mm.
 * Mỗi tờ mang đúng `DOAN_MOI_TO_CM` cm. Vạch đầu và vạch cuối nằm TRONG tờ (chừa `LE_MM` mỗi đầu để cắt dán): tờ sau đặt vạch đầu
 * TRÙNG vạch cuối của tờ trước (cùng một số cm), nên sai lệch lề của máy in không cộng dồn thành khoảng hở.
 */

export const DAU_CM = 50;
export const CUOI_CM = 170;
export const DOAN_MOI_TO_CM = 20;
export const LE_MM = 12;
export const RONG_MM = 90;
export const CAO_MM = DOAN_MOI_TO_CM * 10 + LE_MM * 2;
/** Chiều dài thước kiểm in trên mỗi tờ. */
export const THUOC_KIEM_MM = 100;

export type Vach = { cm: number; mm: number; y: number; dai: number; so: number | null };
export type ToThuoc = { so: number; tongSo: number; tuCm: number; denCm: number; vach: Vach[] };

/** Toạ độ y (mm, từ mép TRÊN của hình) của chiều cao `tongMm` trên tờ bắt đầu ở `tuCm`. Số lớn nằm trên. */
export const toaDoY = (tuCm: number, tongMm: number) => CAO_MM - LE_MM - (tongMm - tuCm * 10);

export function cacToThuoc(): ToThuoc[] {
  const tongSo = Math.ceil((CUOI_CM - DAU_CM) / DOAN_MOI_TO_CM);
  return Array.from({ length: tongSo }, (_, i) => {
    const tuCm = DAU_CM + i * DOAN_MOI_TO_CM;
    const denCm = Math.min(tuCm + DOAN_MOI_TO_CM, CUOI_CM);
    const vach: Vach[] = [];
    for (let t = tuCm * 10; t <= denCm * 10; t++) {
      const le = t % 10;
      vach.push({ cm: Math.floor(t / 10), mm: le, y: toaDoY(tuCm, t), dai: le === 0 ? (t % 50 === 0 ? 22 : 16) : le === 5 ? 11 : 6, so: le === 0 ? t / 10 : null });
    }
    return { so: i + 1, tongSo, tuCm, denCm, vach };
  });
}

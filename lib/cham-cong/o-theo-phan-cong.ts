/**
 * Ô lưới do «Phân công» ghi ngược (lib/parttime/dong-bo-luoi-ca.ts) mang ghi chú này. Nó chỉ là BẢN
 * HIỂN THỊ của việc trực — chấm công / ngữ cảnh / cờ ngoài lịch / công theo phân công vẫn coi người đó
 * là «chỉ trực, không có ô ca» (D-Q3: công trực chỉ đến từ OperationsDutyAssignment). Mọi câu tra
 * «người này có ô ca hôm đó không» phải gắn `LOAI_O_THEO_PHAN_CONG`.
 * (Không dùng `note: { not: X }`: SQL loại luôn dòng note NULL.)
 */
export const GHI_CHU_O_THEO_PHAN_CONG = "Theo Phân công";
export const LOAI_O_THEO_PHAN_CONG = {
  OR: [{ note: null }, { note: { not: GHI_CHU_O_THEO_PHAN_CONG } }],
} satisfies { OR: Array<{ note: null } | { note: { not: string } }> };

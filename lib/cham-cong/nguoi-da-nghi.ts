// lib/cham-cong/nguoi-da-nghi.ts — người ĐÃ NGHỈ VIỆC còn hiện trên sổ / lưới tới đâu. THUẦN.
//
// Chủ dự án báo 29/11/2026: người đã nghỉ vẫn còn trên lưới phân ca, bảng công ngày, khung ca. Gốc: cho nghỉ chỉ khoá tài khoản, còn ô ca đã
// xếp trước tới hết năm (và đôi khi cả khung ca) vẫn nằm đó. Không lọc phẳng "đã nghỉ thì ẩn": tháng họ còn làm phải giữ nguyên lịch sử.
// `Employee.endDate` không dùng được (là ngày hết hợp đồng, đa số trống). Mốc = NGÀY CUỐI CÒN LÀM THẬT (quét · có công · đã dạy).

/** Chỉ chứa người ĐÃ NGHỈ: userId → "YYYY-MM-DD" ngày cuối còn làm thật, null = không có dấu vết nào. */
export type MocDaNghi = ReadonlyMap<string, string | null>;

/** Có ẩn người này ở ngày `ymd` không. Với bảng theo THÁNG: hỏi ngày đầu tháng để quyết cả dòng, hỏi từng ngày để quyết từng ô. */
export function anVoiNgay(moc: MocDaNghi, userId: string, ymd: string): boolean {
  if (!moc.has(userId)) return false;
  const cuoi = moc.get(userId);
  return !cuoi || ymd > cuoi;
}

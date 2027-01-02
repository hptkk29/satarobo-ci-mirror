// lib/hoc-bu/ke-hoach-dong-bo-nhan-xet.ts — KẾ HOẠCH đẩy nhận xét học bù ĐÃ CÓ về phiếu của buổi vắng gốc. THUẦN, không chạm DB.
// Dùng bởi scripts/dong-bo-nhan-xet-hoc-bu.ts (cổng ghi Wave 1). Luật ghi từng mục nằm ở dong-bo-nhan-xet-buoi-goc.ts.
// Chủ dự án chọn phương án 2 (12/12/2026): chỉ ghi mục MỚI (buổi gốc chưa có phiếu); mục sẽ ĐÈ phiếu cũ bị bỏ qua khi có `--bo-qua-da-co`.
export type MucNhanXet = {
  id: string;
  buoiGocId: string;
  studentId: string;
  /** Mục có nội dung nhận xét thật (`phieuCoNoiDung`). */
  coNoiDung: boolean;
  teacherEvaluation: string | null;
  /** Phiếu hiện có ở buổi gốc: null = chưa có. */
  phieuHienCo: { comment: string | null } | null;
};
export type LyDoBoQuaNhanXet = "KHONG_CO_NOI_DUNG" | "DA_KHOP" | "DA_CO_PHIEU_KHAC";
export type DongGhiNhanXet = { mucId: string; buoiGocId: string; studentId: string; loai: "MOI" | "DE" };
export type KeHoachNhanXet = { ghi: DongGhiNhanXet[]; boQua: { mucId: string; lyDo: LyDoBoQuaNhanXet }[] };

export function lapKeHoachNhanXet(muc: readonly MucNhanXet[], opts: { boQuaDaCo: boolean }): KeHoachNhanXet {
  const ghi: DongGhiNhanXet[] = [];
  const boQua: KeHoachNhanXet["boQua"] = [];
  for (const m of muc) {
    if (!m.coNoiDung) { boQua.push({ mucId: m.id, lyDo: "KHONG_CO_NOI_DUNG" }); continue; }
    if (m.phieuHienCo && m.phieuHienCo.comment === m.teacherEvaluation) { boQua.push({ mucId: m.id, lyDo: "DA_KHOP" }); continue; }
    if (m.phieuHienCo && opts.boQuaDaCo) { boQua.push({ mucId: m.id, lyDo: "DA_CO_PHIEU_KHAC" }); continue; }
    ghi.push({ mucId: m.id, buoiGocId: m.buoiGocId, studentId: m.studentId, loai: m.phieuHienCo ? "DE" : "MOI" });
  }
  return { ghi, boQua };
}

/** Mỗi dòng = một mục sẽ ghi. Chỉ id — KHÔNG tên/SĐT/nội dung nhận xét. */
export function dongDauRaNhanXet(ghi: readonly DongGhiNhanXet[]): string[] {
  return ghi.map((g) => ["dong-bo-nhan-xet-hoc-bu/v1", g.mucId, g.buoiGocId, g.studentId, g.loai].join("|"));
}

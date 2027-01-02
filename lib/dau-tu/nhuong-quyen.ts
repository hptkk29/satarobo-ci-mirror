import "server-only";

/**
 * Lead nhượng quyền cho màn «Leads đầu tư» — CHỈ ĐỌC, không chép sang kho khác (một nguồn sự thật):
 * hồ sơ đối tác (`FranchiseProspect`) + đăng ký kiểu cũ còn nằm ở `Lead` (source «nhuong-quyen»).
 */
import type { scopedDb } from "@/lib/db-scope";
import { NHAN_GIAI_DOAN } from "@/lib/doi-tac-nhuong-quyen/thuan";
import type { DongNhuongQuyen } from "./loc";
import { maTinhTuTen } from "./tinh";

export const TRAN_DOC = 5000;
/** Dòng «Tỉnh/thành quan tâm: …» mà biểu mẫu cũ ghi trong `note`. */
const TINH_TRONG_GHI_CHU = /T[ỉi]nh\/(?:TP|th[àa]nh)[^:\n]*:\s*([^\n|;·]+)/i;

export async function docLeadNhuongQuyen(sdb: ReturnType<typeof scopedDb>): Promise<DongNhuongQuyen[]> {
  const [hoSo, cu] = await Promise.all([
    sdb.franchiseProspect.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: "desc" },
      take: TRAN_DOC,
      select: { id: true, createdAt: true, hoTen: true, phone: true, tinh: true, stage: true, ngayGap: true },
    }),
    sdb.lead.findMany({
      where: { source: "nhuong-quyen", deletedAt: null },
      orderBy: { createdAt: "desc" },
      take: TRAN_DOC,
      select: { id: true, createdAt: true, parentName: true, phone: true, email: true, note: true },
    }),
  ]);
  return [
    ...hoSo.map((h): DongNhuongQuyen => ({
      id: h.id, nguonKho: "ho-so", taoLuc: h.createdAt, hoTen: h.hoTen, phone: h.phone, email: null, tinh: h.tinh, tinhMa: maTinhTuTen(h.tinh), trangThai: NHAN_GIAI_DOAN[h.stage], ngayGap: h.ngayGap?.toISOString().slice(0, 10) ?? null,
    })),
    ...cu.map((l): DongNhuongQuyen => {
      const tinh = l.note?.match(TINH_TRONG_GHI_CHU)?.[1]?.trim() ?? null;
      return { id: l.id, nguonKho: "lead-cu", taoLuc: l.createdAt, hoTen: l.parentName, phone: l.phone, email: l.email, tinh, tinhMa: maTinhTuTen(tinh), trangThai: "Lead cũ", ngayGap: null };
    }),
  ];
}

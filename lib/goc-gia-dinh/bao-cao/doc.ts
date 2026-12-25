/**
 * Hai đường đọc phía quản trị của «Góc gia đình»: dòng cho báo cáo chuyển đổi, và khối hiển thị trên danh sách / chi tiết lead.
 *
 * Đọc dòng lead cho báo cáo chuyển đổi. Người gọi truyền client ĐÃ `scopedDb(actor)` — cách ly cơ sở nằm ở đó.
 * `select` hẹp: không SĐT, tên, ghi chú, dữ liệu của bé.
 *
 * Khoảng ngày lọc theo «Ngày nhận lead» — CÙNG phép lọc với danh sách Lead (`locNgayNhanLead`), để bấm sang danh sách ra đúng tập đã đếm.
 * Hệ thống KHÔNG lưu thời điểm cấp quà, nên không lọc được theo ngày cấp.
 */
import "server-only";
import type { scopedDb } from "@/lib/db-scope";
import { locNgayNhanLead } from "@/lib/lead/khoang-ngay-tao";
import { NGUON_QUA } from "../hop-dong";
import { CHON_DAU_VET_TRIAL, coDauVetGocGiaDinh, laTrialLead, thongTinGocGiaDinh, type CotGocGiaDinh, type ThongTinGocGiaDinh } from "./lead";
import type { DongLeadBaoCao } from "./tinh";

export async function docDongBaoCao(
  sdb: Pick<ReturnType<typeof scopedDb>, "lead">,
  khoang: { tu?: string; den?: string },
): Promise<DongLeadBaoCao[]> {
  const locNgay = locNgayNhanLead(khoang.tu, khoang.den);
  return sdb.lead.findMany({
    where: { deletedAt: null, familyGifts: { hasSome: [...NGUON_QUA] }, ...(locNgay ? { AND: [locNgay] } : {}) },
    select: { familyGifts: true, familyConsentStage: true, convertedAt: true, ...CHON_DAU_VET_TRIAL },
  });
}

/**
 * Khối «Góc gia đình» cho các lead ĐÃ đọc qua `scopedDb` (và đã qua cổng quyền của màn gọi). Chỉ trả mục cho phiếu có dính quà / đồng ý;
 * phiếu thường KHÔNG tốn thêm truy vấn nào. Học thử đọc bằng MỘT truy vấn gộp, cũng qua client đã scope.
 */
export async function docThongTinGocGiaDinh(
  sdb: Pick<ReturnType<typeof scopedDb>, "lead">,
  leads: readonly (CotGocGiaDinh & { id: string })[],
): Promise<Map<string, ThongTinGocGiaDinh>> {
  const coDauVet = leads.filter(coDauVetGocGiaDinh);
  if (coDauVet.length === 0) return new Map();
  const dauVet = await sdb.lead.findMany({
    where: { id: { in: coDauVet.map((l) => l.id) } },
    select: { id: true, ...CHON_DAU_VET_TRIAL },
  });
  const trial = new Set(dauVet.filter(laTrialLead).map((l) => l.id));
  return new Map(coDauVet.map((l) => [l.id, thongTinGocGiaDinh(l, trial.has(l.id))!]));
}

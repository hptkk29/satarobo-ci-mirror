// lib/nguon/dien-nguoi-chot-sale.ts — LÕI THUẦN của lệnh «điền `Lead.convertedById` = Sale phụ trách» cho lead ĐÃ chuyển đổi bằng màn mới (Owner 11/12/2026).
// THUẦN: không DB, không đồng hồ. Tầng DB + cổng ghi Wave 1 nằm ở `scripts/nguon/dien-nguoi-chot-theo-sale.ts`.
//
// VÌ SAO CÓ LỆNH: `lib/orders/dat-nguoi-chot.ts` chỉ điền cho lượt chuyển đổi TỪ NAY; lead đã chuyển đổi trước đó (màn mới không ghi cột này) vẫn trống ⇒ Sale 4% treo `LEAD_THIEU_NGUOI`.
// PHẠM VI: CHỈ các `leadId` owner khai tường minh (ô `lead_ids`) — không quét, không suy. Owner chốt 11/12/2026: 2 lead của Nguyễn Thị Lộc; 17 lead còn lại để owner quyết riêng.
//
// LUẬT (mỗi lead đúng MỘT kết cục):
//   GHI                          lead sống ∧ `convertedById` NULL ∧ có Sale phụ trách hợp lệ ∧ chưa có dấu vết hoa hồng nào.
//   DA_CO_NGUOI_CHOT             `convertedById` đã có ⇒ KHÔNG đụng (không đè).
//   CHUA_CO_SALE_PHU_TRACH       `assignedToId` NULL ⇒ không đoán.
//   SALE_KHONG_HOP_LE            Sale phụ trách đã khoá / nghỉ việc ⇒ để người xem (engine cũng sẽ loại).
//   COMMISSION_DA_KHOA           đã có `CommissionTransaction` mang lead, hoặc dòng bảng kê cũ mang lead ⇒ KHÔNG đổi người nhận sau khi sổ đã có (doc 16 §4).
//   LEAD_DA_XOA / KHONG_TIM_THAY lead không dùng được.

export type LeadUngVien = { id: string; deletedAt: Date | null; convertedById: string | null; assignedToId: string | null };
export type SaleHopLe = ReadonlySet<string>;
export type LyDoBoQua =
  | "KHONG_TIM_THAY"
  | "LEAD_DA_XOA"
  | "DA_CO_NGUOI_CHOT"
  | "CHUA_CO_SALE_PHU_TRACH"
  | "SALE_KHONG_HOP_LE"
  | "COMMISSION_DA_KHOA";

export type DongGhi = { leadId: string; nguoiChotMoi: string };
export type KeHoachDienNguoiChot = { ghi: DongGhi[]; boQua: { leadId: string; lyDo: LyDoBoQua }[] };

export function lapKeHoachDienNguoiChot(i: {
  leadIds: readonly string[];
  leads: readonly LeadUngVien[];
  saleHopLe: SaleHopLe;
  leadCoDauVetHoaHong: ReadonlySet<string>;
}): KeHoachDienNguoiChot {
  const theoId = new Map(i.leads.map((l) => [l.id, l]));
  const ghi: DongGhi[] = [];
  const boQua: KeHoachDienNguoiChot["boQua"] = [];
  for (const leadId of [...new Set(i.leadIds)].sort()) {
    const l = theoId.get(leadId);
    const bo = (lyDo: LyDoBoQua) => void boQua.push({ leadId, lyDo });
    if (!l) bo("KHONG_TIM_THAY");
    else if (l.deletedAt) bo("LEAD_DA_XOA");
    else if (l.convertedById) bo("DA_CO_NGUOI_CHOT");
    else if (!l.assignedToId) bo("CHUA_CO_SALE_PHU_TRACH");
    else if (!i.saleHopLe.has(l.assignedToId)) bo("SALE_KHONG_HOP_LE");
    else if (i.leadCoDauVetHoaHong.has(leadId)) bo("COMMISSION_DA_KHOA");
    else ghi.push({ leadId, nguoiChotMoi: l.assignedToId });
  }
  return { ghi, boQua };
}

/** Dòng owner KÝ — đổi định dạng = đổi digest của mọi artifact đã ký. Không tên/SĐT. */
export function dongDauRaDienNguoiChot(ghi: readonly DongGhi[]): string[] {
  return ghi.map((g) => ["dien-nguoi-chot-sale/v1", g.leadId, g.nguoiChotMoi].join("|"));
}

export const MA_LY_DO_SCRIPT_NGUOI_CHOT_THEO_SALE = "SCRIPT_NGUOI_CHOT_THEO_SALE_PHU_TRACH" as const;

/** Tách chuỗi `a,b c` → danh sách cuid; từ chối ký tự lạ (ô nhập tay vào workflow). */
export function docDanhSachLead(raw: string): { ok: true; ids: string[] } | { ok: false; loi: string } {
  const ids = raw.split(/[\s,;]+/).filter(Boolean);
  if (ids.length === 0) return { ok: false, loi: "Thiếu danh sách lead (--lead=<id,id>)." };
  const hong = ids.find((x) => !/^[a-z0-9]{20,32}$/.test(x));
  if (hong) return { ok: false, loi: `id lead «${hong}» không đúng khuôn cuid.` };
  return { ok: true, ids };
}

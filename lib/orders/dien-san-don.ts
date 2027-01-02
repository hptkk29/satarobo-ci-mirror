// lib/orders/dien-san-don.ts — ĐIỀN SẴN form tạo đơn từ hồ sơ (20/12/2026): đăng ký tái tục không phải hỏi lại phụ huynh.
//
// Nguồn, theo thứ tự: hồ sơ HỌC VIÊN → phiếu LEAD / con trên phiếu → đơn gần nhất của chính phiếu / học viên đó. Địa chỉ lấy NGUYÊN KHỐI từ một nguồn
// (không ghép tỉnh của nơi này với phường của nơi kia). Thông tin của con chỉ lấy theo CHÍNH đứa trẻ (`studentId` / `leadChildId`).
//
// Quyền: thiếu `orders:view-pii` ⇒ chỉ trả TÊN. Địa chỉ + CCCD lấy TỪ PHIẾU LEAD cần thêm quyền xem liên hệ lead (`canViewLeadPii`, cùng cổng với trang tạo
// đơn và màn chuyển đổi). Người không có `orders:manage` chỉ đọc được phiếu lead của mình và học viên thuộc phiếu đó.
import "server-only";
import { getWardsByProvince, provinces } from "vietnam-address-data";
import { db } from "@/lib/db";
import { scopedDb } from "@/lib/db-scope";
import type { Actor } from "@/lib/auth/actor";
import { maTinhMoi, tenPhuongMoi } from "@/lib/address/vn-address";
import { canonicalPhone } from "@/lib/phone";
import { vnYmd } from "@/lib/time/vn";
import { docConLeadTuMetadata } from "@/lib/orders/hoc-vien-dong-don";
import { khoaCon, type KhoaCon } from "@/lib/orders/hoc-vien-hoa-don";
import { DIEN_SAN_TRONG, type DienSanDon, type DienSanHocVien } from "./dien-san-don-kieu";

const sach = (v: string | null | undefined): string => (v ?? "").trim();
const ngay = (d: Date | null | undefined): string => (d ? vnYmd(d) : "");

type KhoiDiaChi = { tinh: string | null; phuong: string | null; diaChi: string | null };

/** Tên đã lưu → mã tỉnh + tên phường của danh mục mới. Không dịch được tỉnh ⇒ chỉ giữ số nhà (sale chọn lại tỉnh). */
function dichDiaChi(k: KhoiDiaChi | undefined): DienSanDon["giaDinh"] {
  if (!k) return { ...DIEN_SAN_TRONG.giaDinh };
  const tinhId = maTinhMoi(provinces, k.tinh);
  const wards = tinhId ? getWardsByProvince(tinhId) : [];
  const tenPhuong = tinhId ? tenPhuongMoi(wards, k.phuong) : null;
  return {
    diaChi: sach(k.diaChi),
    tinhId,
    phuongId: tenPhuong ? (wards.find((w) => w.name === tenPhuong)?.id ?? null) : null,
    phuongOptions: wards.map((w) => ({ value: w.id, label: w.name })),
    cccd: "",
  };
}

export async function docDienSanDon(input: {
  actor: Actor;
  userId: string;
  canManageAll: boolean;
  xemPii: boolean;
  /** Quyền xem liên hệ của lead — gác địa chỉ + CCCD lấy từ phiếu. */
  xemPiiLead: boolean;
  leadId: string | null;
  studentIds: readonly string[];
  leadChildIds: readonly string[];
}): Promise<DienSanDon> {
  const sdb = scopedDb(input.actor);
  const lead = input.leadId
    ? await sdb.lead.findUnique({
        where: { id: input.leadId },
        select: { id: true, assignedToId: true, phone: true, city: true, ward: true, addressLine: true, parentNationalId: true },
      })
    : null;
  if (!input.canManageAll && (!lead || lead.assignedToId !== input.userId)) return DIEN_SAN_TRONG;

  const tho = input.studentIds.length
    ? await sdb.student.findMany({
        where: { id: { in: [...input.studentIds] }, deletedAt: null },
        select: {
          id: true, name: true, dateOfBirth: true, nationalId: true, parentNationalId: true,
          city: true, ward: true, address: true, leadId: true, parentPhone: true,
        },
      })
    : [];
  const sdtLead = canonicalPhone(lead?.phone);
  const hocVien = input.canManageAll
    ? tho
    : tho.filter((s) => s.leadId === lead?.id || (sdtLead !== null && canonicalPhone(s.parentPhone) === sdtLead));

  // Con trên phiếu + học viên đã sinh ra từ chúng (nếu đã chuyển đổi). `LeadChild` không qua scope — khoá bằng `leadId` của phiếu đã qua scope ở trên.
  const conLead = lead && input.leadChildIds.length
    ? await db.leadChild.findMany({
        where: { id: { in: [...input.leadChildIds] }, leadId: lead.id },
        select: {
          id: true, fullName: true, dob: true, nationalId: true,
          sourceStudents: { where: { deletedAt: null }, orderBy: { createdAt: "asc" }, take: 1, select: { name: true, dateOfBirth: true, nationalId: true } },
        },
      })
    : [];

  const con: Record<string, DienSanHocVien> = {};
  for (const s of hocVien) con[`hv:${s.id}`] = { ten: s.name, ngaySinh: ngay(s.dateOfBirth), cccd: sach(s.nationalId) };
  for (const c of conLead) {
    const hv = c.sourceStudents[0];
    con[`lc:${c.id}`] = {
      ten: sach(hv?.name) || c.fullName,
      ngaySinh: ngay(hv?.dateOfBirth) || ngay(c.dob),
      cccd: sach(hv?.nationalId) || (input.xemPiiLead ? sach(c.nationalId) : ""),
    };
  }

  if (!input.xemPii) {
    return { giaDinh: { ...DIEN_SAN_TRONG.giaDinh }, con: Object.fromEntries(Object.entries(con).map(([k, v]) => [k, { ten: v.ten, ngaySinh: "", cccd: "" }])) };
  }

  // Đơn gần nhất — bù cho hồ sơ cũ chưa được ghi (đơn lập trước 20/12/2026 chỉ giữ CCCD / địa chỉ trên chính nó).
  const hvIds = hocVien.map((s) => s.id);
  const donCu = lead || hvIds.length
    ? await sdb.order.findMany({
        where: {
          deletedAt: null,
          OR: [...(lead ? [{ leadId: lead.id }] : []), ...(hvIds.length ? [{ studentId: { in: hvIds } }] : [])],
        },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          customerCity: true, customerWard: true, customerAddress: true, customerCccd: true,
          invoiceStudentDob: true, invoiceStudentCccd: true, invoiceHocVienThem: true,
          items: { select: { studentId: true, metadata: true } },
        },
      })
    : [];

  // Ngày sinh / CCCD của con từ đơn cũ: chỉ khi đơn đó đúng MỘT con và không khai thêm em nào — không thì không biết ô thuộc em nào.
  for (const d of donCu) {
    const khoa = new Set<KhoaCon>();
    for (const i of d.items) {
      const k = khoaCon({ studentId: i.studentId, leadChildId: docConLeadTuMetadata(i.metadata) });
      if (k) khoa.add(k);
    }
    if (khoa.size !== 1 || d.invoiceHocVienThem !== null) continue;
    const hienCo = con[[...khoa][0]!];
    if (!hienCo) continue;
    hienCo.ngaySinh ||= ngay(d.invoiceStudentDob);
    hienCo.cccd ||= sach(d.invoiceStudentCccd);
  }

  const nguonDiaChi: KhoiDiaChi[] = [
    ...hocVien.map((s) => ({ tinh: s.city, phuong: s.ward, diaChi: s.address })),
    ...(lead && input.xemPiiLead ? [{ tinh: lead.city, phuong: lead.ward, diaChi: lead.addressLine }] : []),
    ...donCu.map((d) => ({ tinh: d.customerCity, phuong: d.customerWard, diaChi: d.customerAddress })),
  ];
  // Ưu tiên nguồn CÓ TỈNH (địa chỉ cũ chỉ có số nhà thì chưa đủ để xuất hoá đơn).
  const chon = nguonDiaChi.find((n) => sach(n.tinh)) ?? nguonDiaChi.find((n) => sach(n.diaChi));
  const cccdPh =
    hocVien.map((s) => sach(s.parentNationalId)).find(Boolean) ??
    ((input.xemPiiLead ? sach(lead?.parentNationalId) : "") || donCu.map((d) => sach(d.customerCccd)).find(Boolean) || "");

  return { giaDinh: { ...dichDiaChi(chon), cccd: cccdPh }, con };
}

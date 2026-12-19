import "server-only";
/**
 * `dongBoHoSoGiaDinhVaoCrm` — đưa họ tên PH, địa chỉ và thông tin cơ bản của con (tên · năm sinh · lớp) từ hồ sơ gia đình ở cổng vào hồ sơ CRM
 * PHÙ HỢP, SAU KHI xác minh quyền + mục đích (FA W6b, 03/12/2026). Thiết kế đã duyệt: `_ggd-bang-chung/fa/W6b-thiet-ke.md`. Luật thuần: `../dong-bo-crm-thuan.ts`.
 *
 * GỌI: từ Server Action hoàn thiện hồ sơ của W5, SAU commit của W5 (giao dịch riêng), `userId` = `session.user.id` (sau `auth()` + cổng phiên PH).
 * Hàm KHÔNG nhận SĐT/leadId/studentId từ ngoài và KHÔNG ném ra UI; `lyDo` chỉ để test/log nội bộ — UI không được hiển thị (không oracle
 * «SĐT này có hồ sơ / tài khoản khác không»). Idempotent: gọi lại cùng đầu vào ⇒ không ghi gì thêm.
 *
 * KHÔNG BAO GIỜ: tạo lead · hợp nhất khi có xung đột · đổi `familyConsentStage`/`familyConsultConsentAt`/`consentMarketing`/người phụ trách ·
 * đổi tên con đã có · đọc/ghi điểm DISC, sức khỏe, câu trả lời · ghi PII vào log. Lỗi chỉ ghi MÃ (`maLoiAnToan`).
 */
import type { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { isGocGiaDinhV2Enabled } from "@/lib/flags";
import { rateLimit } from "@/lib/rate-limit";
import { phoneVariants } from "@/lib/phone";
import { logLeadAudit } from "@/lib/audit/log";
import { maLoiAnToan } from "@/lib/disc/crm";
import { chuanTen } from "@/lib/disc/thong-tin-sau-nhan";
import { CHON_PH_LEAD, bangNhau, chiOKhacDich, coO, phHvSangLead, type PhHocVien, type PhLead } from "@/lib/students/dong-bo-lead";
import { dongBoTuLead, type NguoiDongBo } from "@/lib/students/dong-bo-lead-db";
import { SNAPSHOT_HO_SO, ghiHoSoTrongTx } from "@/lib/students/ghi-ho-so";
import { xetThuaKeBac } from "./ke-thua-bac";
import {
  LY_DO_AUDIT_CON,
  LY_DO_AUDIT_PH,
  MUC_GHI_CON,
  MUC_GHI_NGUOI_LON,
  TRAN_CON_MOI_LEAD,
  TRAN_LUOT_MOI_GIO,
  TRAN_UNG_VIEN,
  chiGiuCotChoPhep,
  chonLead,
  dauVaoDongBoSchema,
  duocGhiVaoCrm,
  keHoachChoCon,
  oPhTuDauVao,
  sdtDaXacMinh,
  taiKhoanDuDieuKien,
  type ConTrenLead,
  type DauVaoDongBo,
  type KetQuaDongBo,
  type LyDoDongBo,
  type UngVienLead,
} from "../dong-bo-crm-thuan";

type Tx = Prisma.TransactionClient;

const ra = (lyDo: LyDoDongBo): KetQuaDongBo => ({ daDongBo: lyDo === "OK", lyDo });

/** Đọc ứng viên lead theo SĐT ĐÃ XÁC MINH (mọi dạng 84…/0…), kèm cờ «thuộc tài khoản PH khác». */
async function docUngVien(tx: Tx, userId: string, bien: string[]): Promise<UngVienLead[]> {
  const leads = await tx.lead.findMany({
    where: { phone: { in: bien }, deletedAt: null },
    select: { id: true, status: true, createdAt: true, familyConsentStage: true },
    orderBy: { createdAt: "desc" },
    take: TRAN_UNG_VIEN + 1,
  });
  if (leads.length === 0) return [];
  const cuaNguoiKhac = await tx.student.findMany({
    where: {
      leadId: { in: leads.map((l) => l.id) },
      deletedAt: null,
      AND: [{ parentUserId: { not: null } }, { parentUserId: { not: userId } }],
    },
    select: { leadId: true },
  });
  const khac = new Set(cuaNguoiKhac.map((s) => s.leadId));
  return leads.map((l) => ({ ...l, status: String(l.status), thuocTaiKhoanKhac: khac.has(l.id) }));
}

/**
 * XUNG_DOT KHÔNG ghi gì vào DB (kể cả `LeadActivity`): ghi NOTE sẽ làm mới `lastActivityAt` và nhân viên tưởng có tương tác (F-W6b-5, Coordinator 03/12).
 * Chỉ MỘT dòng cảnh báo với MÃ cố định — không SĐT, không tên, không id — để vận hành đếm được trên log.
 */
function canhBaoXungDot(loai: "LEAD" | "CON"): void {
  console.warn(`[goc-gia-dinh:dong-bo-crm] XUNG_DOT_${loai}`);
}

const khoa = (userId: string) => `gd-crm:${userId}`;

export async function dongBoHoSoGiaDinhVaoCrm(input: DauVaoDongBo, bayGio: () => Date = () => new Date()): Promise<KetQuaDongBo> {
  try {
    return await chay(input, bayGio());
  } catch (e) {
    // Chỉ MÃ lỗi — lỗi Prisma hay mang giá trị cột (SĐT, tên).
    console.error("[goc-gia-dinh:dong-bo-crm]", maLoiAnToan(e));
    return ra("LOI");
  }
}

async function chay(raw: DauVaoDongBo, now: Date): Promise<KetQuaDongBo> {
  // 1) Cờ.
  if (!isGocGiaDinhV2Enabled()) return ra("CO_TAT");
  const p = dauVaoDongBoSchema.safeParse(raw);
  if (!p.success) return ra("DAU_VAO_KHONG_HOP_LE");
  const dauVao = p.data;
  const { userId } = dauVao;

  // 1b) Lớp phòng thủ thứ hai (AUTH-02): `userId` phải LÀ chính người đang đăng nhập — lỗi ở bên gọi (truyền nhầm id) không được biến thành
  // đồng bộ hồ sơ của người khác (IDOR). Không phiên / khác id ⇒ không làm gì, không nói lý do thật.
  const phien = await auth();
  if (!phien?.user?.id || phien.user.id !== userId) return ra("KHONG_DUOC_PHEP");

  // 2) Trần theo người dùng; hạ tầng giới hạn lỗi ⇒ KHÔNG ghi (fail-closed).
  try {
    const r = await rateLimit({ key: khoa(userId), max: TRAN_LUOT_MOI_GIO, windowMs: 3_600_000 });
    if (!r.success) return ra("QUA_TRAN");
  } catch {
    return ra("QUA_TRAN");
  }

  // 3) Đọc lại tài khoản từ DB — không tin bên gọi.
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { role: true, isActive: true, deletedAt: true, accountStatus: true, mustChangePassword: true, phone: true, phoneVerifiedAt: true },
  });
  if (!taiKhoanDuDieuKien(user)) return ra("KHONG_DUOC_PHEP");

  // 4) SĐT đã chứng minh sở hữu. Chỉ email xác minh ⇒ dừng (`Lead.email` không có cột nguồn gốc ⇒ không phải khoá hợp nhất).
  if (!sdtDaXacMinh(user)) return ra("CHUA_XAC_MINH_SDT");

  const actor: NguoiDongBo = { id: userId, name: "Phụ huynh (hồ sơ gia đình)" };
  const oPh = oPhTuDauVao(dauVao.nguoiLon);
  const bien = phoneVariants(user.phone);
  if (bien.length === 0) return ra("KHONG_CO_HO_SO");

  // 5) Nhánh HỌC VIÊN CHÍNH THỨC của chính tài khoản (nối bằng FK `parentUserId`). Không đi qua `dongBoLeadTheoSdt` (ghi lead theo SĐT) — hàm này không gọi `ghiPhTrongTx`.
  // F-W6-1 (Owner #4: CHỈ đồng bộ lead TƯ VẤN): `ghiHoSoTrongTx` dội họ tên/địa chỉ sang PHIẾU LEAD NGUỒN của học viên (CRM-02, theo `Student.leadId`) mà không xét bậc đồng ý.
  // Nên CHỈ ghi học viên có lead nguồn ở bậc được phép (`MUC_GHI_NGUOI_LON`) hoặc không có lead nguồn (không có gì để dội); lead nguồn ở bậc TÀI LIỆU/NHẬN TIN/NULL/không đọc được ⇒ BỎ QUA
  // học viên đó (không ghi học viên, không dội) — chặt hơn, không để học viên lệch với lead. CRM-02 ở mọi đường khác (admin sửa học viên, `/portal/ho-so`) KHÔNG đổi.
  // `ghiHoSoTrongTx` luôn `student.update` + audit dù không ô nào đổi ⇒ chỉ gọi cho học viên đang KHÁC.
  if (coO(oPh)) {
    const data: Prisma.StudentUpdateInput = {};
    if (oPh.parentName !== undefined) data.parentName = oPh.parentName;
    if (oPh.address !== undefined) data.address = oPh.address;
    if (oPh.ward !== undefined) data.ward = oPh.ward;
    if (oPh.city !== undefined) data.city = oPh.city;
    await db.$transaction(async (txRaw) => {
      const tx = txRaw as unknown as Tx;
      const hv = await tx.student.findMany({
        where: { parentUserId: userId, deletedAt: null },
        select: { id: true, ...SNAPSHOT_HO_SO },
        take: 20,
      });
      const khac = hv.filter((s) => Object.entries(oPh).some(([k, v]) => !bangNhau(k, (s as unknown as Record<string, string | null>)[k], v)));
      if (khac.length === 0) return;
      const idLeadNguon = [...new Set(khac.flatMap((s) => (s.leadId ? [s.leadId] : [])))];
      const bacLeadNguon = new Map<string, string | null>();
      if (idLeadNguon.length > 0) {
        for (const l of await tx.lead.findMany({ where: { id: { in: idLeadNguon } }, select: { id: true, familyConsentStage: true } })) bacLeadNguon.set(l.id, l.familyConsentStage);
      }
      for (const { id, ...truoc } of khac) {
        if (truoc.leadId) {
          const bac = bacLeadNguon.get(truoc.leadId);
          if (bac === undefined || bac === null || !MUC_GHI_NGUOI_LON.includes(bac)) continue; // lead nguồn không đủ đồng ý (hoặc không đọc được) ⇒ không ghi, không dội
        }
        await ghiHoSoTrongTx({ tx, studentId: id, data, truoc, actor });
      }
    });
  }

  // 6) Chọn lead — hợp nhất AN TOÀN (đọc ngoài khoá để quyết định sơ bộ; sẽ đọc LẠI trong khoá).
  const ungVien = await docUngVien(db as unknown as Tx, userId, bien);
  const chon = chonLead(ungVien);
  if (chon.kieu === "KHONG_CO_HO_SO") return ra("KHONG_CO_HO_SO");
  if (chon.kieu === "XUNG_DOT") {
    canhBaoXungDot("LEAD");
    return ra("XUNG_DOT");
  }

  // 7) Mục đích/đồng ý. Bậc NULL không phải bằng chứng đồng ý: xét bậc đi theo SỐ.
  const lead = chon.lead;
  const thuaKe = lead.familyConsentStage === null ? (await xetThuaKeBac(user.phone, null, lead.id)).kieu : null;
  const duocNguoiLon = duocGhiVaoCrm(lead.familyConsentStage, thuaKe, MUC_GHI_NGUOI_LON);
  const duocCon = duocGhiVaoCrm(lead.familyConsentStage, thuaKe, MUC_GHI_CON);
  if (!duocNguoiLon && !duocCon) return ra("CHUA_DONG_Y_MUC_DICH");

  // 8) Ghi — MỘT giao dịch không scope (CRM-03), tuần tự hoá theo người dùng, đọc lại trong khoá.
  const namNay = new Date(now.getTime() + 7 * 3_600_000).getUTCFullYear();
  return db.$transaction(async (txRaw) => {
    const tx = txRaw as unknown as Tx;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${khoa(userId)}))`;

    const lai = chonLead(await docUngVien(tx, userId, bien));
    if (lai.kieu !== "CHON" || lai.lead.id !== lead.id || lai.lead.familyConsentStage !== lead.familyConsentStage) return ra("THAY_DOI_GIUA_CHUNG");
    const leadId = lead.id;

    // 8a) Người lớn: đã đăng nhập + SĐT xác minh ⇒ lần sửa mới nhất thắng (CRM-03); chỉ ô ĐỔI THẬT; ô trắng không xoá hồ sơ.
    const truoc = await tx.lead.findFirst({ where: { id: leadId, deletedAt: null }, select: CHON_PH_LEAD });
    if (!truoc) return ra("THAY_DOI_GIUA_CHUNG");
    const doi: Partial<PhHocVien> = { ...oPh };
    const { giu: patch } = chiGiuCotChoPhep(duocNguoiLon ? chiOKhacDich(truoc as PhLead, phHvSangLead(doi)) : {});
    if (coO(patch)) {
      await tx.lead.update({ where: { id: leadId }, data: patch as Prisma.LeadUpdateInput });
      const khoaCot = Object.keys(patch);
      await logLeadAudit({
        leadId,
        action: "UPDATE",
        actorId: actor.id,
        actorName: actor.name,
        oldValues: Object.fromEntries(khoaCot.map((k) => [k, (truoc as Record<string, unknown>)[k] ?? null])),
        newValues: { ...patch },
        changedFields: khoaCot,
        reason: LY_DO_AUDIT_PH,
        tx,
      });
      await dongBoTuLead({ tx, leadId, truoc: truoc as PhLead, sau: patch, actor });
    }

    // 8b) Con CHƯA là học viên → LeadChild. Khoá tự nhiên = `chuanTen` trong cùng lead; không đổi tên; chỉ điền ô trống.
    const con = duocCon ? (dauVao.con ?? []) : [];
    if (con.length > 0) {
      const dong = await tx.leadChild.findMany({
        where: { leadId },
        select: { id: true, fullName: true, ageYears: true, gradeLevel: true, createdAt: true, sourceStudents: { select: { id: true }, take: 1 } },
      });
      const conTrenLead: ConTrenLead[] = dong.map((c) => ({ id: c.id, fullName: c.fullName, ageYears: c.ageYears, gradeLevel: c.gradeLevel, createdAt: c.createdAt, daNoiHocVien: c.sourceStudents.length > 0 }));
      const hocVien = await tx.student.findMany({ where: { parentUserId: userId, deletedAt: null }, select: { name: true }, take: 20 });
      const tenHocVien = new Set(hocVien.map((h) => chuanTen(h.name)));

      let soTao = 0;
      let soDien = 0;
      let xungDot = false;
      for (const c of con) {
        const kh = keHoachChoCon({ con: c, conTrenLead, tenHocVienCuaTaiKhoan: tenHocVien, namNay });
        if (kh.kieu === "XUNG_DOT") {
          xungDot = true;
        } else if (kh.kieu === "TAO") {
          if (conTrenLead.length >= TRAN_CON_MOI_LEAD) continue;
          const moi = await tx.leadChild.create({
            data: { leadId, fullName: kh.fullName, ageYears: kh.ageYears, gradeLevel: kh.gradeLevel, note: kh.note },
            select: { id: true, createdAt: true },
          });
          conTrenLead.push({ id: moi.id, fullName: kh.fullName, ageYears: kh.ageYears, gradeLevel: kh.gradeLevel, createdAt: moi.createdAt, daNoiHocVien: false });
          soTao += 1;
        } else if (kh.kieu === "DIEN_TRONG") {
          // Điều kiện «còn trống» nằm TRONG phép ghi: lượt khác (Sale) vừa điền thì không đè.
          let dien = 0;
          if (kh.ageYears !== undefined) dien += (await tx.leadChild.updateMany({ where: { id: kh.id, ageYears: null }, data: { ageYears: kh.ageYears } })).count;
          if (kh.gradeLevel !== undefined) {
            dien += (await tx.leadChild.updateMany({ where: { id: kh.id, OR: [{ gradeLevel: null }, { gradeLevel: "" }] }, data: { gradeLevel: kh.gradeLevel } })).count;
          }
          if (dien > 0) soDien += 1;
          const hien = conTrenLead.find((x) => x.id === kh.id);
          if (hien) {
            if (kh.ageYears !== undefined) hien.ageYears = kh.ageYears;
            if (kh.gradeLevel !== undefined) hien.gradeLevel = kh.gradeLevel;
          }
        }
      }
      if (soTao + soDien > 0) {
        // Chỉ ĐẾM — không ghi tên con vào nhật ký.
        await logLeadAudit({
          leadId,
          action: "UPDATE",
          actorId: actor.id,
          actorName: actor.name,
          newValues: { conMoi: soTao, conDienOTrong: soDien },
          changedFields: ["leadChild"],
          reason: LY_DO_AUDIT_CON,
          tx,
        });
      }
      if (xungDot) canhBaoXungDot("CON");
    }
    return ra("OK");
  });
}

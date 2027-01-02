import "server-only";
/**
 * Sổ sức khỏe gia đình LƯU TRONG TÀI KHOẢN phụ huynh — nơi DUY NHẤT chạm năm bảng `FamilyHealth*` (lưới `so-suc-khoe.pham-vi.test.ts`).
 * Hợp đồng: `lib/suc-khoe/so-may-chu.ts`.
 *
 * 🔴 Dữ liệu sức khỏe, gồm của trẻ em:
 *  - `userId` luôn do nơi gọi lấy từ PHIÊN; mọi câu truy vấn lọc theo nó. Không hàm nào cho nhân sự đọc.
 *  - Lệnh ghi, lệnh rút và lệnh xoá tài khoản dùng CHUNG một khoá theo tài khoản, và phép kiểm đồng ý nằm SAU khoá, trong cùng giao dịch:
 *    lệnh ghi chạy song song với lệnh rút không làm dữ liệu sống lại.
 *  - Không log gì ngoài MÃ lỗi.
 */
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { isParentOnly } from "@/lib/auth/permissions";
import { maLoiAnToan } from "@/lib/disc/crm";
import { ngayCuaCotDate, ngayVN } from "@/lib/format/thoi-gian-vn";
import { dangOCheDoHocSinh } from "@/lib/portal/session";
import { bmiCua, TOI_DA_NGUOI_CONG } from "@/lib/suc-khoe/so-cong";
import { PHIEN_BAN_CAU_BAO_CAO } from "@/lib/suc-khoe/bao-cao/cau-hoi";
import {
  baoCaoHopLe,
  docTraLoiDaLuu,
  duLieuNguoiHopLe,
  lichSuHopLe,
  PHIEN_BAN_CAU_HOI,
  PHIEN_BAN_DONG_Y,
  TRAN_BAO_CAO,
  TRAN_DO,
  TRAN_KHAO_SAT,
  type BaoCaoMoi,
  type MaLoiSo,
  type NguoiNhap,
  type SoTaiKhoan,
  type TraLoi,
  type YeuCauSo,
} from "@/lib/suc-khoe/so-may-chu";

type Tx = Prisma.TransactionClient;
type LoiGhi = Extract<MaLoiSo, "THANG_SINH_SAI" | "DU_LIEU_SAI" | "CHUA_DONG_Y" | "KHONG_THAY" | "DAY_NGUOI" | "DAY_LAN" | "CON_MOT_LAN">;
/** Từ chối giữa giao dịch = NÉM để mọi phép ghi trước đó được huỷ. */
class TuChoi extends Error {
  constructor(readonly ma: LoiGhi) {
    super(ma);
    this.name = "TuChoi";
  }
}

const mot = (x: number) => Math.round(x * 10) / 10;
const cotDate = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const khoaTaiKhoan = (tx: Tx, userId: string) => tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`suc-khoe:${userId}`}))`;

const gioiTinh = (x: string | null): "nu" | "nam" | null => (x === "nu" || x === "nam" ? x : null);

/** Chỉ tài khoản phụ huynh thuần, ngoài chế độ học sinh. Vai đọc lại từ DB, không tin claim cũ của phiên. */
export async function duocDungSoSucKhoe(userId: string): Promise<boolean> {
  if (await dangOCheDoHocSinh()) return false;
  const u = await db.user.findFirst({ where: { id: userId, deletedAt: null, isActive: true }, select: { role: true, roles: true } });
  return u !== null && isParentOnly(u);
}

async function docSo(c: Tx, userId: string): Promise<SoTaiKhoan> {
  const dongY = await c.familyHealthConsent.findFirst({ where: { userId, withdrawnAt: null }, select: { version: true, consentedAt: true } });
  const nguoi = await c.familyHealthMember.findMany({
    where: { userId },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      idempotencyKey: true,
      nickname: true,
      birthMonth: true,
      measurements: { orderBy: [{ measuredOn: "desc" }, { id: "desc" }], select: { id: true, measuredOn: true, heightCm: true, weightKg: true } },
      surveys: { orderBy: [{ takenOn: "desc" }, { id: "desc" }], select: { id: true, takenOn: true, bank: true, bankVersion: true, answers: true } },
      reports: { orderBy: [{ takenOn: "desc" }, { id: "desc" }], select: { id: true, takenOn: true, ruleVersion: true, questionVersion: true, answers: true, sex: true, askDoctor: true, measurementId: true } },
    },
  });
  return {
    dongY: dongY && { phienBan: dongY.version, luc: dongY.consentedAt.toISOString() },
    nguoi: nguoi.map((n) => ({
      id: n.id,
      khoa: n.idempotencyKey,
      ten: n.nickname,
      thangSinh: n.birthMonth,
      lanDo: n.measurements.map((d) => {
        const cao = Number(d.heightCm);
        const nang = Number(d.weightKg);
        return { id: d.id, ngay: ngayCuaCotDate(d.measuredOn), cao, nang, bmi: mot(bmiCua({ cao, nang })) };
      }),
      khaoSat: n.surveys.map((k) => ({
        id: k.id,
        ngay: ngayCuaCotDate(k.takenOn),
        bo: k.bank === "tre" ? ("tre" as const) : ("lon" as const),
        docDuoc: k.bankVersion === PHIEN_BAN_CAU_HOI,
        tl: k.answers as TraLoi,
      })),
      baoCao: n.reports.map((b) => ({
        id: b.id,
        ngay: ngayCuaCotDate(b.takenOn),
        quyTac: b.ruleVersion,
        docDuoc: b.questionVersion === PHIEN_BAN_CAU_BAO_CAO,
        tl: docTraLoiDaLuu(b.answers),
        gt: gioiTinh(b.sex),
        canHoiBacSi: b.askDoctor,
        doId: b.measurementId,
      })),
    })),
  };
}

/**
 * Cờ lưu TẮT: tài khoản này có liên quan tới sổ trong tài khoản không? MỘT truy vấn theo khoá chính, chỉ trả có/không.
 * `conSo` = còn đồng ý hiệu lực hoặc còn dữ liệu (dựng màn). Không `conSo` = từng bật, kể cả đã rút: gửi lại lệnh rút sau khi mất phản hồi vẫn nhận 200.
 */
export async function coSoTrongTaiKhoan(userId: string, conSo: boolean): Promise<boolean> {
  const u = await db.user.findFirst({
    where: { id: userId, OR: [{ familyHealthConsents: { some: conSo ? { withdrawnAt: null } : {} } }, { familyHealthMembers: { some: {} } }] },
    select: { id: true },
  });
  return u !== null;
}

/** Sổ để dựng màn khi cờ lưu TẮT. Người không còn sổ ⇒ `KHONG_DUOC` (màn cũ), không truy vấn gì thêm. */
export async function docSoKhiTamDung(userId: string): Promise<SoTaiKhoan | "KHONG_DUOC" | "LOI"> {
  try {
    if (!(await coSoTrongTaiKhoan(userId, true))) return "KHONG_DUOC";
  } catch (e) {
    console.error("[portal-suc-khoe] doc:", maLoiAnToan(e));
    return "LOI";
  }
  return docSoSucKhoe(userId);
}

/** Sổ để dựng màn lần đầu. `KHONG_DUOC` = chế độ học sinh / không phải phụ huynh thuần; `LOI` = DB lỗi (màn nói rõ, không giả là sổ trống). */
export async function docSoSucKhoe(userId: string): Promise<SoTaiKhoan | "KHONG_DUOC" | "LOI"> {
  try {
    if (!(await duocDungSoSucKhoe(userId))) return "KHONG_DUOC";
    return await docSo(db, userId);
  } catch (e) {
    console.error("[portal-suc-khoe] doc:", maLoiAnToan(e));
    return "LOI";
  }
}

async function xoaDuLieu(tx: Tx, userId: string): Promise<void> {
  await tx.familyHealthMember.deleteMany({ where: { userId } }); // số đo + khảo sát + báo cáo đi theo (CASCADE)
}

async function rut(tx: Tx, userId: string, luc: Date): Promise<void> {
  await xoaDuLieu(tx, userId);
  await tx.familyHealthConsent.updateMany({ where: { userId, withdrawnAt: null }, data: { withdrawnAt: luc } });
}

/**
 * Tài khoản bị xoá MỀM (`deleteUserAction`): FK CASCADE không chạy và chủ tài khoản không còn đăng nhập để tự rút ⇒ xoá sổ ngay trong giao dịch đó.
 * KHÔNG phụ thuộc cờ: dữ liệu có thể còn từ lúc cờ bật.
 */
export async function xoaSoSucKhoeKhiXoaTaiKhoan(tx: Tx, userId: string): Promise<void> {
  await khoaTaiKhoan(tx, userId);
  await rut(tx, userId, new Date());
}

/** Thêm một người cùng số đo/khảo sát. Khoá đã có ⇒ bỏ qua dòng đó (gửi lại không nhân đôi). */
async function themNguoi(tx: Tx, userId: string, n: NguoiNhap, homNay: string): Promise<void> {
  if (!duLieuNguoiHopLe(n, homNay)) throw new TuChoi("DU_LIEU_SAI");
  const cu = await tx.familyHealthMember.findUnique({ where: { userId_idempotencyKey: { userId, idempotencyKey: n.khoa } }, select: { id: true } });
  if (!cu && (await tx.familyHealthMember.count({ where: { userId } })) >= TOI_DA_NGUOI_CONG) throw new TuChoi("DAY_NGUOI");
  const memberId = cu?.id ?? (await tx.familyHealthMember.create({ data: { userId, nickname: n.ten, birthMonth: n.thangSinh, idempotencyKey: n.khoa }, select: { id: true } })).id;
  for (const d of n.lanDo) await themDo(tx, memberId, d);
  if (n.khaoSat) await themKhaoSat(tx, memberId, n.khaoSat);
}

async function themDo(tx: Tx, memberId: string, d: NguoiNhap["lanDo"][number]): Promise<void> {
  if (await tx.familyHealthMeasurement.findUnique({ where: { memberId_idempotencyKey: { memberId, idempotencyKey: d.khoa } }, select: { id: true } })) return;
  if ((await tx.familyHealthMeasurement.count({ where: { memberId } })) >= TRAN_DO) throw new TuChoi("DAY_LAN");
  await tx.familyHealthMeasurement.create({ data: { memberId, measuredOn: cotDate(d.ngay), heightCm: mot(d.cao), weightKg: mot(d.nang), idempotencyKey: d.khoa } });
}

async function themKhaoSat(tx: Tx, memberId: string, k: NonNullable<NguoiNhap["khaoSat"]>): Promise<void> {
  if (await tx.familyHealthSurvey.findUnique({ where: { memberId_idempotencyKey: { memberId, idempotencyKey: k.khoa } }, select: { id: true } })) return;
  if ((await tx.familyHealthSurvey.count({ where: { memberId } })) >= TRAN_KHAO_SAT) throw new TuChoi("DAY_LAN");
  await tx.familyHealthSurvey.create({ data: { memberId, takenOn: cotDate(k.ngay), bank: k.bo, bankVersion: k.phienBan, answers: k.tl, idempotencyKey: k.khoa } });
}

/** Đầy ⇒ từ chối và mời xoá bớt, không tự xoá lần cũ. Lần đo gắn kèm phải là của CHÍNH thành viên này. */
async function themBaoCao(tx: Tx, memberId: string, b: BaoCaoMoi): Promise<void> {
  if (await tx.familyHealthReport.findUnique({ where: { memberId_idempotencyKey: { memberId, idempotencyKey: b.khoa } }, select: { id: true } })) return;
  if (b.doId !== null && !(await tx.familyHealthMeasurement.findFirst({ where: { id: b.doId, memberId }, select: { id: true } }))) throw new TuChoi("DU_LIEU_SAI");
  if ((await tx.familyHealthReport.count({ where: { memberId } })) >= TRAN_BAO_CAO) throw new TuChoi("DAY_LAN");
  await tx.familyHealthReport.create({
    data: { memberId, takenOn: cotDate(b.ngay), ruleVersion: b.quyTac, questionVersion: b.phienBanCau, answers: b.tl, sex: b.gt, askDoctor: b.canHoiBacSi, measurementId: b.doId, idempotencyKey: b.khoa },
  });
}

/** Đổi tên gọi / tháng sinh. Mọi lần đo, khảo sát và báo cáo đã lưu phải còn hợp lệ với tháng sinh mới, nếu không thì giữ nguyên tất cả. */
async function suaNguoi(tx: Tx, userId: string, yc: Extract<YeuCauSo, { viec: "sua-nguoi" }>, homNay: string): Promise<void> {
  const n = await tx.familyHealthMember.findFirst({
    where: { id: yc.id, userId },
    select: { id: true, measurements: { select: { measuredOn: true, heightCm: true, weightKg: true } }, surveys: { select: { takenOn: true, bank: true, bankVersion: true, answers: true } }, reports: { select: { takenOn: true, questionVersion: true, answers: true } } },
  });
  if (!n) throw new TuChoi("KHONG_THAY");
  const lanDo = n.measurements.map((d) => ({ khoa: "x", ngay: ngayCuaCotDate(d.measuredOn), cao: Number(d.heightCm), nang: Number(d.weightKg) }));
  const khaoSat = n.surveys.map((k) => ({
    khoa: "x",
    ngay: ngayCuaCotDate(k.takenOn),
    bo: k.bank === "tre" ? ("tre" as const) : ("lon" as const),
    phienBan: PHIEN_BAN_CAU_HOI as typeof PHIEN_BAN_CAU_HOI, // giữ kiểu chữ đúng, không nới thành string
    docDuoc: k.bankVersion === PHIEN_BAN_CAU_HOI,
    tl: k.answers as TraLoi,
  }));
  // Báo cáo của bộ câu cũ: không đọc được câu trả lời nên chỉ kiểm ngày.
  const baoCaoDung = n.reports.every((b) => {
    const ngay = ngayCuaCotDate(b.takenOn);
    return b.questionVersion === PHIEN_BAN_CAU_BAO_CAO ? baoCaoHopLe(yc.thangSinh, { ngay, tl: b.answers as BaoCaoMoi["tl"] }, homNay) : ngay.slice(0, 7) >= yc.thangSinh;
  });
  if (!baoCaoDung || !lichSuHopLe(yc.thangSinh, lanDo, khaoSat, homNay)) throw new TuChoi("THANG_SINH_SAI");
  await tx.familyHealthMember.update({ where: { id: n.id }, data: { nickname: yc.ten, birthMonth: yc.thangSinh } });
}

async function thucHien(tx: Tx, userId: string, yc: YeuCauSo, luc: Date): Promise<void> {
  const homNay = ngayVN(luc);
  // Xem, rút và xoá KHÔNG đòi đồng ý: người đã đồng ý bản cũ vẫn phải rút/xoá được. Id của tài khoản khác ⇒ không khớp dòng nào, coi như đã xoá.
  switch (yc.viec) {
    case "doc":
      return;
    case "rut":
      return rut(tx, userId, luc);
    case "xoa-het":
      return xoaDuLieu(tx, userId);
    case "xoa-nguoi":
      return void (await tx.familyHealthMember.deleteMany({ where: { id: yc.id, userId } }));
    case "xoa-khao-sat":
      return void (await tx.familyHealthSurvey.deleteMany({ where: { id: yc.id, member: { userId } } }));
    case "xoa-bao-cao":
      return void (await tx.familyHealthReport.deleteMany({ where: { id: yc.id, member: { userId } } }));
    case "xoa-do": {
      const d = await tx.familyHealthMeasurement.findFirst({ where: { id: yc.id, member: { userId } }, select: { memberId: true } });
      if (!d) return;
      // Người trong sổ luôn còn ≥ 1 số đo; muốn bỏ nốt thì xoá người.
      if ((await tx.familyHealthMeasurement.count({ where: { memberId: d.memberId } })) <= 1) throw new TuChoi("CON_MOT_LAN");
      // Báo cáo đã dùng lần đo này vẫn còn, chỉ mất số đo (FK SET NULL).
      return void (await tx.familyHealthMeasurement.deleteMany({ where: { id: yc.id, member: { userId } } }));
    }
    case "bat": {
      const co = await tx.familyHealthConsent.findFirst({ where: { userId, withdrawnAt: null }, select: { id: true, version: true } });
      if (co?.version !== PHIEN_BAN_DONG_Y) {
        if (co) await tx.familyHealthConsent.update({ where: { id: co.id }, data: { withdrawnAt: luc } });
        await tx.familyHealthConsent.create({ data: { userId, version: PHIEN_BAN_DONG_Y, consentedAt: luc } });
      }
      for (const n of yc.nhap ?? []) await themNguoi(tx, userId, n, homNay);
      return;
    }
  }

  // ───── Từ đây là GHI dữ liệu sức khỏe: phải có đồng ý ĐÚNG phiên bản hiện hành, đọc sau khoá.
  if (!(await tx.familyHealthConsent.findFirst({ where: { userId, withdrawnAt: null, version: PHIEN_BAN_DONG_Y }, select: { id: true } }))) throw new TuChoi("CHUA_DONG_Y");
  if (yc.viec === "nhap") {
    for (const n of yc.nhap) await themNguoi(tx, userId, n, homNay);
    return;
  }
  if (yc.viec === "them-nguoi") return themNguoi(tx, userId, { khoa: yc.khoa, ten: yc.ten, thangSinh: yc.thangSinh, lanDo: [yc.lanDo], khaoSat: null }, homNay);
  if (yc.viec === "sua-nguoi") return suaNguoi(tx, userId, yc, homNay);

  const n = await tx.familyHealthMember.findFirst({ where: { id: yc.nguoiId, userId }, select: { id: true, birthMonth: true } });
  if (!n) throw new TuChoi("KHONG_THAY");
  if (yc.viec === "them-bao-cao") {
    if (!baoCaoHopLe(n.birthMonth, yc.baoCao, homNay)) throw new TuChoi("DU_LIEU_SAI");
    return themBaoCao(tx, n.id, yc.baoCao);
  }
  const kem = yc.viec === "them-do" ? { lanDo: [yc.lanDo], khaoSat: null } : { lanDo: [], khaoSat: yc.khaoSat };
  if (!duLieuNguoiHopLe({ thangSinh: n.birthMonth, ...kem }, homNay)) throw new TuChoi("DU_LIEU_SAI");
  if (yc.viec === "them-do") await themDo(tx, n.id, yc.lanDo);
  else await themKhaoSat(tx, n.id, yc.khaoSat);
}

/** Một yêu cầu của chính chủ, `yc` đã qua `yeuCauSoSchema`. Trả sổ MỚI NHẤT sau khi làm. NÉM khi DB lỗi. */
export async function xuLySoSucKhoe(userId: string, yc: YeuCauSo, luc: Date = new Date()): Promise<{ ok: true; so: SoTaiKhoan } | { ok: false; loi: LoiGhi }> {
  try {
    const so = await db.$transaction(async (tx) => {
      await khoaTaiKhoan(tx, userId);
      await thucHien(tx, userId, yc, luc);
      return docSo(tx, userId);
    });
    return { ok: true, so };
  } catch (e) {
    if (e instanceof TuChoi) return { ok: false, loi: e.ma };
    throw e;
  }
}

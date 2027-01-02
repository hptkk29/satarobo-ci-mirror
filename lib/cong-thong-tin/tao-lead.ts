import "server-only";
import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { findRecentDuplicate, logDuplicateAttempt } from "@/lib/lead/dedup";
import { autoAssignNewLead } from "@/lib/lead/auto-assign";
import { chuanBiQuyNguon, ghiNguonDenSauChoLeadCu, ghiQuyNguonLeadMoi } from "@/lib/nguon/noi-day";
import { KHONG_CO_TIN_HIEU_NGUON } from "@/lib/nguon/tin-hieu";
import { maLoiAnToan } from "@/lib/disc/crm";
import { logLeadAudit } from "@/lib/audit/log";
import { CHON_PH_LEAD, type PhLead } from "@/lib/students/dong-bo-lead";
import { dongBoTuLead } from "@/lib/students/dong-bo-lead-db";
import { chuanBiGioiThieuKhiGui, ghiSauKhiGui } from "@/lib/affiliate/gioi-thieu-bieu-mau";
import { coSoNhanLeadTheoMa, giaoLeadChoSaleGioiThieu } from "@/lib/lead/giao-lead-sale-gioi-thieu";
import type { DiaChiKhai } from "@/lib/disc/dia-chi";
import { duocVaoTuyenSinh, type NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { chiaSauKhiDongYTuVan, cotLeadMoi, ghiVetDongY, gopDongYLeadCu, type DongYGhi, type LuotDongY } from "@/lib/goc-gia-dinh/server/dong-y";
import { cotThuaKe, ghiVetThuaKe, xetThuaKeBac, type ThuaKeBac } from "@/lib/goc-gia-dinh/server/ke-thua-bac";
import type { PhieuHopLe } from "./phieu";
import { nguCanhChoCrm } from "./ngu-canh";

/**
 * Tạo / gộp LEAD từ phiếu «để lại thông tin» của Tủ sách + Sức khỏe (07/11/2026). Đi đúng khuôn của `lib/disc/crm-that.ts`:
 * chuẩn bị quy nguồn TRƯỚC giao dịch → lead + nguồn cùng MỘT giao dịch → chia lead SAU commit (chia theo phường/xã nằm trong `autoAssignNewLead`).
 *
 * Luật giữ nguyên từ DISC (F-09/F-13/F-15):
 *  - `consentMarketing` luôn FALSE: người gõ SĐT chưa chứng minh là chủ số; ô «nhận thông tin chương trình học» chỉ ghi vào ghi chú cho Sale biết ý muốn;
 *  - KHÔNG gọi Meta CAPI / GA4 / `lib/tracking`;
 *  - ghi chú lead KHÔNG chứa dữ liệu sức khỏe — chỉ nói «để lại thông tin để tải sách / xem kết quả»;
 *  - log chỉ ghi MÃ lỗi (`maLoiAnToan`), không bao giờ đối tượng lỗi (lỗi Prisma hay mang giá trị cột: SĐT, tên).
 *
 * Địa chỉ nơi ở ghi vào `Lead.city/ward/addressLine` — đúng các cột mà chia lead theo phường đọc.
 */

export type KetQuaTaoLead = { leadId: string; laLeadMoi: boolean };

/** Phiếu vào lõi: rộng hơn `PhieuHopLe` ở phiếu nhận quà — thêm nguồn «disc», họ tên và địa chỉ không bắt buộc. */
export type PhieuLead = Omit<PhieuHopLe, "nguon" | "diaChi"> & { nguon: NguonQua; diaChi: DiaChiKhai | null };

const TRAN_DAU_VET_TRUNG_MOI_NGAY = 5;

const NHAN_NGUON = {
  "tu-sach": { trang: "/tu-sach", ghiChu: "Tủ sách gia đình — để lại thông tin để tải sách" },
  "suc-khoe": { trang: "/suc-khoe", ghiChu: "Sức khỏe cả nhà — để lại thông tin để nhận kết quả" },
  disc: { trang: "/disc", ghiChu: "DISC — để lại số điện thoại để nhận hồ sơ" },
} as const;

/** Cùng SĐT + cùng nguồn + cùng ngày VN ⇒ cùng eventId ⇒ bấm gửi hai lần không sinh hai lead. */
export function eventIdCongThongTin(nguon: NguonQua, soDienThoai: string, bayGio: Date): string {
  const ngayVn = new Date(bayGio.getTime() + 7 * 3600_000).toISOString().slice(0, 10);
  const dau = createHash("sha256").update(`${soDienThoai}|${nguon}|${ngayVn}`).digest("hex").slice(0, 20);
  return `ctt:${nguon}:${dau}`;
}

export function ghiChuLead(p: PhieuLead): string {
  const nhan = NHAN_NGUON[p.nguon];
  const ngCanh = p.nguCanh ? ` (${p.nguCanh})` : "";
  const tiepThi = p.tiepThi ? " Người gõ có tích ô nhận thông tin chương trình học (chưa xác thực chủ số)." : "";
  return `${nhan.ghiChu}${ngCanh}.${tiepThi}`;
}

/** Ghi chú lead của lượt có đồng ý V2: nói thẳng cho người đọc biết lead này có được gọi hay không. */
function ghiChuLeadV2(p: PhieuLead, dongY: DongYGhi): string {
  const dau = dongY.boQua ? `Góc gia đình — nhận quà (${p.nguon})` : NHAN_NGUON[p.nguon].ghiChu;
  const ngCanh = p.nguCanh ? ` (${p.nguCanh})` : "";
  const goi = dongY.tuVan ? " Lúc gửi: CÓ đồng ý được liên hệ tư vấn." : " Lúc gửi: CHƯA đồng ý được tư vấn — không gọi, trừ khi lịch sử có ghi đồng ý sau đó.";
  const tin = dongY.nhanTin ? " Có tích ô nhận tin (chưa xác thực chủ số)." : "";
  return `${dau}${ngCanh}.${goi}${tin}`;
}

/**
 * Tín hiệu GIỚI THIỆU của lượt gửi (link `/r/<token>` của nhân sự / đối tác): cookie `sr_aff` + header `Origin`. BẮT BUỘC khai (luật 7):
 * hộp công khai truyền từ request; đường cổng phụ huynh (đã đăng nhập, `lib/portal/tu-sach.ts`) truyền `null` tường minh.
 * Chủ dự án 20/11/2026: gửi là ghi nhận ngay, không đợi xác thực (xem `lib/affiliate/gioi-thieu-bieu-mau.ts`).
 */
export type TinHieuGioiThieuGui = { cookieGioiThieu: string | null; origin: string | null } | null;

/**
 * `dongY` = lượt gửi theo luật đồng ý «Góc gia đình» V2 (ghi bậc lead, chỉ bậc TƯ VẤN mới được chia). Không truyền (cờ tắt, cổng phụ huynh
 * đã đăng nhập) ⇒ lead mang bậc NULL, đường đi y như trước.
 */
export async function taoLeadTuCong(
  phieu: PhieuLead,
  tinHieuGioiThieu: TinHieuGioiThieuGui,
  bayGio: () => Date = () => new Date(),
  dongY?: DongYGhi,
): Promise<KetQuaTaoLead> {
  // Chỉ mã CHUNG theo bộ được đi vào hồ sơ — không bao giờ tên công cụ sức khỏe (`./ngu-canh`).
  const p: PhieuLead = { ...phieu, nguCanh: nguCanhChoCrm(phieu.nguon, phieu.nguCanh) };
  const eventId = eventIdCongThongTin(p.nguon, p.soDienThoai, bayGio());
  const gioiThieu = tinHieuGioiThieu
    ? await chuanBiGioiThieuKhiGui({
        cookieGioiThieu: tinHieuGioiThieu.cookieGioiThieu,
        origin: tinHieuGioiThieu.origin,
        phone: p.soDienThoai,
        idempotencyKey: eventId,
        now: bayGio(),
        nhanLog: "cong-thong-tin",
      })
    : null;

  // Chỉ phiếu nhận quà cấp bộ quà; hộp để lại thông tin thì không.
  const luot: LuotDongY = { kenh: dongY?.boQua ? "phieu-nhan-qua" : "hop-de-lai-thong-tin", maLuot: eventId };

  const gopVaoLeadCu = async (trung: { id: string }): Promise<KetQuaTaoLead> => {
    // Lời đồng ý đứng NGOÀI trần dấu vết 5/ngày và ngoài khối nuốt lỗi bên dưới: ghi hỏng thì cả lượt phải lỗi.
    const gop = dongY ? await gopDongYLeadCu(trung.id, dongY, bayGio(), luot) : null;
    await ghiLeadTrung(trung.id, p, bayGio);
    // Khách đã có hồ sơ ⇒ người ghi nhận đầu tiên giữ công (REJECTED_DUPLICATE trỏ về lead cũ).
    await ghiSauKhiGui({ gioiThieu, leadId: trung.id, laLeadMoi: false, centerId: null, now: bayGio(), nhanLog: "cong-thong-tin" });
    if (gop?.vuaVaoTuyenSinh) await chiaSauKhiDongYTuVan(trung.id, `Hệ thống (${p.nguon})`, "cong-thong-tin");
    return { leadId: trung.id, laLeadMoi: false };
  };
  const trung = await findRecentDuplicate(p.soDienThoai);
  if (trung) return gopVaoLeadCu(trung);

  const [nguon] = await chuanBiQuyNguon(db, [
    {
      bayGio: bayGio(),
      duongVao: "web",
      conversionEntry: p.nguon,
      nhanKhai: null,
      laNhapExcel: false,
      sdtKhach: p.soDienThoai,
      maNvNguoiNhap: null,
      nguoiNhapUserId: null,
      nhanSuGioiThieuEmployeeId: null,
      phuHuynhGioiThieu: null,
      affiliate: gioiThieu?.tinHieu ?? null,
      ref: null,
      refSau: [],
      quangCao: { ...KHONG_CO_TIN_HIEU_NGUON.quangCao },
      utm: { ...KHONG_CO_TIN_HIEU_NGUON.utm }, // KHÔNG đặt utm: tín hiệu utm sẽ đẩy lead sang nhóm quảng cáo
      pageId: null,
      orgUnitId: null,
      centerId: null,
    },
  ]);

  const nhan = NHAN_NGUON[p.nguon];
  const cotDongY = dongY ? cotLeadMoi(dongY, bayGio()) : null;
  // Lượt KHÔNG mang lời đồng ý (cờ V2 tắt, cổng phụ huynh) không phải cửa nâng bậc ⇒ giữ mức của hồ sơ cũ cùng số.
  const keThua: ThuaKeBac = dongY ? { kieu: "KHONG" } : await xetThuaKeBac(p.soDienThoai, null);
  let leadId: string;
  let centerId: string | null;
  let laLeadMoi = true;
  try {
    const kq = await db.$transaction(async (tx) => {
      // Hai BỘ quà gửi cùng lúc cho một số có eventId KHÁC nhau nên UNIQUE không chặn: xếp hàng theo số rồi kiểm trùng LẠI (lượt trước đã commit).
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`ggd-tao-lead:${p.soDienThoai}`}))`;
      // Cùng eventId (bấm đúp) thì KHÔNG gộp: để UNIQUE đưa về nhánh P2002 bên dưới, lượt thua không ghi giới thiệu là «trùng» trước lượt thắng.
      const vuaCo = (await tx.lead.count({ where: { eventId } })) > 0 ? null : await findRecentDuplicate(p.soDienThoai, tx);
      if (vuaCo) return { vuaCo };
      const created = await tx.lead.create({
        data: {
          parentName: p.hoTen || "Phụ huynh",
          phone: p.soDienThoai,
          lastInboundAt: bayGio(),
          source: "web",
          status: "MOI",
          landingPage: nhan.trang,
          eventId,
          consentMarketing: false,
          note: dongY ? ghiChuLeadV2(p, dongY) : ghiChuLead(p),
          city: p.diaChi?.thanhPho,
          ward: p.diaChi?.phuong,
          addressLine: p.diaChi?.soNha ?? undefined,
          ...(cotDongY ?? {}),
          ...cotThuaKe(keThua, bayGio()),
        },
      });
      await ghiQuyNguonLeadMoi(tx, created.id, nguon!, null);
      await ghiVetThuaKe(tx, created.id, keThua, { maLuot: eventId, now: bayGio() });
      if (dongY && cotDongY) {
        await ghiVetDongY(tx, { leadId: created.id, dongY, luot, giaiDoanTruoc: null, giaiDoanSau: cotDongY.familyConsentStage, laLeadMoi: true });
      }
      return { created };
    });
    if (kq.vuaCo) return await gopVaoLeadCu(kq.vuaCo);
    leadId = kq.created.id;
    centerId = kq.created.centerId ?? null;
  } catch (err) {
    // Hai lượt đua cùng eventId: lượt thua lấy lead của lượt thắng, KHÔNG tạo lead thứ hai.
    if ((err as { code?: unknown }).code !== "P2002") throw err;
    const co = await db.lead.findUnique({ where: { eventId }, select: { id: true, centerId: true } });
    if (!co) throw err;
    leadId = co.id;
    centerId = co.centerId ?? null;
    laLeadMoi = false;
    // Lượt thua vẫn mang lời đồng ý của riêng nó (vd lượt này tích tư vấn còn lượt thắng thì không).
    if (dongY && (await gopDongYLeadCu(leadId, dongY, bayGio(), luot)).vuaVaoTuyenSinh) {
      await chiaSauKhiDongYTuVan(leadId, `Hệ thống (${p.nguon})`, "cong-thong-tin");
    }
  }

  // Lead mang eventId của CHÍNH lượt gửi này ⇒ trạng thái theo luật quy nguồn đã thắng. Lượt đua thua (P2002): cùng eventId = cùng idempotencyKey ⇒ không đẻ dòng thứ hai.
  await ghiSauKhiGui({ gioiThieu, leadId, laLeadMoi: true, centerId, now: bayGio(), nhanLog: "cong-thong-tin" });

  // CỔNG «KHÔNG GỌI»: lead chỉ xin quà dừng ở đây — quy nguồn + giới thiệu đã ghi ở trên, KHÔNG chia, KHÔNG báo Sale.
  if ((cotDongY && !duocVaoTuyenSinh(cotDongY.familyConsentStage)) || keThua.kieu === "GIU") return { leadId, laLeadMoi };

  // Link của SALE ⇒ giao thẳng cho Sale đó, không tiêu lượt (20/11/2026). Không phải ⇒ chia như cũ (theo phường rồi chia đều).
  const daGiaoChoSale =
    laLeadMoi &&
    (await giaoLeadChoSaleGioiThieu({
      leadId,
      coSoKhachChon: await coSoNhanLeadTheoMa(p.diaChi?.coSoGanNha ?? null).catch(() => null),
      nguoiGioiThieu: gioiThieu?.nguoiNhanLead ?? null,
      nhanLog: "cong-thong-tin",
    }));
  if (laLeadMoi && !daGiaoChoSale) {
    await autoAssignNewLead(leadId, { actorId: null, actorName: `Hệ thống (${p.nguon})` }).catch((e: unknown) => {
      const ma = maLoiAnToan(e);
      console.error("[cong-thong-tin] auto-assign:", ma);
    });
  }
  return { leadId, laLeadMoi };
}

/** SĐT đã là lead còn sống: KHÔNG tạo lead thứ hai; ghi dấu «nhập lại» (có trần mỗi ngày) và bổ sung địa chỉ nếu phiếu cũ chưa có. */
async function ghiLeadTrung(leadId: string, p: PhieuLead, bayGio: () => Date): Promise<void> {
  try {
    const cho = await rateLimit({ key: `ctt-dup:${leadId}`, max: TRAN_DAU_VET_TRUNG_MOI_NGAY, windowMs: 86_400_000 });
    if (cho.success) {
      await logDuplicateAttempt(leadId, p.soDienThoai, "web", { kieu: "gop" });
      await ghiNguonDenSauChoLeadCu(
        db,
        leadId,
        {
          kind: "NHAP_LAI",
          conversionEntry: p.nguon,
          nhanKhai: null,
          ref: null,
          quangCao: { ...KHONG_CO_TIN_HIEU_NGUON.quangCao },
          utm: { ...KHONG_CO_TIN_HIEU_NGUON.utm },
          pageId: null,
          nguoiGioiThieu: null,
        },
        null,
        p.nguon,
      );
    }
    // Chỉ ĐIỀN CHỖ TRỐNG: phiếu lạ không được ghi đè địa chỉ đã có.
    if (p.diaChi) await boSungDiaChiLead(leadId, p.diaChi, p.nguon, bayGio());
  } catch (err) {
    const ma = maLoiAnToan(err);
    console.error("[cong-thong-tin] ghi lead trùng:", ma);
  }
}

const NGUOI_DONG_BO = { id: null, name: "Hệ thống (cổng để lại thông tin)" } as const;

/**
 * Bổ sung phường/xã (và tỉnh, số nhà nếu đang trống) cho một lead ĐÃ CÓ — chỉ điền chỗ trống, không bao giờ ghi đè.
 * ĐỊA CHỈ là ô chung giữa học viên ↔ phiếu lead ("đổi 1 nơi thì đổi hết", `lib/students/dong-bo-lead.ts`): ghi lead mà không dội sang học viên đang nối
 * thì hai bên lệch nhau, nên phép ghi + vết kiểm toán + `dongBoTuLead` nằm trong CÙNG một giao dịch.
 * Trả `true` khi đã điền.
 */
export async function boSungDiaChiLead(
  leadId: string,
  diaChi: DiaChiKhai,
  /** Nơi khai: «tu-sach» · «suc-khoe» · «disc» — chỉ để ghi vào lý do nhật ký. */
  nguon: NguonQua,
  bayGio: Date,
): Promise<boolean> {
  return db.$transaction(async (tx) => {
    const truoc = await tx.lead.findFirst({ where: { id: leadId, deletedAt: null }, select: CHON_PH_LEAD });
    if (!truoc) return false;
    const trong = (v: string | null | undefined) => v === null || v === undefined || v.trim() === "";
    if (!trong(truoc.ward)) return false; // đã có phường/xã ⇒ không đụng
    const sau: Partial<PhLead> = { ward: diaChi.phuong };
    if (trong(truoc.city)) sau.city = diaChi.thanhPho;
    if (diaChi.soNha && trong(truoc.addressLine)) sau.addressLine = diaChi.soNha;
    // Điều kiện còn nằm TRONG phép ghi: hai lượt đua nhau thì chỉ một lượt điền được.
    const ghi = await tx.lead.updateMany({
      where: { id: leadId, OR: [{ ward: null }, { ward: "" }] },
      data: { ...sau, lastInboundAt: bayGio },
    });
    if (ghi.count === 0) return false;
    await logLeadAudit({
      leadId,
      action: "UPDATE",
      actorId: NGUOI_DONG_BO.id,
      actorName: NGUOI_DONG_BO.name,
      oldValues: Object.fromEntries(Object.keys(sau).map((k) => [k, (truoc as Record<string, unknown>)[k] ?? null])),
      newValues: { ...sau },
      changedFields: Object.keys(sau),
      reason: `Bổ sung phường/xã từ cổng để lại thông tin (${nguon})`,
      tx,
    });
    await dongBoTuLead({ tx, leadId, truoc: truoc as PhLead, sau, actor: NGUOI_DONG_BO });
    return true;
  });
}

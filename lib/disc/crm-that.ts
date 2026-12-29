import "server-only";
import { cookies, headers } from "next/headers";
import { db } from "@/lib/db";
import { phoneVariants } from "@/lib/phone";
import { rateLimit } from "@/lib/rate-limit";
import { findRecentDuplicate, logDuplicateAttempt } from "@/lib/lead/dedup";
import { autoAssignNewLead } from "@/lib/lead/auto-assign";
import { chiaChoLead } from "@/lib/lead/assign-lead";
import { coSoNhanLeadTheoMa, giaoLeadChoSaleGioiThieu } from "@/lib/lead/giao-lead-sale-gioi-thieu";
import { orgUnitIdForCenter } from "@/lib/org/org-service";
import { chuanBiReferral, ghiReferralChoLeadCu, ghiReferralSauKhiTaoLead } from "@/lib/affiliate/nhan-referral";
import { COOKIE_GIOI_THIEU, docCoTheoDoi } from "@/lib/affiliate/theo-doi-cong-khai";
import { chuanBiGioiThieuKhiGui, ghiSauKhiGui, type GioiThieuDaChuanBi } from "@/lib/affiliate/gioi-thieu-bieu-mau";
import { chuanBiQuyNguon, ghiNguonDenSauChoLeadCu, ghiQuyNguonLeadMoi, type NguonDaChuanBi } from "@/lib/nguon/noi-day";
import { KHONG_CO_TIN_HIEU_NGUON } from "@/lib/nguon/tin-hieu";
import { boSungDiaChiLead } from "@/lib/cong-thong-tin/tao-lead";
import { isDiscMoiEnabled } from "@/lib/flags";
import { duocVaoTuyenSinh } from "@/lib/goc-gia-dinh/hop-dong";
import { chiaSauKhiDongYTuVan, cotLeadMoi, ghiVetDongY, gopDongYLeadCu, type DongYGhi, type LuotDongY } from "@/lib/goc-gia-dinh/server/dong-y";
import { cotThuaKe, ghiVetThuaKe, xetThuaKeBac, type ThuaKeBac } from "@/lib/goc-gia-dinh/server/ke-thua-bac";
import type { CongCrm } from "./luu";
import { eventIdCuaBai, maLoiAnToan, taoCongCrm, taoGhiReferralSauNhan, taoXacNhanTiepThi, type CrmPorts } from "./crm";

/**
 * Nối `crm.ts` với lõi lead/nguồn/affiliate THẬT. Đi đúng thứ tự của `app/api/leads/route.ts`
 * (chuẩn bị TRƯỚC giao dịch → lead + nguồn cùng một giao dịch → referral/chia lead SAU commit) nhưng
 * gọi lõi trực tiếp, không gọi vòng HTTP. Không có mã giới thiệu hợp lệ ⇒ đường vào `web` không tín hiệu
 * ⇒ lõi quy nguồn tự chọn nguồn theo cấu hình động hiện hành.
 *
 * KHÔNG gọi Meta CAPI / GA4 Measurement Protocol / `lib/tracking` ở đây (F-15): đường DISC chưa có đồng ý tiếp thị
 * của CHỦ SỐ lúc tạo lead. Lưới [DISC-CRM-07] ghim.
 *
 * LOG: chỉ ghi MÃ lỗi (`maLoiAnToan`), không bao giờ đối tượng lỗi — lỗi Prisma/Postgres hay mang giá trị cột (SĐT, email) (F-14/H-1).
 * Mỗi chỗ ghi log viết `const ma = …; console.error("…", ma)` để lưới [DISC-QA-PII-01] (danh sách trắng) xanh.
 */

type Chuan = { nguon: NguonDaChuanBi; gioiThieu: GioiThieuDaChuanBi | null; eventId: string };
type GhiReferralDaChuanBi = Extract<Awaited<ReturnType<typeof chuanBiReferral>>, { ok: true }>;

const TRAN_DAU_VET_TRUNG_MOI_NGAY = 5;

/**
 * CỔNG «KHÔNG GỌI» của đường DISC (chỉ khi cờ DISC MỚI bật — W15, không theo cờ V2; tắt ⇒ `null`, lead V1 đi y như `origin/main`). Màn lưu bài không có ô tư vấn ⇒ lượt lưu
 * KHÔNG đưa lead vào quy trình gọi, trừ khi đầu vào mang `tuVan: true` tường minh. `vanBan: null`: máy chủ không giữ văn bản màn DISC đã hiện.
 */
export function dongYCuaLuotDisc(d: Parameters<CongCrm>[0] & { tuVan?: boolean }): DongYGhi | null {
  if (!isDiscMoiEnabled()) return null;
  return { nhanTin: d.tiepThi === true, tuVan: d.tuVan === true, nguon: "disc", boQua: null, vanBan: null };
}

/** `now` được TIÊM (H-2): mọi dấu thời gian của lead/referral/nguồn đi qua đây để test được thứ tự thời gian. */
function taoPorts(now: () => Date, dongY: DongYGhi | null): CrmPorts<Chuan> {
  return {
    timLeadTheoEventId: (eventId) => db.lead.findUnique({ where: { eventId }, select: { id: true } }),

    timLeadTrung: (phone) => findRecentDuplicate(phone),

    // [ĐẢO N4 — chủ dự án 20/11/2026] «cứ có thông tin được submit về thì ghi nhận luôn chứ không phải như DISC là phải xác thực OTP mới ghi nhận».
    // Cookie `sr_aff` + Origin của CHÍNH lượt lưu bài đi vào quy nguồn ⇒ luật AFFILIATE_REFERRAL thắng ⇒ referral VALID ngay. Rủi ro đã chấp nhận: xem lib/affiliate/gioi-thieu-bieu-mau.ts.
    async chuanBi({ phone, eventId }) {
      const gioiThieu = await chuanBiGioiThieuKhiGui({
        cookieGioiThieu: await docCookieGioiThieu(),
        origin: await docOrigin(),
        phone,
        idempotencyKey: eventId,
        now: now(),
        nhanLog: "disc:crm",
      });
      const [nguon] = await chuanBiQuyNguon(db, [
        {
          bayGio: now(),
          duongVao: "web",
          conversionEntry: "disc",
          nhanKhai: null,
          laNhapExcel: false,
          sdtKhach: phone,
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
      return { nguon: nguon!, gioiThieu, eventId };
    },

    async taoLeadMoi({ eventId, data, chuanBi }) {
      // Khách TỰ chọn «cơ sở gần nhà»: thắng mọi quy tắc chia, nhưng chỉ khi cơ sở đó còn NHẬN LEAD (đang hoạt động, không phải Hội sở…).
      // Mã lạ / cơ sở đã đóng ⇒ bỏ qua êm (lead vẫn tạo, rơi vào chia theo phường rồi chia đều).
      const coSoChon = await coSoNhanLeadTheoMa(data.coSoMongMuon);
      const orgUnitChon = coSoChon ? await orgUnitIdForCenter(coSoChon).catch(() => null) : null;
      const cotDongY = dongY ? cotLeadMoi(dongY, now()) : null;
      const luot: LuotDongY = { kenh: "luu-ket-qua-disc", maLuot: eventId };
      // Cờ V2 tắt (không mang lời đồng ý) không phải cửa nâng bậc ⇒ giữ mức của hồ sơ cũ cùng số.
      const keThua: ThuaKeBac = dongY ? { kieu: "KHONG" } : await xetThuaKeBac(data.phone, null);
      try {
        const lead = await db.$transaction(async (tx) => {
          const created = await tx.lead.create({
            data: {
              parentName: data.parentName,
              phone: data.phone,
              email: data.email ?? undefined,
              lastInboundAt: now(),
              source: data.source,
              status: "MOI",
              landingPage: data.landingPage,
              eventId,
              consentMarketing: data.consentMarketing,
              note: data.note,
              // Địa chỉ nơi ở của PHỤ HUYNH (không phải của con) — để chia lead về cơ sở gần nhà (lib/lead/chia-theo-phuong.ts).
              city: data.city ?? undefined,
              ward: data.ward ?? undefined,
              addressLine: data.addressLine ?? undefined,
              ...(coSoChon ? { centerId: coSoChon, ...(orgUnitChon ? { orgUnitId: orgUnitChon } : {}) } : {}),
              ...(cotDongY ?? {}),
              ...cotThuaKe(keThua, now()),
            },
          });
          await ghiQuyNguonLeadMoi(tx, created.id, chuanBi.nguon, null);
          await ghiVetThuaKe(tx, created.id, keThua, { maLuot: eventId, now: now() });
          if (dongY && cotDongY) {
            await ghiVetDongY(tx, { leadId: created.id, dongY, luot, giaiDoanTruoc: null, giaiDoanSau: cotDongY.familyConsentStage, laLeadMoi: true });
          }
          return created;
        });
        return { leadId: lead.id, centerId: lead.centerId ?? null };
      } catch (err) {
        // Hai lượt đua cùng eventId: lượt thua lấy lead của lượt thắng, KHÔNG tạo lead thứ hai.
        if ((err as { code?: unknown }).code === "P2002") {
          const co = await db.lead.findUnique({ where: { eventId }, select: { id: true, centerId: true } });
          if (co) {
            if (dongY && (await gopDongYLeadCu(co.id, dongY, now(), luot)).vuaVaoTuyenSinh) await chiaSauKhiDongYTuVan(co.id, "Hệ thống (DISC)", "disc:crm");
            return { leadId: co.id, centerId: co.centerId ?? null };
          }
        }
        throw err;
      }
    },

    async ghiLeadTrung({ leadId, nhan, diaChi, chuanBi }) {
      // Lời đồng ý ghi TRƯỚC mọi dấu vết có trần.
      const gop = dongY ? await gopDongYLeadCu(leadId, dongY, now(), { kenh: "luu-ket-qua-disc", maLuot: chuanBi.eventId }) : null;
      // Khách đã có hồ sơ ⇒ người ghi nhận đầu tiên giữ công (REJECTED_DUPLICATE trỏ về lead cũ). Không đổi nguồn lead cũ.
      await ghiSauKhiGui({ gioiThieu: chuanBi.gioiThieu, leadId, laLeadMoi: false, centerId: null, now: now(), nhanLog: "disc:crm" });
      // Địa chỉ: chỉ ĐIỀN CHỖ TRỐNG phiếu cũ (và dội sang học viên đang nối) — chạy cả khi đã quá trần dấu vết trùng.
      if (diaChi) {
        await boSungDiaChiLead(leadId, { ...diaChi, coSoGanNha: null }, "disc", now()).catch((e: unknown) => {
          const ma = maLoiAnToan(e);
          console.error("[disc:crm] bổ sung địa chỉ:", ma);
        });
      }
      const cho = await rateLimit({ key: `disc-dup:${leadId}`, max: TRAN_DAU_VET_TRUNG_MOI_NGAY, windowMs: 86_400_000 });
      if (cho.success) {
        const lead = await db.lead.findUnique({ where: { id: leadId }, select: { phone: true } });
        if (lead) await logDuplicateAttempt(leadId, lead.phone, "web", { kieu: "gop" });
        await ghiNguonDenSauChoLeadCu(
          db,
          leadId,
          {
            kind: "NHAP_LAI",
            conversionEntry: nhan,
            nhanKhai: null,
            ref: null,
            quangCao: { ...KHONG_CO_TIN_HIEU_NGUON.quangCao },
            utm: { ...KHONG_CO_TIN_HIEU_NGUON.utm },
            pageId: null,
            nguoiGioiThieu: null,
          },
          null,
          "disc",
        );
      }
      if (gop?.vuaVaoTuyenSinh) await chiaSauKhiDongYTuVan(leadId, "Hệ thống (DISC)", "disc:crm");
    },

    async hoanTatLeadMoi({ leadId, centerId, chuanBi }) {
      await ghiSauKhiGui({ gioiThieu: chuanBi.gioiThieu, leadId, laLeadMoi: true, centerId, now: now(), nhanLog: "disc:crm" });
      // CỔNG «KHÔNG GỌI»: quy nguồn + giới thiệu đã ghi ở trên; chưa đồng ý tư vấn thì không chia, không báo ai.
      if (dongY && !duocVaoTuyenSinh(cotLeadMoi(dongY, now()).familyConsentStage)) return;
      // Link của SALE ⇒ giao thẳng cho Sale đó, không tiêu lượt (cùng cơ sở khách chọn; khách không chọn ⇒ cơ sở của Sale) — 20/11/2026.
      if (await giaoLeadChoSaleGioiThieu({ leadId, coSoKhachChon: centerId, nguoiGioiThieu: chuanBi.gioiThieu?.nguoiNhanLead ?? null, nhanLog: "disc:crm" })) return;
      if (centerId) {
        await chiaChoLead(leadId, { targetCenterId: centerId, createdById: null, entryPoint: "LANDING", aff: null }).catch((e: unknown) => {
          const ma = maLoiAnToan(e);
          console.error("[disc:crm] chia lead:", ma);
        });
      } else {
        await autoAssignNewLead(leadId, { actorId: null, actorName: "Hệ thống (DISC)" }).catch((e: unknown) => {
          const ma = maLoiAnToan(e);
          console.error("[disc:crm] auto-assign:", ma);
        });
      }
    },

    async datLeadChoBai(submissionId, leadId) {
      // Chỉ ghi khi chưa có — lead đầu tiên của bài là lead giữ.
      await db.discSubmission.updateMany({ where: { id: submissionId, leadId: null }, data: { leadId } });
    },
  };
}

/** Cookie giới thiệu của request LƯU BÀI. Ngoài ngữ cảnh request ⇒ null. */
async function docCookieGioiThieu(): Promise<string | null> {
  try {
    return (await cookies()).get(COOKIE_GIOI_THIEU)?.value ?? null;
  } catch {
    return null;
  }
}

/** Header Origin của request lưu bài (server action: trình duyệt luôn gửi). Ngoài ngữ cảnh request ⇒ null. */
async function docOrigin(): Promise<string | null> {
  try {
    return (await headers()).get("origin");
  } catch {
    return null;
  }
}

/** Dựng cổng CRM với đồng hồ tiêm vào (test truyền giờ cố định). */
export function taoCongCrmThat(now: () => Date = () => new Date()): CongCrm {
  // Cổng dựng theo TỪNG lượt: lời đồng ý đi kèm đúng lượt gọi, không dùng chung giữa hai request.
  return (d) => taoCongCrm(taoPorts(now, dongYCuaLuotDisc(d)))(d);
}

export const congCrmThat: CongCrm = taoCongCrmThat();

/**
 * Bật đồng ý tiếp thị trên lead SAU KHI chủ số đã qua OTP và nhận bài (F-09/N7). Điều kiện (lead đúng SĐT vừa xác thực,
 * đang chưa bật, và — với ô tích của NGƯỜI GÕ — lead do CHÍNH bài này tạo) nằm TRONG phép ghi `updateMany`.
 */
export const xacNhanTiepThiSauNhan = taoXacNhanTiepThi({
  docBai: (id) => db.discSubmission.findUnique({ where: { id }, select: { consentMarketing: true, leadId: true } }),
  datTiepThiChoLead: async (leadId, sdtChuan, rangBuoc) => {
    const r = await db.lead.updateMany({
      where: { id: leadId, phone: { in: phoneVariants(sdtChuan) }, consentMarketing: false, ...(rangBuoc.chiLeadCuaBai ? { eventId: rangBuoc.chiLeadCuaBai } : {}) },
      data: { consentMarketing: true },
    });
    return r.count === 1;
  },
});

/**
 * Ghi referral/affiliate SAU KHI chủ số đã qua OTP + mã nhận (N4/M-2). Đọc cookie `sr_aff` của request nhận (trình duyệt
 * của chủ số). `now` được tiêm cho test.
 */
export function taoGhiReferralSauNhanThat(now: () => Date = () => new Date()) {
  return taoGhiReferralSauNhan<GhiReferralDaChuanBi>({
    async docRefCookie() {
      try {
        if (!(await docCoTheoDoi())) return null;
        return (await cookies()).get(COOKIE_GIOI_THIEU)?.value ?? null;
      } catch {
        return null; // ngoài ngữ cảnh request ⇒ không có cookie
      }
    },
    async docLeadCuaBai(submissionId) {
      const bai = await db.discSubmission.findUnique({ where: { id: submissionId }, select: { leadId: true } });
      if (!bai?.leadId) return null;
      const lead = await db.lead.findUnique({ where: { id: bai.leadId }, select: { id: true, centerId: true, eventId: true } });
      if (!lead) return null;
      return { leadId: lead.id, centerId: lead.centerId ?? null, doBaiTao: lead.eventId === eventIdCuaBai(submissionId) };
    },
    async chuanBi({ token, phone, eventId }) {
      try {
        // clickId/origin: không có tín hiệu nào đọc được hợp lệ ở server action ⇒ luôn XEM_TAY (không tự ghi công). Email: KHÔNG truyền (chưa xác minh).
        const cb = await chuanBiReferral({ token, clickId: null, khach: { phone, email: null }, origin: null, idempotencyKey: eventId, now: now() });
        return cb.ok ? cb : null;
      } catch (err) {
        const ma = maLoiAnToan(err);
        console.error("[disc:crm] chuẩn bị referral:", ma);
        return null;
      }
    },
    async ghiChoLeadMoi({ ghi, leadId, centerId }) {
      await ghiReferralSauKhiTaoLead({ ghi: ghi.ghi, leadId, centerId, now: now() });
    },
    async ghiChoLeadCu({ ghi, leadId }) {
      await ghiReferralChoLeadCu({ ghi: ghi.ghi, leadId, now: now() });
    },
  });
}

export const ghiReferralSauNhan = taoGhiReferralSauNhanThat();



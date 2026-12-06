import "server-only";
/**
 * PHÍA MÁY CHỦ của «người này đã cho gì» (hợp đồng `./phien-nguoi-dung-hop-dong.ts`). Dùng chung cho DISC · Sức khỏe · Tủ sách.
 *
 *  - `docNguoiDung`: đọc cookie ký — lead từ `sr_disc_tt` (tiến trình DISC) HOẶC `sr_ggd_ql` (phiên nhận quyền lợi dùng chung, mọi nguồn),
 *    bộ quà từ `sr_qua` (lọc theo cờ + cấu hình món như `qua-da-nhan`). Mọi lỗi (thiếu khoá, chữ ký sai, hết hạn, lead đã xoá/gộp, lỗi DB)
 *    ⇒ phần tương ứng = «chưa có». Không ném, không log dữ liệu cá nhân.
 *  - `sr_ggd_ql` CHỈ được đọc ở đây: tiến trình DISC (`/api/disc/*`) không nhận nó, nên bài DISC không bao giờ nối vào lead chưa qua
 *    «Đồng ý và bắt đầu».
 *  - `nhanQuyenLoiChoLeadPhien`: ghi «nhận thêm bộ quà» lên lead CỦA PHIÊN qua lõi đồng ý sẵn có (`gopDongYLeadCu`: khoá dòng, chỉ NÂNG bậc,
 *    cộng `familyGifts`, vết đồng ý cùng giao dịch). nhanTin=false, tuVan=false ⇒ tối đa `TAI_LIEU`, không chia Sale, không mốc tư vấn;
 *    lead thường (bậc NULL) giữ NULL. KHÔNG đụng `Lead.source`, họ tên, email, SĐT. KHÔNG ghi sổ nguồn (đã gỡ lời gọi
 *    `ghiNguonDenSauChoLeadCu`/NHAP_LAI best-effort — HF4, cổng GNW-01: nơi gọi mới phải qua kiểm khoá ghi theo cơ sở của lead).
 */
import { db } from "@/lib/db";
import { canonicalPhone } from "@/lib/phone";
import { isDiscEnabled, isSucKhoeEnabled, isTuSachEnabled } from "@/lib/flags";
import { maLoiAnToan } from "@/lib/disc/crm";
import { TEN_COOKIE, docCookieHeader, docPhien } from "@/lib/disc/tien-trinh/phien";
import { boQuaChoNguoiDaNhan } from "./cau-hinh";
import type { NguonQua } from "./hop-dong";
import { COOKIE_QUA, docTheQua } from "./the-qua";
import { gopDongYLeadCu } from "./server/dong-y";
import { NGUOI_DUNG_TRONG, PHIEN_BAN_NHAN_THEO_PHIEN, VAN_BAN_NHAN_THEO_PHIEN, type NguoiDung } from "./phien-nguoi-dung-hop-dong";

const CO_TINH_NANG: Record<NguonQua, () => boolean> = { disc: isDiscEnabled, "suc-khoe": isSucKhoeEnabled, "tu-sach": isTuSachEnabled };

/** SĐT của lead còn sống (đã chuẩn hoá), ngược lại null. Tiêm được để test. */
export type TimSdtLead = (leadId: string) => Promise<string | null>;

const timSdtLeadDb: TimSdtLead = async (leadId) => {
  const lead = await db.lead.findFirst({ where: { id: leadId, deletedAt: null }, select: { phone: true } });
  return lead ? canonicalPhone(lead.phone) : null;
};

/**
 * leadId của phiên SĐT nếu chữ ký + hạn đúng, ngược lại null. THUẦN. Nhận CẢ HAI loại: `sr_disc_tt` (ưu tiên) rồi `sr_ggd_ql`.
 * ⚠️ Chỉ dùng cho Góc gia đình (`/api/goc-gia-dinh/phien`). Tiến trình DISC đọc riêng `sr_disc_tt` qua `lib/disc/tien-trinh/server.ts`.
 */
export function leadIdTuCookie(cookieHeader: string | null, p: { bayGio: Date; khoa: string }): string | null {
  return docPhien("tt", docCookieHeader(cookieHeader, TEN_COOKIE.tt), p) ?? docPhien("ql", docCookieHeader(cookieHeader, TEN_COOKIE.ql), p);
}

/** Bộ còn ít nhất một món cho người đã nhận (cùng phép của `qua-da-nhan`). Lỗi đọc cấu hình ⇒ không liệt kê (fail-closed). */
export type ConMonChoNguoiDaNhan = (nguon: NguonQua) => Promise<boolean>;
const conMonDb: ConMonChoNguoiDaNhan = async (nguon) => (await boQuaChoNguoiDaNhan(nguon).catch(() => null)) !== null;

/**
 * «Người này đã cho gì» từ header Cookie. `khoa = null` (thiếu khoá ký) ⇒ {@link NGUOI_DUNG_TRONG}.
 * `daCoSdt` CHỈ khi cookie lead hợp lệ VÀ lead còn sống có SĐT — không bao giờ suy từ `sr_qua` (thẻ quà không mang lead; bộ mở bằng link
 * có thể đến từ người chưa từng gõ SĐT trên máy này).
 */
export async function docNguoiDung(
  cookieHeader: string | null,
  p: { bayGio: Date; khoa: string | null },
  timSdt: TimSdtLead = timSdtLeadDb,
  conMon: ConMonChoNguoiDaNhan = conMonDb,
): Promise<NguoiDung> {
  if (!p.khoa) return { ...NGUOI_DUNG_TRONG, boQuaDaNhan: [] };
  const khoa = p.khoa;
  const trongThe = docTheQua(docCookieHeader(cookieHeader, COOKIE_QUA), { bayGio: p.bayGio, khoa })
    .map((x) => x.nguon)
    .filter((n) => CO_TINH_NANG[n]());
  const co = await Promise.all(trongThe.map((n) => conMon(n).catch(() => false)));
  const boQuaDaNhan = trongThe.filter((_, i) => co[i]);
  let sdt: string | null = null;
  const leadId = leadIdTuCookie(cookieHeader, { bayGio: p.bayGio, khoa });
  if (leadId) {
    try {
      sdt = await timSdt(leadId);
    } catch (e) {
      console.error("[goc-gia-dinh] phien doc lead:", maLoiAnToan(e));
      sdt = null;
    }
  }
  const daCoSdt = sdt !== null && sdt.length >= 4;
  return {
    daCoSdt,
    daNhanQuyenLoi: boQuaDaNhan.length > 0,
    boQuaDaNhan,
    soCuoi4: daCoSdt ? sdt!.slice(-4) : null,
    daCoEmail: false,
  };
}

/**
 * Ghi «nhận bộ `loai`» lên lead của phiên. Trả `false` nếu lead không còn (nơi gọi trả `CHUA_CO_PHIEN`). Lỗi ghi đồng ý ⇒ NÉM
 * (nơi gọi KHÔNG được báo «đã nhận» khi vết đồng ý chưa vào hồ sơ).
 */
export async function nhanQuyenLoiChoLeadPhien(
  leadId: string,
  p: { loai: NguonQua; phienBanBoQua: string; bayGio: Date; maLuot: string },
  timSdt: TimSdtLead = timSdtLeadDb,
): Promise<boolean> {
  if (!(await timSdt(leadId))) return false;
  await gopDongYLeadCu(
    leadId,
    {
      nhanTin: false,
      tuVan: false,
      nguon: p.loai,
      boQua: { nguon: p.loai, phienBan: p.phienBanBoQua },
      vanBan: { phienBan: PHIEN_BAN_NHAN_THEO_PHIEN, xuLy: VAN_BAN_NHAN_THEO_PHIEN.xuLy, nhanTin: "", tuVan: "" },
    },
    p.bayGio,
    { kenh: "nhan-theo-phien", maLuot: p.maLuot },
  );
  return true;
}

/**
 * CỔNG GỌI của luồng DISC 5 bước (Owner 01/12 — Progressive Lead Capture). Hợp đồng API: `lib/disc/tien-trinh/hop-dong.ts` (W2, nguồn DUY NHẤT
 * của đường dẫn, vai trò, văn bản đồng ý) + `POST /api/disc/gui-ho-so` (W4, phản hồi `lib/disc/email-ho-so-api.ts`).
 * Giao diện chỉ biết hình dạng vào/ra của các cổng tiêm; mạng thật nằm ở các hàm `goi…Disc` bên dưới.
 *
 * Luật: SĐT/email chỉ đi trong BODY của POST, không vào URL, analytics, log. Không tin SĐT từ máy khách ở các bước sau (máy chủ giữ cookie).
 */
import { laBoDeHopLe, type KetQuaBoDe } from "@/components/disc/api-client";
import { DUONG_DAN_API_BAT_DAU, DUONG_DAN_API_TIEN_TRINH, NHAN_VAI_NGUOI_LAM, VAI_NGUOI_LAM, VAN_BAN_DONG_Y_BAT_DAU, dieuKienNhanHoSo, emailSchema, vanBanDongYBatDau, type VaiNguoiLam } from "@/lib/disc/tien-trinh/hop-dong";

export type VaiPP = VaiNguoiLam;
/** Thứ tự thẻ: Ba · Mẹ · Ông · Bà · Người thân khác (theo hợp đồng). */
export const VAI_PP: ReadonlyArray<{ ma: VaiNguoiLam; nhan: string }> = VAI_NGUOI_LAM.map((ma) => ({ ma, nhan: NHAN_VAI_NGUOI_LAM[ma] }));

/** `mang` = không tới được máy chủ ⇒ gửi lại y nguyên là có thể xong. `khongThuLai` = thử lại cũng vô ích (hết phiên). */
export type PhanHoiCong = { ok: true } | { ok: false; thongBao: string; mang?: true; khongThuLai?: true };
/** `DA_GUI` CHỈ khi nhà cung cấp email trả thành công (W4 gửi đồng bộ, không có «đã xếp hàng»). */
export type PhanHoiGuiHoSo = { ok: true; trangThai: "DA_GUI" } | { ok: false; thongBao: string; mang?: true };

export type GoiBatDau = (b: { sdt: string }) => Promise<PhanHoiCong>;
export type GoiCapNhatVai = (b: { vai: VaiPP }) => Promise<PhanHoiCong>;
/** Lưu bài (`/api/disc/luu`) bằng phiên của bước 1; thành công ⇒ máy chủ đặt cookie `sr_disc_hs`. Một khoá cho một lượt bài (bấm lại = cùng bản ghi). */
export type GoiLuuHoSo = (b: { idempotencyKey: string; vai: VaiPP; bacHoc: string; duDu8?: boolean; bai: unknown }) => Promise<PhanHoiCong>;
/** Gửi hồ sơ tới email. Cookie `sr_disc_hs` là CHUNG giữa các tab ⇒ máy khách gửi kèm khoá `idempotencyKey` của ĐÚNG lượt làm bài này (khoá đã gửi ở `/luu`) để máy chủ tìm bài theo khoá, không gửi nhầm hồ sơ của tab khác. */
export type GoiGuiHoSo = (b: { email: string; idempotencyKey: string }) => Promise<PhanHoiGuiHoSo>;
/** Bộ đề phần của con chỉ theo LỚP (không năm sinh). */
export type GoiBoDeCon = (yeuCau: { vai: "HS"; bacHoc: string; duDu8?: boolean }, tinHieu?: AbortSignal) => Promise<KetQuaBoDe>;

// ── Kiểm đầu vào (một luật cho cả lúc bấm lẫn lúc gõ lại) ─────────────────────────────────────────────

/** Dòng ngắn in NGAY cạnh nút «Đồng ý và bắt đầu»: MỘT nguồn với dòng ghi vết đồng ý ở máy chủ (đổi chữ ⇒ đổi phiên bản bên hợp đồng). */
export const THONG_BAO_DONG_Y_BAT_DAU = VAN_BAN_DONG_Y_BAT_DAU.thongBao;
export const CHU_NUT_DONG_Y = VAN_BAN_DONG_Y_BAT_DAU.nut;
/**
 * Điều kiện đăng ký nhận hồ sơ — in TRƯỚC ô SĐT (hotfix P0-01, 02/12). Bước 1 KHÔNG còn lối «Chỉ làm khảo sát» trên giao diện
 * (API giữ nguyên cho phiên cũ trong tab). Câu này không phải văn bản đồng ý (không đổi phiên bản đồng ý ở máy chủ).
 */
export const DIEU_KIEN_NHAN_HO_SO = dieuKienNhanHoSo(true);
/** U-01 (07/12/2026): chữ theo việc bộ quà có chạy hay không (`coQua` = cờ V2). BẮT BUỘC truyền — không mặc định để khỏi hứa quà nhầm. */
export const dieuKienNhanHoSoTheoQua = (coQua: boolean): string => dieuKienNhanHoSo(coQua);
export const thongBaoDongYTheoQua = (coQua: boolean): string => vanBanDongYBatDau(coQua).thongBao;

export const chuanSdt = (v: string) => v.replace(/[\s.\-()]/g, "");
export function loiSdt(v: string): string | undefined {
  const s = chuanSdt(v);
  if (!s) return "Nhập số điện thoại của ba mẹ nhé.";
  if (!/^(0|\+?84)\d{9}$/.test(s)) return "Số điện thoại gồm 10 chữ số, bắt đầu bằng 0.";
  return undefined;
}
export function loiEmail(v: string): string | undefined {
  if (!v.trim()) return "Nhập email để nhận hồ sơ nhé.";
  return emailSchema.safeParse(v).success ? undefined : "Email chưa đúng dạng, ví dụ ten@gmail.com.";
}

// ── Gọi mạng mặc định ────────────────────────────────────────────────────────────────────────────────

type Tho = { trangThai: number; json: Record<string, unknown> } | "mang";
async function guiJson(duongDan: string, body: unknown, tinHieu?: AbortSignal): Promise<Tho> {
  try {
    const res = await fetch(duongDan, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: tinHieu, credentials: "same-origin" });
    let json: Record<string, unknown> = {};
    try {
      json = ((await res.json()) ?? {}) as Record<string, unknown>;
    } catch {
      /* phản hồi không đọc được: để trạng thái HTTP quyết */
    }
    return { trangThai: res.status, json };
  } catch {
    return "mang";
  }
}
const LOI_MANG = "Chưa kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.";
const LOI_MAY_CHU = "Chưa xong được, đây là lỗi phía chúng tôi. Thử lại sau ít phút.";
const LOI_NHIEU = "Bạn thử nhiều lần trong thời gian ngắn. Đợi vài phút rồi thử lại.";
const LOI_TAT = "Tính năng này đang tạm tắt. Ba mẹ vẫn có thể làm khảo sát.";
/** Bước 1 không còn lối không-SĐT ⇒ 404 ở `/bat-dau` không được hứa «vẫn làm khảo sát». */
const LOI_TAT_BAT_DAU = "Đăng ký nhận hồ sơ đang tạm dừng. Ba mẹ quay lại sau ít phút nhé.";

type KetQuaTho = { ok: true; json: Record<string, unknown> } | { ok: false; thongBao: string; mang?: true; khongThuLai?: true };

/** Đọc phản hồi theo hợp đồng `lib/disc/tien-trinh/hop-dong.ts`: `{ ok:false, kieu, thongBao }` — lời của máy chủ được hiển thị thẳng; 404 rỗng ⇒ tính năng tắt. */
function doiPhanHoi(r: Tho): KetQuaTho {
  if (r === "mang") return { ok: false, thongBao: LOI_MANG, mang: true };
  if (r.trangThai === 404) return { ok: false, thongBao: LOI_TAT, khongThuLai: true };
  if (r.trangThai === 429) return { ok: false, thongBao: LOI_NHIEU };
  if (r.trangThai >= 200 && r.trangThai < 300 && r.json.ok === true) return { ok: true, json: r.json };
  const loi = typeof r.json.thongBao === "string" && r.json.thongBao ? r.json.thongBao : LOI_MAY_CHU;
  return { ok: false, thongBao: loi, ...(r.json.kieu === "PHIEN_KHONG_CO" ? { khongThuLai: true as const } : {}) };
}

/** `POST /api/disc/bat-dau` — tạo lead NGAY; máy chủ đặt cookie httpOnly `sr_disc_tt` (các bước sau không gửi lại SĐT). */
export const goiBatDauDisc: GoiBatDau = async ({ sdt }) => {
  const tho = await guiJson(DUONG_DAN_API_BAT_DAU, { soDienThoai: sdt, dongY: true });
  if (tho !== "mang" && tho.trangThai === 404) return { ok: false, thongBao: LOI_TAT_BAT_DAU, khongThuLai: true };
  const r = doiPhanHoi(tho);
  return r.ok ? { ok: true } : r;
};

/** `POST /api/disc/tien-trinh` `{ buoc: "VAI", vai }` — qua cookie, không SĐT. */
export const goiCapNhatVaiDisc: GoiCapNhatVai = async ({ vai }) => {
  const r = doiPhanHoi(await guiJson(DUONG_DAN_API_TIEN_TRINH, { buoc: "VAI", vai }));
  return r.ok ? { ok: true } : r;
};

/** Lời nói thật cho các mã lỗi của `POST /api/disc/luu` (`{ ok:false, loi }`, không có `thongBao`). */
const LOI_LUU: Readonly<Record<string, string>> = {
  PHIEN_KHONG_CO: "Phiên làm bài đã hết hạn nên chưa lưu được hồ sơ.",
  QUA_NHIEU_YEU_CAU: "Đã thử nhiều lần trong thời gian ngắn, đợi vài phút rồi gửi lại.",
  LUU_THAT_BAI: "Hệ thống đang bận, chưa lưu được.",
  ENGINE_CHUA_SAN_SANG: "Hệ thống chưa sẵn sàng lưu hồ sơ.",
  BODY_QUA_LON: "Dữ liệu gửi lên quá lớn.",
};

/** `POST /api/disc/luu` — thân theo `luuMoiSchema`: KHÔNG SĐT/họ tên/năm sinh (SĐT lấy từ lead của cookie `sr_disc_tt`); consent: `dongY.xuLyHoSo`. Thành công ⇒ máy chủ đặt cookie `sr_disc_hs`. */
export const goiLuuHoSoDisc: GoiLuuHoSo = async (b) => {
  const r = await guiJson("/api/disc/luu", { idempotencyKey: b.idempotencyKey, vai: b.vai, bacHoc: b.bacHoc, ...(b.duDu8 === undefined ? {} : { duDu8: b.duDu8 }), bai: b.bai, dongY: { xuLyHoSo: true } });
  if (r === "mang") return { ok: false, thongBao: LOI_MANG, mang: true };
  if (r.trangThai === 404) return { ok: false, thongBao: LOI_TAT, khongThuLai: true };
  if (r.trangThai >= 200 && r.trangThai < 300 && r.json.ok === true) return { ok: true };
  const loi = typeof r.json.loi === "string" ? r.json.loi : "";
  return { ok: false, thongBao: LOI_LUU[loi] ?? (r.trangThai === 429 ? LOI_NHIEU : LOI_MAY_CHU), ...(loi === "PHIEN_KHONG_CO" ? { khongThuLai: true as const } : {}) };
};

/** Lời nói thật cho từng mã lỗi của `POST /api/disc/gui-ho-so` (`lib/disc/email-ho-so-api.ts`). Mã lạ ⇒ lời chung, không bao giờ «thành công». */
const LOI_GUI_HO_SO: Readonly<Record<string, string>> = {
  EMAIL_KHONG_HOP_LE: "Email chưa đúng. Sửa lại rồi gửi lại nhé.",
  PHIEN_KHONG_HOP_LE: "Phiên làm bài đã hết hạn nên chưa gửi được hồ sơ. Kết quả vẫn xem được trên website.",
  QUA_NHIEU_YEU_CAU: "Đã thử nhiều lần trong thời gian ngắn. Đợi vài phút rồi gửi lại, kết quả vẫn còn.",
  QUA_HAN_MUC: "Địa chỉ này đã nhận đủ số thư hôm nay. Thử email khác hoặc quay lại sau, kết quả vẫn còn.",
  CHUA_BAT_GUI: "Chưa thể gửi hồ sơ qua email lúc này. Ba mẹ vẫn xem được kết quả trên website.",
  DANG_GUI: "Thư đang được gửi. Đợi một chút rồi kiểm tra hộp thư (cả mục Spam).",
  // Máy chủ chưa gửi được thư thật (chưa cấu hình / nhà cung cấp chưa sẵn sàng): NÓI THẬT là CHƯA gửi, không hứa thư sẽ tới.
  THIEU_GOC: "Hệ thống gửi thư chưa được cấu hình nên hồ sơ CHƯA được gửi. Email ba mẹ đã nhập vẫn còn đây; kết quả xem được ngay trên website, ba mẹ thử gửi lại sau nhé.",
  CHUA_GUI_DUOC: "Dịch vụ gửi thư chưa sẵn sàng nên hồ sơ CHƯA được gửi. Email ba mẹ đã nhập vẫn còn đây; kết quả xem được ngay trên website, ba mẹ thử gửi lại sau nhé.",
  // Khoá của lượt này không khớp bài của phiên (tab khác đã lưu bài khác) ⇒ máy chủ KHÔNG gửi gì. Nói thật, kết quả của tab này giữ nguyên.
  LUOT_KHONG_KHOP: "Không đúng lượt làm bài này nên hồ sơ CHƯA được gửi: phiên lưu hiện tại thuộc một lượt làm bài khác (có thể ba mẹ đang mở nhiều tab). Kết quả ở tab này vẫn còn nguyên và xem được trên website.",
  KHONG_TIM_THAY_BAI: "Chưa tìm thấy bài đã lưu để gửi hồ sơ. Kết quả vẫn xem được trên website.",
};
const LOI_GUI_CHUNG = "Chưa gửi được thư. Kết quả vẫn còn, bấm gửi lại nhé.";

/** `POST /api/disc/gui-ho-so` `{ email }`: lượt bài do cookie `sr_disc_hs` (đặt bởi `/luu`) xác định. CHỈ `ok:true` + `trangThai:"DA_GUI"` mới là đã gửi. */
export const goiGuiHoSoDisc: GoiGuiHoSo = async ({ email, idempotencyKey }) => {
  const r = await guiJson("/api/disc/gui-ho-so", { email, idempotencyKey });
  if (r === "mang") return { ok: false, thongBao: LOI_MANG, mang: true };
  if (r.trangThai === 404) return { ok: false, thongBao: LOI_TAT };
  if (r.trangThai >= 200 && r.trangThai < 300 && r.json.ok === true && r.json.trangThai === "DA_GUI") return { ok: true, trangThai: "DA_GUI" };
  const loi = typeof r.json.loi === "string" ? r.json.loi : "";
  return { ok: false, thongBao: LOI_GUI_HO_SO[loi] ?? (typeof r.json.thongBao === "string" && r.json.thongBao ? r.json.thongBao : r.trangThai === 429 ? LOI_NHIEU : LOI_GUI_CHUNG) };
};

/** `POST /api/disc/bo-de` `{ vai: "HS", bacHoc }` — chỉ lớp, không năm sinh. */
export const goiBoDeConDisc: GoiBoDeCon = async (yeuCau, tinHieu) => {
  const r = await guiJson("/api/disc/bo-de", yeuCau, tinHieu);
  if (r === "mang") return { ok: false, loi: "MANG" };
  if (r.trangThai === 404) return { ok: false, loi: "KHONG_MO" };
  if (r.trangThai === 429) return { ok: false, loi: "QUA_NHIEU_LAN" };
  if (r.trangThai === 503 && r.json.loi === "ENGINE_CHUA_SAN_SANG") return { ok: false, loi: "ENGINE_CHUA_SAN_SANG" };
  if (r.trangThai === 400) return { ok: false, loi: "KHONG_HOP_LE" };
  if (r.trangThai >= 200 && r.trangThai < 300 && r.json.ok === true && laBoDeHopLe(r.json.boDe)) return { ok: true, boDe: r.json.boDe };
  return { ok: false, loi: "LOI_MAY_CHU" };
};

/**
 * HF6 W4 (bổ sung §1, Coordinator 02/12) — «XÁC MINH SỐ ĐIỆN THOẠI ĐỂ NHẬN QUÀ» trong Cổng PH.
 *
 * Vấn đề: kho quà (W5, `lib/portal/kho-qua/quyen.ts`) chỉ nối quà theo SĐT khi `User.phone` + `User.phoneVerifiedAt` (đã chứng minh qua OTP).
 * PH kích hoạt/đăng ký bằng EMAIL có `phoneVerifiedAt = null` (hoặc chưa có `phone`) ⇒ quà để lại theo SĐT không hiện. Luồng đổi SĐT có sẵn
 * (`lib/parents/phone-change.ts`) từ chối khi số nhập TRÙNG số hiện tại ⇒ không xác minh được số đang có.
 *
 * Luồng này (TÁI DÙNG OTP hiện hữu, purpose `CHANGE_CONTACT` — xác minh liên hệ của người ĐÃ đăng nhập; không thêm enum/nhà cung cấp):
 *   · tài khoản CHƯA có SĐT ⇒ PH nhập số ⇒ OTP tới số đó ⇒ gắn `phone` + `phoneVerifiedAt`;
 *   · tài khoản CÓ SĐT chưa xác minh ⇒ OTP tới CHÍNH số đó (máy khách không cần biết số đầy đủ) ⇒ đặt `phoneVerifiedAt`;
 *   · đã xác minh ⇒ không làm gì; tài khoản đang dùng số KHÁC ⇒ chỉ đường sang «Đổi số» ở Hồ sơ (luồng có sẵn), KHÔNG ghi ở đây.
 *
 * LUẬT:
 *   1. Không ghi gì trước khi OTP đúng được tiêu. Mọi lỗi OTP ⇒ MỘT thông điệp.
 *   2. Số đang gắn với tài khoản KHÁC (mọi dạng 84…/0…, kể cả xoá mềm): KHÔNG ghi đè, KHÔNG nói đó là tài khoản nào. Mã VẪN được gửi
 *      (bước 1 trả cùng phản hồi dù số trống hay đã có chủ) và xung đột CHỈ được nói SAU khi người gõ chứng minh giữ số ⇒ không thành
 *      công cụ dò «số này có tài khoản chưa» cho người đã đăng nhập.
 *   3. Ghi CÓ ĐIỀU KIỆN (SĐT hiện tại không đổi ∧ chưa xác minh) — đua với «Đổi số»/đường khác ⇒ 0 dòng ⇒ báo tải lại, không ghi đè.
 *   4. Trần: theo người dùng/ngày, theo số/ngày (khoá HMAC), cầu chì toàn cục riêng; nơi gọi thêm trần IP. Không log SĐT/mã.
 *   5. Chỉ đổi `User.phone`/`phoneVerifiedAt` của CHÍNH người đăng nhập (userId từ PHIÊN). Không đồng bộ sang học viên/lead (khác «Đổi số»:
 *      ở đây hoặc số không đổi, hoặc tài khoản chưa từng có số).
 */
import { canonicalPhone } from "@/lib/phone";

export const TRAN_OTP_XAC_MINH_SDT_MOI_NGUOI_MOI_NGAY = 5;
export const TRAN_OTP_XAC_MINH_SDT_MOI_SO_MOI_NGAY = 3;

export type SdtCuaToi = { phone: string | null; phoneVerifiedAt: Date | null };

export type XacMinhSdtDeps = {
  docCuaToi: (userId: string) => Promise<SdtCuaToi | null>;
  /** Có User KHÁC (≠ userId) giữ số này ở bất kỳ dạng nào (kể cả xoá mềm)? */
  coTaiKhoanKhacGiuSo: (sdtChuan: string, userId: string) => Promise<boolean>;
  choPhepGuiTheoNguoi: (userId: string) => Promise<boolean>;
  choPhepGuiTheoSo: (sdtChuan: string) => Promise<boolean>;
  choPhepGuiToanCuc: () => Promise<boolean>;
  otp: {
    gui: (sdtChuan: string, userId: string) => Promise<{ ok: true } | { ok: false; error: string; systemHalt?: boolean }>;
    xacMinh: (sdtChuan: string, code: string) => Promise<{ ok: boolean }>;
  };
  /** Ghi có điều kiện: `phone` hiện tại = `phoneCu` ∧ `phoneVerifiedAt = null`. Đụng unique ⇒ ném. true = ghi được 1 dòng. */
  ghiXacMinh: (p: { userId: string; phoneCu: string | null; sdtChuan: string; now: Date }) => Promise<boolean>;
  ghiNhatKy?: (p: { userId: string; ganSoMoi: boolean }) => Promise<unknown>;
  now: Date;
};

export type TrangThaiXacMinh = "DA_XAC_MINH" | "CHUA_CO_SO" | "CO_SO_CHUA_XAC_MINH";

export function trangThaiXacMinh(t: SdtCuaToi): TrangThaiXacMinh {
  if (!t.phone) return "CHUA_CO_SO";
  return t.phoneVerifiedAt ? "DA_XAC_MINH" : "CO_SO_CHUA_XAC_MINH";
}

/** "84905123456" ⇒ "0905 *** 456" — chỉ để PH nhận ra số CỦA MÌNH trên màn. */
export function cheSdt(phone: string): string {
  const c = canonicalPhone(phone);
  const noiDia = c ? `0${c.slice(2)}` : phone;
  if (noiDia.length < 7) return "***";
  return `${noiDia.slice(0, 4)} *** ${noiDia.slice(-3)}`;
}

export const TB_DA_XAC_MINH = "Số điện thoại của tài khoản đã được xác minh.";
export const TB_SO_KHAC = "Tài khoản đang dùng một số điện thoại khác. Muốn dùng số này, vui lòng vào «Hồ sơ» → «Đổi số điện thoại».";
export const TB_MA_KHONG_DUNG = "Mã xác minh không đúng hoặc đã hết hạn. Vui lòng kiểm tra lại, hoặc bấm «Gửi lại mã».";
export const TB_XUNG_DOT =
  "Số điện thoại này đang gắn với một tài khoản Sata Robo khác nên không thể gắn thêm vào tài khoản này. Quý phụ huynh có thể đăng nhập bằng số đó (hoặc «Quên mật khẩu»), hoặc liên hệ trung tâm để được hỗ trợ.";
export const TB_DA_THAY_DOI = "Thông tin tài khoản vừa thay đổi. Vui lòng tải lại trang rồi thử lại.";

type Loi = { ok: false; loi: string; thongBao: string };

/**
 * Chọn số đích theo tài khoản: có số chưa xác minh ⇒ CHÍNH số đó (bỏ qua `sdtRaw` nếu vắng; nhập số khác ⇒ TB_SO_KHAC);
 * chưa có số ⇒ `sdtRaw` bắt buộc. Lỗi ở đây chỉ nói về tài khoản CỦA người gọi.
 */
function chonSo(toi: SdtCuaToi, sdtRaw: unknown): { sdtChuan: string } | Loi {
  const tt = trangThaiXacMinh(toi);
  if (tt === "DA_XAC_MINH") return { ok: false, loi: "DA_XAC_MINH", thongBao: TB_DA_XAC_MINH };
  const nhap = sdtRaw === null || sdtRaw === undefined || sdtRaw === "" ? null : canonicalPhone(sdtRaw);
  if (sdtRaw !== null && sdtRaw !== undefined && sdtRaw !== "" && !nhap) {
    return { ok: false, loi: "KHONG_HOP_LE", thongBao: "Số điện thoại di động không hợp lệ" };
  }
  if (tt === "CO_SO_CHUA_XAC_MINH") {
    const cua = canonicalPhone(toi.phone);
    if (!cua) return { ok: false, loi: "KHONG_HOP_LE", thongBao: "Số điện thoại của tài khoản không hợp lệ. Vui lòng vào «Hồ sơ» → «Đổi số điện thoại»." };
    if (nhap && nhap !== cua) return { ok: false, loi: "SO_KHAC", thongBao: TB_SO_KHAC };
    return { sdtChuan: cua };
  }
  if (!nhap) return { ok: false, loi: "KHONG_HOP_LE", thongBao: "Vui lòng nhập số điện thoại di động" };
  return { sdtChuan: nhap };
}

// ── Bước 1 ───────────────────────────────────────────────────────────────────

export type PhanHoiGuiMa = { ok: true; cooldownSec: number } | Loi;

export async function guiMaXacMinhSdt(p: { userId: string; sdtRaw: unknown; cooldownSec: number; deps: XacMinhSdtDeps }): Promise<PhanHoiGuiMa> {
  const { deps } = p;
  const toi = await deps.docCuaToi(p.userId);
  if (!toi) return { ok: false, loi: "KHONG_HOP_LE", thongBao: "Không tìm thấy tài khoản. Vui lòng đăng nhập lại." };
  const so = chonSo(toi, p.sdtRaw);
  if ("ok" in so) return so;

  // Trần theo NGƯỜI nói thật được (không phụ thuộc số). Trần theo SỐ / toàn cục / kết quả gửi ⇒ phản hồi chung.
  if (!(await deps.choPhepGuiTheoNguoi(p.userId).catch(() => false))) {
    return { ok: false, loi: "QUA_TRAN", thongBao: "Quý phụ huynh đã yêu cầu mã quá nhiều lần hôm nay. Vui lòng thử lại vào ngày mai." };
  }
  const chung: PhanHoiGuiMa = { ok: true, cooldownSec: p.cooldownSec };
  try {
    if (!(await deps.choPhepGuiTheoSo(so.sdtChuan))) return chung;
    if (!(await deps.choPhepGuiToanCuc())) return chung;
    const r = await deps.otp.gui(so.sdtChuan, p.userId);
    if (!r.ok && r.systemHalt) return { ok: false, loi: "HE_THONG_NGUNG", thongBao: r.error };
  } catch {
    return chung;
  }
  return chung;
}

// ── Bước 2 ───────────────────────────────────────────────────────────────────

export type PhanHoiXacNhan = { ok: true } | Loi;

export async function xacNhanSdt(p: { userId: string; sdtRaw: unknown; ma: unknown; deps: XacMinhSdtDeps }): Promise<PhanHoiXacNhan> {
  const { deps } = p;
  if (typeof p.ma !== "string" || !/^\d{6}$/.test(p.ma.trim())) return { ok: false, loi: "KHONG_HOP_LE", thongBao: "Mã gồm 6 chữ số" };
  const toi = await deps.docCuaToi(p.userId);
  if (!toi) return { ok: false, loi: "KHONG_HOP_LE", thongBao: "Không tìm thấy tài khoản. Vui lòng đăng nhập lại." };
  const so = chonSo(toi, p.sdtRaw);
  if ("ok" in so) return so;

  let v: { ok: boolean };
  try {
    v = await deps.otp.xacMinh(so.sdtChuan, p.ma.trim());
  } catch {
    v = { ok: false };
  }
  if (!v.ok) return { ok: false, loi: "MA_KHONG_DUNG", thongBao: TB_MA_KHONG_DUNG };

  // Đã chứng minh giữ số ⇒ giờ mới được nói về xung đột (không nói là tài khoản nào).
  if (await deps.coTaiKhoanKhacGiuSo(so.sdtChuan, p.userId)) return { ok: false, loi: "XUNG_DOT", thongBao: TB_XUNG_DOT };

  let duoc: boolean;
  try {
    duoc = await deps.ghiXacMinh({ userId: p.userId, phoneCu: toi.phone, sdtChuan: so.sdtChuan, now: deps.now });
  } catch {
    return { ok: false, loi: "XUNG_DOT", thongBao: TB_XUNG_DOT }; // unique: số vừa bị tài khoản khác giữ ⇒ không ghi đè
  }
  if (!duoc) return { ok: false, loi: "DA_THAY_DOI", thongBao: TB_DA_THAY_DOI };
  try {
    await deps.ghiNhatKy?.({ userId: p.userId, ganSoMoi: toi.phone === null });
  } catch {
    // nhật ký hỏng không làm hỏng việc đã ghi
  }
  return { ok: true };
}

/**
 * HF6 W4 §1 — PHỤ HUYNH TỰ ĐĂNG KÝ (Owner 02/12): PH phổ thông CHƯA có con học tại Sata Robo tự tạo tài khoản để vào kho quà Cổng PH.
 * Dịch vụ THUẦN theo cổng (deps tiêm vào) — DB/OTP/giới hạn thật ở `tu-dang-ky-prisma.ts`, action mỏng ở `app/(auth)/kich-hoat/dang-ky-actions.ts`.
 *
 * TÁI DÙNG, không dựng hệ song song:
 *   · Danh tính = `User` vai PARENT hiện hữu (như `/kich-hoat`, `lib/disc/nhan-prisma.ts taoPhuHuynh`); KHÔNG `UserOrgRole` (AUTH-08), không `centerId`.
 *   · Xác minh sở hữu = OTP hiện hữu (`lib/otp/service`), purpose `ACTIVATION` (thêm giá trị enum `OtpPurpose` = migration ⇒ không làm).
 *     Kênh tự chọn theo loại định danh (SĐT ⇒ Zalo ZNS, email ⇒ Resend) — KHÔNG thêm nhà cung cấp.
 *   · Định danh = MỘT SĐT hoặc MỘT email do chính PH gõ — đúng thứ PH đã cung cấp; KHÔNG bắt mã DISC / năm sinh con.
 *
 * LUẬT (mức chặt):
 *   1. Chỉ gửi OTP khi định danh CHƯA có tài khoản, hoặc là tài khoản PH-thuần đang CHỜ KÍCH HOẠT (để trung tâm tạo sẵn thì PH vẫn tự xong).
 *      Tài khoản ACTIVE / nhân sự / đã xoá mềm / trạng thái lạ ⇒ KHÔNG gửi, KHÔNG ghi. Trả CÙNG phản hồi như mọi nhánh (không oracle).
 *   2. Không ghi gì trước khi OTP đúng được TIÊU (`verifyAndConsumeOtp` nguyên tử). Mọi lỗi OTP gộp MỘT thông điệp — «chưa có mã» khác
 *      «sai mã» là oracle «số này có tài khoản ACTIVE» (vì ACTIVE không bao giờ được gửi mã).
 *   3. KHÔNG BAO GIỜ đổi/ghi đè tài khoản đang dùng: ACTIVE ⇒ báo «đăng nhập» (chỉ lộ SAU khi đã chứng minh giữ định danh); kích hoạt PENDING
 *      bằng phép ghi CÓ ĐIỀU KIỆN; tạo mới đụng unique ⇒ báo «đã có tài khoản», không update.
 *   4. Chỉ ghi ĐÚNG định danh đã chứng minh + đúng cờ đã xác minh của kênh đó (SĐT ⇒ `phoneVerifiedAt`, email ⇒ `emailVerified`). Không nhận
 *      liên hệ thứ hai chưa xác minh: `lib/parents/provision.ts` nối học viên vào User khớp SĐT HOẶC email của đơn ⇒ một email chưa chứng minh
 *      gắn vào User là đường chiếm dữ liệu trẻ.
 *   5. Đang đăng nhập ⇒ không đăng ký (phiên đã có tài khoản). Thông điệp không phụ thuộc định danh.
 *   6. Không log định danh/mã/mật khẩu (PII, SEC-02); trần tần suất theo IP (action) + theo định danh/ngày (khoá HMAC) + cầu chì toàn cục riêng
 *      cho đăng ký (để kẻ bơm số lạ không ăn hết `otp.globalDailyCap` chung, chặn PH thật kích hoạt/đặt lại mật khẩu).
 *   7. KHÔNG liên kết lead/quà/DISC ở đây: kho quà (W5) đọc theo định danh ĐÃ XÁC MINH của tài khoản (`phoneVerifiedAt`/`emailVerified`).
 */
import { canonicalPhone } from "@/lib/phone";
import { activationIdentifierSchema } from "@/lib/validators/auth";
import { chuanHoaHoTen, hoTenDangKyHopLe } from "./ho-ten-dang-ky";

export const MAT_KHAU_TOI_THIEU_DANG_KY = 8;
/** Trần gửi OTP đăng ký cho MỘT định danh mỗi ngày (khoá HMAC). Hằng cố định như `TRAN_OTP_NHAN_MOI_SDT_MOI_NGAY` của DISC. */
export const TRAN_OTP_DANG_KY_MOI_DICH_MOI_NGAY = 3;

export type KenhDinhDanh = "SDT" | "EMAIL";
export type DinhDanh = { giaTri: string; kenh: KenhDinhDanh };
export type TrangThaiTk = "ACTIVE" | "PENDING_ACTIVATION" | "KHAC";
/** `null` = chưa có tài khoản nào (kể cả đã xoá mềm — bản ghi xoá mềm vẫn giữ unique nên tính là CÓ, trả `KHAC`). */
export type TaiKhoanDangKy = { id: string; trangThai: TrangThaiTk; laPhuHuynhThuan: boolean };

export type DangKyDeps = {
  /** Tra MỌI dạng SĐT (84…/0…, N11) hoặc email không phân biệt hoa thường. Xoá mềm ⇒ `trangThai: "KHAC"`. */
  timTaiKhoan: (d: DinhDanh) => Promise<TaiKhoanDangKy | null>;
  /** Trần theo định danh theo ngày. Gọi ĐÚNG MỘT LẦN, ngay trước khi gửi (sau mọi cổng) ⇒ kẻ bơm số không tiêu hạn mức của chủ số. */
  choPhepGuiTheoDich: (d: DinhDanh) => Promise<boolean>;
  /** Cầu chì toàn cục riêng cho đăng ký. */
  choPhepGuiToanCuc: () => Promise<boolean>;
  otp: {
    gui: (d: DinhDanh, userId: string | null) => Promise<{ ok: true } | { ok: false; error: string; systemHalt?: boolean }>;
    xacMinh: (d: DinhDanh, code: string) => Promise<{ ok: boolean }>;
  };
  /** Tạo User PARENT ACTIVE với ĐÚNG định danh + cờ xác minh của kênh đó. Đụng unique ⇒ ném (nơi gọi KHÔNG ghi đè). */
  /** `hoTen` (Tài khoản PH Đợt 1): đã chuẩn hoá; vắng ⇒ không ghi `name`. */
  taoPhuHuynh: (p: { dinhDanh: DinhDanh; matKhauHash: string; now: Date; hoTen?: string }) => Promise<{ id: string }>;
  /** Kích hoạt CÓ ĐIỀU KIỆN (vẫn PENDING_ACTIVATION ∧ PH thuần). true = lượt này ghi được. */
  kichHoatPending: (p: { userId: string; kenh: KenhDinhDanh; matKhauHash: string; now: Date }) => Promise<boolean>;
  bamMatKhau: (m: string) => Promise<string>;
  /** Nhật ký KHÔNG chứa định danh/mã (chỉ userId + loại việc). Best-effort. */
  /** `coHoTen`: tài khoản mới có ghi `name` ⇒ nhật ký thêm TÊN trường «name» (không ghi giá trị). */
  ghiNhatKy?: (p: { userId: string; viec: "TAO_MOI" | "KICH_HOAT_PENDING"; kenh: KenhDinhDanh; coHoTen?: boolean }) => Promise<unknown>;
  /** Sau khi kích hoạt tài khoản PENDING (cùng sự kiện `account.activated` như /kich-hoat, idempotent). KHÔNG gửi email. Best-effort. */
  sauKichHoatPending?: (userId: string) => Promise<unknown>;
  now: Date;
};

export function docDinhDanh(raw: unknown): DinhDanh | null {
  const r = activationIdentifierSchema.safeParse(raw);
  if (!r.success) return null;
  return { giaTri: r.data, kenh: canonicalPhone(r.data) ? "SDT" : "EMAIL" };
}

// ── Bước 1: xin mã ───────────────────────────────────────────────────────────

export type PhanHoiXinMa = { ok: true; cooldownSec: number } | { ok: false; loi: "KHONG_HOP_LE" | "DA_DANG_NHAP"; thongBao: string };

export const TB_DA_DANG_NHAP = "Bạn đang đăng nhập — tài khoản đã có, không cần tạo mới. Đăng xuất nếu muốn tạo tài khoản khác.";

/**
 * Phản hồi ĐỒNG NHẤT `{ ok: true, cooldownSec }` cho: chưa có tài khoản (gửi) · PENDING PH (gửi) · ACTIVE / nhân sự / xoá mềm (không gửi)
 * · quá trần định danh/toàn cục · OTP cooldown / quá hạn mức / gửi hỏng · tra cứu lỗi. Chỉ lỗi KHÔNG phụ thuộc định danh mới nói thật.
 * Lớp action PHẢI đã rate-limit theo IP và kéo thời gian về một sàn.
 */
export async function xinMaDangKy(p: { dinhDanhRaw: unknown; daDangNhap: boolean; cooldownSec: number; deps: DangKyDeps }): Promise<PhanHoiXinMa> {
  if (p.daDangNhap) return { ok: false, loi: "DA_DANG_NHAP", thongBao: TB_DA_DANG_NHAP };
  const d = docDinhDanh(p.dinhDanhRaw);
  if (!d) return { ok: false, loi: "KHONG_HOP_LE", thongBao: "Số điện thoại hoặc email không hợp lệ" };
  const chung: PhanHoiXinMa = { ok: true, cooldownSec: p.cooldownSec };
  const { deps } = p;

  let tk: TaiKhoanDangKy | null;
  try {
    tk = await deps.timTaiKhoan(d);
  } catch {
    return chung; // không xác định được ⇒ thà không gửi
  }
  if (tk && !(tk.trangThai === "PENDING_ACTIVATION" && tk.laPhuHuynhThuan)) return chung;

  try {
    if (!(await deps.choPhepGuiTheoDich(d))) return chung;
    if (!(await deps.choPhepGuiToanCuc())) return chung;
  } catch {
    return chung; // hạ tầng giới hạn lỗi ⇒ fail-closed
  }

  // Kết quả gửi KHÔNG được ảnh hưởng phản hồi. Review TRUNG-3: «hệ thống ngừng gửi» CHỈ tới được ở nhánh có gửi mã (chưa có tài khoản /
  // PENDING PH) ⇒ nói thật là lộ định danh nào đang là tài khoản dùng được. Trả phản hồi chung cho MỌI nhánh (PH không thấy mã ⇒ liên hệ
  // trung tâm như mọi lỗi gửi khác).
  try {
    await deps.otp.gui(d, tk?.id ?? null);
  } catch {
    // như trên
  }
  return chung;
}

// ── Bước 2: xác minh + tạo/kích hoạt ─────────────────────────────────────────

export type PhanHoiDangKy =
  | { ok: true; taoMoi: boolean }
  | { ok: false; loi: "DU_LIEU_KHONG_HOP_LE" | "DA_DANG_NHAP" | "MA_KHONG_DUNG" | "DA_CO_TAI_KHOAN"; thongBao: string };

export const TB_MA_KHONG_DUNG = "Mã xác minh không đúng hoặc đã hết hạn. Vui lòng kiểm tra lại, hoặc bấm «Gửi lại mã».";
export const TB_DA_CO_TAI_KHOAN = "Số điện thoại hoặc email này đã có tài khoản Sata Robo. Vui lòng đăng nhập (hoặc dùng «Quên mật khẩu»).";

async function ghiNhatKyAnToan(deps: DangKyDeps, p: Parameters<NonNullable<DangKyDeps["ghiNhatKy"]>>[0]): Promise<void> {
  try {
    await deps.ghiNhatKy?.(p);
  } catch {
    // nhật ký hỏng không được làm hỏng việc đăng ký đã ghi xong
  }
}

export const TB_HO_TEN_KHONG_HOP_LE = "Họ tên cần 2–100 ký tự và có chữ cái.";

/**
 * `hoTen` (Tài khoản PH Đợt 1, tuỳ chọn — biểu mẫu V2 không gửi): kiểm HÌNH THỨC cùng nhóm với định danh/mã/mật khẩu, TRƯỚC khi tiêu mã và trước
 * mọi câu tra tài khoản ⇒ không lộ gì về định danh. Chỉ ghi vào tài khoản TẠO MỚI; tài khoản PENDING do trung tâm tạo giữ nguyên `name` đang có.
 */
export async function hoanTatDangKy(p: { dinhDanhRaw: unknown; ma: unknown; matKhau: unknown; hoTen?: unknown; daDangNhap: boolean; deps: DangKyDeps }): Promise<PhanHoiDangKy> {
  if (p.daDangNhap) return { ok: false, loi: "DA_DANG_NHAP", thongBao: TB_DA_DANG_NHAP };
  const d = docDinhDanh(p.dinhDanhRaw);
  if (!d) return { ok: false, loi: "DU_LIEU_KHONG_HOP_LE", thongBao: "Số điện thoại hoặc email không hợp lệ" };
  if (typeof p.ma !== "string" || !/^\d{6}$/.test(p.ma.trim())) return { ok: false, loi: "DU_LIEU_KHONG_HOP_LE", thongBao: "Mã gồm 6 chữ số" };
  if (typeof p.matKhau !== "string" || p.matKhau.length < MAT_KHAU_TOI_THIEU_DANG_KY) {
    return { ok: false, loi: "DU_LIEU_KHONG_HOP_LE", thongBao: `Mật khẩu tối thiểu ${MAT_KHAU_TOI_THIEU_DANG_KY} ký tự` };
  }
  if (p.hoTen !== undefined && !hoTenDangKyHopLe(p.hoTen)) return { ok: false, loi: "DU_LIEU_KHONG_HOP_LE", thongBao: TB_HO_TEN_KHONG_HOP_LE };
  const hoTen = p.hoTen === undefined ? undefined : chuanHoaHoTen(p.hoTen);
  const { deps } = p;

  // Tiêu mã TRƯỚC mọi câu trả lời về tài khoản. Mọi lỗi OTP ⇒ MỘT thông điệp (xem luật 2).
  let v: { ok: boolean };
  try {
    v = await deps.otp.xacMinh(d, p.ma.trim());
  } catch {
    v = { ok: false };
  }
  if (!v.ok) return { ok: false, loi: "MA_KHONG_DUNG", thongBao: TB_MA_KHONG_DUNG };

  const daCo: PhanHoiDangKy = { ok: false, loi: "DA_CO_TAI_KHOAN", thongBao: TB_DA_CO_TAI_KHOAN };
  const tk = await deps.timTaiKhoan(d);
  const matKhauHash = await deps.bamMatKhau(p.matKhau);

  if (tk) {
    if (!(tk.trangThai === "PENDING_ACTIVATION" && tk.laPhuHuynhThuan)) return daCo; // ACTIVE / nhân sự / xoá mềm: KHÔNG ghi
    const duoc = await deps.kichHoatPending({ userId: tk.id, kenh: d.kenh, matKhauHash, now: deps.now });
    if (!duoc) return daCo; // đua: đã được kích hoạt ở đường khác ⇒ không ghi đè mật khẩu
    await ghiNhatKyAnToan(deps, { userId: tk.id, viec: "KICH_HOAT_PENDING", kenh: d.kenh });
    try {
      await deps.sauKichHoatPending?.(tk.id);
    } catch {
      // sự kiện hỏng không làm hỏng việc kích hoạt đã ghi
    }
    return { ok: true, taoMoi: false };
  }

  let moi: { id: string };
  try {
    moi = await deps.taoPhuHuynh({ dinhDanh: d, matKhauHash, now: deps.now, ...(hoTen ? { hoTen } : {}) });
  } catch {
    return daCo; // unique (đua hai lượt / bản ghi xuất hiện giữa chừng) ⇒ KHÔNG update bản ghi kia
  }
  await ghiNhatKyAnToan(deps, { userId: moi.id, viec: "TAO_MOI", kenh: d.kenh, ...(hoTen ? { coHoTen: true } : {}) });
  return { ok: true, taoMoi: true };
}

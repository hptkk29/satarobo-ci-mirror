/**
 * FA W4 — CẤP TÀI KHOẢN GIA ĐÌNH (Owner 03/12): PH gõ SĐT (+ email) ở Public Site, tích đồng ý ⇒ xác nhận EMAIL bằng liên kết một lần ⇒ mới tạo tài khoản
 * (tên đăng nhập = SĐT) + gửi mật khẩu khởi tạo tới đúng email đã chứng minh. Dịch vụ THUẦN theo cổng (deps tiêm vào) — DB/mail/giới hạn thật ở
 * `cap-tai-khoan-gia-dinh-prisma.ts`, action mỏng ở `app/(public)/goc-gia-dinh/xac-nhan-tai-khoan/_actions.ts`. Thiết kế: `_ggd-bang-chung/fa/W4-thiet-ke.md`.
 *
 * TÁI DÙNG, không dựng hệ song song: `User` vai PARENT (AUTH-08, không `UserOrgRole`), `bcrypt` cost 10, `mustChangePassword`, `SitePolicyAcceptance`.
 *
 * LUẬT (mức chặt — mỗi luật có ca đỏ ở `cap-tai-khoan-gia-dinh.test.ts`):
 *   1. EMAIL gõ ở form KHÔNG phải email đã xác minh. Chưa bấm xác nhận trong thư ⇒ KHÔNG tạo tài khoản, KHÔNG sinh/gửi mật khẩu.
 *   2. `phoneVerifiedAt` KHÔNG BAO GIỜ được set ở đây (email đã chứng minh ⇏ SĐT đã chứng minh). Tài khoản mới không thừa hưởng quà/CRM của SĐT đó.
 *   3. Phản hồi công khai ĐỒNG NHẤT cho mọi nhánh phụ thuộc đích. Chỉ lý do TOÀN HỆ THỐNG (chưa cấu hình gửi) và trần IP mới nói thật.
 *   4. Biến thể «da-co» CHỈ tới đúng email đã xác minh của chính tài khoản khớp SĐT — không bao giờ tới email vừa gõ nếu khác.
 *   5. Tài khoản đã có (SĐT HOẶC email) ⇒ KHÔNG có phép ghi nào lên nó (không mật khẩu, không trạng thái, không định danh).
 *   6. Mật khẩu khởi tạo: sinh SAU khi mọi cổng qua, ở đúng MỘT chỗ, chỉ đi tới `guiThuMatKhau`; không vào kho/log/audit/phản hồi.
 *   7. Gửi mật khẩu HỎNG (không phải «bị chặn có chủ đích» ở TEST) ⇒ XOÁ tài khoản vừa tạo (không để tài khoản ACTIVE không ai biết mật khẩu, cũng không
 *      hạ về PENDING_ACTIVATION: trạng thái đó nâng được `phoneVerifiedAt` bằng OTP dự phòng email).
 */
import { randomInt } from "node:crypto";
import { canonicalPhone } from "@/lib/phone";
import { TB_CHUA_THE_GUI, TB_DA_NHAN_YEU_CAU } from "./cap-tai-khoan-thong-bao";

export const TRAN_THU_MOI_EMAIL_MOI_NGAY = 3;
export const TRAN_YEU_CAU_MOI_IP_MOI_GIO = 10;
export const TRAN_XAC_NHAN_MOI_IP_MOI_GIO = 20;
export const TRAN_TOAN_CUC_MOI_NGAY = 300;
export const HAN_LIEN_KET_XAC_NHAN_PHUT = 60;

// ── Mật khẩu khởi tạo ────────────────────────────────────────────────────────

/** 31 ký tự (A–Z trừ I L O + chữ số 2–9; bỏ 0 O 1 I L dễ nhầm khi đọc/gõ). 31^12 ≈ 2^59,4. */
export const BANG_KY_TU_MAT_KHAU = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const DO_DAI_MAT_KHAU_KHOI_TAO = 12;

/** CSPRNG (`crypto.randomInt`, không modulo-bias). ≈60 bit. Dạng `XXXX-XXXX-XXXX`. */
export function sinhMatKhauKhoiTao(ngauNhien: (max: number) => number = (m) => randomInt(0, m)): string {
  let s = "";
  for (let i = 0; i < DO_DAI_MAT_KHAU_KHOI_TAO; i++) {
    if (i > 0 && i % 4 === 0) s += "-";
    s += BANG_KY_TU_MAT_KHAU[ngauNhien(BANG_KY_TU_MAT_KHAU.length)];
  }
  return s;
}

// ── Kiểu ─────────────────────────────────────────────────────────────────────

export type TkTim = { id: string; emailChuan: string | null; emailDaXacMinh: boolean };

export type YeuCauDaTieu = { phone: string; email: string; consentAt: Date; consentIp: string | null; consentVersion: string };

export type KetQuaGuiMatKhau = "DA_GUI" | "CHAN" | "LOI";

export type CapDeps = {
  now: Date;
  /** Cấu hình gửi (khoá nhà cung cấp + môi trường không bị chặn). KHÔNG phụ thuộc đích. */
  cauHinhGuiDuoc: () => boolean;
  choPhepTheoIp: (loai: "yeu-cau" | "xac-nhan") => Promise<boolean>;
  /**
   * F-D (W6b) — chạy phần CHẬM, phụ thuộc đích (giới hạn gửi + đặt yêu cầu + gửi thư) SAU khi đã trả lời, để thời gian phản hồi không lộ nhánh
   * «SĐT/email đã có tài khoản» / «chưa có». Có mặt ⇒ `xinCapTaiKhoanGiaDinh` LUÔN lập lịch đúng MỘT việc (kể cả việc rỗng) cho mọi nhánh.
   * Vắng (test, script) ⇒ chạy tại chỗ và đợi.
   */
  lamSau?: (viec: () => Promise<void>) => void;
  /** Cooldown cặp → trần theo email → cầu chì toàn cục (thứ tự có dừng; KHÔNG có trần theo SĐT — F-C). Gọi ĐÚNG MỘT LẦN, ngay trước khi gửi (sau mọi cổng). */
  choPhepGui: (p: { phone: string; email: string }) => Promise<boolean>;
  timTheoSdt: (phone: string) => Promise<TkTim | null>;
  timTheoEmail: (email: string) => Promise<TkTim | null>;
  kho: {
    /** Thay yêu cầu PENDING cũ của cặp (nếu có) bằng yêu cầu mới; trả token THÔ (chỉ đi vào liên kết trong thư). */
    datYeuCau: (y: { phone: string; email: string; consentAt: Date; consentIp: string | null }) => Promise<{ token: string }>;
    huyYeuCau: (token: string) => Promise<void>;
    /** CAS tiêu yêu cầu: sai/hết hạn/đã dùng/đua thua ⇒ null. */
    tieuYeuCau: (token: string) => Promise<YeuCauDaTieu | null>;
  };
  thu: {
    guiXacNhan: (p: { email: string; token: string; phone: string }) => Promise<boolean>;
    guiDaCo: (p: { email: string }) => Promise<boolean>;
    /** Nhận mật khẩu RÕ — chỉ để dựng thư. Không được ghi đâu khác. `hanDung` đã định dạng cho người đọc. */
    guiMatKhau: (p: { email: string; tenDangNhap: string; matKhau: string; hanDung: Date }) => Promise<KetQuaGuiMatKhau>;
  };
  tai: {
    /** Tạo `User` + dấu đồng ý (`SitePolicyAcceptance`) + vé mật khẩu khởi tạo trong MỘT giao dịch. Đụng unique ⇒ ném (KHÔNG ghi đè). */
    taoTaiKhoan: (p: { phone: string; email: string; hashMatKhau: string; consentAt: Date; consentIp: string | null; consentVersion: string; now: Date }) => Promise<{ userId: string; hanDung: Date }>;
    /** Xoá tài khoản vừa tạo + dấu + vé (chỉ khi chưa đăng nhập lần nào). */
    xoaTaiKhoanVuaTao: (userId: string) => Promise<void>;
    ghiNhatKy?: (p: { userId: string; viec: "TAO_MOI" }) => Promise<unknown>;
  };
  sinhMatKhau: () => string;
  bam: (matKhau: string) => Promise<string>;
};

// ── Chuẩn hoá đầu vào ───────────────────────────────────────────────────────

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function chuanEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const e = raw.trim().toLowerCase();
  return e.length <= 254 && EMAIL_RE.test(e) ? e : null;
}

// ── Bước 1: xin cấp ──────────────────────────────────────────────────────────

export type PhanHoiXinCap = { ok: true } | { ok: false; loi: "KHONG_HOP_LE" | "CHUA_DONG_Y" | "CHUA_THE_GUI" | "QUA_NHIEU"; thongBao: string };

// Lời chung nằm ở `cap-tai-khoan-thong-bao.ts` (form client dùng được); re-export để mọi nơi cũ giữ nguyên import.
export { TB_CHUA_THE_GUI, TB_DA_NHAN_YEU_CAU };

const CHUNG: PhanHoiXinCap = { ok: true };

export async function xinCapTaiKhoanGiaDinh(p: {
  sdtRaw: unknown;
  emailRaw: unknown;
  dongY: unknown;
  daDangNhap: boolean;
  consentIp: string | null;
  deps: CapDeps;
}): Promise<PhanHoiXinCap> {
  const { deps } = p;
  if (p.daDangNhap) return CHUNG; // phiên có sẵn tài khoản: không áp dụng — không phụ thuộc đích
  const phone = canonicalPhone(typeof p.sdtRaw === "string" ? p.sdtRaw : "");
  const email = chuanEmail(p.emailRaw);
  if (!phone || !email) return { ok: false, loi: "KHONG_HOP_LE", thongBao: "Số điện thoại hoặc email không hợp lệ" };
  if (p.dongY !== true) return { ok: false, loi: "CHUA_DONG_Y", thongBao: "Vui lòng đồng ý tạo tài khoản gia đình để tiếp tục." };

  // Cấu hình gửi TRƯỚC mọi tra cứu tài khoản, cho MỌI nhánh (bài học TRUNG-3): lý do toàn hệ thống mới được nói thật.
  if (!deps.cauHinhGuiDuoc()) return { ok: false, loi: "CHUA_THE_GUI", thongBao: TB_CHUA_THE_GUI };

  try {
    if (!(await deps.choPhepTheoIp("yeu-cau"))) return { ok: false, loi: "QUA_NHIEU", thongBao: "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau." };
  } catch {
    return { ok: false, loi: "QUA_NHIEU", thongBao: "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau." }; // hạ tầng giới hạn lỗi ⇒ fail-closed
  }

  let theoSdt: TkTim | null;
  let theoEmail: TkTim | null;
  try {
    [theoSdt, theoEmail] = await Promise.all([deps.timTheoSdt(phone), deps.timTheoEmail(email)]);
  } catch {
    canhBaoVan("XIN_TRA_CUU_LOI");
    return CHUNG; // không xác định được ⇒ thà không gửi
  }

  // Mọi nhánh đi qua CÙNG một đường: dựng việc (có thể rỗng) → lập lịch SAU phản hồi (hoặc chạy tại chỗ nếu không có `lamSau`).
  const viec = async (): Promise<void> => {
    if (!theoSdt && !theoEmail) {
      // Nhánh 1 — chưa ai giữ SĐT/email này: gửi thư XÁC NHẬN tới đúng email đã gõ (chưa tạo gì).
      try {
        if (!(await deps.choPhepGui({ phone, email }))) return;
      } catch {
        canhBaoVan("XIN_HAN_MUC_LOI");
        return;
      }
      try {
        const { token } = await deps.kho.datYeuCau({ phone, email, consentAt: deps.now, consentIp: p.consentIp });
        const gui = await deps.thu.guiXacNhan({ email, token, phone });
        if (!gui) {
          canhBaoVan("XIN_GUI_THU_THAT_BAI");
          await deps.kho.huyYeuCau(token).catch(() => {});
        }
      } catch {
        // kết quả gửi KHÔNG được ảnh hưởng phản hồi — nhưng để lại MÃ cố định (không PII) cho vận hành
        canhBaoVan("XIN_GUI_LOI");
      }
      return;
    }
    // Nhánh 2 — SĐT hoặc email đã có tài khoản: KHÔNG tạo yêu cầu, KHÔNG gửi tới email vừa gõ — TRỪ khi nó bằng đúng email đã xác minh của
    // chính tài khoản khớp SĐT (hộp thư của chủ tài khoản ⇒ thư «da-co» không mật khẩu, không dữ liệu).
    if (theoSdt && theoSdt.emailDaXacMinh && theoSdt.emailChuan === email) {
      try {
        if (!(await deps.choPhepGui({ phone, email }))) return;
        await deps.thu.guiDaCo({ email });
      } catch {
        canhBaoVan("XIN_GUI_DA_CO_LOI");
      }
    }
  };
  if (deps.lamSau) deps.lamSau(viec);
  else await viec();
  return CHUNG;
}

// ── Bước 2: xác nhận (POST từ trang xác nhận) ───────────────────────────────

export type ChiTietXacNhan =
  | "KHONG_CO_YEU_CAU"
  | "LOI_TRA_CUU"
  | "DA_CO_TAI_KHOAN"
  | "DA_CO_TAI_KHOAN_GUI_DA_CO"
  | "DUNG_UNIQUE"
  | "TAO_VA_GUI"
  | "TAO_KHONG_GUI_CHAN"
  | "GUI_HONG_DA_XOA"
  | "QUA_NHIEU";

/** L5-5 — `after()` nuốt lỗi không dấu vết ⇒ để lại MỘT dòng mã cố định (KHÔNG SĐT/email/token/id) cho vận hành. */
function canhBaoVan(ma: string): void {
  console.warn(`[fa-tai-khoan] ${ma}`);
}

/** Phản hồi ra ngoài luôn là `{ ok: true }` (đồng nhất); `chiTiet` chỉ để test/nhật ký nội bộ, KHÔNG bao giờ đi ra HTTP. */
export async function xacNhanCapTaiKhoanGiaDinh(p: { token: unknown; deps: CapDeps }): Promise<{ ok: true; chiTiet: ChiTietXacNhan }> {
  const { deps } = p;
  if (typeof p.token !== "string" || p.token.length < 20 || p.token.length > 200) return { ok: true, chiTiet: "KHONG_CO_YEU_CAU" };
  try {
    if (!(await deps.choPhepTheoIp("xac-nhan"))) return { ok: true, chiTiet: "QUA_NHIEU" };
  } catch {
    return { ok: true, chiTiet: "QUA_NHIEU" };
  }

  const y = await deps.kho.tieuYeuCau(p.token);
  if (!y) return { ok: true, chiTiet: "KHONG_CO_YEU_CAU" };

  // Kiểm lại SAU khi tiêu yêu cầu: giữa lúc xin và lúc bấm, SĐT/email có thể đã có chủ.
  let theoSdt: TkTim | null;
  let theoEmail: TkTim | null;
  try {
    [theoSdt, theoEmail] = await Promise.all([deps.timTheoSdt(y.phone), deps.timTheoEmail(y.email)]);
  } catch {
    return { ok: true, chiTiet: "LOI_TRA_CUU" };
  }
  if (theoSdt || theoEmail) {
    if (theoSdt && theoSdt.emailDaXacMinh && theoSdt.emailChuan === y.email) {
      try {
        if (await deps.choPhepGui({ phone: y.phone, email: y.email })) await deps.thu.guiDaCo({ email: y.email });
      } catch {
        // không ảnh hưởng phản hồi
      }
      return { ok: true, chiTiet: "DA_CO_TAI_KHOAN_GUI_DA_CO" };
    }
    return { ok: true, chiTiet: "DA_CO_TAI_KHOAN" };
  }

  // Mật khẩu sinh Ở ĐÂY và CHỈ Ở ĐÂY (luật 6). `matKhau` không rời hàm này ngoài lời gọi `guiMatKhau`.
  const matKhau = deps.sinhMatKhau();
  const hashMatKhau = await deps.bam(matKhau);
  let tao: { userId: string; hanDung: Date };
  try {
    tao = await deps.tai.taoTaiKhoan({ phone: y.phone, email: y.email, hashMatKhau, consentAt: y.consentAt, consentIp: y.consentIp, consentVersion: y.consentVersion, now: deps.now });
  } catch {
    return { ok: true, chiTiet: "DUNG_UNIQUE" }; // đua / bản ghi xuất hiện giữa chừng ⇒ KHÔNG update bản ghi kia
  }
  let gui: KetQuaGuiMatKhau;
  try {
    gui = await deps.thu.guiMatKhau({ email: y.email, tenDangNhap: y.phone, matKhau, hanDung: tao.hanDung });
  } catch {
    gui = "LOI";
  }
  if (gui === "LOI") {
    await deps.tai.xoaTaiKhoanVuaTao(tao.userId).catch(() => {});
    return { ok: true, chiTiet: "GUI_HONG_DA_XOA" };
  }
  // Nhật ký SAU khi thư không hỏng: ghi trước thì khoá ngoại của nhật ký chặn việc xoá tài khoản khi phải bù trừ.
  await deps.tai.ghiNhatKy?.({ userId: tao.userId, viec: "TAO_MOI" }).catch(() => {});
  return { ok: true, chiTiet: gui === "CHAN" ? "TAO_KHONG_GUI_CHAN" : "TAO_VA_GUI" };
}

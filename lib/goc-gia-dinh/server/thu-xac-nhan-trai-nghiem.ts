/**
 * E05 — THƯ XÁC NHẬN BUỔI TRẢI NGHIỆM (FA2 W2). CHỈ LÀ HÀM + TEST: KHÔNG gắn vào `enrollLeadChild` / bất kỳ luồng CRM nào (Coordinator 03/12: CRM đang chạy, email lead CHƯA xác minh,
 * cần Owner quyết — xem mục «CẦN OWNER QUYẾT» trong báo cáo). Điểm gắn đề xuất: SAU commit của `enrollLeadChild` (không bao giờ trong `$transaction`), dưới cờ mặc định TẮT.
 *
 * Luật đã cài sẵn trong hàm (để khi Owner duyệt chỉ còn gắn dây):
 *  - Thư KHÔNG có dữ liệu của trẻ (tên PH + giờ + địa điểm); vẫn chỉ đi khi `duocLienHeTuyenSinh === true` (cổng «không gọi» OD-04: `duocVaoTuyenSinh(familyConsentStage)`) — bên gọi tính, hàm này không đoán.
 *  - Idempotent theo (ghi danh · buổi · giờ · email): bấm lại/retry job ⇒ 1 thư; DỜI LỊCH (giờ đổi) ⇒ khoá mới ⇒ thư xác nhận mới.
 *  - EmailLog nhận mẫu TĨNH (không tên PH, giờ, địa điểm). Không mật khẩu/token trong thư.
 */
import { z } from "zod";
import { mauE05XacNhanTraiNghiem } from "@/lib/email/mau-goc-gia-dinh";
import { guiThuKetQua, khoaLuotThuKetQua, type GuiMotLan, type KetQuaGuiThuKetQua, type KhoaLuot } from "./thu-ket-qua";

export type DauVaoThuTraiNghiem = {
  /** Id ghi danh trải nghiệm (`TrialEnrollment.id`) — chỉ để BĂM thành khoá lượt. */
  maGhiDanh: string;
  /** Buổi cụ thể (nếu ghim buổi); null ⇒ ghi danh cả lớp. */
  maBuoi: string | null;
  emailPh: string;
  tenPhuHuynh: string | null;
  batDauLuc: Date;
  /** Tên cơ sở + địa chỉ ĐÃ chốt ở bên gọi (vd. từ `SATA_ROBO_LOCATIONS`). */
  diaDiem: string;
  urlBanDo?: string;
  /** Cổng «được liên hệ tuyển sinh» của gia đình (OD-04). `false`/vắng ⇒ KHÔNG gửi. */
  duocLienHeTuyenSinh: boolean;
};

const THU = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"] as const;
const emailSchema = z.string().trim().toLowerCase().min(5).max(254).email();

/** «09:30, Thứ Bảy 05/12/2026» theo giờ Việt Nam (khớp mẫu xem trước E05). */
export function dinhDangGioTraiNghiem(d: Date): string {
  const v = new Date(d.getTime() + 7 * 3_600_000);
  const p2 = (n: number) => String(n).padStart(2, "0");
  return `${p2(v.getUTCHours())}:${p2(v.getUTCMinutes())}, ${THU[v.getUTCDay()]} ${p2(v.getUTCDate())}/${p2(v.getUTCMonth() + 1)}/${v.getUTCFullYear()}`;
}

export type KetQuaThuTraiNghiem = KetQuaGuiThuKetQua | { ok: false; loi: "CHUA_DONG_Y_LIEN_HE" | "EMAIL_KHONG_HOP_LE" | "THIEU_THONG_TIN"; coTheGuiLai: false };

export async function guiThuXacNhanTraiNghiem(
  p: DauVaoThuTraiNghiem,
  deps: { gui: GuiMotLan; khoaLuot: KhoaLuot; now: Date; runId: string; nghi?: (ms: number) => Promise<void> },
): Promise<KetQuaThuTraiNghiem> {
  if (p.duocLienHeTuyenSinh !== true) return { ok: false, loi: "CHUA_DONG_Y_LIEN_HE", coTheGuiLai: false };
  const e = emailSchema.safeParse(p.emailPh);
  if (!e.success) return { ok: false, loi: "EMAIL_KHONG_HOP_LE", coTheGuiLai: false };
  if (!p.maGhiDanh || !p.diaDiem.trim() || Number.isNaN(p.batDauLuc.getTime())) return { ok: false, loi: "THIEU_THONG_TIN", coTheGuiLai: false };
  let mau;
  try {
    mau = mauE05XacNhanTraiNghiem({ tenPhuHuynh: p.tenPhuHuynh, thoiGian: dinhDangGioTraiNghiem(p.batDauLuc), diaDiem: p.diaDiem, ...(p.urlBanDo ? { urlBanDo: p.urlBanDo } : {}) });
  } catch {
    return { ok: false, loi: "THIEU_THONG_TIN", coTheGuiLai: false };
  }
  return guiThuKetQua({
    loai: "E05",
    to: e.data,
    khoa: khoaLuotThuKetQua("E05", p.maGhiDanh, p.maBuoi ?? "-", p.batDauLuc.toISOString(), e.data),
    mau,
    gui: deps.gui,
    khoaLuot: deps.khoaLuot,
    now: deps.now,
    runId: deps.runId,
    ...(deps.nghi ? { nghi: deps.nghi } : {}),
  });
}

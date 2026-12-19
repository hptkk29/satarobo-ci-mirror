/**
 * FA2 W2 — THƯ KẾT QUẢ THẬT cho E02 (Sức khỏe) / E03 (Tủ sách) của `POST /api/goc-gia-dinh/gui-tai-lieu`. THUẦN (không DB/mạng): máy chủ nhận đầu vào của lượt từ trình duyệt,
 * KIỂM CHẶT bằng Zod (kiểu · khoảng · số khoá), rồi tự chạy hàm dựng thuần `mauE02KetQuaSucKhoe` / `mauE03TuSachTheoLop` — kết quả KHÔNG đến từ trình duyệt, chỉ ĐẦU VÀO của lượt.
 *
 *  - Chỉ gọi khi `chonBienTheKetQua` đã cho phép (phiên PH + email đã xác minh khớp). Không lưu DB, không log, không đưa vào khoá tần suất/EmailLog; khoá lượt là BĂM (`jsonDaSapKhoa` → sha256).
 *  - Đầu vào hỏng/thiếu ⇒ `null` ⇒ nơi gọi gửi thư LIÊN KẾT như cũ (phản hồi API y hệt, không oracle). Ca cờ đỏ / «nên gặp chuyên gia»: do `mauE02KetQuaSucKhoe` quyết từ KẾT QUẢ ĐỘNG CƠ
 *    (`nghiemTrong`), KHÔNG từ cờ `canhBaoNghiemTrong` của trình duyệt — mẫu đó không có khối quà/tài khoản/CTA.
 */
import { z } from "zod";
import { MA_CONG_CU } from "@/lib/suc-khoe/cong-cu/adapter";
import { HIEN_THI_CHUAN_WHO } from "@/lib/suc-khoe/cong-cu/cau-hinh";
import { khoiCongHocVien, type TaiKhoanEmail } from "@/lib/email/mau-goc-gia-dinh/khoi-cong-hoc-vien";
import { urlXemBoQuaTuGoc } from "@/lib/email/mau-goc-gia-dinh/duong-dan-cong";
import { mauE02KetQuaSucKhoe } from "@/lib/email/mau-goc-gia-dinh/mau-suc-khoe";
import { mauE03TuSachTheoLop } from "@/lib/email/mau-goc-gia-dinh/e03-tu-sach";
import type { MauEmail } from "@/lib/email/mau-goc-gia-dinh/thanh-phan";
import { homNayVn, jsonDaSapKhoa } from "@/lib/goc-gia-dinh/server/thu-ket-qua";
import type { LoaiTaiLieu } from "./hop-dong";

const KHOA_TRA_LOI = z.string().regex(/^[A-Za-z0-9_.-]{1,40}$/);
const GIA_TRI = z.union([z.string().max(80), z.number().finite().min(-100_000).max(100_000)]);
export const SO_KHOA_TRA_LOI_TOI_DA = 40;

export const ketQuaSucKhoeSchema = z
  .object({
    ma: z.enum(MA_CONG_CU),
    thang: z.number().int().min(0).max(1200),
    gt: z.enum(["nam", "nu", ""]),
    mt: z.boolean(),
    tl: z.record(KHOA_TRA_LOI, GIA_TRI).refine((o) => Object.keys(o).length <= SO_KHOA_TRA_LOI_TOI_DA, "tl quá nhiều khoá"),
  })
  .strict();

export const BAC_HOC_HOP_LE = ["MN", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"] as const;
export const ketQuaTuSachSchema = z.object({ bacHoc: z.enum(BAC_HOC_HOP_LE) }).strict();

export type ThuKetQuaDaDung = { mau: MauEmail; /** Chuỗi chuẩn của đầu vào đã kiểm — chỉ để BĂM thành khoá lượt. */ canon: string };

export function dungThuKetQua(p: { loai: LoaiTaiLieu; ketQua: unknown; taiKhoan: TaiKhoanEmail; goc: string; now: Date }): ThuKetQuaDaDung | null {
  const urlQua = urlXemBoQuaTuGoc(p.goc); // [ĐẢO 19/12/2026] «Xem các bộ quà khác» → /goc-gia-dinh
  try {
    if (p.loai === "suc-khoe") {
      const k = ketQuaSucKhoeSchema.safeParse(p.ketQua);
      if (!k.success) return null;
      const cong = urlQua ? khoiCongHocVien({ taiKhoan: p.taiKhoan, urlQuaTang: urlQua }) : null;
      const r = mauE02KetQuaSucKhoe({ ...k.data, homNay: homNayVn(p.now), coWho: HIEN_THI_CHUAN_WHO, ...(cong ? { khoiCuoi: cong } : {}) });
      return r.ok ? { mau: r.mau, canon: jsonDaSapKhoa(k.data) } : null;
    }
    const k = ketQuaTuSachSchema.safeParse(p.ketQua);
    if (!k.success) return null;
    const r = mauE03TuSachTheoLop({ bacHoc: k.data.bacHoc, emailDaXacMinh: true, ...(urlQua ? { cong: { taiKhoan: p.taiKhoan, urlQuaTang: urlQua } } : {}) });
    return { mau: r.mau, canon: jsonDaSapKhoa(k.data) };
  } catch {
    return null; // mẫu ném (vd. gốc không https) ⇒ không kết quả; nơi gọi tự rơi về thư liên kết, mà thư liên kết cũng ném ⇒ KHÔNG gửi
  }
}

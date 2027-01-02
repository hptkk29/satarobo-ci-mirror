/**
 * Thời lượng dự kiến của ba trải nghiệm, cho trang tổng `/goc-gia-dinh`. Mọi số đếm đọc từ động cơ / dữ liệu thật; phần ƯỚC LƯỢNG ghi rõ cách tính.
 *  · DISC: cùng hàm, cùng tham số với trang `/disc` (`phutMotLuot`) — test so hai trang để không nói hai số.
 *  · Sức khỏe: số câu ít nhất đọc từ `cauHoiCongCu`; nhiều nhất = `SO_CAU_SUC_KHOE_NHIEU_NHAT` (kể câu hỏi sâu khi câu lõi báo hiệu; test dò động cơ canh
 *    số này). Phút = (số câu + 1 ô chọn tuổi) × `GIAY_MOI_CAU`, làm tròn LÊN.
 *  · Tủ sách: số câu đố thật × «mỗi câu một hai phút» (câu đang in ở trang `/tu-sach`). Trò chơi không ước lượng phút: mỗi bé mỗi khác.
 * Chạy ở máy chủ. Người gọi phải `ensureDiscEngine()` trước khi hỏi DISC.
 */
import { layEngine } from "@/lib/disc/engine";
import { namHienTaiVN } from "@/lib/disc/ho-so";
import { phutMotLuot } from "@/lib/disc/ket-qua-cong-khai/cham";
import { HIEN_THI_CHUAN_WHO } from "@/lib/suc-khoe/cong-cu/cau-hinh";
import { MA_CONG_CU, cauHoiCongCu, dungDuocChoTuoi, nsTuThang } from "@/lib/suc-khoe/cong-cu/adapter";
import type { NguonQua } from "./hop-dong";
import { CAU_DO_MAU } from "./tro-choi/cau-do-mau";
import { MAN_CHOI } from "./tro-choi/man";

/** `phut` in sau chữ «Khoảng»; `viec` = phải làm gì trong chừng ấy phút. */
export type ThoiLuong = { phut: string; viec: string };

export const GIAY_MOI_CAU = 20;
export const SO_CAU_SUC_KHOE_NHIEU_NHAT = 7;
/** Tuổi (tháng) đại diện để đếm câu: 4, 7, 10, 13 tuổi, người lớn, người cao tuổi. */
const THANG_DAI_DIEN = [48, 84, 120, 160, 400, 800] as const;
const PHUT_MOI_CAU_DO = [1, 2] as const;

const khoang = (ds: readonly number[]) => {
  const a = Math.min(...ds);
  const b = Math.max(...ds);
  return a === b ? String(a) : `${a}–${b}`;
};

export function thoiLuongDisc(now: Date = new Date()): ThoiLuong | null {
  const engine = layEngine();
  if (!engine) return null;
  const namNay = namHienTaiVN(now);
  const boPh = engine.chonBoDe({ vai: "PH", namSinh: namNay - 38, namNay });
  // Bốn bậc đại diện cho bốn bộ đề của con — cùng danh sách với `/disc`.
  const boCon = ["MN", "5", "7", "10"].flatMap((bac) => engine.chonBoDe({ vai: "HS", bacHoc: bac, namSinh: namNay - (bac === "MN" ? 5 : Number(bac) + 6), namNay }) ?? []);
  if (!boPh || boCon.length === 0) return null;
  const phut = phutMotLuot(
    boCon.map((b) => b.ma),
    Object.fromEntries([boPh, ...boCon].map((b) => [b.ma, b.cauHoi.length])),
  );
  return phut ? { phut, viec: `${khoang(boCon.map((b) => b.cauHoi.length + boPh.cauHoi.length))} câu cho cả hai phần: ba mẹ trước, con sau` } : null;
}

/** DISC «Hiểu nhau trong nhà»: mỗi người một bài 16 câu, làm một người vẫn có kết quả. Cùng số với trang `/disc` V3 (`disc/nha/landing.tsx`). */
export const THOI_LUONG_DISC_V3: ThoiLuong = { phut: "4–6", viec: "mỗi người, 16 câu. Làm một người cũng xem được kết quả" };

export function thoiLuongSucKhoe(): ThoiLuong {
  const congCu = MA_CONG_CU.filter((m) => m !== "chieu-cao" || HIEN_THI_CHUAN_WHO);
  const soCau = congCu.flatMap((ma) =>
    THANG_DAI_DIEN.filter((t) => dungDuocChoTuoi(ma, t)).map((t) => cauHoiCongCu(ma, { ns: nsTuThang(t), gt: "nu", mt: false }, {}).reduce((n, x) => n + x.cau.length, 0)),
  );
  const caHai = [Math.min(...soCau), SO_CAU_SUC_KHOE_NHIEU_NHAT];
  return { phut: khoang(caHai.map((n) => Math.ceil(((n + 1) * GIAY_MOI_CAU) / 60))), viec: `cho một công cụ, ${khoang(caHai)} câu. Có ${congCu.length} công cụ, chọn điều nhà mình đang quan tâm` };
}

export function thoiLuongTuSach(): ThoiLuong {
  const n = CAU_DO_MAU.length;
  return { phut: `${n * PHUT_MOI_CAU_DO[0]}–${n * PHUT_MOI_CAU_DO[1]}`, viec: `cho ${n} câu đố. Trò chơi Robot có ${MAN_CHOI.length} màn, chơi bao lâu tùy con` };
}

/** Chỉ tính cho bộ đang bật. */
export function thoiLuongBaBo(bat: Readonly<Record<NguonQua, boolean>>, now: Date = new Date()): Record<NguonQua, ThoiLuong | null> {
  return { disc: bat.disc ? thoiLuongDisc(now) : null, "suc-khoe": bat["suc-khoe"] ? thoiLuongSucKhoe() : null, "tu-sach": bat["tu-sach"] ? thoiLuongTuSach() : null };
}

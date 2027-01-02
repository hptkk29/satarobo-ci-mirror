/**
 * Cách TRÌNH BÀY thẻ của động cơ trên công cụ nhỏ (không đổi thẻ, không đổi mức): xử lý trung thực những dòng động cơ tự ghi là bản nháp /
 * chờ duyệt. Danh sách để chuyên gia duyệt được test `[SK-CC-TB-01]` quét thẳng từ mã nguồn động cơ.
 */
import * as Dong from "@/lib/suc-khoe/dong-co-goc";
import { boDongTheoKhoang } from "@/lib/suc-khoe/dong-co-theo-khoang";
import type { NguoiCongCu, TheKetQua, TraLoi } from "./adapter";

const cauCuaLv = boDongTheoKhoang(Dong).cauCuaLv as unknown as (lv: string, ng: NguoiCongCu, a: TraLoi) => { id: string }[];

/** Đoạn động cơ tự thêm khi không có đáp án «ngày nghỉ» (W2-03). */
const DOAN_NGAY_NGHI_TRONG = / · chưa rõ ngày nghỉ$/;
/** Chú giải kỹ thuật của dòng số đo BMI trẻ (W2-08). */
const CHU_BMI_THO = / \(BMI thô\)$/;

/**
 * Dòng số liệu đầu thẻ như phụ huynh đọc. Không sửa thẻ của động cơ (test `[SK-CC-02]` vẫn so thẻ gốc), chỉ bớt:
 *  · «chưa rõ ngày nghỉ» khi người này KHÔNG được hỏi câu ngày nghỉ — không báo thiếu thứ chưa từng hỏi;
 *  · «(BMI thô)» khi khung so theo tuổi và giới (`coWho`) đang hiện ngay cạnh — chú giải ấy chỉ đúng khi chưa so.
 */
export function soLieuHienThi(the: Pick<TheKetQua, "lv" | "soLieu">, nguCanh: { ng: NguoiCongCu; tl: TraLoi; coWho: boolean }): string {
  let s = the.soLieu;
  if (the.lv === "mh" && !cauCuaLv("mh", nguCanh.ng, nguCanh.tl).some((c) => c.id === "mh_nghi")) s = s.replace(DOAN_NGAY_NGHI_TRONG, "");
  if (the.lv === "so" && nguCanh.coWho) s = s.replace(CHU_BMI_THO, "");
  return s;
}

export const NHAN_CHUA_DUYET = "Gợi ý tham khảo của Sata Robo, chưa được chuyên gia duyệt";

/** Nguồn mang dấu nháp/chờ duyệt. */
export const laNguonChuaDuyet = (nguon: string) => /nháp|chờ/i.test(nguon);

/** Dòng chưa duyệt có nội dung hướng dẫn giảm cân ⇒ ẨN hẳn (công cụ không khuyên điều trị). */
const NGUON_AN = new Set(["Bản nháp repo disc — chờ chuyên gia dinh dưỡng duyệt"]);

export type DongHienThi = { noiDung: string; nguon: string; chuaDuyet: boolean };

/** Câu của động cơ trên thẻ BMI trẻ nói «đang chờ bảng chuẩn» — hết đúng khi phần WHO đang hiện. */
const CHO_BANG_CHUAN = "Sata Robo đang chờ bảng chuẩn nên chưa đánh giá.";

export function dongHienThi(the: TheKetQua, coWho: boolean): DongHienThi[] {
  return the.dong
    .filter(([, nguon]) => !NGUON_AN.has(nguon))
    .map(([noiDung, nguon]) => {
      const chuaDuyet = laNguonChuaDuyet(nguon);
      return {
        noiDung: coWho ? noiDung.replace(CHO_BANG_CHUAN, "Phần so theo tuổi và giới nằm ở khung phía trên.") : noiDung,
        nguon: chuaDuyet ? NHAN_CHUA_DUYET : nguon,
        chuaDuyet,
      };
    });
}

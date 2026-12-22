/**
 * PHÂN LOẠI BÁO CÁO (Owner 02/12 P0: MỌI bài đầy đủ đều có báo cáo) — hàm THUẦN, an toàn cho trình duyệt và máy chủ.
 *
 * Một lớp PHÂN LOẠI đặt TRÊN kết quả chấm. Không chấm lại, không đổi engine/ngưỡng. Màn web, `/luu`, `/disc/xem`, cổng phụ huynh và PDF đọc CÙNG một hàm —
 * không nơi nào tự suy lại tầng từ điểm.
 *
 * THỨ TỰ ƯU TIÊN (khớp `docTheoDiem` của `chu-theo-diem.ts`; test quét cho khớp từng ca):
 *   1. không có điểm hợp lệ vì «trả lời phẳng» (HL-1)  ⇒ PHAN_HOA_THAP  (loại GIOI_HAN — không điểm, không Robot)
 *   2. điểm cao nhất < giữa thang (50)                  ⇒ DIEM_THAP     (THẮNG cả phổ đều: 16,7×4 là «đều» nhưng là điểm thấp)
 *   3. phổ đều                                          ⇒ CAN_BANG
 *   4. kiểu pha (hai nhóm đứng đầu gần nhau)            ⇒ KET_HOP
 *   5. kiểu đơn (một nhóm hơn hẳn)                      ⇒ NOI_BAT
 *
 * VÌ SAO KHÔNG import engine-goc: lưới [ENG-P09] chỉ cho vài tệp MÁY CHỦ chạm engine, mà tệp này phải dùng được ở trình duyệt. Ngưỡng «đều/đơn/pha»
 * (`NGUONG_PHA`) và cách xếp hạng (giảm dần, bằng điểm giữ thứ tự D-I-S-C) của engine được CHÉP ở đây, và test
 * `phan-loai-bao-cao.test.ts` canh: hằng số phải bằng `NGUONG_PHA` của engine, và kết quả khớp `xepKieu` của engine trên cả lưới điểm — engine đổi mà tệp này
 * không đổi theo thì test đỏ.
 *
 * Gợi ý chung (`goiY`): chỉ DIEM_THAP và GIOI_HAN mang ba câu hỏi chung (văn bản đã duyệt, không khoá theo nhóm trội). CAN_BANG đã có đúng ba câu đó trong
 * khối «3 câu để hỏi con tối nay» của engine (DIEN_GIAI.DEU) nên `goiY` rỗng để không bày hai lần; NOI_BAT / KET_HOP giữ phần theo nhóm của engine.
 */
import { GIUA_THANG } from "@/lib/disc/chu-theo-diem";
import { ID_GOI_Y_CHUNG, type IdGoiYChung, type PhanLoaiBaoCao, type TangBaoCao } from "@/lib/disc/tien-trinh/hop-dong";

export type DiemBonNhom = Readonly<Record<"D" | "I" | "S" | "C", number>>;
type TangCoDiem = Exclude<TangBaoCao, "PHAN_HOA_THAP">;

/** Bản CHÉP của `NGUONG_PHA` (engine-goc/config/disc-nguong.ts). Test ghim bằng nhau. */
export const NGUONG_PHA_BAN_CHEP = 8;
const THU_TU = ["D", "I", "S", "C"] as const;

/** Tầng của một bài CÓ điểm hợp lệ. Không bao giờ trả PHAN_HOA_THAP. */
export function tangTuDiem(diem: DiemBonNhom): TangCoDiem {
  const xep = [...THU_TU].sort((a, b) => {
    const chenh = diem[b] - diem[a];
    return Math.abs(chenh) > 1e-9 ? chenh : THU_TU.indexOf(a) - THU_TU.indexOf(b);
  });
  const d1 = diem[xep[0]!];
  const d2 = diem[xep[1]!];
  const d4 = diem[xep[3]!];
  if (d1 < GIUA_THANG) return "DIEM_THAP";
  if (d1 - d4 < NGUONG_PHA_BAN_CHEP) return "CAN_BANG";
  return d1 - d2 >= NGUONG_PHA_BAN_CHEP ? "NOI_BAT" : "KET_HOP";
}

/** Gợi ý chung theo tầng (xem đầu tệp). */
export function goiYChoTang(tang: TangBaoCao): IdGoiYChung[] {
  return tang === "DIEM_THAP" || tang === "PHAN_HOA_THAP" ? [...ID_GOI_Y_CHUNG] : [];
}

/** Phân loại của bài CÓ điểm hợp lệ: luôn `DAY_DU`. */
export function phanLoaiTuDiem(diem: DiemBonNhom): PhanLoaiBaoCao {
  const tang = tangTuDiem(diem);
  return { loai: "DAY_DU", tang, goiY: goiYChoTang(tang) };
}

/** Phân loại của bài bị hàng rào «trả lời phẳng» chặn: `GIOI_HAN` — KHÔNG điểm. */
export function phanLoaiGioiHan(): PhanLoaiBaoCao {
  return { loai: "GIOI_HAN", tang: "PHAN_HOA_THAP", lyDo: "TRA_LOI_PHANG", goiY: goiYChoTang("PHAN_HOA_THAP") };
}

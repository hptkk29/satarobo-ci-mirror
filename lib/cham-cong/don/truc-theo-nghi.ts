// lib/cham-cong/don/truc-theo-nghi.ts — LUẬT THUẦN: đơn nghỉ đã duyệt thì ca trực nào bị huỷ theo. Không DB, không đồng hồ.
//
// Vì sao có: duyệt đơn nghỉ chỉ ghi mã nghỉ lên lưới ca (cả ngày) hoặc đánh dấu tính lại (nửa buổi / theo giờ), còn ca trực nằm ở
// bảng riêng `OperationsDutyAssignment` và tiền trực chỉ sinh từ đó (D-Q3). Kết quả đo prod 18/12/2026: 6 đơn nghỉ đã duyệt mà
// cùng ngày vẫn còn dòng trực sống (5 đơn thật sự trùng buổi) — tiền trực vẫn nằm trên lưới Phân công của người đã xin nghỉ.
// Chủ dự án chốt 18/12/2026: «tự huỷ luôn» — duyệt đơn nghỉ là huỷ ca trực trùng giờ nghỉ.
//
// LUẬT: ca trực bị huỷ khi khung nghỉ phủ ≥ nửa cửa sổ giờ của ca (theo chính sách đang hiệu lực ngày đó).
//   · Nghỉ cả ngày ⇒ phủ 100% ⇒ huỷ mọi ca trực trong ngày.
//   · Nghỉ theo giờ 17:30–21:00 vs ca T 17:15–21:00 (cửa sổ 225'): phủ 210' (93%) ⇒ huỷ. KHÔNG dùng luật «nằm gọn trong khung nghỉ» —
//     ca T bắt đầu 17:15, trước giờ nghỉ 15', nên luật đó bỏ sót chính ca đã gây ra việc này.
//   · Chỉ chạm một góc ca (nghỉ 11:00–12:00 vs ca S 07:45–11:30 = 30', 13%) ⇒ GIỮ dòng trực: người đó vẫn làm phần còn lại, và phần
//     thiếu giờ đi đường «chờ QLCS quyết số ca» sẵn có — huỷ cả ca ở đây là xoá một quyết định của QLCS.
//   · Hai cửa sổ ca liền nhau gối 15' (C kết thúc 17:30, T bắt đầu 17:15): nghỉ «đến 17:30» không kéo theo ca T (15' = 7%).
import { giao, khoangTu, tong, type Khoang } from "../khoang-gio";

/** Khung nghỉ phải phủ ít nhất tỉ lệ này của cửa sổ ca thì dòng trực bị huỷ. MỘT hằng, test canh cả hai phía. */
export const TY_LE_PHU_TOI_THIEU = 0.5;

/** Cả ngày, hoặc các khoảng phút trong ngày (nửa buổi / theo giờ đã quy ra phút). */
export type KhungNghi = "CA_NGAY" | readonly Khoang[];

/** Một ca của chính sách: `{ ma: "T", tu: "17:15", den: "21:00" }`. */
export type CaChinhSach = { ma: string; tu: string; den: string };

export type PhanLoaiTruc =
  | { loai: "HUY"; phutTrung: number; phutCa: number }
  /** Có chạm giờ ca nhưng dưới ngưỡng — để câu duyệt nói cho QLCS biết dòng trực được GIỮ. */
  | { loai: "GIU_CHI_CHAM"; phutTrung: number; phutCa: number }
  | { loai: "KHONG_TRUNG" }
  /** Không đọc được giờ của ca (ca không còn trong chính sách) ⇒ không đoán. */
  | { loai: "KHONG_RO_GIO" };

export function phanLoaiTruc(p: { khungNghi: KhungNghi; caTruc: string; caChinhSach: readonly CaChinhSach[] }): PhanLoaiTruc {
  const ca = p.caChinhSach.find((c) => c.ma === p.caTruc);
  const cuaSo = ca ? khoangTu(ca.tu, ca.den) : null;
  if (!cuaSo) return { loai: "KHONG_RO_GIO" };
  const phutCa = tong([cuaSo]);
  const phutTrung = p.khungNghi === "CA_NGAY" ? phutCa : tong(giao([cuaSo], p.khungNghi));
  if (phutTrung <= 0) return { loai: "KHONG_TRUNG" };
  // `>=` ở BIÊN: phủ đúng một nửa vẫn huỷ (nửa ca nghỉ = nửa ca không trả — không giữ lại một dòng trực không ai làm).
  return phutTrung >= TY_LE_PHU_TOI_THIEU * phutCa ? { loai: "HUY", phutTrung, phutCa } : { loai: "GIU_CHI_CHAM", phutTrung, phutCa };
}

const NHAN_CA: Record<string, string> = { S: "Sáng", C: "Chiều", T: "Tối" };
/** «Tối 17/12» — nhãn ca trực dùng trong câu duyệt / thông báo. `ngay` = "YYYY-MM-DD". */
export function nhanCaTruc(ngay: string, ma: string): string {
  return `${NHAN_CA[ma] ?? ma} ${ngay.slice(8, 10)}/${ngay.slice(5, 7)}`;
}

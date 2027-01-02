/**
 * XƯNG HÔ trong sổ DISC gia đình (Owner 28/12/2026, mục A5). Người ĐỌC báo cáo ở cổng luôn là CHỦ SỔ, nên cách gọi người được nói tới đi theo
 * quan hệ với chủ sổ, không theo bộ câu hỏi: trước đây mẹ đọc về con lớp 4 thấy «em», đọc về chồng thấy «bạn».
 *   - chính chủ sổ ⇒ «bạn»;
 *   - vai «con» ⇒ «con»;
 *   - mọi vai khác (bố, mẹ, ông, bà, anh/chị/em, người thân, khác) ⇒ TÊN GỌI đã đặt trong sổ: không đoán giới tính hay vai vế.
 * «Bản cho con» (đứa trẻ tự đọc về mình) KHÔNG đi qua đây, engine giữ «em» / «bạn».
 */
export type ChuThe = { readonly thuong: string; readonly hoa: string };

export function chuTheTheoQuanHe(tv: { readonly ten: string; readonly vaiTro: string; readonly laChuSo: boolean }): ChuThe {
  if (tv.laChuSo) return { thuong: "bạn", hoa: "Bạn" };
  if (tv.vaiTro === "con") return { thuong: "con", hoa: "Con" };
  return { thuong: tv.ten, hoa: tv.ten };
}

/** Người lớn đọc lời khuyên về một thành viên: chỉ gọi «bố mẹ» khi chủ sổ là bố/mẹ và người kia là con. */
export function nguoiLonDoc(vaiChuSo: string | null, vaiNguoiKia: string): "bố mẹ" | "người lớn" {
  return vaiNguoiKia === "con" && (vaiChuSo === "me" || vaiChuSo === "bo") ? "bố mẹ" : "người lớn";
}

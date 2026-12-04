/**
 * QUY TẮC CHUẨN HOÁ CHỮ KHI CHẤM (chỉ thị Owner 30/11, mục C) — MỘT chỗ cho mọi phép so chữ. Không import gì: màn client được dùng chung.
 * Áp cho CẢ đáp án lẫn câu trả lời, đúng thứ tự:
 *  1. Unicode NFC — chữ dựng sẵn và chữ + dấu tổ hợp là MỘT. KHÔNG dùng NFKC: chữ toàn chiều, số mũ, chữ ghép vẫn khác nhau.
 *  2. Bỏ khoảng trắng hai đầu.
 *  3. Mỗi dãy khoảng trắng thành MỘT dấu cách. «Khoảng trắng» = lớp `\s` của JavaScript: dấu cách, tab, xuống dòng, cách không ngắt U+00A0,
 *     U+1680, U+2000–U+200A, U+2028, U+2029, U+202F, U+205F, U+3000, U+FEFF. Ký tự rộng-bằng-không U+200B KHÔNG phải khoảng trắng.
 *  4. Hạ chữ thường (`toLowerCase`) — giữ như trước, không phân biệt hoa/thường.
 * GIỮ KHÁC NHAU (không tự nới; nhưng khác chỉ ở vị trí dấu hoặc ký tự vô hình thì CHỜ giáo viên, không 0 — xem `soChu` ở dưới): dấu tiếng Việt («đ» ≠ «d», «bốn» ≠ «bon») · vị trí đặt dấu («hoà» ≠ «hòa») · dấu câu · «1,5» ≠ «1.5» ·
 * có/không khoảng trắng giữa hai chữ («robot di» ≠ «robotdi»).
 */
export const chuanChu = (s: string): string => s.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();

/**
 * MOBILE-32 (chỉ thị Owner 01/12, mục 4) — SO «GẦN ĐÚNG», KHÔNG BAO GIỜ cho điểm. Hai chuỗi khác nhau theo `chuanChu` mà chỉ khác ở:
 *  · ký tự rộng-bằng-không U+200B, U+200C, U+200D, U+00AD (nối mềm), U+FEFF — nhìn bằng mắt giống hệt (dán từ Word/Zalo);
 *  · VỊ TRÍ đặt dấu thanh ở ba cặp «oa», «oe», «uy» (hoà/hòa, khoẻ/khỏe, thuỷ/thủy) — cả hai cách đều là chính tả hợp lệ.
 * thì máy KHÔNG kết luận «sai»: câu chờ giáo viên chấm từng câu. Hai bước này CHỈ dùng để nhận ra «gần đúng»; `chuanChu` (luật ĐÚNG) giữ nguyên.
 * Các ký tự rộng-bằng-không bỏ TRƯỚC `chuanChu`: U+FEFF nằm trong lớp `\s`, để lại thì bị gộp thành dấu cách giữa hai chữ.
 */
const VO_HINH = /\u200b|\u200c|\u200d|\u00ad|\ufeff/g;
/** Năm dấu thanh (huyền, sắc, ngã, hỏi, nặng) dạng tổ hợp. */
const THANH = "[\u0300\u0301\u0303\u0309\u0323]";
/** Chữ «o»/«u»/«a»/«e» có thêm dấu mũ/móc/trăng (ô, ơ, ư, ê, â, ă) KHÔNG phải cặp này — để lại nguyên. */
const CAP_OA_OE = new RegExp(`(o)(${THANH})([ae])(?![\u0302\u0306\u031b])`, "g");
const CAP_UY = new RegExp(`(u)(${THANH})(y)`, "g");
/** Dồn dấu thanh của «oa/oe/uy» về chữ thứ hai (một dạng chuẩn duy nhất cho cả hai cách đặt). */
const datLaiDauThanh = (s: string): string => s.normalize("NFD").replace(CAP_OA_OE, "$1$3$2").replace(CAP_UY, "$1$3$2").normalize("NFC");

/** `chuanChu` + bỏ ký tự rộng-bằng-không + dồn vị trí dấu thanh. CHỈ để nhận ra «gần đúng» (xem trên), không phải luật ĐÚNG. */
export const chuanChuMoRong = (s: string): string => datLaiDauThanh(chuanChu(s.replace(VO_HINH, "")));

/** `khop` = bằng nhau theo luật chấm (`chuanChu`) · `gan` = chỉ khác ở ký tự vô hình / vị trí dấu ⇒ chờ giáo viên · `lech` = khác thật. */
export type SoChu = "khop" | "gan" | "lech";
export function soChu(a: string, b: string): SoChu {
  if (chuanChu(a) === chuanChu(b)) return "khop";
  return chuanChuMoRong(a) === chuanChuMoRong(b) ? "gan" : "lech";
}

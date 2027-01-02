/**
 * Owner 05/12: «chưa duyệt dòng nào trong 124 dòng cam kết thương mại; nội dung cam kết thương mại chưa duyệt phải TẠM ẨN».
 * `true` ⇒ các khối GIỚI THIỆU «bộ quà» ở trang công khai (landing DISC, trang đầu Sức khỏe, lối vào chơi thử Tủ sách, thẻ bộ tài liệu)
 * không được vẽ. CHỈ ẩn lời giới thiệu: phiếu nhận, token, route quà, cấp quà, cổng phụ huynh KHÔNG đổi.
 * Ngoại lệ (Owner 27/12): trang tổng `/goc-gia-dinh` (`v3/trang-tong.tsx`) ĐƯỢC giới thiệu bộ quà nên không đọc hằng này; các trang khác giữ nguyên.
 * Gỡ ẩn = đổi thành `false` sau khi Ban Đào tạo/Owner duyệt (theo hợp đồng 00-hop-dong.md:89).
 */
export const AN_LOI_HUA_QUA = true;

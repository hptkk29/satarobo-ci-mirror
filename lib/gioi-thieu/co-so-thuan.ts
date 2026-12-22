// Đã chuyển sang `lib/co-so-thuan.ts` (một nơi duy nhất cho hàm thuần của cơ sở: tên ngắn, bản đồ, giờ mở cửa, nhãn, ảnh + mô tả từng cơ sở, `tachGioMoCua`).
// Tệp này CHỈ còn là lối nhập cho binding `lib/public-site/bindings/gioi-thieu.ts` (PS-v3: binding không được import từ `components/`, PUB3-SITE-02b). Hợp nhất khi gộp chồng B.
export * from "@/lib/co-so-thuan";

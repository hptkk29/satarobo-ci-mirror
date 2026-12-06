// Nạp token `--pub-*` của PS-v3 (pub3-token.css) cho trang dùng khối V3. Đặt NGOÀI `components/public/v3/**` vì lưới `[PUB3-NG-01f]` cấm tệp trong v3 gắn token.
// Chưa có điểm nạp chung (làn KHUNG); trang/helper V3 import tệp này. CSS import trùng được dedupe. Chỉ có hiệu lực dưới `.page`.
import "@/app/(public)/pub-design/pub3-token.css";

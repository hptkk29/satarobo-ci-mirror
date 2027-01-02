/** Catalog bộ quà «Con lớn lên mỗi ngày». Chỉ bật (`bat: true`) món đã HOÀN CHỈNH và có renderer ở `components/public/goc-gia-dinh/qua/suc-khoe`. */
import type { BoQua } from "../hop-dong";
import { CAM_NANG } from "./suc-khoe-cam-nang";
import { LICH_30_NGAY, THE_HOAT_DONG } from "./suc-khoe-hoat-dong";
import { cacToThuoc, CUOI_CM, DAU_CM } from "./suc-khoe-thuoc-do";

/** Việc trên bảng thói quen — ô để trống cho gia đình tự thêm. */
export const THOI_QUEN_MAU = ["Đi ngủ đúng giờ cả nhà đã chọn", "Chạy nhảy, chơi vận động", "Ăn rau hoặc trái cây", "Uống nước lọc", "Cất thiết bị theo giờ đã chọn", "Đọc hoặc nghe đọc sách", "Trò chuyện với người nhà"] as const;
export const DONG_TU_THEM = 2;
export const NGAY_TRONG_TUAN = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"] as const;

export const BO_QUA_SUC_KHOE: BoQua = {
  nguon: "suc-khoe",
  ten: "Con lớn lên mỗi ngày",
  moTa: "Biết chỉ số rồi, khó nhất là giữ được thói quen tốt mỗi ngày. Bộ quà giúp cả nhà cùng làm, phần lớn in ra giấy, không cần cài ứng dụng.",
  phienBan: "1",
  mon: [
    { id: "bang-thoi-quen", ten: "Bảng thói quen tuần này", moTa: "Con tự đánh dấu, tự thấy mình làm được. Bảng đánh dấu thói quen theo ngày trên giấy, không chấm điểm.", loai: "in", quyMo: `1 trang A4, ${THOI_QUEN_MAU.length} việc gợi ý và ${DONG_TU_THEM} dòng tự thêm`, bat: true },
    { id: "lich-30-ngay", ten: "Lịch 30 ngày cùng con", moTa: "Không phải nghĩ hôm nay chơi gì với con. Mỗi ngày một việc cả nhà cùng làm: vận động, đọc, sáng tạo, tư duy, STEM, trò chuyện.", loai: "in", quyMo: `${LICH_30_NGAY.length} hoạt động`, bat: true },
    { id: "the-hoat-dong", ten: "Bộ thẻ hoạt động", moTa: "Rút một thẻ là có ngay trò chơi thay cho màn hình. Thẻ in và cắt được, ghi độ tuổi, thời lượng, vật liệu, cách chơi và lưu ý an toàn.", loai: "in", quyMo: `${THE_HOAT_DONG.length} thẻ`, bat: true },
    { id: "thuoc-do", ten: "Thước đo «Hành trình khôn lớn»", moTa: "Mỗi lần đo là một dịp cả nhà cùng xem con lớn thêm bao nhiêu. Thước dán tường ghép từ các tờ A4 để theo dõi chiều cao ở nhà, không thay đo y tế.", loai: "in", quyMo: `${cacToThuoc().length} tờ thước, từ ${DAU_CM} đến ${CUOI_CM} cm`, bat: true },
    { id: "cam-nang-thoi-quen", ten: "Cẩm nang thói quen theo tuổi", moTa: "Con ngủ bao nhiêu là đủ, xem màn hình bao lâu là vừa? Khuyến nghị ngắn về giấc ngủ, vận động và thời gian màn hình theo độ tuổi, mỗi ý ghi nguồn.", loai: "xem", quyMo: `${CAM_NANG.length} nhóm tuổi`, bat: true },
  ],
};

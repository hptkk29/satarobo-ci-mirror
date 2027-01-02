/**
 * Catalog bộ quà «Nhà phát minh nhí». Chỉ bật (`bat: true`) món đã HOÀN CHỈNH và có renderer ở `components/public/goc-gia-dinh/qua/tu-sach`.
 * `quyMo` là chữ cố định (không import nội dung vào catalog, để trang công khai không kéo cả bộ quà); `tu-sach.test.ts` đếm lại từ dữ liệu.
 */
import type { BoQua } from "../hop-dong";

/**
 * Owner 31/12/2026: «Màn Robot nâng cao» ra khỏi luồng Tủ sách — không mời, không cấp mới, không bày trong kho. Mã và trang GIỮ NGUYÊN để gia đình đã nhận
 * mở lại đường dẫn cũ vẫn được. «Robot giấy tự lắp» đứng cuối, là tài liệu STEM bổ sung.
 */
const MON_TU_SACH_CU: ReadonlySet<string> = new Set(["tro-choi-mo-rong"]);
export const boMonTuSachCu = (bo: BoQua): BoQua => (bo.nguon === "tu-sach" ? { ...bo, mon: bo.mon.filter((m) => !MON_TU_SACH_CU.has(m.id)) } : bo);

export const BO_QUA_TU_SACH: BoQua = {
  nguon: "tu-sach",
  ten: "Nhà phát minh nhí",
  moTa: "Đọc xong rồi, cuối tuần cho con làm gì? Bộ quà có sẵn câu đố, thí nghiệm và bài tập để con tự tay làm, phần lớn in ra giấy và dùng đồ dễ kiếm trong nhà.",
  phienBan: "1",
  mon: [
    { id: "30-thu-thach", ten: "30 thử thách tư duy", moTa: "Rèn tư duy mà vui như chơi. Câu đố quy luật, suy luận, đếm hình, không gian cho ba nhóm tuổi 6–7, 8–9, 10–12; đáp án và lời giải ở trang riêng.", loai: "in", quyMo: "30 thử thách", bat: true },
    { id: "21-stem", ten: "21 hoạt động STEM tại nhà", moTa: "Con hỏi «vì sao?», ba mẹ có thí nghiệm để cùng tìm câu trả lời. Thí nghiệm và mẫu thử bằng đồ dễ kiếm; mỗi hoạt động có các bước, câu hỏi gợi mở, giải thích và lưu ý an toàn.", loai: "in", quyMo: "21 hoạt động", bat: true },
    { id: "khong-may-tinh", ten: "Lập trình không cần máy tính", moTa: "Làm quen tư duy lập trình mà không cần màn hình. Bài làm bằng bút chì về trình tự, điều hướng, vòng lặp, gỡ lỗi và thuật toán đơn giản, có đáp án.", loai: "in", quyMo: "10 bài tập", bat: true },
    { id: "robot-giay", ten: "Robot giấy tự lắp", moTa: "Tài liệu STEM bổ sung: mẫu cắt, gấp, dán một Robot khối giấy. In ở 100%, làm theo hướng dẫn. Cần người lớn khi dùng kéo.", loai: "in", quyMo: "STEM bổ sung · 4 trang A4", bat: true },
    { id: "tro-choi-mo-rong", ten: "Màn Robot nâng cao", moTa: "Con đã qua màn đầu? Thử thách tiếp để thấy mình giỏi lên. Các màn khó hơn của trò «Đưa Robot về trạm năng lượng», chơi ngay trên web.", loai: "choi", quyMo: "5 màn nâng cao", bat: true },
  ],
};

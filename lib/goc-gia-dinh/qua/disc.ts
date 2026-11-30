/** Catalog bộ quà «Thế giới riêng của con». Chỉ bật (`bat: true`) món đã HOÀN CHỈNH và có renderer ở `components/public/goc-gia-dinh/qua/disc`. */
import type { BoQua } from "../hop-dong";

/** Món chỉ dựng được khi lượt làm bài KẾT LUẬN được về con (`HoSoRobotView` dựng khi `hocSinh.ok`). */
export const MON_CAN_KET_LUAN_VE_CON = "ho-so-robot";

/** Lời mời ngay sau kết quả chỉ hứa thứ lượt này thật sự nhận được: không kết luận được ⇒ bỏ món hồ sơ. Hết món ⇒ không mời. */
export function boQuaDiscDeMoiSauKetQua(boQua: BoQua | null, coKetLuanVeCon: boolean): BoQua | null {
  if (!boQua || coKetLuanVeCon) return boQua;
  const mon = boQua.mon.filter((m) => m.id !== MON_CAN_KET_LUAN_VE_CON);
  return mon.length > 0 ? { ...boQua, mon } : null;
}

export const BO_QUA_DISC: BoQua = {
  nguon: "disc",
  ten: "Thế giới riêng của con",
  moTa: "Quà dành cho gia đình sau khi khám phá Robot tính cách.",
  phienBan: "1",
  mon: [
    {
      id: "ho-so-robot",
      ten: "Hồ sơ Robot của con",
      moTa: "Hồ sơ riêng từ bài vừa làm, tải về máy thành ảnh PNG hoặc lưu PDF. Chỉ dựng được khi tab làm bài còn mở: đóng tab là chỉ còn bản giới thiệu chung 1 trang theo Robot bạn chọn.",
      loai: "in",
      quyMo: "Hồ sơ riêng 3–4 trang A4 theo kết quả",
      bat: true,
    },
    {
      id: "cam-nang",
      ten: "Nếu con có thể nói với bố mẹ…",
      moTa: "Gợi ý diễn giải cho 6 tình huống thường gặp ở cả 4 xu hướng, kèm việc ba mẹ có thể thử và câu có thể nói.",
      loai: "in",
      quyMo: "6 tình huống × 4 xu hướng, 9 trang A4",
      bat: true,
    },
    {
      id: "the-suu-tam",
      ten: "Thẻ Robot sưu tầm",
      moTa: "Bốn thẻ Robot tải về dạng ảnh PNG. Bản chia sẻ không có tên, tuổi hay điểm của con.",
      loai: "anh",
      quyMo: "4 thẻ",
      bat: true,
    },
    {
      id: "hinh-nen",
      ten: "Hình nền và sticker Robot",
      moTa: "Bốn hình nền điện thoại (mỗi hình một Robot) và 12 sticker Sata Robo cỡ nhỏ, tải từng ảnh.",
      loai: "anh",
      quyMo: "4 hình nền, 12 sticker",
      bat: true,
    },
    {
      id: "14-thu-thach",
      ten: "14 thử thách khám phá thế mạnh",
      moTa: "14 trò cả nhà làm cùng nhau, ghi độ tuổi, thời lượng, vật liệu và lưu ý an toàn. Không phải bài tập bắt buộc.",
      loai: "in",
      quyMo: "14 thử thách, 7 trang A4",
      bat: true,
    },
  ],
};

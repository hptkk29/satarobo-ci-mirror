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

/**
 * Ba món Robot của chương trình quà cũ (Owner 31/12/2026: không đưa vào luồng ba món quà). Khi DISC gia đình V3 bật: không mời, không bày trong kho.
 * Mã, trang và đường tải GIỮ NGUYÊN: gia đình đã nhận mở lại đường dẫn cũ vẫn được, tắt cờ thì về như trước.
 */
const MON_ROBOT_CU: ReadonlySet<string> = new Set(["ho-so-robot", "the-suu-tam", "hinh-nen"]);
export const boMonRobotCu = (bo: BoQua): BoQua => (bo.nguon === "disc" ? { ...bo, mon: bo.mon.filter((m) => !MON_ROBOT_CU.has(m.id)) } : bo);

export const BO_QUA_DISC: BoQua = {
  nguon: "disc",
  ten: "Thế giới riêng của con",
  moTa: "Hiểu con thêm một chút rồi, ba mẹ làm gì tiếp? Bộ quà biến hiểu biết đó thành việc làm mỗi ngày: biết nói gì khi con gặp bài khó, khi con mắc lỗi, khi con muốn tự làm, và có trò để cả nhà chơi cùng.",
  phienBan: "1",
  mon: [
    {
      id: "ho-so-robot",
      ten: "Hồ sơ Robot của con",
      moTa: "Kết quả trên web dễ quên sau vài ngày; hồ sơ giúp ba mẹ đọc lại khi cần. Làm xong bài, ba mẹ xem toàn bộ ngay trên web; muốn giữ lại thì gửi hồ sơ về email ở màn kết quả.",
      loai: "in",
      quyMo: "Hồ sơ riêng theo kết quả, gửi qua email",
      bat: true,
    },
    {
      id: "cam-nang",
      ten: "Nếu con có thể nói với bố mẹ…",
      moTa: "Khi con gặp bài khó, mắc lỗi hay mất tập trung, ba mẹ nên nói gì cho đúng với con? Cẩm nang gợi ý diễn giải cho 6 tình huống thường gặp ở cả 4 xu hướng, kèm việc ba mẹ có thể thử và câu có thể nói.",
      loai: "in",
      quyMo: "6 tình huống × 4 xu hướng, 9 trang A4",
      bat: true,
    },
    {
      id: "the-suu-tam",
      ten: "Thẻ Robot sưu tầm",
      moTa: "Một cớ nhỏ để mở lời: «Hôm nay con giống Robot nào?». Bốn thẻ Robot xem trước trên trang. Thẻ không có tên, tuổi hay điểm của con.",
      loai: "anh",
      quyMo: "4 thẻ",
      bat: true,
    },
    {
      id: "hinh-nen",
      ten: "Hình nền và sticker Robot",
      moTa: "Một cách nhỏ để Robot của con có mặt mỗi ngày. Bốn hình nền điện thoại (mỗi hình một Robot) và 12 sticker Sata Robo cỡ nhỏ, xem trước trên trang.",
      loai: "anh",
      quyMo: "4 hình nền, 12 sticker",
      bat: true,
    },
    {
      id: "14-thu-thach",
      ten: "14 thử thách khám phá thế mạnh",
      moTa: "Làm bài chỉ là bước đầu; chơi cùng nhau mới thấy rõ thế mạnh của con. 14 trò cả nhà làm cùng nhau, ghi độ tuổi, thời lượng, vật liệu và lưu ý an toàn. Không phải bài tập bắt buộc.",
      loai: "in",
      quyMo: "14 thử thách, 7 trang A4",
      bat: true,
    },
  ],
};

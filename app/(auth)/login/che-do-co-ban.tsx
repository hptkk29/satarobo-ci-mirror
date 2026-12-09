// Lời nhắn khi JavaScript của trang KHÔNG khởi động. Server component: chữ nằm sẵn trong HTML, không cần chunk nào của Next.
// Biểu mẫu vẫn gửi được (xem `app/api/dang-nhap/route.ts`) — lời nhắn chỉ nói thật chuyện gì đang xảy ra và chỉ đường hỗ trợ.
import { SATA_ROBO_PHONE } from "@/lib/locations";
import { SCRIPT_CHAN_DOAN } from "./script-chan-doan";

const CAU_THEO_LOAI = {
  cu: "Trình duyệt trên máy này đã cũ nên trang đang chạy ở chế độ cơ bản.",
  mang: "Máy đang mất mạng nên trang chưa tải đủ. Kiểm tra mạng rồi bấm Thử lại.",
  tai: "Trang chưa tải đủ nên đang chạy ở chế độ cơ bản.",
} as const;

function LoiNhan({ loai, cau }: { loai: string; cau: string }) {
  return (
    <div className="dn-co-ban" data-loai={loai} role="status">
      <b>{cau}</b> Bạn vẫn có thể nhập và bấm Đăng nhập bên dưới. Sau khi vào, một số nút có thể không hoạt động.{" "}
      <a href="/login">Thử lại</a> · Cần giúp? <a href={SATA_ROBO_PHONE.zalo}>Nhắn Zalo</a> hoặc gọi{" "}
      <a href={`tel:${SATA_ROBO_PHONE.tho}`}>{SATA_ROBO_PHONE.hien}</a>.
    </div>
  );
}

export function CheDoCoBan() {
  return (
    <>
      <script>{SCRIPT_CHAN_DOAN}</script>
      {Object.entries(CAU_THEO_LOAI).map(([loai, cau]) => (
        <LoiNhan key={loai} loai={loai} cau={cau} />
      ))}
      <noscript>
        <LoiNhan loai="khong-js" cau="Trình duyệt đang tắt JavaScript nên trang chạy ở chế độ cơ bản." />
      </noscript>
    </>
  );
}

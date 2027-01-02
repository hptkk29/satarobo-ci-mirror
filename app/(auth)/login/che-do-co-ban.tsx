// Lời nhắn khi JavaScript của trang KHÔNG khởi động. Server component: chữ nằm sẵn trong HTML, không cần chunk nào của Next.
// Biểu mẫu vẫn gửi được (xem `app/api/dang-nhap/route.ts`) — lời nhắn chỉ nói thật chuyện gì đang xảy ra và chỉ đường hỗ trợ.
import { ThongBaoXT } from "@/components/public/v3/ui/xac-thuc";
import { SATA_ROBO_PHONE } from "@/lib/locations";
import { SCRIPT_CHAN_DOAN } from "./script-chan-doan";
import "./che-do-co-ban-v3.css";

const CAU_THEO_LOAI = {
  cu: "Trình duyệt trên máy này đã cũ nên trang đang chạy ở chế độ cơ bản.",
  mang: "Máy đang mất mạng nên trang chưa tải đủ. Kiểm tra mạng rồi bấm Thử lại.",
  tai: "Trang chưa tải đủ nên đang chạy ở chế độ cơ bản.",
} as const;

function NoiDung({ cau }: { cau: string }) {
  return (
    <>
      <b>{cau}</b> Bạn vẫn có thể nhập và bấm Đăng nhập bên dưới. Sau khi vào, một số nút có thể không hoạt động.{" "}
      <a href="/login">Thử lại</a> · Cần giúp? <a href={SATA_ROBO_PHONE.zalo}>Nhắn Zalo</a> hoặc gọi{" "}
      <a href={`tel:${SATA_ROBO_PHONE.tho}`}>{SATA_ROBO_PHONE.hien}</a>.
    </>
  );
}

/**
 * V2: lớp `dn-co-ban` như cũ. V3: vỏ `dn-co-ban-v3` CHỈ để hiện/ẩn (`che-do-co-ban-v3.css`), bên trong là hộp cảnh báo V3 `ThongBaoXT`
 * (hộp là flex ⇒ chữ phải nằm trong một khối con, không rải thẳng vào hộp).
 */
function LoiNhan({ loai, cau, v3 }: { loai: string; cau: string; v3?: boolean }) {
  if (v3) {
    return (
      <div className="dn-co-ban-v3" data-loai={loai}>
        <ThongBaoXT loai="luu-y" role="status">
          <NoiDung cau={cau} />
        </ThongBaoXT>
      </div>
    );
  }
  return (
    <div className="dn-co-ban" data-loai={loai} role="status">
      <NoiDung cau={cau} />
    </div>
  );
}

export function CheDoCoBan({ v3 = false }: { v3?: boolean } = {}) {
  return (
    <>
      <script>{SCRIPT_CHAN_DOAN}</script>
      {Object.entries(CAU_THEO_LOAI).map(([loai, cau]) => (
        <LoiNhan key={loai} loai={loai} cau={cau} v3={v3} />
      ))}
      <noscript>
        <LoiNhan loai="khong-js" cau="Trình duyệt đang tắt JavaScript nên trang chạy ở chế độ cơ bản." v3={v3} />
      </noscript>
    </>
  );
}

import Link from "next/link";
import { SATA_ROBO_PHONE } from "@/lib/locations";

/** Trang thông báo CHUNG cho liên kết hồ sơ không dùng được. Không nói lý do cụ thể (hết hạn / sai / chưa gửi) — không lộ hồ sơ có tồn tại hay không. */
export function TrangThongBao({
  kieu,
  thuLai,
}: {
  kieu: "KHONG_DUNG_DUOC" | "NHIEU_LAN" | "CHUA_DUNG_DUOC" | "MANG";
  /** Có ⇒ hiện nút «Thử lại» (lỗi tạm thời, liên kết chưa bị dùng/xoá). */ thuLai?: () => void;
}) {
  const tieuDe =
    kieu === "NHIEU_LAN"
      ? "Bạn thử hơi nhiều lần"
      : kieu === "CHUA_DUNG_DUOC" || kieu === "MANG"
        ? "Hồ sơ chưa mở được lúc này"
        : "Liên kết này không dùng được";
  const mota =
    kieu === "NHIEU_LAN"
      ? "Vui lòng đợi vài phút rồi mở lại liên kết trong email."
      : kieu === "MANG"
        ? "Chưa kết nối được tới Sata Robo. Kiểm tra mạng rồi bấm «Thử lại» — liên kết trong email vẫn còn dùng được."
        : kieu === "CHUA_DUNG_DUOC"
          ? "Liên kết đúng nhưng hồ sơ chưa hiển thị được. Vui lòng thử lại sau ít phút; nếu vẫn vậy, hãy liên hệ Sata Robo để được hỗ trợ."
          : "Liên kết có thể đã hết hạn, đã được thay bằng liên kết mới hơn, hoặc chưa đầy đủ.";
  return (
    <main className="wrap sec" style={{ paddingTop: 48, paddingBottom: 64 }}>
      <div className="dj-card dsoon" data-testid="disc-ho-so-thong-bao">
        <h1 style={{ fontSize: "clamp(22px,2.2vw,30px)" }}>{tieuDe}</h1>
        <p className="dj-lead">{mota}</p>
        {thuLai ? (
          <p>
            <button
              type="button"
              className="g2-nut g2-nut--vien"
              onClick={thuLai}
              data-testid="disc-ho-so-thu-lai"
            >
              Thử lại
            </button>
          </p>
        ) : null}
        <p>
          <b>Cách nhận lại hồ sơ:</b> mở lại liên kết trong email (hồ sơ được mở
          từ chính liên kết đó), hoặc, nếu bạn còn trang kết quả lúc làm bài,
          bấm «Gửi hồ sơ cho tôi» để nhận liên kết mới. Hoặc{" "}
          <Link href="/disc" rel="noreferrer">
            làm lại bài khám phá
          </Link>
          , hoặc gọi/Zalo Sata Robo: {SATA_ROBO_PHONE.hien}.
        </p>
      </div>
    </main>
  );
}

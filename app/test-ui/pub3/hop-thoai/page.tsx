import { chanKiem } from "../chan-kiem";
import { PubRoot } from "@/components/public/pub-root";
import { PubThemeToggle } from "@/components/public/pub-theme-toggle";
import { LOP_PUB3 } from "@/components/public/v3/nen/goc";
import { FormHocThu } from "@/components/public/v3/ui/form-hoc-thu";
import { LightboxAnh } from "@/components/public/v3/ui/lightbox-anh";
import { Nut } from "@/components/public/v3/ui/nut";
import { PopupDangKy } from "@/components/public/v3/ui/popup-dang-ky";
import { ThanhHanhDong } from "@/components/public/v3/ui/thanh-hanh-dong";
import "@/app/(public)/pub-design/pub3-token.css";

// /test-ui/pub3/hop-thoai — trang KIỂM (noindex; production ⇒ 404, như /test-ui/pub3): popup học thử / lắp thử / thành công, lightbox, form V3, thanh hành động đáy, nút On photo.
// KHÔNG dữ liệu thật và KHÔNG route thật: các nút chỉ để bấm thử các thành phần dùng ở trang chủ V3.
export const dynamic = "force-dynamic";
export const metadata = { title: "Kiểm hộp thoại PS-v3 — Sata Robo", robots: { index: false, follow: false } };

const ANH = [
  { id: "0adb05dbf41a4b9e492350b8a32cbf8a", alt: "Hai học viên vui mừng nhận chứng nhận", chuThich: "Hai học viên vui mừng nhận chứng nhận" },
  { id: "8688393802f9254473968dfd4a65ba7f", alt: "Học viên nhận chứng nhận cùng ban tổ chức", chuThich: "Học viên nhận chứng nhận cùng ban tổ chức" },
  { id: "3baf3bfe1445c597a9ac1cf30f4ef9b3", alt: "Lễ trao giải Cuộc thi Sáng tạo Robotics TP Đà Nẵng 2026", chuThich: "Lễ trao giải Cuộc thi Sáng tạo Robotics TP Đà Nẵng 2026" },
];

export default async function Trang() {
  await chanKiem();
  return (
    <PubRoot>
      <div style={{ display: "flex", justifyContent: "flex-end", padding: 8 }}>
        <PubThemeToggle />
      </div>
      <div className={LOP_PUB3} data-pub3-khoi="hop-thoai">
        <div className="pub-sec">
          <div className="pub-sec-trong" style={{ display: "flex", flexDirection: "column", gap: 32, alignItems: "flex-start" }}>
            <h1 className="pub-t-d2">Kiểm hộp thoại</h1>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
              <Nut href="/lien-he?free-trial=true">Đăng ký học thử (mở popup)</Nut>
              <Nut kieu="toi" href="/lien-he?free-trial=true">
                Nút Dark
              </Nut>
              <a href="/lien-he?free-trial=true" className="pub-nut pub-nut--phu" data-pub3-lap-thu="Khủng long" data-pub3-bo="Alpha Set">
                <span>Lắp thử Khủng long (bộ Alpha)</span>
              </a>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
              {ANH.map((a, i) => (
                <button key={a.id} type="button" className="pub-nut pub-nut--phu" data-pub3-phong-to={i}>
                  <span>Xem ảnh {i + 1}</span>
                </button>
              ))}
            </div>
            <div style={{ position: "relative", width: 360, padding: 24, background: "linear-gradient(to right, #ffffff, #e5e2e6)" }} aria-label="Nền sáng giả ảnh">
              <Nut kieu="anh">On photo trên nền sáng</Nut>
            </div>
            <div style={{ width: "100%", maxWidth: 720 }}>
              <FormHocThu bien="home" formId="kiem" hai coThem />
            </div>
          </div>
        </div>
        <ThanhHanhDong nhan="Học phí 48 buổi" so="Liên hệ trung tâm" hanhDong={{ nhan: "Đăng ký học thử", href: "/lien-he?free-trial=true" }} />
      </div>
      <PopupDangKy
        hocThu={{ tieuDe: "ĐĂNG KÝ HỌC THỬ", moTa: "Buổi học thử miễn phí: 45 phút kiểm tra đầu vào và 90 phút học 1 kèm 1." }}
        lapThu={{ tieuDe: "ĐĂNG KÝ LẮP THỬ", moTaMau: "Con được lắp thử mô hình {moHinh} (bộ {bo}) cùng giáo viên." }}
        thanhCong={{ tieuDe: "ĐÃ NHẬN ĐĂNG KÝ", moTa: "Tư vấn viên sẽ gọi ba mẹ trong khoảng 30 phút để hẹn lịch.", nhanDong: "Đóng" }}
        nhanGui="Gửi đăng ký"
      />
      <LightboxAnh nhan="Ảnh kiểm" anh={ANH} />
    </PubRoot>
  );
}

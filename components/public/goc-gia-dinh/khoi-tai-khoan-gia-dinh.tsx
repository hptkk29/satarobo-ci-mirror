"use client";
/**
 * LỜI MỜI «TÀI KHOẢN GIA ĐÌNH» (Owner 02/12, mục 6): đặt DƯỚI kết quả / khối quà của DISC · Sức khỏe · Tủ sách. NHẸ, KHÔNG BẮT BUỘC.
 *
 *  - Thông điệp chính trung tính (Coordinator chốt 02/12): «Tài khoản gia đình Sata Robo giúp ba mẹ giữ quà và hồ sơ của gia đình ở một nơi.»
 *    KHÔNG nói «chỉ dành cho phụ huynh có con đang học». Lợi ích nêu ra là lợi ích THẬT đã đo: Cổng phụ huynh có hộp «Quà tặng» mở được cho phụ huynh
 *    CÓ hoặc CHƯA có bé; riêng lịch học/điểm danh/nhận xét/tiến độ là của phụ huynh có con học (nói đúng như vậy, ở dòng phụ);
 *  - ĐÍCH THẬT theo môi trường do `urlCongPhuHuynh` quyết (HF5 W5 — một nguồn với nút «Khám phá bộ quà tặng» và email): PROD ⇒ URL tuyệt đối tới host cổng
 *    `hocvien.satarobo.vn` (`/qua-tang` chưa đăng nhập tự qua `/login?callbackUrl=/qua-tang`); TEST (một host, cổng ở `/portal/*`) ⇒ `/login?callbackUrl=%2Fportal%2Fqua-tang`
 *    và `/kich-hoat`; dev/preview/host lạ ⇒ ẩn hai liên kết (KHÔNG dựng link giả), chỉ còn lời giải thích;
 *  - KHÔNG hứa «kích hoạt xong tự về quà» (chưa đo), ghi rõ chưa có tài khoản vẫn nhận quà qua Góc gia đình + email; phụ huynh TỰ tạo tài khoản ở `/goc-gia-dinh/tao-tai-khoan` (Owner 27/12: bỏ câu «do trung tâm tạo»);
 *  - Trang biết trạng thái tài khoản (khách hoặc phụ huynh đang đăng nhập) ⇒ KHÔNG vẽ: `TaoTaiKhoanCta` là lời mời duy nhất của màn (Owner 27/12/2026);
 *  - Không form/ô nhập/đọc phiên/gọi mạng. Chỉ đọc `window.location.hostname` (useSyncExternalStore: máy chủ + lượt hydrate đầu cho kết quả rỗng ⇒ không lệch hydrate).
 */
import { Check, Users } from "lucide-react";
import { useTaiKhoanTrang } from "./tai-khoan-context";
import { useUrlCongPhuHuynh } from "./nut-kham-pha-qua";
import { LOP_GGD2 } from "./v2/phong";
import "@/app/(public)/pub-design/ggd-khoi-qua.css";

const ICH = [
  "Mở nhanh các bộ quà của Góc gia đình ngay trong Cổng phụ huynh.",
  "Nếu con đang học tại Sata Robo: xem thêm lịch học, điểm danh, nhận xét của giáo viên và tiến độ của con.",
] as const;

export function KhoiTaiKhoanGiaDinh() {
  const urlQua = useUrlCongPhuHuynh("/qua-tang");
  const urlKichHoat = useUrlCongPhuHuynh("/kich-hoat");
  if (useTaiKhoanTrang()) return null;
  return (
    <section className={`ggd-tk ${LOP_GGD2}`} aria-labelledby="ggd-tk-t" data-testid="khoi-tai-khoan-gia-dinh">
      <div className="ggd-tk-dau">
        <span className="ggd-tk-dau-hinh" aria-hidden="true">
          <Users size={22} strokeWidth={1.8} />
        </span>
        <h2 id="ggd-tk-t" className="g2-h2">
          Tài khoản gia đình Sata Robo
        </h2>
      </div>
      <p className="g2-body">Tài khoản gia đình Sata Robo giúp ba mẹ giữ quà và hồ sơ của gia đình ở một nơi.</p>
      <ul className="ggd-tk-ich">
        {ICH.map((t) => (
          <li key={t} className="g2-body">
            <Check size={18} strokeWidth={2.4} aria-hidden="true" />
            <span>{t}</span>
          </li>
        ))}
      </ul>
      {urlQua && urlKichHoat ? (
        <div className="ggd-tk-hanh">
          <a className="g2-nut g2-nut--vien" href={urlQua} data-testid="tk-mo-qua">
            Mở quà trong tài khoản
          </a>
          <a className="g2-lk" href={urlKichHoat} data-testid="tk-kich-hoat">
            Kích hoạt tài khoản
          </a>
        </div>
      ) : null}
      <p className="g2-small ggd-tk-ghi">Ba mẹ chưa có tài khoản vẫn nhận quà và hồ sơ qua Góc gia đình và email; muốn có thì ba mẹ tự tạo bằng số điện thoại và email, không bắt buộc.</p>
    </section>
  );
}

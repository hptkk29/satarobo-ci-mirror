/**
 * «Niềm vui chưa dừng lại ở đây!» — khu giới thiệu SAU khi nhận quà (Owner 01/12): thay hướng «Khám phá tài khoản gia đình».
 * Chỉ nêu bộ quà THẬT đang bật ở tính năng khác (đã qua cấu hình quản trị + cờ tính năng): không bộ nào ⇒ không vẽ gì, không hứa quà chưa có.
 * [ĐẢO HF5 §3 — Owner 19/12/2026, phản hồi khách «bấm vào đây thì hầu hết đều ra lại CRM của mình»]:
 *  - mỗi thẻ bộ quà là LIÊN KẾT tới trang công cụ của bộ đó (`/disc` · `/suc-khoe` · `/tu-sach`), cùng host ⇒ cookie giới thiệu `sr_aff` vẫn đi theo;
 *  - nút đổi thành «Xem các bộ quà khác» → `/goc-gia-dinh` của Public Site; KHÔNG còn đẩy khách chưa có tài khoản sang đăng nhập Cổng phụ huynh.
 * Không chặn quà đã nhận. Máy chủ thuần: ảnh tĩnh, không hook (nhúng được cả trong cây client).
 */
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BiaChu } from "./v2/mon-qua";
import type { AnhNho } from "./mon-bat-dau";
import type { NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { LOP_GGD2 } from "./v2/phong";
import { DUONG_DAN_TINH_NANG } from "./nhan-bo-qua";
import "@/app/(public)/pub-design/ggd-khoi-qua.css";

export type BoKhac = { nguon: NguonQua; ten: string; soMon: number; anh: AnhNho | null };

/** `nhan` đi theo tên tính năng của bộ quà: dùng để đọc cho người dùng đọc màn hình, không lặp lại tên bộ. */
const NHAN_TINH_NANG: Record<NguonQua, string> = { disc: "Robot tính cách", "suc-khoe": "Sức khỏe cả nhà", "tu-sach": "Tủ sách gia đình" };

export const CHU_NUT_XEM_BO_QUA = "Xem các bộ quà khác";
/** Trang Góc gia đình của Public Site — liệt kê các bộ quà máy này mở được, không đòi tài khoản. */
export const DICH_XEM_BO_QUA = "/goc-gia-dinh";

/** Nút «Xem các bộ quà khác» — liên kết nội bộ cùng host (thay CTA vào Cổng PH, ĐẢO 19/12/2026). */
export function NutXemBoQuaKhac({ className = "g2-nut g2-nut--cta g2-nut--lon" }: { className?: string }) {
  return (
    <Link className={className} href={DICH_XEM_BO_QUA} prefetch={false} data-testid="nut-xem-bo-qua">
      {CHU_NUT_XEM_BO_QUA} <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
    </Link>
  );
}

export function NiemVuiTiepTheo({ dsKhac }: { dsKhac: readonly BoKhac[] }) {
  if (dsKhac.length === 0) return null;
  return (
    <div className="ggd-nv-vo">
    <section className={`ggd-nv ${LOP_GGD2}`} aria-labelledby="ggd-nv-t" data-testid="niem-vui-tiep-theo">
      <div className="ggd-nv-hinh" aria-hidden="true">
        <img className="ggd-nv-qua" src="/portal/sticker/qua.webp" alt="" width={120} height={120} loading="lazy" />
        <img className="ggd-nv-robot" src="/portal/sticker/sieu-nhan.webp" alt="" width={140} height={140} loading="lazy" />
        <img className="ggd-nv-sao" src="/portal/sticker/an-mung.webp" alt="" width={72} height={72} loading="lazy" />
      </div>
      <div className="ggd-nv-chu">
        <h2 id="ggd-nv-t" className="g2-h1">
          Niềm vui chưa dừng lại ở đây!
        </h2>
        <p className="g2-body">Rất nhiều món quà khác đang đợi gia đình mình tại Sata Robo.</p>
        <ul className="ggd-nv-ds">
          {dsKhac.map((b) => (
            <li key={b.nguon}>
              <Link className="ggd-nv-the" href={DUONG_DAN_TINH_NANG[b.nguon]} prefetch={false} data-testid={`the-bo-qua-${b.nguon}`}>
              <span className="ggd-nv-bia">
                {b.anh ? (
                  // Ảnh xem trước tĩnh nhỏ có chủ đích ⇒ phục vụ nguyên, không qua bộ tối ưu ảnh. Là ảnh THẬT của một món: có lời mô tả.
                  <img src={b.anh.src} alt={`Ảnh xem trước: ${b.ten}`} width={b.anh.rong} height={b.anh.cao} loading="lazy" />
                ) : (
                  // Bìa chữ lặp lại đúng tên bộ ngay cạnh ⇒ ẩn khỏi trình đọc màn hình.
                  <span aria-hidden="true">
                    <BiaChu bo={b.nguon} dau="Sata Robo" ten={b.ten} />
                  </span>
                )}
              </span>
              <span className="ggd-nv-ten">
                <b className="g2-title">{b.ten}</b>
                <span className="g2-caption">
                  {NHAN_TINH_NANG[b.nguon]} · {b.soMon} món
                </span>
              </span>
              </Link>
            </li>
          ))}
        </ul>
        <NutXemBoQuaKhac />
      </div>
    </section>
    </div>
  );
}

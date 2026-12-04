/**
 * «Mở quà đã nhận» (Figma 227:225764) — liệt kê các bộ quà MÁY NÀY đang mở được, đọc từ thẻ `sr_qua` ở máy chủ.
 * Bản vẽ còn cột «Trên máy khác» (nhập số Zalo) và «Nhận ngày …»: KHÔNG dựng — chưa có máy chủ gửi lại quà, và thẻ chỉ giữ HẠN, không giữ ngày nhận.
 * Không có bộ nào ⇒ MỘT trạng thái duy nhất: máy chưa nhận và thẻ đã hết hạn không phân biệt được (`docTheQua` đều trả rỗng).
 */
import Link from "next/link";
import { DUONG_DAN_QUA, type NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { DuongDanTrang } from "./duong-dan-trang";
import type { AnhNho } from "./mon-bat-dau";
import { cauHanMay, DUONG_DAN_TINH_NANG, NHAN_BO_QUA } from "./nhan-bo-qua";
import { LOP_GGD2 } from "./v2/phong";
import { BiaChu } from "./v2/mon-qua";
import { TheTrangThai } from "./v2/the-trang-thai";
import "@/app/(public)/pub-design/goc-gia-dinh-mo-qua.css";

export type BoDaNhan = {
  nguon: NguonQua;
  ten: string;
  soMon: number;
  /** Số ngày thẻ của bộ này trên máy này còn lại. */
  hanMayNgay: number;
  /** Ảnh xem trước tĩnh của một món trong bộ; `null` ⇒ bìa chữ. */
  anh: AnhNho | null;
};

const TEN_TINH_NANG: Record<NguonQua, string> = { disc: "Khám phá Robot tính cách", "suc-khoe": "Sức khỏe cả nhà", "tu-sach": "Tủ sách gia đình" };

export function TrangQuaDaNhan({ dsBo, dsTinhNang }: {
  dsBo: readonly BoDaNhan[];
  /** Tính năng đang bật — lối đi tiếp khi máy chưa có quà. */
  dsTinhNang: readonly NguonQua[];
}) {
  return (
    <div className={`ggd-qua ggd-mo ggd-danh-sach ${LOP_GGD2}`}>
      <DuongDanTrang muc={[{ nhan: "Góc gia đình", href: "/goc-gia-dinh" }, { nhan: "Mở quà đã nhận" }]} />
      <section className="wrap ggd-ds-than">
        {dsBo.length === 0 ? (
          <TheTrangThai
            kieu="tam-dong"
            tieuDe="Máy này chưa có quà để mở"
            hanhDong={
              <>
                {dsTinhNang.map((n) => (
                  <Link key={n} className="g2-nut g2-nut--vien" href={DUONG_DAN_TINH_NANG[n]} prefetch={false}>
                    {TEN_TINH_NANG[n]}
                  </Link>
                ))}
                <Link className="g2-nut g2-nut--muc" href="/">
                  Về trang chủ
                </Link>
              </>
            }
          >
            <p>Trên máy khác, ba mẹ nhận lại quà ở cuối mỗi mục (miễn phí).</p>
          </TheTrangThai>
        ) : (
          <>
            <h1 className="g2-d2">Mở quà đã nhận</h1>
            <p className="g2-body ggd-ds-phu">Mở lại không cần để lại thông tin mới.</p>
            <h2 className="g2-eyebrow ggd-ds-nhan">Trên máy này</h2>
            <ul className="ggd-ds-bo">
              {dsBo.map((b) => (
                <li key={b.nguon}>
                  <span className="ggd-ds-bia" aria-hidden="true">
                    {b.anh ? (
                      // Tệp tĩnh nhỏ có chủ đích (ảnh xem trước) ⇒ phục vụ nguyên, không qua bộ tối ưu ảnh.
                      <img src={b.anh.src} alt="" width={b.anh.rong} height={b.anh.cao} loading="lazy" />
                    ) : (
                      <BiaChu bo={b.nguon} dau="Sata Robo" ten={NHAN_BO_QUA[b.nguon]} />
                    )}
                  </span>
                  <span className="ggd-ds-chu">
                    <b className="g2-title">{b.ten}</b>
                    <span className="g2-caption">
                      Bộ quà {NHAN_BO_QUA[b.nguon]} · {b.soMon} món
                    </span>
                    <span className="g2-caption">{cauHanMay(b.hanMayNgay)}</span>
                  </span>
                  <Link className="g2-nut g2-nut--muc" href={DUONG_DAN_QUA(b.nguon)} prefetch={false} aria-label={`Mở: ${b.ten}`}>
                    Mở
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}

/**
 * Màn MỞ QUÀ riêng, đứng TRƯỚC bộ quà (Figma 227:223846): hộp quà + Robot → tiêu đề giữa → hình nhỏ của từng món → hai nút.
 * Chỉ hiện ngay sau khi gửi phiếu (`DUONG_DAN_MAN_MO_QUA`); mở lại quà từ menu / hub / link vào thẳng bộ quà. Hai nút là liên kết thường:
 * bấm là sang ngay, không chờ, không tự chuyển. Bản vẽ còn câu «đã gửi qua Zalo» và «việc đầu tiên mất 15 phút»: KHÔNG dựng.
 * Hình nhỏ là ảnh xem trước tĩnh (hoặc bìa chữ), không dựng nội dung quà.
 */
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { DUONG_DAN_MON_QUA, DUONG_DAN_QUA, type BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import { GhiDauDaNhan } from "./ghi-dau-da-nhan";
import { anhNhoCuaMon, xepMonBatDauTruoc } from "./mon-bat-dau";
import { cauLoiMoLai } from "./nhan-bo-qua";
import { DauQuaDisc, GhiChuHoSo, RobotChung } from "./trang-mo-qua-may";
import { LOP_GGD2 } from "./v2/phong";
import { NiemVuiTiepTheo, type BoKhac } from "./niem-vui-tiep-theo";
import { BiaChu } from "./v2/mon-qua";
import { KhoiGuiTaiLieu } from "./khoi-gui-tai-lieu";
import "@/app/(public)/pub-design/goc-gia-dinh-mo-qua.css";

/** `boQua` đã áp cấu hình quản trị và còn ít nhất một món (nơi gọi bảo đảm). */
export function ManMoQua({ boQua, dsKhac = [] }: { boQua: BoQua; /** Bộ quà THẬT đang bật ở tính năng khác (khu «Niềm vui chưa dừng lại»). */ dsKhac?: readonly BoKhac[] }) {
  const nguon = boQua.nguon;
  const dsMon = xepMonBatDauTruoc(boQua);
  const dau = dsMon[0]!;
  // Giữ thứ tự danh mục ở hàng hình nhỏ; món bắt đầu chỉ quyết nút chính.
  return (
    <section className={`ggd-qua ggd-mo ggd-man ${LOP_GGD2}`}>
      <GhiDauDaNhan nguon={nguon} />
      <header className="ggd-mo-dau">
        <div className="ggd-man-san">
          {nguon === "disc" ? (
            <DauQuaDisc />
          ) : (
            <div className="ggd-mo-robot">
              <RobotChung />
            </div>
          )}
          {/* Hộp quà vẽ bằng CSS (trang trí). */}
          <div className="ggd-man-hop" aria-hidden="true">
            <span className="ggd-man-nap" />
            <span className="ggd-man-than">
              <span>Sata Robo · {boQua.ten}</span>
            </span>
          </div>
        </div>
        <h1 className="g2-d2">Món quà của con đã sẵn sàng!</h1>
        <p className="g2-lead ggd-mo-phu">
          Bộ «{boQua.ten}», {dsMon.length} món. Mở dùng được ngay.
        </p>
      </header>

      <ul className="ggd-man-ds" aria-label="Các món trong bộ quà">
        {boQua.mon.map((m) => {
          const anh = anhNhoCuaMon(nguon, m.id);
          return (
            <li key={m.id}>
              <span className="ggd-man-bia" aria-hidden="true">
                {anh ? (
                  // Tệp tĩnh nhỏ có chủ đích (ảnh xem trước) ⇒ phục vụ nguyên, không qua bộ tối ưu ảnh.
                  <img src={anh.src} alt="" width={anh.rong} height={anh.cao} />
                ) : (
                  <BiaChu bo={nguon} dau="Sata Robo" ten={m.ten} />
                )}
              </span>
              <span className="g2-small-sb">{m.ten}</span>
            </li>
          );
        })}
      </ul>

      <div className="ggd-man-nut">
        <Link className="g2-nut g2-nut--cta g2-nut--lon" href={DUONG_DAN_MON_QUA(nguon, dau.id)} prefetch={false}>
          Mở «{dau.ten}» <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
        </Link>
        <Link className="g2-nut g2-nut--vien g2-nut--lon" href={DUONG_DAN_QUA(nguon)} prefetch={false}>
          Xem cả bộ quà
        </Link>
      </div>

      {/* Hồ sơ Robot chỉ còn trong tab: lời dặn phải đứng ngay cạnh nút mở. */}
      {nguon === "disc" && dau.id === "ho-so-robot" ? (
        <div className="ggd-man-dan">
          <GhiChuHoSo />
        </div>
      ) : null}
      {/* HF5 §2 (Owner, Coordinator duyệt): màn ngay sau khi gửi phiếu cũng có lối nhận tài liệu Sức khỏe qua email, ngay dưới hai nút mở quà.
          Khối dùng chung (máy chủ quyết gửi, chưa gửi được thì nói thật); không hỏi lại SĐT; cảnh báo / mốc ẩn lời mời ⇒ khối tự không vẽ. */}
      {nguon === "suc-khoe" ? (
        <div className="ggd-man-email" data-testid="man-qua-email-tai-lieu">
          <KhoiGuiTaiLieu loai="suc-khoe" daCoQuyenLoi />
        </div>
      ) : null}
      <NiemVuiTiepTheo dsKhac={dsKhac} />
      <p className="g2-small ggd-man-chan">{cauLoiMoLai(nguon)}</p>
    </section>
  );
}

"use client";
/**
 * P0-04 (Owner 02/12) — «Nhận bộ tài liệu» của Tủ sách, KHÔNG hỏi lại SĐT người đã để lại. Đọc trạng thái từ lõi dùng chung của W2
 * (`useNguoiDung`, nguồn sự thật là cookie ký ở máy chủ), không tự đoán ở trình duyệt:
 *
 *  - máy chủ thấy đã nhận bộ Tủ sách (`boQuaDaNhan`) ⇒ «Đã ghi nhận» + mở bộ tài liệu + ô email nhận tài liệu (API gửi tài liệu hiện có);
 *  - có phiên SĐT (`daCoSdt`) ⇒ MỘT nút «Nhận bộ tài liệu» + câu xử lý dữ liệu `VAN_BAN_NHAN_THEO_PHIEN.xuLy`, bấm ⇒ `nhanQuyenLoiTheoPhien("tu-sach")`
 *    (chỉ mang LOẠI quyền lợi; không SĐT, không tên sách / lớp); `CHUA_CO_PHIEN` ⇒ lùi về phiếu SĐT hiện có;
 *  - phụ huynh ĐANG đăng nhập ⇒ `KhoiNhanQua` (một nút nhận vào tài khoản);
 *  - còn lại là khách (kể cả đang tải / lỗi mạng) ⇒ nút Google chung (30/12/2026: KHÔNG ép số điện thoại trên đường của khách); máy còn mốc «ẩn lời mời»
 *    thì không vẽ. `KhoiGuiTaiLieu` vẫn là ô email TỰ NGUYỆN cho máy đã nhận quà.
 */
import { useState } from "react";
import { ArrowRight, Check, TriangleAlert } from "lucide-react";
import { KhoiNhanQua } from "@/components/public/goc-gia-dinh/khoi-nhan-qua";
import { useTaiKhoanTrang } from "@/components/public/goc-gia-dinh/tai-khoan-context";
import { KhoiGuiTaiLieu, guiTaiLieuQuaEmail } from "@/components/public/goc-gia-dinh/khoi-gui-tai-lieu";
import { KhoiGuiEmail } from "@/components/public/goc-gia-dinh/khoi-gui-email";
import { DUONG_DAN_MAN_MO_QUA } from "@/components/public/goc-gia-dinh/nhan-bo-qua";
import { LOP_GGD2 } from "@/components/public/goc-gia-dinh/v2/phong";
import { useMocAnLoiMoi } from "@/components/public/suc-khoe/an-loi-moi";
import { nhanNhanTaiLieu } from "./bo-tai-lieu";
import { MoiVaoTuSach } from "./moi-vao-tu-sach";
import { ghiDaNhan } from "@/lib/goc-gia-dinh/dau-da-nhan";
import { nhanQuyenLoiTheoPhien, useNguoiDung } from "@/lib/goc-gia-dinh/dung-nguoi-dung";
import { VAN_BAN_NHAN_THEO_PHIEN } from "@/lib/goc-gia-dinh/phien-nguoi-dung-hop-dong";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import "@/app/(public)/pub-design/goc-gia-dinh-phieu.css";
import "@/app/(public)/pub-design/ggd2-phieu.css";
import { TaoTaiKhoanCta } from "@/components/public/goc-gia-dinh/tao-tai-khoan-cta";

const NGUON = "tu-sach" as const;

export function KhoiNhanTaiLieuTuSach({
  boQua,
  nguCanh,
  lop,
  gonTieuDe = false,
  sach = null,
}: {
  boQua: BoQua;
  nguCanh: string;
  /** Chỉ để HIỂN THỊ nhãn nút (`nhanNhanTaiLieu`); không đi vào yêu cầu nào lên máy chủ. */
  lop?: number;
  /** Khối đứng trong khung quyền lợi chung (đã có tiêu đề cùng nhãn) ⇒ bỏ tiêu đề lặp ở nhánh nhận theo phiên. */
  gonTieuDe?: boolean;
  /** Mã cuốn đang xem, để Cổng mở đúng cuốn sau khi đăng nhập. */
  sach?: string | null;
}) {
  const { nguoiDung } = useNguoiDung();
  /** Mốc «ẩn lời mời» (cảnh báo Sức khỏe): KHÔNG mời nhận theo phiên, không nút Google. «Đã ghi nhận» vẫn hiện. `null` = chưa biết. */
  const mocAn = useMocAnLoiMoi();
  const anLoiMoi = mocAn === true;
  /** Phụ huynh ĐANG đăng nhập ⇒ `KhoiNhanQua` nhận thẳng vào tài khoản, thắng phiên SĐT của máy (Owner 27/12: quà thuộc về tài khoản). */
  const dangDangNhap = useTaiKhoanTrang()?.kieu === "phu-huynh";
  const [dangGui, setDangGui] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  /** Máy chủ trả «chưa có phiên» lúc bấm ⇒ về nút Google như khách thường. */
  const [veLaiPhieu, setVeLaiPhieu] = useState(false);

  if (nguoiDung.boQuaDaNhan.includes(NGUON)) {
    return (
      <section className={`wrap ggd-p ${LOP_GGD2}`} data-testid="tsv-da-nhan">
        <div className="g2-pn g2-pn-xong" role="status">
          <span className="g2-pn-ok" aria-hidden="true">
            <Check size={26} strokeWidth={2.4} />
          </span>
          <p className="g2-h1">Bộ tài liệu «{boQua.ten}» đã được ghi nhận cho gia đình.</p>
          <p className="g2-body">Ba mẹ mở lại bất cứ lúc nào, không cần nhập số điện thoại lần nữa.</p>
          <a className="g2-nut g2-nut--cta g2-nut--lon g2-nut--rong" href={DUONG_DAN_MAN_MO_QUA(NGUON)}>
            Mở bộ tài liệu <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
          </a>
        </div>
        <KhoiGuiEmail
          tieuDe="Nhận tài liệu qua email"
          moTa="Nhận liên kết mở bộ tài liệu trong hộp thư để dùng lại bất cứ lúc nào, trên mọi thiết bị."
          ghiChu="Email chỉ dùng để gửi tài liệu này. Ba mẹ không bị đăng ký nhận tin."
          onGui={(email) => guiTaiLieuQuaEmail(NGUON, email, true)}
        />
        <TaoTaiKhoanCta nguon={NGUON} coQua />
      </section>
    );
  }

  if (!dangDangNhap && nguoiDung.daCoSdt && !veLaiPhieu && !anLoiMoi) {
    const nhan = async () => {
      if (dangGui) return;
      setDangGui(true);
      setLoi(null);
      const r = await nhanQuyenLoiTheoPhien(NGUON);
      if (r.ok) {
        ghiDaNhan(NGUON);
        // Như phiếu hiện có: tải trang đầy đủ sang trang mở quà để thẻ quà có hiệu lực. Đường dẫn do máy chủ trả.
        window.location.assign(r.duongDanQua);
        return;
      }
      setDangGui(false);
      if (r.ma === "CHUA_CO_PHIEN") setVeLaiPhieu(true);
      else setLoi(r.thongBao);
    };
    return (
      <section className={`wrap ggd-p ${LOP_GGD2}`} data-testid="tsv-nhan-theo-phien">
        <div className="g2-pn g2-pn-xong">
          {gonTieuDe ? null : <p className="g2-h1">{nhanNhanTaiLieu(boQua, lop)}</p>}
          <p className="g2-body">
            Ba mẹ đã để lại số điện thoại{nguoiDung.soCuoi4 ? ` (đuôi ${nguoiDung.soCuoi4})` : ""} trước đó, nên không cần nhập lại.
          </p>
          {loi ? (
            <div className="g2-bao g2-bao--loi" role="alert">
              <TriangleAlert size={20} strokeWidth={1.8} aria-hidden="true" />
              <div>
                <b>Chưa ghi nhận được</b>
                <span>{loi}</span>
              </div>
            </div>
          ) : null}
          <button type="button" className="g2-nut g2-nut--cta g2-nut--lon g2-nut--rong" onClick={nhan} disabled={dangGui}>
            {dangGui ? "Đang ghi nhận…" : nhanNhanTaiLieu(boQua, lop)} <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
          </button>
          <p className="g2-goi-y">{VAN_BAN_NHAN_THEO_PHIEN.xuLy}</p>
        </div>
        <TaoTaiKhoanCta nguon={NGUON} coQua />
      </section>
    );
  }

  return (
    <>
      {dangDangNhap ? (
        <KhoiNhanQua boQua={boQua} nguCanh={nguCanh} />
      ) : mocAn === false ? (
        <section className={`wrap ggd-p ${LOP_GGD2}`} data-testid="tsv-nhan-google" data-ngu-canh={nguCanh}>
          {gonTieuDe ? null : <p className="g2-h1">{nhanNhanTaiLieu(boQua, lop)}</p>}
          <MoiVaoTuSach sach={sach} coQua nut="Nhận bộ tài liệu với Google" />
        </section>
      ) : null}
      <KhoiGuiTaiLieu loai={NGUON} />
    </>
  );
}

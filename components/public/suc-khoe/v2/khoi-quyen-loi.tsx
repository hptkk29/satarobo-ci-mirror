"use client";
/**
 * KHỐI QUYỀN LỢI sau kết quả Sức khỏe (P0-04, HF4-D2). Tóm tắt kết quả và cảnh báo LUÔN hiện trước; khối này chỉ đứng SAU, và chỉ được dựng ở nơi đã qua cổng
 * `!khongMoi` (cổng lời mời đang đóng ⇒ không dựng gì, kể cả «Khám phá bộ quà tặng» và lời mời tài khoản).
 *
 *  - Chưa có phiên SĐT (hoặc đang tải / lỗi mạng) ⇒ phiếu nhận quà hiện có (`KhoiNhanQua`: họ tên + SĐT + 1 ô đồng ý), mô hình đồng ý KHÔNG đổi;
 *  - Đã có phiên SĐT ⇒ KHÔNG hỏi lại SĐT: một nút «Nhận bộ quà» (gọi API theo phiên của lõi dùng chung), kèm đúng dòng chữ xử lý dữ liệu của lõi;
 *  - Đã nhận bộ quà này ⇒ chỉ báo «đã ghi nhận» + «Mở bộ quà»;
 *  - Email nhận tài liệu: `KhoiGuiTaiLieu` (không bắt nhập lại SĐT khi đã có quyền lợi);
 *  - sau đó: «Khám phá bộ quà tặng» và lời mời tài khoản gia đình (khối dùng chung của Góc gia đình, không tự viết lại).
 *  Phiếu nhận quà và API theo phiên: không đưa kết quả, số đo hay tuổi — chỉ mang LOẠI bộ quà.
 *  RIÊNG nút «Gửi cho tôi» (email): từ FA2 W2 kèm ĐẦU VÀO của lượt (`ketQua`: công cụ · tháng tuổi · giới · đáp án) để PH ĐÃ ĐĂNG NHẬP có email đã xác minh nhận thư kết quả thật; máy chủ bỏ qua nếu không đủ điều kiện.
 */
import { useState } from "react";
import Link from "next/link";
import { Gift } from "lucide-react";
import { KhoiNhanQua } from "@/components/public/goc-gia-dinh/khoi-nhan-qua";
import { useTaiKhoanTrang } from "@/components/public/goc-gia-dinh/tai-khoan-context";
import { KhoiGuiTaiLieu, type DauVaoLuotGuiTaiLieu } from "@/components/public/goc-gia-dinh/khoi-gui-tai-lieu";
import { usePhNhanDuocKetQuaQuaEmail } from "@/components/public/goc-gia-dinh/ph-nhan-ket-qua-tin-hieu";
import { KhoiQuyenLoiChung } from "@/components/public/goc-gia-dinh/khoi-quyen-loi-chung";
import { TaoTaiKhoanCta } from "@/components/public/goc-gia-dinh/tao-tai-khoan-cta";
import { KhoiTaiKhoanGiaDinh } from "@/components/public/goc-gia-dinh/khoi-tai-khoan-gia-dinh";
import { LOP_GGD2 } from "@/components/public/goc-gia-dinh/v2/phong";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import { nhanQuyenLoiTheoPhien, useNguoiDung } from "@/lib/goc-gia-dinh/dung-nguoi-dung";
import { VAN_BAN_NHAN_THEO_PHIEN } from "@/lib/goc-gia-dinh/phien-nguoi-dung-hop-dong";

type Buoc = { loai: "cho" } | { loai: "dang-gui" } | { loai: "xong"; duongDan: string } | { loai: "loi"; thongBao: string; thuLai: boolean };

function KhoiNhanTheoPhien({ boQua, onQuayVePhieu, onXong }: { boQua: BoQua; onQuayVePhieu: () => void; onXong: (duongDan: string) => void }) {
  const [buoc, setBuoc] = useState<Buoc>({ loai: "cho" });
  async function nhan() {
    if (buoc.loai === "dang-gui") return;
    setBuoc({ loai: "dang-gui" });
    const kq = await nhanQuyenLoiTheoPhien("suc-khoe");
    if (kq.ok) {
      setBuoc({ loai: "xong", duongDan: kq.duongDanQua });
      onXong(kq.duongDanQua);
      return;
    }
    // Phiên hết hạn / không còn ⇒ về phiếu SĐT hiện có (không phải lỗi hệ thống).
    if (kq.ma === "CHUA_CO_PHIEN") return onQuayVePhieu();
    setBuoc({ loai: "loi", thongBao: kq.thongBao, thuLai: kq.thuLaiDuoc });
  }
  const dangGui = buoc.loai === "dang-gui";
  return (
    <section className={`ggd-tk ${LOP_GGD2}`} aria-labelledby="sk2-ql-t" data-testid="khoi-nhan-theo-phien">
      <div className="ggd-tk-dau">
        <span className="ggd-tk-dau-hinh" aria-hidden="true">
          <Gift size={22} strokeWidth={1.8} />
        </span>
        <h2 id="sk2-ql-t" className="g2-h2">
          Nhận bộ quà «{boQua.ten}»
        </h2>
      </div>
      <p className="g2-body">{VAN_BAN_NHAN_THEO_PHIEN.xuLy}</p>
      <div className="ggd-tk-hanh">
        <button type="button" className="g2-nut g2-nut--cta g2-nut--lon" onClick={nhan} disabled={dangGui} aria-busy={dangGui}>
          {dangGui ? "Đang ghi nhận…" : buoc.loai === "loi" && buoc.thuLai ? "Thử lại" : "Nhận bộ quà"}
        </button>
      </div>
      {buoc.loai === "loi" && (
        <p className="g2-small" role="alert">
          {buoc.thongBao}
        </p>
      )}
    </section>
  );
}

function DaGhiNhan({ duongDan }: { duongDan: string }) {
  return (
    <section className={`ggd-tk ${LOP_GGD2}`} aria-labelledby="sk2-ql-xong" data-testid="da-ghi-nhan-qua">
      <div className="ggd-tk-dau">
        <span className="ggd-tk-dau-hinh" aria-hidden="true">
          <Gift size={22} strokeWidth={1.8} />
        </span>
        <h2 id="sk2-ql-xong" className="g2-h2">
          Đã ghi nhận bộ quà cho gia đình
        </h2>
      </div>
      <div className="ggd-tk-hanh">
        <Link className="g2-nut g2-nut--cta" href={duongDan} prefetch={false}>
          Mở bộ quà
        </Link>
      </div>
    </section>
  );
}

/**
 * `phan` (HF4-D2, chỉ thị Owner 02/12 «form nổi bật cạnh / ngay sau tóm tắt»): màn công cụ tách khối làm hai chỗ —
 *  - `nhan`: khung dùng chung `KhoiQuyenLoiChung` (W4) bọc phiếu nhận bộ quà (SĐT / theo phiên) + email, kèm mục đích dùng SĐT/email và
 *    «Khám phá bộ quà tặng» — đặt NGAY SAU phần tóm tắt kết quả;
 *  - `kham-pha`: lời mời tài khoản gia đình, đặt cuối màn.
 *  Mặc định `tat-ca` (Sổ gia đình): cả hai, nối tiếp.
 */
export type PhanQuyenLoi = "tat-ca" | "nhan" | "kham-pha";

/** Mục đích dùng SĐT/email — chỉ nói điều mã đang làm thật (API nhận quà chỉ mang LOẠI bộ quà; email chỉ để gửi tài liệu). */
export const MUC_DICH_SUC_KHOE =
  "Số điện thoại dùng để ghi nhận bộ quà cho gia đình; email chỉ dùng để gửi tài liệu, ba mẹ không bị đăng ký nhận tin. Câu trả lời và số đo sức khỏe không được gửi đi.";

/**
 * L5-B T1: cùng câu cho PH ĐÃ đăng nhập ∧ có email đã xác minh (chỉ họ mới thấy nút «Gửi kết quả của bé»). Câu cam kết «không được gửi đi» vẫn đúng với nút «Gửi cho tôi» và với phiếu nhận quà;
 * riêng nút kết quả thì nói thẳng ngoại lệ, không để lời cam kết sai sự thật.
 */
export const MUC_DICH_SUC_KHOE_PH =
  "Số điện thoại dùng để ghi nhận bộ quà cho gia đình; email chỉ dùng để gửi tài liệu, ba mẹ không bị đăng ký nhận tin. Câu trả lời và số đo sức khỏe không được gửi đi, trừ khi ba mẹ tự bấm «Gửi kết quả của bé»: khi đó chúng chỉ dùng một lần để dựng thư gửi tới email đã xác minh của ba mẹ và không được lưu vào hồ sơ hay nhật ký của Sata Robo.";

export function KhoiQuyenLoi({ boQua, nguoiLon, phan = "tat-ca", ketQua }: { boQua: BoQua; ketQua?: DauVaoLuotGuiTaiLieu; /** Người đang xem kết quả từ 18 tuổi: phiếu đổi hai dòng «con» sang «cả nhà». */ nguoiLon: boolean; phan?: PhanQuyenLoi }) {
  if (phan === "kham-pha") {
    return (
      <div className="sk2-moqua sk2-moqua--kham-pha" data-testid="khoi-kham-pha-suc-khoe">
        <KhoiTaiKhoanGiaDinh />
      </div>
    );
  }
  return <KhoiNhanVaEmail boQua={boQua} nguoiLon={nguoiLon} kemTaiKhoan={phan === "tat-ca"} ketQua={ketQua} />;
}

function KhoiNhanVaEmail({ boQua, nguoiLon, kemTaiKhoan, ketQua }: { boQua: BoQua; nguoiLon: boolean; kemTaiKhoan: boolean; ketQua?: DauVaoLuotGuiTaiLieu }) {
  const { nguoiDung, dangTai } = useNguoiDung();
  const phNhanDuocKetQua = usePhNhanDuocKetQuaQuaEmail();
  const [quayVePhieu, setQuayVePhieu] = useState(false);
  const [vuaNhan, setVuaNhan] = useState<string | null>(null);

  // Phụ huynh ĐANG đăng nhập ⇒ `KhoiNhanQua` nhận thẳng vào tài khoản, thắng phiên SĐT của máy (Owner 27/12: quà thuộc về tài khoản).
  const coPhien = useTaiKhoanTrang()?.kieu !== "phu-huynh" && !dangTai && nguoiDung.daCoSdt && !quayVePhieu;
  const daNhanTruoc = !dangTai && nguoiDung.boQuaDaNhan.includes("suc-khoe");
  const duongDanDaNhan = vuaNhan ?? (daNhanTruoc ? "/goc-gia-dinh/qua/suc-khoe" : null);

  return (
    <div className={kemTaiKhoan ? "sk2-moqua" : "sk2-moqua sk2-moqua--nhan"} data-testid="khoi-quyen-loi-suc-khoe">
      <KhoiQuyenLoiChung nguon="suc-khoe" id="sk2-qlc" tieuDe="Nhận bộ quà sức khỏe cho gia đình" mucDich={ketQua && phNhanDuocKetQua ? MUC_DICH_SUC_KHOE_PH : MUC_DICH_SUC_KHOE}>
        <TaoTaiKhoanCta nguon="suc-khoe" coQua />
        {duongDanDaNhan ? (
          <DaGhiNhan duongDan={duongDanDaNhan} />
        ) : coPhien ? (
          <KhoiNhanTheoPhien boQua={boQua} onQuayVePhieu={() => setQuayVePhieu(true)} onXong={setVuaNhan} />
        ) : (
          <KhoiNhanQua boQua={boQua} nguCanh="ket-qua" moTrangPhieu doiTuong={nguoiLon ? "nguoi-lon" : undefined} />
        )}
        <KhoiGuiTaiLieu loai="suc-khoe" khongMoi={false} daCoQuyenLoi={!!duongDanDaNhan} ketQua={ketQua} />
      </KhoiQuyenLoiChung>
      {kemTaiKhoan && <KhoiTaiKhoanGiaDinh />}
    </div>
  );
}

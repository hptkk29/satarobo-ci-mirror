"use client";

/**
 * «Gửi tài liệu qua email» của Sức khỏe và Tủ sách: gắn `KhoiGuiEmail` vào API `/api/goc-gia-dinh/gui-tai-lieu`.
 *
 *  - CHỈ hiện cho máy từng nhận bộ quà này (dấu ở máy = gợi ý giao diện; quyền thật do máy chủ kiểm bằng thẻ `sr_qua`). Máy chưa nhận ⇒ không vẽ gì:
 *    đường vào là phiếu nhận quà đã có, không có cửa thứ hai;
 *  - `daCoQuyenLoi`: nơi dùng truyền khi lõi phiên dùng chung (`lib/goc-gia-dinh/phien-nguoi-dung`, W2) đã BIẾT người này nhận quyền lợi rồi (vd đã cho SĐT ở DISC)
 *    ⇒ vẫn vẽ khối, không bắt nhập lại SĐT. Chỉ là gợi ý giao diện: máy chủ vẫn quyết định có gửi hay không và nói thật nếu chưa gửi được;
 *  - Sức khỏe: nơi dùng truyền `khongMoi` (cùng vị từ với `KhoiNhanQua`). Đang có cảnh báo, hoặc còn mốc ẩn lời mời 24 giờ (`sata.an-loi-moi.v1`),
 *    hoặc chưa biết (lượt hydrate) ⇒ KHÔNG vẽ khối và thư (nếu có gửi) là bản an toàn: không quảng bá, không mời tuyển sinh;
 *  - không sự kiện phân tích nào, không email trong URL;
 *  - L5-B T1: ĐÁP ÁN/SỐ ĐO của trẻ (`ketQua`) KHÔNG BAO GIỜ đi theo nút «Gửi cho tôi». Chỉ nút riêng «Gửi kết quả của bé» mới mang chúng, và nút đó chỉ được vẽ khi layout máy chủ phát dấu dương
 *    «PH đã đăng nhập ∧ có email đã xác minh» (`usePhNhanDuocKetQuaQuaEmail`, mặc định `false`), kèm câu đồng ý ngay trên nút. Khách / chưa xác minh ⇒ không có nút, không có `ketQua` trong body.
 */
import { useEffect, useState } from "react";
import { KhoiGuiEmail, type KetQuaGuiEmail } from "./khoi-gui-email";
import { usePhNhanDuocKetQuaQuaEmail } from "./ph-nhan-ket-qua-tin-hieu";
import { docDaNhan } from "@/lib/goc-gia-dinh/dau-da-nhan";
import { useMocAnLoiMoi } from "@/components/public/suc-khoe/an-loi-moi";
import { DUONG_DAN_API_GUI_TAI_LIEU, type LoaiTaiLieu, type PhanHoiGuiTaiLieu } from "@/app/api/goc-gia-dinh/gui-tai-lieu/hop-dong";

const CHU: Record<LoaiTaiLieu, { tieuDe: string; moTa: string; nhanNut: string }> = {
  "suc-khoe": {
    tieuDe: "Gửi cẩm nang qua email",
    moTa: "Nhận liên kết mở cẩm nang trong hộp thư để đọc lại trên điện thoại, không cần nhập số điện thoại lần nữa.",
    nhanNut: "Gửi cho tôi",
  },
  "tu-sach": {
    tieuDe: "Nhận tài liệu qua email",
    moTa: "Nhận liên kết mở bộ tài liệu trong hộp thư để dùng lại bất cứ lúc nào, trên mọi thiết bị.",
    nhanNut: "Gửi cho tôi",
  },
};

/** FA2 W2: ĐẦU VÀO của lượt (không phải kết quả đã tính) để máy chủ dựng thư kết quả thật. L5-B T1: CHỈ được truyền khi PH đã đăng nhập ∧ email đã xác minh ∧ vừa bấm nút «Gửi kết quả của bé»; máy chủ vẫn kiểm lại và bỏ qua nếu không đủ điều kiện, không lưu, không log. */
export type DauVaoLuotGuiTaiLieu = Record<string, unknown>;

export async function guiTaiLieuQuaEmail(loai: LoaiTaiLieu, email: string, khongCoCanhBao: boolean, ketQua?: DauVaoLuotGuiTaiLieu): Promise<KetQuaGuiEmail> {
  try {
    const r = await fetch(DUONG_DAN_API_GUI_TAI_LIEU, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ loai, email, ...(khongCoCanhBao ? { khongCoCanhBao: true } : {}), ...(ketQua ? { ketQua, dongYGuiKetQua: true } : {}) }),
    });
    const b = (await r.json().catch(() => null)) as PhanHoiGuiTaiLieu | null;
    if (r.ok && b?.ok) return { ok: true, trangThai: b.trangThai, ...(b.loaiThu ? { loaiThu: b.loaiThu } : {}) };
    if (b && !b.ok) return { ok: false, thongBao: b.thongBao, thuLaiDuoc: b.thuLaiDuoc };
    return { ok: false, thongBao: "Hệ thống đang bận, ba mẹ thử lại giúp Sata Robo nhé. Tài liệu vẫn mở được trên web.", thuLaiDuoc: true };
  } catch {
    return { ok: false, thongBao: "Ba mẹ kiểm tra kết nối mạng rồi bấm gửi lại. Email đã gõ vẫn còn đây.", thuLaiDuoc: true };
  }
}

export function KhoiGuiTaiLieu({ loai, khongMoi = false, daCoQuyenLoi = false, ketQua }: { loai: LoaiTaiLieu; /** FA2 W2: đầu vào lượt (xem {@link DauVaoLuotGuiTaiLieu}). Không truyền ⇒ thư liên kết như cũ. */ ketQua?: DauVaoLuotGuiTaiLieu; /** Sức khỏe: cổng lời mời đang đóng (cảnh báo). */ khongMoi?: boolean; /** Lõi phiên đã biết người này nhận quyền lợi ⇒ không đòi dấu ở máy. */ daCoQuyenLoi?: boolean }) {
  const [daNhan, setDaNhan] = useState(false);
  const mocAn = useMocAnLoiMoi(); // null = chưa biết
  const phNhanDuocKetQua = usePhNhanDuocKetQuaQuaEmail(); // mặc định false: khách / chưa xác minh ⇒ không có nút, không có payload
  useEffect(() => {
    setDaNhan(docDaNhan().includes(loai));
  }, [loai]);

  // Sức khỏe: an toàn là mặc định — chỉ khi BIẾT CHẮC không còn cảnh báo/mốc ẩn thì mới vẽ và mới cho thư cởi hơn.
  const chacKhongCanhBao = !khongMoi && mocAn === false;
  if (!daNhan && !daCoQuyenLoi) return null;
  if (loai === "suc-khoe" && !chacKhongCanhBao) return null;

  return (
    <KhoiGuiEmail
      {...CHU[loai]}
      ghiChu="Email chỉ dùng để gửi tài liệu này. Ba mẹ không bị đăng ký nhận tin."
      onGui={(email) => guiTaiLieuQuaEmail(loai, email, loai === "suc-khoe" ? chacKhongCanhBao : true)}
      {...(ketQua && phNhanDuocKetQua
        ? {
            nutKetQua: {
              nhan: "Gửi kết quả của bé vào email này",
              cauDongY: "Kết quả của bé sẽ được gửi tới email đã xác minh của bạn. Chỉ bấm nút này khi ba mẹ đồng ý gửi đáp án và số đo của bé tới email đó.",
              onGui: (email: string) => guiTaiLieuQuaEmail(loai, email, loai === "suc-khoe" ? chacKhongCanhBao : true, ketQua),
            },
          }
        : {})}
    />
  );
}

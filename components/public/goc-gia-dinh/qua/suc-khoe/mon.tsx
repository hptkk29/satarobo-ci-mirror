/**
 * Năm món của bộ quà «Con lớn lên mỗi ngày» trên PUBLIC SITE (chỉ xem trên màn hình): bản thuần ở `./mon-thuan` + dấu «Hợp tuổi bé»
 * đọc từ máy. Public KHÔNG in (Owner 02/12, HF6): khối `@media print` và thước 10 cm đã chuyển sang kho quà Cổng PH; món thước ở đây chỉ XEM + khối «Mở trong Cổng PH».
 */
import { BoTheHoatDong as BoTheHoatDongThuan, ThuocDo as ThuocDoThuan } from "./mon-thuan";
import { KhoiMoTrongCongSucKhoe } from "./mo-trong-cong-suc-khoe";
import { DauHopTuoi, GhiChuHopTuoi } from "./hop-tuoi";
import "@/app/(public)/pub-design/suc-khoe-qua.css";

export { BangThoiQuen, CamNang, Lich30Ngay } from "./mon-thuan";

export function BoTheHoatDong() {
  return <BoTheHoatDongThuan dauThe={(tuoi) => <DauHopTuoi tuoiThe={tuoi} />} ghiChu={<GhiChuHopTuoi />} />;
}

export function ThuocDo() {
  return (
    <>
      <KhoiMoTrongCongSucKhoe />
      <ThuocDoThuan cheDo="xem" />
    </>
  );
}

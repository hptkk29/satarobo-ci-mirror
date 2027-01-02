/** Hình trang trí dùng chung cho các lối vào Góc gia đình: bốn Robot, kệ sách, thước đo. Chỉ để nhìn (trừ tên Robot đi kèm chữ). */
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import { ANH_ROBOT, THU_TU_NHOM } from "@/components/public/disc/v2/robot";
import type { MaNhom } from "@/lib/disc/ket-qua-cong-khai/kieu";
import { vtRobotGgd, type KhuRobotGgd } from "./vi-tri-anh";

/**
 * `ten` (từ cấu hình engine) ⇒ hiện tên dưới mỗi Robot; không có thì chỉ là hình.
 * `vtKhu` ⇒ mỗi Robot mang khoá vị trí riêng (admin thay ảnh đúng chỗ này); bỏ trống ⇒ ảnh theo MÃ như cũ (menu Góc gia đình).
 */
export function BonRobot({ ten, className = "", vtKhu }: { ten?: Readonly<Record<MaNhom, string>>; className?: string; vtKhu?: KhuRobotGgd }) {
  return (
    <span className={`g2-bon-robot ${className}`} aria-hidden={ten ? undefined : true}>
      {THU_TU_NHOM.map((m) => (
        <span key={m} className="g2-bon-o" data-nhom={m}>
          <span className="g2-bon-san">
            <b aria-hidden="true">{m}</b>
            <PubAnh id={ANH_ROBOT[m]} vt={vtKhu ? vtRobotGgd(vtKhu, m) : undefined} alt="" sizes="(max-width: 767px) 72px, 128px" />
          </span>
          {ten ? <span className="g2-bon-ten">{ten[m]}</span> : null}
        </span>
      ))}
    </span>
  );
}

export function KeSach({ className = "" }: { className?: string }) {
  return (
    <span className={`g2-ke-sach ${className}`} aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}

export function ThuocDo({ className = "" }: { className?: string }) {
  return (
    <span className={`g2-thuoc ${className}`} aria-hidden="true">
      {Array.from({ length: 16 }, (_, i) => (
        <i key={i} />
      ))}
    </span>
  );
}

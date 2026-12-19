"use client";

/**
 * Thẻ sưu tầm Robot — XEM TRƯỚC trên Public Site. HF5 F2 (Owner 02/12, Coordinator duyệt mở rộng): đã gỡ 2 nút tải PNG («để chia sẻ» /
 * «có tên») và ô gõ tên (chỉ phục vụ bản tải có tên). Thay bằng khối «Mở trong Cổng PH». Không đọc kết quả trên máy; món vẫn trong bộ quà.
 *
 * HF6 W1: `LuoiTheRobot` là phần LƯỚI thuần (chỉ nhận props, không đọc cookie/quyền, không có nút tải) để Cổng PH dùng lại và tự gắn
 * nút tải của nó qua `nutCuaRobot`. Public Site vẫn dựng đúng khối cũ (`TheSuuTamView` = khối «Mở trong Cổng PH» + lưới), DOM không đổi.
 */
import type { ReactNode } from "react";
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import { ANH_ROBOT } from "@/components/public/disc/v2/robot";
import type { MaNhom } from "@/lib/disc/ket-qua-cong-khai/kieu";
import { MAU_NHOM, THONG_DIEP_THE } from "@/lib/goc-gia-dinh/qua/disc-noi-dung";
import { DUONG_DAN_LOGO_TRON } from "@/lib/goc-gia-dinh/qua/disc-ve";
import { KhoiMoTrongCong, useUrlCongQua } from "./mo-trong-cong";

export type TenRobot = { ma: MaNhom; nhanVat: string };

/** Lưới 4 thẻ xem trước. `nutCuaRobot` (tuỳ chọn): phần hành động đặt dưới MỖI thẻ — nơi gọi tự quyết có nút hay không. */
export function LuoiTheRobot({ robot, nutCuaRobot }: { robot: readonly TenRobot[]; nutCuaRobot?: (r: TenRobot) => ReactNode }) {
  return (
    <ul className="dv2-qua-luoi">
      {robot.map((r) => (
        <li key={r.ma}>
          <div className="dv2-the-xem" style={{ background: MAU_NHOM[r.ma].nen, color: MAU_NHOM[r.ma].chu, borderTopColor: MAU_NHOM[r.ma].nhan }}>
            <img className="dq-logo-the" src={DUONG_DAN_LOGO_TRON} alt="" width={36} height={36} />
            <PubAnh id={ANH_ROBOT[r.ma]} alt={`Robot ${r.nhanVat}`} sizes="(max-width: 600px) 80vw, 260px" />
            <strong style={{ color: MAU_NHOM[r.ma].nhan }}>{r.nhanVat}</strong>
            <span>{THONG_DIEP_THE[r.ma]}</span>
          </div>
          {nutCuaRobot ? nutCuaRobot(r) : null}
        </li>
      ))}
    </ul>
  );
}

export function TheSuuTamView({ robot }: { robot: readonly TenRobot[] }) {
  const href = useUrlCongQua();
  return (
    <div data-testid="disc-the-suu-tam">
      <KhoiMoTrongCong href={href} />
      <LuoiTheRobot robot={robot} />
    </div>
  );
}

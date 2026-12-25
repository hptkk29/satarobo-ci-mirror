/**
 * SR/Family Robot Slot (Figma 207:130647): chỗ đặt Robot trên nền màu nhóm. L 440×540 · M 280×340 · S 96 (co theo khung cha, giữ tỉ lệ).
 * Chữ (`ten`, `phu`) do nơi gọi đưa vào từ engine — thành phần KHÔNG tự đặt tên Robot hay tên xu hướng.
 *
 * Ảnh mặc định là bộ Robot CHÍNH THỨC đang dùng ở màn kết quả DISC (`ANH_ROBOT`) để cùng một con không mang hai hình. Figma tạm vẽ bộ
 * linh vật khác và tự ghi «bộ robot riêng CHƯA có» (AR-FAM-01): có ảnh mới thì chỉ truyền `anh`.
 */
import type { ReactNode } from "react";
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import { ANH_ROBOT } from "@/components/public/disc/v2/robot";
import type { MaNhom } from "@/lib/disc/ket-qua-cong-khai/kieu";
import { LOP_GGD2 } from "./phong";
import "@/app/(public)/pub-design/ggd2-khoi.css";

/** `BDH` = «Bạn đồng hành» (linh vật chung, không thuộc nhóm nào). */
export type NhomRobot = MaNhom | "BDH";
export type CoORobot = "L" | "M" | "S";

const SIZES: Record<CoORobot, string> = { L: "(max-width: 480px) 72vw, 320px", M: "210px", S: "72px" };

export function ORobot({ nhom, co = "M", ten, phu, anh, className = "", vt }: {
  nhom: NhomRobot;
  co?: CoORobot;
  /** Tên Robot (từ cấu hình engine). Cỡ L hiện chữ HOA bằng CSS. */
  ten: string;
  /** Dòng phụ, vd tên xu hướng (từ engine). */
  phu?: string;
  /** Thay ảnh Robot mặc định. */
  anh?: ReactNode;
  className?: string;
  /** Khoá vị trí ảnh (D2): admin thay ảnh riêng chỗ này. Bỏ trống ⇒ ảnh theo MÃ như cũ. Không áp cho `BDH` (ảnh tĩnh). */
  vt?: string;
}) {
  const hinh = anh ?? (nhom === "BDH" ? <img src="/portal/sticker/chao.webp" alt="" /> : <PubAnh id={ANH_ROBOT[nhom]} vt={vt} alt="" sizes={SIZES[co]} />);
  return (
    <figure className={`${LOP_GGD2} g2-robot g2-robot--${co.toLowerCase()} ${className}`} data-nhom={nhom}>
      <div className="g2-robot-san">
        <span className="g2-robot-be" aria-hidden="true" />
        <span className="g2-robot-anh">{hinh}</span>
        {co !== "S" ? (
          <span className="g2-robot-dau" aria-hidden="true">
            {nhom === "BDH" ? <img src="/brand/logo-satarobo-tron.png" alt="" /> : nhom}
          </span>
        ) : null}
      </div>
      <figcaption className="g2-robot-nhan">
        <span className={co === "L" ? "g2-h1 g2-robot-ten" : co === "M" ? "g2-h3 g2-robot-ten" : "g2-caption g2-robot-ten"}>{ten}</span>
        {phu && co !== "S" ? <span className="g2-small-sb g2-robot-phu">{phu}</span> : null}
      </figcaption>
    </figure>
  );
}

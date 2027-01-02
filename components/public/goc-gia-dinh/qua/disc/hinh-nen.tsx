"use client";

/**
 * Hình nền điện thoại + sticker Robot — XEM TRƯỚC trên Public Site. HF5 F2 (Owner 02/12): đã gỡ 4 nút tải hình nền và 12 nút tải sticker;
 * thay bằng khối «Mở trong Cổng PH» (`KhoiMoTrongCong`). Món vẫn nằm trong bộ quà; quyền `sr_qua` không đổi.
 *
 * HF6 W1: `LuoiHinhNen` là phần LƯỚI thuần (chỉ props, không có nút tải) để Cổng PH dùng lại và tự gắn nút qua `nutCuaRobot` / `nutCuaSticker`.
 * Public Site vẫn dựng đúng khối cũ (`HinhNenView`), DOM không đổi.
 */
import type { ReactNode } from "react";
import Image from "next/image";
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import { LOP_GGD2 } from "@/components/public/goc-gia-dinh/v2/phong";
import { ANH_ROBOT } from "@/components/public/disc/v2/robot";
import { MAU_NHOM, THONG_DIEP_THE } from "@/lib/goc-gia-dinh/qua/disc-noi-dung";
import { STICKER } from "@/lib/goc-gia-dinh/qua/disc-sticker";
import { DUONG_DAN_LOGO_TRON } from "@/lib/goc-gia-dinh/qua/disc-ve";
import { KhoiMoTrongCong, useUrlCongQua } from "./mo-trong-cong";
import type { TenRobot } from "./the-suu-tam";

export type StickerDisc = (typeof STICKER)[number];

export const CHU_STICKER_XEM_TRUOC = "Mười hai sticker chính thức của Sata Robo, xem trước cỡ nhỏ.";

export function LuoiHinhNen({
  robot,
  nutCuaRobot,
  nutCuaSticker,
  chuSticker = CHU_STICKER_XEM_TRUOC,
}: {
  robot: readonly TenRobot[];
  nutCuaRobot?: (r: TenRobot) => ReactNode;
  nutCuaSticker?: (s: StickerDisc) => ReactNode;
  chuSticker?: string;
}) {
  return (
    <>
      <div className={LOP_GGD2}>
        <h2 className="g2-h2 dv2-qua-td">Hình nền điện thoại</h2>
      </div>
      <ul className="dv2-qua-luoi">
        {robot.map((r) => (
          <li key={r.ma}>
            <div className="dv2-nen-xem" style={{ background: MAU_NHOM[r.ma].nen, color: MAU_NHOM[r.ma].chu }}>
              <PubAnh id={ANH_ROBOT[r.ma]} alt={`Robot ${r.nhanVat}`} sizes="180px" />
              <span>{THONG_DIEP_THE[r.ma]}</span>
              <img className="dq-logo-the" src={DUONG_DAN_LOGO_TRON} alt="" width={36} height={36} />
            </div>
            {nutCuaRobot ? nutCuaRobot(r) : null}
          </li>
        ))}
      </ul>
      <div className={LOP_GGD2}>
        <h2 className="g2-h2 dv2-qua-td">Sticker</h2>
      </div>
      <p>{chuSticker}</p>
      <ul className="dv2-qua-luoi nho dv2-qua-dan">
        {STICKER.map((s) => (
          <li key={s.tep}>
            <Image src={`/portal/sticker/${s.tep}`} alt={s.ten} width={140} height={140} sizes="140px" style={{ objectFit: "contain" }} />
            {nutCuaSticker ? nutCuaSticker(s) : null}
          </li>
        ))}
      </ul>
    </>
  );
}

export function HinhNenView({ robot }: { robot: readonly TenRobot[] }) {
  const href = useUrlCongQua();
  return (
    <div data-testid="disc-hinh-nen">
      <KhoiMoTrongCong href={href} />
      <LuoiHinhNen robot={robot} />
    </div>
  );
}

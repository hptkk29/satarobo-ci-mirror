"use client";

/** Hình nền điện thoại (vẽ canvas 1080×2340 từ ảnh Robot chính thức) + sticker chính thức tải thẳng. */
import { useState } from "react";
import Image from "next/image";
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import { ANH_ROBOT, DUONG_DAN_ROBOT } from "@/components/public/disc/v2/robot";
import { MAU_NHOM, THONG_DIEP_THE } from "@/lib/goc-gia-dinh/qua/disc-noi-dung";
import { STICKER } from "@/lib/goc-gia-dinh/qua/disc-sticker";
import { CO_NEN, DUONG_DAN_LOGO_TRON, veHinhNen } from "@/lib/goc-gia-dinh/qua/disc-ve";
import { ghiSuKien } from "@/lib/goc-gia-dinh/su-kien";
import { taiVe, veRaPng } from "./tai-anh";
import type { TenRobot } from "./the-suu-tam";

export function HinhNenView({ robot }: { robot: readonly TenRobot[] }) {
  const [loi, setLoi] = useState("");
  const tai = async (r: TenRobot) => {
    setLoi("");
    try {
      const png = await veRaPng(CO_NEN, DUONG_DAN_ROBOT(r.ma), (but, anh, font, logo) => veHinhNen(but, anh, { thongDiep: THONG_DIEP_THE[r.ma], mau: MAU_NHOM[r.ma] }, font, logo));
      taiVe(png, `hinh-nen-robot-${r.ma.toLowerCase()}.png`, "hinh-nen");
    } catch {
      setLoi("Trình duyệt này chưa tạo được ảnh. Hãy mở trang bằng Chrome hoặc Safari rồi thử lại.");
    }
  };
  return (
    <div data-testid="disc-hinh-nen">
      {loi ? (
        <p className="dj-err" role="alert">
          {loi}
        </p>
      ) : null}
      <h2>Hình nền điện thoại</h2>
      <ul className="dv2-qua-luoi">
        {robot.map((r) => (
          <li key={r.ma}>
            <div className="dv2-nen-xem" style={{ background: MAU_NHOM[r.ma].nen, color: MAU_NHOM[r.ma].chu }}>
              <PubAnh id={ANH_ROBOT[r.ma]} alt={`Robot ${r.nhanVat}`} sizes="180px" />
              <span>{THONG_DIEP_THE[r.ma]}</span>
              <img className="dq-logo-the" src={DUONG_DAN_LOGO_TRON} alt="" width={36} height={36} />
            </div>
            <button type="button" className="btn btn-acc" onClick={() => tai(r)}>
              Tải hình nền {r.nhanVat}
            </button>
          </li>
        ))}
      </ul>
      <h2>Sticker</h2>
      <p>Mười hai sticker chính thức, tải từng tệp ảnh WebP. Đây là bản cỡ nhỏ (khoảng 130–420 px): hợp để gửi trong tin nhắn hay dán vào tài liệu, in to sẽ mờ.</p>
      <ul className="dv2-qua-luoi nho">
        {STICKER.map((s) => (
          <li key={s.tep}>
            <Image src={`/portal/sticker/${s.tep}`} alt={s.ten} width={140} height={140} sizes="140px" style={{ objectFit: "contain" }} />
            {/* Liên kết tải trỏ thẳng tệp gốc, không qua tối ưu ảnh. */}
            <a className="btn btn-line" href={`/portal/sticker/${s.tep}`} download={`satarobo-${s.tep}`} onClick={() => ghiSuKien("gift_download", { tinhNang: "disc", monQua: "hinh-nen" })}>
              Tải “{s.ten}”
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

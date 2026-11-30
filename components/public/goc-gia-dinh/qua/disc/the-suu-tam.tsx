"use client";

/**
 * Thẻ sưu tầm Robot. Bản tải/chia sẻ MẶC ĐỊNH không có tên, tuổi hay điểm. Tên gọi chỉ lên thẻ khi phụ huynh gõ VÀ bấm đúng nút «có tên».
 * Không đọc kết quả trên máy: chọn Robot nào cũng được — thẻ không nói ai thuộc nhóm nào.
 */
import { useState } from "react";
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import { ANH_ROBOT, DUONG_DAN_ROBOT } from "@/components/public/disc/v2/robot";
import type { MaNhom } from "@/lib/disc/ket-qua-cong-khai/kieu";
import { MAU_NHOM, THONG_DIEP_THE } from "@/lib/goc-gia-dinh/qua/disc-noi-dung";
import { CO_THE, DUONG_DAN_LOGO_TRON, veThe, type DuLieuThe } from "@/lib/goc-gia-dinh/qua/disc-ve";
import { taiVe, veRaPng } from "./tai-anh";

export type TenRobot = { ma: MaNhom; nhanVat: string };

export function duLieuThe(r: TenRobot, tenGoi?: string): DuLieuThe {
  return { nhanVat: r.nhanVat, thongDiep: THONG_DIEP_THE[r.ma], mau: MAU_NHOM[r.ma], ...(tenGoi?.trim() ? { tenGoi: tenGoi.trim() } : {}) };
}

export function TheSuuTamView({ robot }: { robot: readonly TenRobot[] }) {
  const [ten, setTen] = useState("");
  const [loi, setLoi] = useState("");
  const tai = async (r: TenRobot, tenGoi?: string) => {
    setLoi("");
    try {
      const d = duLieuThe(r, tenGoi);
      const png = await veRaPng(CO_THE, DUONG_DAN_ROBOT(r.ma), (but, anh, font, logo) => veThe(but, anh, d, font, logo));
      taiVe(png, `the-robot-${r.ma.toLowerCase()}.png`, "the-suu-tam");
    } catch {
      setLoi("Trình duyệt này chưa tạo được ảnh. Hãy mở trang bằng Chrome hoặc Safari rồi thử lại.");
    }
  };
  return (
    <div data-testid="disc-the-suu-tam">
      <div className="dj-fld dv2-o-ten">
        <label htmlFor="dv2-ten-the">Tên gọi trên thẻ (không bắt buộc, không lưu, không gửi đi)</label>
        <input id="dv2-ten-the" className="inp" maxLength={24} autoComplete="off" value={ten} onChange={(e) => setTen(e.target.value)} />
      </div>
      {loi ? (
        <p className="dj-err" role="alert">
          {loi}
        </p>
      ) : null}
      <ul className="dv2-qua-luoi">
        {robot.map((r) => (
          <li key={r.ma}>
            <div className="dv2-the-xem" style={{ background: MAU_NHOM[r.ma].nen, color: MAU_NHOM[r.ma].chu, borderTopColor: MAU_NHOM[r.ma].nhan }}>
              <img className="dq-logo-the" src={DUONG_DAN_LOGO_TRON} alt="" width={36} height={36} />
              <PubAnh id={ANH_ROBOT[r.ma]} alt={`Robot ${r.nhanVat}`} sizes="(max-width: 600px) 80vw, 260px" />
              <strong style={{ color: MAU_NHOM[r.ma].nhan }}>{r.nhanVat}</strong>
              <span>{THONG_DIEP_THE[r.ma]}</span>
            </div>
            <button type="button" className="btn btn-acc" onClick={() => tai(r)} data-testid={`disc-the-chia-se-${r.ma}`}>
              Tải thẻ để chia sẻ (không tên)
            </button>
            {ten.trim() ? (
              <button type="button" className="btn btn-line" onClick={() => tai(r, ten)}>
                Tải thẻ có tên, giữ trong nhà
              </button>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

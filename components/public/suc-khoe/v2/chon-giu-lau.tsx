"use client";
/**
 * Nói ĐÚNG bài đang làm được giữ ở đâu, và ô để phụ huynh TỰ CHỌN giữ trên máy 30 ngày (OD-07). Không tích sẵn.
 * Dùng ở công cụ nhỏ và ở «Sổ sức khỏe gia đình»; cả hai cùng một lựa chọn (một bản lưu).
 */
import { useEffect, useState } from "react";
import { batGiuLau, hanGiuLau, ngayHetHan, SO_NGAY_GIU, tatGiuLau } from "../kho-bai-do";
import { xoaAnLoiMoiNeuHetDuLieu } from "../an-loi-moi";

export function ChonGiuLau({ giuDuocTrongTab, moLai }: { giuDuocTrongTab: boolean; /** Cách mở lại bài ở chỗ đang đứng. */ moLai: string }) {
  const [han, setHan] = useState<number | null>(null);
  const [loiLuu, setLoiLuu] = useState(false);
  // Đọc sau khi vẽ: HTML máy chủ không biết máy này đã chọn gì.
  useEffect(() => setHan(hanGiuLau()), []);

  const boGiu = () => {
    tatGiuLau();
    setHan(null);
  };

  return (
    <div className="sk2-giu">
      <p className="sk2-goiy">
        {han !== null
          ? `Bài đang làm được lưu trên máy này đến ngày ${ngayHetHan(han)}: ${moLai} để làm tiếp. Ai dùng máy này cũng mở xem được.`
          : giuDuocTrongTab
            ? `Bài đang làm chỉ giữ trong tab này: lỡ rời trang thì ${moLai} để làm tiếp, đóng tab là mất.`
            : "Máy này không cho lưu: đóng trang là bài đang làm sẽ mất."}{" "}
        Không có gì được gửi đi.
      </p>
      <label className="sk2-ck">
        <input
          type="checkbox"
          checked={han !== null}
          onChange={(e) => {
            if (!e.target.checked) return boGiu();
            const den = batGiuLau();
            setHan(den);
            setLoiLuu(den === null);
          }}
        />
        <span>
          Lưu bài đang làm trên máy này {SO_NGAY_GIU} ngày <small>(đừng chọn nếu là máy dùng chung)</small>
        </span>
      </label>
      {loiLuu && (
        <p className="sk2-loi" role="alert">
          Máy này không cho lưu lâu.
        </p>
      )}
      {han !== null && (
        <button
          type="button"
          className="sk2-link"
          onClick={() => {
            boGiu();
            xoaAnLoiMoiNeuHetDuLieu();
          }}
        >
          Xoá bản lưu trên máy này
        </button>
      )}
    </div>
  );
}

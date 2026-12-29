"use client";
/**
 * Nói ĐÚNG bài đang làm được giữ ở đâu, và ô để phụ huynh TỰ CHỌN giữ trên máy 30 ngày (OD-07). Không tích sẵn.
 * Dùng ở công cụ nhỏ và ở «Sổ sức khỏe gia đình»; cả hai cùng một lựa chọn (một bản lưu).
 */
import { useEffect, useState } from "react";
import { batGiuLau, hanGiuLau, ngayHetHan, SO_NGAY_GIU, tatGiuLau } from "../kho-bai-do";
import { xoaAnLoiMoiNeuHetDuLieu } from "../an-loi-moi";
import { ghiDangMo } from "./dang-mo";
import { boBanGiuLau, docBe, nhanBeSangMay } from "@/lib/goc-gia-dinh/be-dang-chon";

export function ChonGiuLau({ giuDuocTrongTab, moLai }: { giuDuocTrongTab: boolean; /** Cách mở lại bài ở chỗ đang đứng. */ moLai: string }) {
  const [han, setHan] = useState<number | null>(null);
  const [loiLuu, setLoiLuu] = useState(false);
  // Đọc sau khi vẽ: HTML máy chủ không biết máy này đã chọn gì.
  useEffect(() => setHan(hanGiuLau()), []);
  // Lớp của bé (nếu đã chọn ở DISC/Tủ sách/Sổ) cũng được giữ theo ô này (L5-F F-3): nói ĐÚNG «lớp của bé» khi có; màn người lớn không có hồ sơ bé thì nói chung «lớp học đã chọn».
  const [coBe, setCoBe] = useState(false);
  useEffect(() => setCoBe(docBe()?.lop !== undefined), [han]);

  const boGiu = () => {
    tatGiuLau();
    boBanGiuLau(); // «bé đang chọn» (lớp) cũng được giữ lâu theo ĐÚNG lựa chọn này: bỏ tích / xoá ⇒ bản trên máy mất (bản trong tab còn)
    setHan(null);
  };

  return (
    <div className="sk2-giu">
      <p className="sk2-goiy">
        {han !== null
          ? `Câu trả lời được giữ trên máy này đến ngày ${ngayHetHan(han)}: ${moLai} để làm tiếp. Ai dùng máy này cũng xem được.`
          : giuDuocTrongTab
            ? `Câu trả lời chỉ giữ trong tab này: lỡ rời trang thì ${moLai} để làm tiếp, đóng tab là mất.`
            : "Máy này không cho lưu: đóng trang là mất câu trả lời."}{" "}
        Không có gì được gửi đi.
      </p>
      <label className="sk2-ck">
        <input
          type="checkbox"
          checked={han !== null}
          onChange={(e) => {
            if (!e.target.checked) return boGiu();
            const den = batGiuLau();
            if (den !== null) nhanBeSangMay();
            setHan(den);
            setLoiLuu(den === null);
          }}
        />
        <span>
          Giữ câu trả lời trên máy này {SO_NGAY_GIU} ngày <small>({coBe ? "gồm cả lớp của bé" : "gồm cả lớp học đã chọn ở công cụ khác"}; đừng chọn nếu máy dùng chung)</small>
        </span>
      </label>
      {loiLuu && (
        <p className="sk2-loi" role="alert">
          Máy này không cho giữ lâu.
        </p>
      )}
      {han !== null && (
        <button
          type="button"
          className="sk2-link"
          onClick={() => {
            boGiu();
            ghiDangMo(null);
            xoaAnLoiMoiNeuHetDuLieu();
          }}
        >
          Xoá câu trả lời đã giữ trên máy này
        </button>
      )}
    </div>
  );
}

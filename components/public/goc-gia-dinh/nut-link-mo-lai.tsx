"use client";

/** Nút «Sao chép link mở lại quà» ở màn nhận quà (OD-07). Chỉ sao chép đường dẫn đã ký do máy chủ dựng; không lưu gì trên máy. */
import { useRef, useState } from "react";
import { useKeoToiLoi } from "@/components/public/goc-gia-dinh/keo-toi-loi";
import "@/app/(public)/pub-design/goc-gia-dinh-phieu.css";

export function NutLinkMoLai({ duongDan, hanNgay }: { duongDan: string; hanNgay: number }) {
  const [trangThai, setTrangThai] = useState<"chua" | "da-chep" | "chep-tay">("chua");
  const [link, setLink] = useState("");
  const oChepTay = useRef<HTMLInputElement>(null);
  const keoToiOChep = useKeoToiLoi(() => oChepTay.current);

  const chep = async () => {
    const day = new URL(duongDan, window.location.origin).toString();
    setLink(day);
    try {
      await navigator.clipboard.writeText(day);
      setTrangThai("da-chep");
    } catch {
      // Trình duyệt trong ứng dụng thường chặn bộ nhớ tạm ⇒ cho chép tay.
      setTrangThai("chep-tay");
      keoToiOChep();
    }
  };

  return (
    <div className="ggd-mo-lai ggd-khong-in">
      <button type="button" className="g2-nut g2-nut--vien" onClick={chep}>
        Sao chép link mở lại quà
      </button>
      <p className="ggd-mo-lai-ghi">
        Ai có link này đều mở được các tài liệu chung của bộ quà. Link không chứa hồ sơ hay kết quả của con. Dùng được trong {hanNgay} ngày.
      </p>
      <p className="ggd-mo-lai-ghi" role="status">
        {trangThai === "da-chep" ? "Đã sao chép. Ba mẹ dán vào ghi chú hoặc tin nhắn của mình để giữ." : ""}
        {trangThai === "chep-tay" ? "Máy chưa cho sao chép tự động — ba mẹ nhấn giữ ô bên dưới để chép." : ""}
      </p>
      {trangThai === "chep-tay" && <input ref={oChepTay} className="g2-o" readOnly value={link} aria-label="Link mở lại quà" onFocus={(e) => e.currentTarget.select()} />}
    </div>
  );
}

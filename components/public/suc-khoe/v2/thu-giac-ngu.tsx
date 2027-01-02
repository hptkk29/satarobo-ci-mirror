"use client";
/**
 * Thử nhanh «Con ngủ đủ chưa?» giữa báo cáo minh họa (thiết kế duyệt 30/12). Hai ô chọn, tính ngay trên máy bằng CÙNG mốc với báo cáo; không lưu, không gửi, không nhắc quà
 * ⇒ vẫn đứng khi cổng lời mời đóng.
 */
import { useState } from "react";
import { nguKhuyen } from "@/lib/suc-khoe/dong-co-goc";

export function ketQuaThuNgu(tuoi: number, gio: number): string {
  const [tu, den] = nguKhuyen(tuoi * 12) as [number, number];
  if (gio < tu) return `${tuoi} tuổi nên ngủ ${tu}–${den} giờ, con đang ngủ ít hơn. Tối nay thử lên giường sớm hơn 15 phút.`;
  if (gio > den) return `${tuoi} tuổi thường ngủ ${tu}–${den} giờ, con đang ngủ nhiều hơn. Ghi giờ ngủ vài hôm; con vẫn mệt thì hỏi bác sĩ.`;
  return `Nằm trong khoảng nên ngủ ở ${tuoi} tuổi: ${tu}–${den} giờ. Giữ giờ đi ngủ đều giữa ngày thường và cuối tuần.`;
}

export function ThuGiacNgu() {
  const [tuoi, setTuoi] = useState(6);
  const [gio, setGio] = useState(9);
  return (
    <section id="thu" className="skv-thu" aria-labelledby="skv-h-thu">
      <div>
        <h3 id="skv-h-thu">Con ngủ đủ chưa?</h3>
        <div className="skv-thu-o">
          <label>
            Tuổi của con
            <select value={tuoi} onChange={(e) => setTuoi(Number(e.target.value))}>
              {Array.from({ length: 17 }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1}
                </option>
              ))}
            </select>
          </label>
          <label>
            Giờ ngủ mỗi đêm
            <select value={gio} onChange={(e) => setGio(Number(e.target.value))}>
              {[6, 7, 8, 9, 10, 11, 12, 13, 14].map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <div aria-live="polite">
        <p className="skv-thu-kq">{ketQuaThuNgu(tuoi, gio)}</p>
        <p className="skv-thu-nho">Nguồn: AASM 2016. Trẻ nhỏ tính cả ngủ ngày. Câu trả lời không được lưu.</p>
      </div>
    </section>
  );
}

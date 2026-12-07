"use client";

import { useId, useState, type ReactNode } from "react";

type AnhTrongBo = { khoa: string; chuThich: string; noiDung: ReactNode };

/** Đảo chọn ảnh: nội dung ảnh được Server Component truyền sẵn, không tự nạp dữ liệu hay tự chạy. */
export function BoAnhHero({ anh }: { anh: readonly AnhTrongBo[] }) {
  const maBoAnh = useId();
  const [anhDangChon, chonAnh] = useState(0);
  const chiSo = Math.min(anhDangChon, anh.length - 1);
  const anhHienTai = anh[chiSo];
  if (!anhHienTai) return null;
  const coNhieuAnh = anh.length > 1;

  return (
    <div className="pub-hero-media">
      <div id={maBoAnh} className="pub-hero-trinh-chieu" role="group" aria-label="Ảnh hoạt động tại Sata Robo">
        {anh.map((a, i) => (
          <div
            key={a.khoa}
            id={`${maBoAnh}-${i + 1}`}
            className="pub-hero-slide"
            data-anh-thu={i + 1}
            role="group"
            aria-label={`Ảnh ${i + 1} trên ${anh.length}`}
            hidden={i !== chiSo}
          >
            {a.noiDung}
          </div>
        ))}
      </div>
      <div className="pub-hero-thong-tin-anh">
        <p className="pub-hero-chu-thich pub-t-caption" aria-live="polite" aria-atomic="true">
          {coNhieuAnh ? `${chiSo + 1}/${anh.length} · ` : ""}
          {anhHienTai.chuThich}
        </p>
        {coNhieuAnh ? (
          <div className="pub-hero-dieu-khien" role="group" aria-label="Chọn ảnh hoạt động">
            <button
              type="button"
              className="pub-hero-chuyen"
              aria-label="Ảnh trước"
              aria-controls={maBoAnh}
              onClick={() => chonAnh((chiSo + anh.length - 1) % anh.length)}
            >
              <span aria-hidden="true">←</span>
            </button>
            {anh.map((a, i) => (
              <button
                key={a.khoa}
                type="button"
                className="pub-hero-chon"
                aria-label={`Xem ảnh ${i + 1}: ${a.chuThich}`}
                aria-controls={`${maBoAnh}-${i + 1}`}
                aria-pressed={i === chiSo}
                onClick={() => chonAnh(i)}
              >
                {i + 1}
              </button>
            ))}
            <button
              type="button"
              className="pub-hero-chuyen"
              aria-label="Ảnh tiếp theo"
              aria-controls={maBoAnh}
              onClick={() => chonAnh((chiSo + 1) % anh.length)}
            >
              <span aria-hidden="true">→</span>
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

"use client";
/**
 * NÚT «KHÁM PHÁ BỘ QUÀ TẶNG» → QUYỀN LỢI TRONG CỔNG PHỤ HUYNH (HF5 W5, Owner 02/12 §3: không còn chỉ đưa PH về Public Site `/goc-gia-dinh`).
 *
 *  - Đích do `urlCongPhuHuynh(host, "/qua-tang")` quyết theo MÔI TRƯỜNG (một nguồn với email): PROD ⇒ `https://hocvien.satarobo.vn/qua-tang`
 *    (chưa đăng nhập ⇒ cổng tự qua `/login?callbackUrl=/qua-tang` rồi quay đúng hộp quà); TEST ⇒ `https://test.satarobo.vn/login?callbackUrl=%2Fportal%2Fqua-tang`;
 *    dev/preview/host lạ ⇒ `null` ⇒ KHÔNG vẽ nút (không dựng link giả).
 *  - Host đọc ở TRÌNH DUYỆT bằng `useSyncExternalStore` (không dùng `headers()` để khỏi biến trang tĩnh/ISR thành động). Máy chủ + lượt hydrate đầu CHƯA biết host
 *    ⇒ vẽ CHỖ GIỮ cùng lớp/kích thước (ẩn, `aria-hidden`, không href) để PROD/TEST không nhảy bố cục khi nút hiện; chỉ khi đã biết host mà không có cổng mới gỡ hẳn.
 *  - `<a>` thường (sang host/route group khác, không phải điều hướng nội bộ của Public Site).
 */
import { useSyncExternalStore } from "react";
import { ArrowRight } from "lucide-react";
import { urlCongPhuHuynh, type DuongVaoCong } from "@/lib/email/mau-goc-gia-dinh/duong-dan-cong";

const khongDangKy = () => () => {};
const docHost = () => window.location.hostname;
const docHostMayChu = (): string | null => null;

/** `undefined` = chưa biết host (máy chủ / lượt hydrate đầu); `null` = host không có cổng đã đo; chuỗi = URL vào Cổng PH. */
function useDichCong(duong: DuongVaoCong): string | null | undefined {
  const host = useSyncExternalStore<string | null>(khongDangKy, docHost, docHostMayChu);
  return host === null ? undefined : urlCongPhuHuynh(host, duong);
}

/** URL vào Cổng PH cho host đang đứng; `null` ở máy chủ, lượt hydrate đầu và mọi host không có cổng đã đo. */
export function useUrlCongPhuHuynh(duong: DuongVaoCong): string | null {
  return useDichCong(duong) ?? null;
}

const AN_GIU_CHO = { visibility: "hidden" } as const;

function NoiDungNut({ url, className }: { url: string | undefined; className: string }) {
  const chu = (
    <>
      {CHU_NUT_KHAM_PHA_QUA} <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
    </>
  );
  if (url === undefined) {
    return (
      <span className={className} style={AN_GIU_CHO} aria-hidden="true" data-testid="nut-kham-pha-qua-giu-cho">
        {chu}
      </span>
    );
  }
  return (
    <a className={className} href={url} data-testid="nut-kham-pha-qua">
      {chu}
    </a>
  );
}

export const CHU_NUT_KHAM_PHA_QUA = "Khám phá bộ quà tặng";

/** Chỉ cái nút. Đã biết host mà không có đích ⇒ không vẽ gì. */
export function NutKhamPhaQua({ className = "g2-nut g2-nut--cta g2-nut--lon" }: { className?: string }) {
  const dich = useDichCong("/qua-tang");
  if (dich === null) return null;
  return <NoiDungNut url={dich} className={className} />;
}

/**
 * Bản GỌN của `KhoiKhamPhaQua` (một dòng chữ + nút). Khối này không có gì ngoài lời mời bấm nút ⇒ không có đích thì ẨN CẢ KHỐI,
 * không để lại dòng chữ treo không lối đi.
 */
export function KhoiKhamPhaQuaGon({ lop, nguon }: { lop: string; nguon: string }) {
  const dich = useDichCong("/qua-tang");
  if (dich === null) return null;
  return (
    <section className={lop} aria-label="Bộ quà tặng của Sata Robo" data-testid="khoi-kham-pha-qua" data-bien="gon" data-nguon={nguon}>
      <p className="g2-body">Góc gia đình Sata Robo có các bộ quà dành cho cả nhà.</p>
      <NoiDungNut url={dich} className="g2-nut g2-nut--cta g2-nut--lon" />
    </section>
  );
}

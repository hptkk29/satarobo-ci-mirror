"use client";
/**
 * OD-06 ở trang phiếu quà Sức khỏe, máy CHƯA có quyền mở bộ này (quyết định của Điều phối, tin msg_106118383e0b; chờ Owner): còn mốc ẩn
 * 24 giờ thì không bày phiếu, nút nhận hay lời mời. Mốc chỉ nằm ở trình duyệt ⇒ máy chủ và lượt hydrate bày chỗ trống; chỉ khi biết KHÔNG
 * còn mốc mới dựng phiếu (không dựng rồi giấu). Không cookie, không gửi gì về máy chủ, không thêm khoá nào trên máy.
 */
import { useEffect, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { LOP_GGD2 } from "@/components/public/goc-gia-dinh/v2/phong";
import { TheTrangThai } from "@/components/public/goc-gia-dinh/v2/the-trang-thai";
import { useMocAnLoiMoi } from "./an-loi-moi";

export function ChanPhieuTheoMocAn({ children }: { children: ReactNode }) {
  const conMoc = useMocAnLoiMoi();
  /**
   * Trình duyệt có thể giữ nguyên ảnh trang để bày lại khi bấm Back / Forward, không chạy lại gì cả. Nên rời trang là giấu NGAY (giấu chứ
   * không gỡ: chữ đang gõ còn nguyên), quay ra từ ảnh đó thì lượt vẽ mới đọc lại mốc rồi mới bày.
   */
  const [daRoi, setDaRoi] = useState(false);
  useEffect(() => {
    const roi = () => flushSync(() => setDaRoi(true));
    const ve = () => setDaRoi(false);
    window.addEventListener("pagehide", roi);
    window.addEventListener("pageshow", ve);
    return () => {
      window.removeEventListener("pagehide", roi);
      window.removeEventListener("pageshow", ve);
    };
  }, []);

  if (conMoc === null) return <div className="wrap ggd-cho-phieu" aria-busy="true" />;
  if (conMoc) {
    return (
      <section className={`wrap ggd-qua ${LOP_GGD2}`}>
        <TheTrangThai
          kieu="tam-dong"
          tieuDe="Quà của gia đình"
          hanhDong={
            <Link className="g2-nut g2-nut--vien" href="/suc-khoe">
              Về trang Sức khỏe cả nhà
            </Link>
          }
        />
      </section>
    );
  }
  return <div hidden={daRoi}>{children}</div>;
}

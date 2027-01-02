"use client";
/**
 * Chặng chuyển tiếp `/<quà>?vao=cong`: vừa đăng nhập xong ⇒ ghi bộ quà (nếu chính tab này đã bấm nút) rồi sang thẳng module trong Cổng, không vẽ lại trang giới thiệu.
 * Đọc tham số ở TRÌNH DUYỆT: trang đã chuyển V3 không được đọc `searchParams` ([PS3-CO-02]). Chưa đăng nhập ⇒ trang giới thiệu như thường.
 */
import { useEffect, useRef, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { urlCongPhuHuynh } from "@/lib/email/mau-goc-gia-dinh/duong-dan-cong";
import { nhanQuaVaoTaiKhoan } from "@/lib/goc-gia-dinh/dung-qua-tai-khoan";
import { ghiSuKien } from "@/lib/goc-gia-dinh/su-kien";
import { duongTrongApp, layDauVuaBam, thamSoVaoCong, type QuaVaoCong } from "@/lib/goc-gia-dinh/vao-cong";
import { laySachDaChon } from "@/lib/tu-sach/sach-dang-chon";
import { useTaiKhoanTrang } from "./tai-khoan-context";
import "@/app/(public)/pub-design/ggd-vao-cong.css";

/** Ghi quà chậm thì vẫn đi tiếp: máy chủ vẫn xử lý xong yêu cầu đã gửi. */
const CHO_TOI_DA_MS = 2500;
const TEN: Record<QuaVaoCong, string> = { "tu-sach": "Tủ sách của gia đình", "suc-khoe": "Sổ sức khỏe của gia đình", disc: "Sổ DISC của gia đình" };

export function CauVaoCong({ qua, children }: { qua: QuaVaoCong; children: ReactNode }) {
  const tk = useTaiKhoanTrang();
  const q = useSearchParams();
  const di = q?.get("vao") === "cong" && tk?.kieu === "phu-huynh";
  const sachUrl = q?.get("sach") ?? null;
  const daDi = useRef(false);

  useEffect(() => {
    if (!di || daDi.current) return;
    daDi.current = true;
    ghiSuKien("module_enter", { tinhNang: qua });
    // Cuốn ba mẹ đang chọn trước khi đăng nhập: `sessionStorage` không theo sang host của Cổng, nên gắn vào đích ở đây.
    const sach = sachUrl ?? (qua === "tu-sach" ? (laySachDaChon()?.khoa ?? null) : null);
    const cong = urlCongPhuHuynh(window.location.hostname, `/${qua}`);
    const them = thamSoVaoCong({ sach });
    const sang = () => window.location.replace(cong ? `${cong}${them && `?${them}`}` : duongTrongApp(qua, { sach }));
    if (!layDauVuaBam(qua)) return sang();
    let xong = false;
    const mot = () => {
      if (xong) return;
      xong = true;
      sang();
    };
    window.setTimeout(mot, CHO_TOI_DA_MS);
    void nhanQuaVaoTaiKhoan(qua).then(mot);
  }, [di, qua, sachUrl]);

  if (!di) return children;
  return (
    <section className="ggd-vc-cho" role="status" data-testid="dang-vao-cong">
      <h1>Đang mở {TEN[qua]}</h1>
      <p>Nếu trang không tự chuyển, ba mẹ bấm nút dưới đây.</p>
      <a href={duongTrongApp(qua, { sach: sachUrl })}>Mở ngay</a>
    </section>
  );
}

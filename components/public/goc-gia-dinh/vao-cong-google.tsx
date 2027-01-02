"use client";
/**
 * NÚT CHÍNH của trang giới thiệu Tủ sách / Sức khỏe (Owner 29/12/2026: xem giá trị trước, rồi Google, rồi vào thẳng module trong Cổng).
 * Đứng SAU phần review / báo cáo mẫu; không popup, không ô nhập. Khách đã đăng nhập ⇒ nút mở thẳng module.
 * Bấm nút = đồng ý câu dùng dữ liệu in ngay dưới (cùng văn bản với nút «Nhận quà vào tài khoản»), KHÔNG phải đồng ý nhận tin hay lưu dữ liệu sức khỏe.
 */
import { ArrowRight, Check } from "lucide-react";
import { KhoiGoogle } from "@/components/public/v3/ui/khoi-google";
import { legalHref } from "@/lib/legal-pages";
import { duongKemDich } from "@/lib/auth/route-policy";
import { CAU_DANG_NHAP_GOOGLE, VAN_BAN_NHAN_BANG_TAI_KHOAN } from "@/lib/goc-gia-dinh/qua-tai-khoan-hop-dong";
import { ghiSuKien } from "@/lib/goc-gia-dinh/su-kien";
import { danhDauDuongVe, danhDauVuaBam, dichVaoCong, type QuaVaoCong } from "@/lib/goc-gia-dinh/vao-cong";
import { useTaiKhoanTrang } from "./tai-khoan-context";
import "@/app/(public)/pub-design/ggd-vao-cong.css";

const NUT = "g2-nut g2-nut--cta g2-nut--lon g2-nut--rong";
const HUA = ["Hoàn toàn miễn phí", "Không cần tạo mật khẩu", "Không cần điền form đăng ký dài"] as const;

export function VaoCongGoogle({ qua, nut, nutDaVao, coQua, gon = false, sach }: { /** Mã cuốn đang chọn (chỉ chữ số) để mở đúng cuốn đó trong Cổng. */ sach?: string | number | null; /** Bản gọn cho lời mời sớm giữa trang: bỏ dòng cam kết dài và lối email (lời mời cuối trang có đủ). */ gon?: boolean; qua: QuaVaoCong; /** Chữ trên nút khi là khách. */ nut: string; nutDaVao: string; /** Bộ quà của trang đang mời ⇒ bấm nút thì ghi bộ quà vào tài khoản. */ coQua: boolean }) {
  const tk = useTaiKhoanTrang();
  const dich = dichVaoCong(qua, { sach });
  const daVao = tk?.kieu === "phu-huynh";
  const google = tk?.kieu === "khach" ? tk.google : null;
  const bam = (e: React.MouseEvent) => {
    const nutBam = e.target instanceof Element ? e.target.closest("a, button") : null;
    const dangNhap = !!nutBam?.closest("[data-dang-nhap]");
    // Link Điều khoản / Chính sách không phải bước đăng nhập; lối email vẫn ghi quà nhưng không tính là bấm Google.
    if (!nutBam || (!dangNhap && !nutBam.closest("[data-loi-email]"))) return;
    ghiSuKien("portal_cta_click", { tinhNang: qua });
    if (dangNhap && !daVao) {
      ghiSuKien("auth_start", { tinhNang: qua });
      danhDauDuongVe();
    }
    if (coQua) danhDauVuaBam(qua);
  };
  return (
    <div className="ggd-vc" onClick={bam} data-testid="vao-cong">
      {google ? (
        // Ở host khác host gốc, nút Google chỉ là liên kết: đưa về đúng trang này ở host gốc thay vì trang đăng nhập trống.
        <KhoiGoogle nut={google.kieu === "lien-ket" ? { ...google, href: new URL(dich, google.href).href } : google} nhan={nut} ngan="" dich={dich} lop={{ khoi: "ggd-vc-khoi", nut: `${NUT} ggd-vc-google`, ngan: "" }} />
      ) : (
        <a className={NUT} data-dang-nhap="" href={daVao ? dich : duongKemDich("/login", dich)}>
          {daVao ? nutDaVao : nut.replace(" với Google", "")}
          <ArrowRight size={18} aria-hidden="true" />
        </a>
      )}
      {daVao ? null : (
        <ul className="ggd-vc-hua">
          {(google && !gon ? HUA : HUA.slice(0, 1)).map((h) => (
            <li key={h}>
              <Check size={16} aria-hidden="true" />
              {h}
            </li>
          ))}
        </ul>
      )}
      {!gon && tk?.kieu === "khach" && tk.google && tk.email ? (
        <a className="ggd-vc-email" data-loi-email="" href={duongKemDich("/kich-hoat", dich, { "dang-ky": "1" })}>
          Không dùng Google? Tiếp tục bằng email
        </a>
      ) : null}
      {coQua && !(daVao && tk.daCo.includes(qua)) ? <p className="ggd-vc-ghi">{daVao ? VAN_BAN_NHAN_BANG_TAI_KHOAN.xuLy : CAU_DANG_NHAP_GOOGLE}</p> : null}
      {daVao ? null : (
        <p className="ggd-vc-ghi">
          Đăng nhập là ba mẹ đồng ý với <a href={legalHref("dieu-khoan-su-dung")}>Điều khoản</a> và <a href={legalHref("chinh-sach-bao-mat")}>Chính sách bảo mật</a>.
        </p>
      )}
    </div>
  );
}

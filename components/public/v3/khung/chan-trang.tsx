import "./pub3-khung.css";
import "@/app/(public)/pub-design/pub3-khung.css";
import Image from "next/image";
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { CongTyBlock } from "@/components/public/cong-ty-block";
import type { CoCongThongTin } from "@/lib/cong-thong-tin/nav";
import { LEGAL_INDEX_SLUG, LEGAL_PAGES, legalHref } from "@/lib/legal-pages";
import { SATA_ROBO_CONTACT, SATA_ROBO_PHONE } from "@/lib/locations";
import { mucGocGiaDinh } from "@/lib/public/goc-gia-dinh";
import { GIO_LAM_VIEC } from "@/components/public/gio-lam-viec";
import { LOP_PUB3 } from "../nen/goc";
import { ChanTrangNhom, type NhomChan } from "./chan-trang-nhom";
import { coLoiVaoGio, type CoThuongMai } from "./nav";

/**
 * PS-v3 KHUNG — chân trang V3 (Figma «SR/Footer»). Server Component, KHÔNG đọc cờ: cờ cổng thông tin do layout truyền xuống.
 * Giữ ĐỦ phần pháp lý của repo (hồ sơ BCT): khối pháp nhân `CongTyBlock` (MST, cơ quan cấp, ngày cấp, địa chỉ, huy hiệu «Đã thông báo»)
 * và dải chính sách sinh từ `lib/legal-pages.ts` — KHÔNG gõ tay nhãn (hướng dẫn BCT đòi ghi đúng tên).
 * Lệch có chủ đích so với Figma (ghi ở thân PR): cột «Cửa hàng» chỉ có «Khoá online» và «Giỏ hàng», mỗi mục theo cờ của chính trang đó (`thuongMai`, layout truyền);
 * «Học cụ» ẩn theo BCT, «Đơn hàng» chưa có trang danh sách (chỉ `/thanh-toan/don/[ma]`); «Nhượng quyền», «Nhà đầu tư» chưa mở ⇒ không dựng liên kết chết; email, địa chỉ lấy từ `lib/locations` thay chữ giả của khung.
 */
/** lucide-react bản đang dùng không còn biểu tượng thương hiệu ⇒ vẽ hai nét đơn giản tại chỗ (cùng kiểu nét 2px với biểu tượng khác). */
const NET = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, focusable: false } as const;
function BieuTuongFacebook() {
  return (
    <svg {...NET}>
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </svg>
  );
}
function BieuTuongYoutube() {
  return (
    <svg {...NET}>
      <path d="M22.5 7.2a2.5 2.5 0 0 0-1.8-1.8C19 5 12 5 12 5s-7 0-8.7.4A2.5 2.5 0 0 0 1.5 7.2C1 8.9 1 12 1 12s0 3.1.5 4.8a2.5 2.5 0 0 0 1.8 1.8C5 19 12 19 12 19s7 0 8.7-.4a2.5 2.5 0 0 0 1.8-1.8c.5-1.7.5-4.8.5-4.8s0-3.1-.5-4.8z" />
      <path d="M10 15l5-3-5-3z" />
    </svg>
  );
}

const KHOA_HOC = [
  { nhan: "Sata3 · bộ Alpha", href: "/khoa-hoc/sata3" },
  { nhan: "Sata4 và Sata6 · bộ Beta", href: "/khoa-hoc/sata4" },
  { nhan: "Sata5 và Sata7 · bộ Intel", href: "/khoa-hoc/sata5" },
  { nhan: "Lập trình Robot 5 năm", href: "/khoa-hoc/laptrinhrobot" },
] as const;

const SATA_ROBO = [
  { nhan: "Về chúng tôi", href: "/ve-chung-toi" },
  { nhan: "Tin tức", href: "/tin-tuc" },
  { nhan: "Tuyển dụng", href: "/tuyen-dung" },
  { nhan: "Liên hệ", href: "/lien-he" },
] as const;

export function ChanTrangV3({ discEnabled, congThongTin, thuongMai, dauTu }: { discEnabled: boolean; congThongTin: CoCongThongTin; thuongMai: CoThuongMai; dauTu?: boolean }) {
  const goc = mucGocGiaDinh(discEnabled, congThongTin);
  const cuaHang = [
    ...(thuongMai.khoaOnline ? [{ nhan: "Khoá online", href: "/khoa-online" }] : []),
    ...(coLoiVaoGio(thuongMai) ? [{ nhan: "Giỏ hàng", href: "/gio-hang" }] : []),
  ];
  const nhom: NhomChan[] = [
    { tieuDe: "Khoá học", muc: KHOA_HOC },
    ...(cuaHang.length > 0 ? [{ tieuDe: "Cửa hàng", muc: cuaHang }] : []),
    ...(goc.length > 0 ? [{ tieuDe: "Góc gia đình", muc: goc.map((g) => ({ nhan: g.label, href: g.href })) }] : []),
    { tieuDe: "Sata Robo", muc: dauTu ? [...SATA_ROBO, { nhan: "Đầu tư", href: "/dau-tu" }] : SATA_ROBO },
  ];
  const c = SATA_ROBO_CONTACT;
  return (
    <div className={`${LOP_PUB3} pub-bo-khung`} data-pub3-khung="chan">
      <footer className="pub-ft">
        <div className="pub-ft-trong">
          <div className="pub-ft-tren">
            <div className="pub-ft-thuong-hieu">
              <span className="pub-hd-thuong">
                <Image src="/pub/7f3174f1b3c85f9cd78c9295c2624fe4.png" alt="" width={44} height={44} className="pub-hd-logo" style={{ width: 44, height: 44 }} />
                <span className="pub-hd-ten pub-t-h3">SATA ROBO</span>
              </span>
              <p className="pub-ft-mo-ta pub-t-small">Robotics và AI cho học sinh lớp 1 đến lớp 8 tại Đà Nẵng.</p>
              <p className="pub-ft-cong-ty pub-t-small">
                <strong className="pub-t-small-sb">{c.companyName.replace("Công ty Cổ phần", "CTCP")}</strong>
                <span>MST {c.businessCode}</span>
              </p>
              <p className="pub-ft-lien-he pub-t-small">
                <a href={`tel:${SATA_ROBO_PHONE.tho}`} className="pub-ft-dt pub-t-title-l">
                  {SATA_ROBO_PHONE.hien}
                </a>
                <a href={`mailto:${c.emails.general}`}>{c.emails.general}</a>
                <span>{GIO_LAM_VIEC}</span>
              </p>
              <div className="pub-ft-mang-xa-hoi">
                <a href={c.facebook} target="_blank" rel="noopener noreferrer" aria-label="Facebook Sata Robo" className="pub-ft-mxh">
                  <BieuTuongFacebook />
                </a>
                <a href={c.youtube} target="_blank" rel="noopener noreferrer" aria-label="YouTube Sata Robo" className="pub-ft-mxh">
                  <BieuTuongYoutube />
                </a>
                <a href={SATA_ROBO_PHONE.zalo} target="_blank" rel="noopener noreferrer" aria-label="Zalo Sata Robo" className="pub-ft-mxh">
                  <MessageCircle size={20} aria-hidden="true" />
                </a>
              </div>
            </div>
            <ChanTrangNhom nhom={nhom} />
          </div>

          {/* Thông tin pháp nhân bắt buộc (hồ sơ Bộ Công Thương): MST, cơ quan cấp, ngày cấp, địa chỉ, huy hiệu. */}
          <div className="pub-ft-phap-nhan">
            <CongTyBlock />
          </div>

          <hr className="pub-ft-ke" />
          <nav className="pub-ft-chinh-sach pub-t-caption" aria-label="Chính sách & điều khoản">
            <Link href={legalHref(LEGAL_INDEX_SLUG)}>Chính sách của website</Link>
            {LEGAL_PAGES.map((p) => (
              <Link key={p.slug} href={legalHref(p.slug)}>
                {p.label}
              </Link>
            ))}
            <Link href="/dieu-khoan-su-dung">Điều khoản sử dụng</Link>
            <Link href="/quyen-rieng-tu">Quyền riêng tư</Link>
          </nav>
          <p className="pub-ft-ban-quyen pub-t-caption">
            © {new Date().getFullYear()} {c.shortName}. Bảo lưu mọi quyền.
          </p>
        </div>
      </footer>
    </div>
  );
}

"use client";
/**
 * Hai khối «tài khoản» của phiếu nhận quà (Owner 27/12/2026: quà thuộc về tài khoản phụ huynh).
 *  - `NhanBangTaiKhoan`: phụ huynh ĐANG đăng nhập ⇒ một nút, không nhập gì, xong đi thẳng tới kho quà trong Cổng;
 *  - `MoiTaiKhoan`: khách ⇒ lời mời tài khoản miễn phí (phiếu SĐT vẫn là lối không cần tài khoản). Màn kết quả gọi qua `TaoTaiKhoanCta`, trang phiếu riêng qua `KhoiNhanQua`.
 */
import { useId, useRef, useState } from "react";
import { ArrowRight, TriangleAlert } from "lucide-react";
import { KhoiGoogle } from "@/components/public/v3/ui/khoi-google";
import { duongKemDich } from "@/lib/auth/route-policy";
import type { NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { nhanQuaVaoTaiKhoan } from "@/lib/goc-gia-dinh/dung-qua-tai-khoan";
import { CAU_DANG_NHAP_GOOGLE, LOI_MOI_TAI_KHOAN, NOI_THAT_VE_KET_QUA, NUT_NHAN_VAO_TAI_KHOAN, VAN_BAN_NHAN_BANG_TAI_KHOAN } from "@/lib/goc-gia-dinh/qua-tai-khoan-hop-dong";
import { ghiSuKien } from "@/lib/goc-gia-dinh/su-kien";
import type { TaiKhoanTrang } from "@/lib/goc-gia-dinh/tai-khoan-trang";
import { danhDauDuongVe } from "@/lib/goc-gia-dinh/vao-cong";
import { DUONG_KHO_QUA } from "@/lib/portal/kho-qua/hop-dong";
import { urlCongPhuHuynh } from "@/lib/email/mau-goc-gia-dinh/duong-dan-cong";

/** Kho quà trong Cổng theo môi trường; host lạ / máy dev ⇒ đường cùng host. */
const sangKhoQua = () => window.location.assign(urlCongPhuHuynh(window.location.hostname, "/qua-tang") ?? DUONG_KHO_QUA);

export function NhanBangTaiKhoan({
  nguon,
  daCo: daCoTruoc,
  oLai = false,
  dauBo,
  veLaiPhieu,
}: {
  nguon: NguonQua;
  /** Bộ này đã nằm trong tài khoản lúc mở trang. */
  daCo: boolean;
  /** Nhận xong đứng yên tại màn (DISC: kết quả chỉ nằm trong tab này). */
  oLai?: boolean;
  dauBo: React.ReactNode;
  /** Phiên đã hết ⇒ bày lại phiếu SĐT. */
  veLaiPhieu: () => void;
}) {
  const id = useId();
  const khoa = useRef(false);
  const [dangGui, setDangGui] = useState(false);
  const [loi, setLoi] = useState("");
  const [vuaNhan, setVuaNhan] = useState(false);
  const daCo = daCoTruoc || vuaNhan;

  async function nhan() {
    if (khoa.current) return;
    khoa.current = true;
    if (daCo) return sangKhoQua();
    // Cùng mốc với phiếu SĐT: thiếu là báo cáo phễu hụt mọi phụ huynh đang đăng nhập.
    ghiSuKien("gift_claim_click", { tinhNang: nguon });
    setDangGui(true);
    setLoi("");
    const kq = await nhanQuaVaoTaiKhoan(nguon);
    ghiSuKien(kq.ok ? "lead_submit_success" : "lead_submit_failure", { tinhNang: nguon });
    if (kq.ok) {
      ghiSuKien("gift_granted", { tinhNang: nguon });
      if (!oLai) return sangKhoQua();
      khoa.current = false;
      setDangGui(false);
      return setVuaNhan(true);
    }
    khoa.current = false;
    setDangGui(false);
    if (kq.ma === "CHUA_DANG_NHAP") return veLaiPhieu();
    setLoi(kq.thongBao);
  }

  return (
    <div className="g2-pn" data-testid="nhan-bang-tai-khoan">
      {dauBo}
      <p className="g2-body g2-pn-mo" role="status">
        {daCo ? "Bộ quà này đã có trong tài khoản của ba mẹ." : "Ba mẹ đang đăng nhập nên không cần nhập gì thêm. Bấm một lần, quà vào tài khoản và mở được trên mọi máy ba mẹ đăng nhập."}
      </p>
      {nguon === "disc" ? (
        <p className="g2-small" data-testid="hai-viec-disc">
          Gửi hồ sơ Robot của lượt làm bài về email là việc riêng, không đi cùng lượt nhận quà này và cần số điện thoại.
        </p>
      ) : null}
      {loi ? (
        <div className="g2-bao g2-bao--loi" role="alert">
          <TriangleAlert size={20} strokeWidth={1.8} aria-hidden="true" />
          <div>
            <b>Chưa nhận được</b>
            <span>{loi}</span>
          </div>
        </div>
      ) : null}
      <div className="g2-pn-hanh">
        {daCo ? null : (
          <p id={`${id}-md`} className="g2-small g2-pn-muc-dich">
            {VAN_BAN_NHAN_BANG_TAI_KHOAN.xuLy}
          </p>
        )}
        <button type="button" className="g2-nut g2-nut--cta g2-nut--lon g2-nut--rong" onClick={nhan} disabled={dangGui} aria-describedby={daCo ? undefined : `${id}-md`}>
          {dangGui ? "Đang mở quà…" : daCo ? "Mở kho quà" : NUT_NHAN_VAO_TAI_KHOAN}
          {dangGui ? null : <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}

/** `dich` sau đăng nhập phải là trang CÔNG KHAI (không phải `/portal`: ở host công khai PROD `/portal/**` bị đưa về trang chủ cổng, mất đích). */
export function MoiTaiKhoan({ nguon, khach, dich }: { nguon: NguonQua; khach: Extract<TaiKhoanTrang, { kieu: "khach" }>; dich: string }) {
  // Đo ở khung ngoài: `KhoiGoogle` dùng chung với /login và phải chạy được khi không có JavaScript.
  const batDau = (e: React.MouseEvent) => {
    if (!(e.target instanceof Element) || !e.target.closest("a, button")?.closest("[data-dang-nhap]")) return;
    ghiSuKien("portal_cta_click", { tinhNang: nguon });
    ghiSuKien("auth_start", { tinhNang: nguon });
    danhDauDuongVe();
  };
  return (
    <aside className="g2-pn" aria-label="Tài khoản gia đình miễn phí" data-testid="moi-tai-khoan" onClick={batDau}>
      {nguon === "disc" ? (
        <>
          <h2 className="g2-h2">Mời cả nhà cùng làm để hiểu nhau hơn</h2>
          <p className="g2-body">Đăng nhập, lưu kết quả này vào Sổ gia đình, rồi bố, mẹ và từng bé làm bài của mình. Sổ đặt kết quả của cả nhà cạnh nhau và gợi ý cách nói chuyện cho từng cặp.</p>
          <a className="g2-nut g2-nut--cta g2-nut--lon g2-nut--rong" data-dang-nhap="" href={duongKemDich("/login", dich)}>
            Đăng nhập để cả nhà cùng làm
            <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
          </a>
        </>
      ) : null}
      <p className="g2-body">{LOI_MOI_TAI_KHOAN}</p>
      <p className="g2-small" data-testid="noi-that-ket-qua">
        {NOI_THAT_VE_KET_QUA[nguon]}
      </p>
      {khach.google ? <KhoiGoogle nut={khach.google} nhan="Tiếp tục với Google" ngan="" dich={dich} lop={{ khoi: "g2-pn-khoi", nut: "g2-nut g2-nut--vien g2-nut--rong", ngan: "g2-goi-y" }} /> : null}
      {khach.google ? <p className="g2-goi-y">{CAU_DANG_NHAP_GOOGLE}</p> : null}
      {khach.email ? (
        <>
          <a className="g2-nut g2-nut--vien g2-nut--rong" href={duongKemDich("/kich-hoat", dich, { "dang-ky": "1" })}>
            Tiếp tục bằng email
          </a>
          {/* `docDinhDanh` (`lib/parents/tu-dang-ky.ts`) nhận MỘT trong hai; ô ở màn sau ghi «Số điện thoại … (hoặc email)». */}
          <p className="g2-goi-y">Ở màn sau, ba mẹ nhập email vào ô số điện thoại là được, không bắt buộc có số.</p>
        </>
      ) : null}
      <p className="g2-goi-y">Không bắt buộc. Chưa có tài khoản, ba mẹ vẫn dùng Góc gia đình như bình thường.</p>
    </aside>
  );
}

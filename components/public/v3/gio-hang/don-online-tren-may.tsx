"use client";

/**
 * Trang ĐƠN khoá online (`/thanh-toan/don/<mã>`): QR chuyển khoản THẬT + đếm ngược + tự hỏi trạng thái mỗi 5 giây.
 * Dữ liệu QR do server dựng (`qrChoDonOnline`): ảnh là ảnh chụp đã lưu, «Nội dung» ĐỌC RA TỪ ẢNH — chữ trên màn trùng chữ trong mã.
 * Tiền về (webhook SePay) ⇒ trạng thái đổi ⇒ tải lại trang để server vẽ màn thành công. QR hết hạn ⇒ tải lại ⇒ server phát mã mới.
 * Đếm ngược theo SỐ GIÂY CÒN LẠI do máy chủ tính + thời gian trôi kể từ lúc gắn — KHÔNG so với đồng hồ máy khách (đồng hồ lệch ⇒ tải lại liên tục).
 */
import { useEffect, useState } from "react";
import { Check, Clock, Copy, Hourglass, TriangleAlert } from "lucide-react";
import { trangThaiDonOnlineAction } from "@/lib/ban-khoa-online/actions";
import { Nut } from "../ui/nut";
import { CacBuoc } from "./cac-buoc";

export type DonOnlineDto = {
  ma: string;
  maDon: string;
  trangThai: "CHO_THANH_TOAN" | "DA_THANH_TOAN" | "DA_DONG";
  /** Đã thu VÀ mọi dòng khoá đã có quyền học. Đã thu mà false ⇒ quyền học chờ xử lý tay. */
  daKichHoat: boolean;
  tenCon: string;
  sdtChe: string;
  dong: { ten: string; so: string }[];
  tong: string;
  qr: { anh: string; noiDung: string; soTien: string; giayConLai: number; nganHang: string | null; soTaiKhoan: string; chuTaiKhoan: string } | null;
  loiQr: string | null;
};

const HOI_MOI_MS = 5000;

function dinhDangGiay(giay: number): string {
  const s = Math.max(0, giay);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function DonOnlineTrenMay({ d }: { d: DonOnlineDto }) {
  const [troi, setTroi] = useState(0); // giây đã trôi kể từ lúc gắn (máy chủ và lần vẽ đầu = 0 ⇒ không lệch hydrate)
  const [daChep, setDaChep] = useState<string | null>(null);

  useEffect(() => {
    if (d.trangThai !== "CHO_THANH_TOAN") return;
    let dung = false;
    const gan = Date.now();
    const dong = setInterval(() => setTroi(Math.floor((Date.now() - gan) / 1000)), 1000);
    const hoi = setInterval(async () => {
      const t = await trangThaiDonOnlineAction(d.ma).catch(() => "CHO_THANH_TOAN" as const);
      if (!dung && t !== "CHO_THANH_TOAN") window.location.reload();
    }, HOI_MOI_MS);
    return () => {
      dung = true;
      clearInterval(dong);
      clearInterval(hoi);
    };
  }, [d.ma, d.trangThai]);

  const conLaiGiay = d.qr ? d.qr.giayConLai - troi : 0;
  // Chỉ tải lại khi mã CÒN hạn lúc máy chủ vẽ rồi hết dần trên màn — máy chủ trả mã đã hết hạn (không xảy ra) cũng không lặp.
  const hetHan = d.qr ? d.qr.giayConLai > 0 && conLaiGiay <= 0 : false;
  useEffect(() => {
    if (hetHan) window.location.reload();
  }, [hetHan]);

  const chep = (nhan: string, v: string) => {
    void navigator.clipboard?.writeText(v).then(() => setDaChep(nhan), () => setDaChep(null));
  };

  const tomTat = (
    <aside className="pub-tt-don" aria-label={`Đơn ${d.maDon}`}>
      <h2 className="pub-tt-don-tieu-de pub-t-h3">ĐƠN {d.maDon}</h2>
      <ul className="pub-tt-don-ds">
        {d.dong.map((x) => (
          <li key={x.ten} className="pub-tt-don-dong">
            <div>
              <p className="pub-t-body-sb">{x.ten}</p>
              <p className="pub-t-caption">Học viên: {d.tenCon}</p>
            </div>
            <p className="pub-t-body-sb">{x.so}</p>
          </li>
        ))}
      </ul>
      <dl className="pub-tt-don-tien pub-t-body">
        <div className="pub-tt-don-tong">
          <dt className="pub-t-title">{d.trangThai === "DA_THANH_TOAN" ? "Đã thanh toán" : "Cần thanh toán"}</dt>
          <dd className="pub-t-title-l">{d.tong}</dd>
        </div>
      </dl>
    </aside>
  );

  if (d.trangThai === "DA_THANH_TOAN" && !d.daKichHoat) {
    return (
      <section className="pub-sec pub-tt" data-trang-thai="cho">
        <div className="pub-sec-trong">
          <CacBuoc hienTai={4} />
          <div className="pub-tt-than">
            <div className="pub-tt-ket-qua" role="status" data-testid="don-cho-kich-hoat">
              <span className="pub-tt-ket-qua-icon" data-loai="cho" aria-hidden="true">
                <Hourglass size={24} />
              </span>
              <h2 className="pub-t-h1">ĐÃ NHẬN THANH TOÁN</h2>
              <p className="pub-t-body">
                Sata Robo đã nhận tiền cho đơn {d.maDon}. Tài khoản học của học viên {d.tenCon} cần nhân viên kiểm tra trước khi kích hoạt — Sata Robo sẽ liên hệ ba mẹ qua số {d.sdtChe}.
              </p>
              <div className="pub-tt-hanh-dong">
                <Nut href="/lien-he?subject=khoa-online" kieu="chinh">
                  Liên hệ Sata Robo
                </Nut>
              </div>
            </div>
            {tomTat}
          </div>
        </div>
      </section>
    );
  }

  if (d.trangThai === "DA_THANH_TOAN") {
    return (
      <section className="pub-sec pub-tt" data-trang-thai="thanh-cong">
        <div className="pub-sec-trong">
          <CacBuoc hienTai={4} />
          <div className="pub-tt-than">
            <div className="pub-tt-ket-qua" role="status" data-testid="don-da-thanh-toan">
              <span className="pub-tt-ket-qua-icon" data-loai="thanh-cong" aria-hidden="true">
                <Check size={24} />
              </span>
              <h2 className="pub-t-h1">ĐÃ NHẬN THANH TOÁN</h2>
              <p className="pub-t-body">
                Khoá học được gắn cho học viên {d.tenCon}. Ba mẹ đăng nhập cổng học viên bằng số điện thoại {d.sdtChe} để vào học. Lần đầu đăng nhập, ba mẹ làm theo tin nhắn kích hoạt Sata Robo gửi tới số này.
              </p>
              <div className="pub-tt-hanh-dong">
                <Nut href="/login" kieu="toi">
                  Đăng nhập để vào học
                </Nut>
                <Nut href="/khoa-online" kieu="phu">
                  Xem khoá khác
                </Nut>
              </div>
            </div>
            {tomTat}
          </div>
        </div>
      </section>
    );
  }

  if (d.trangThai === "DA_DONG") {
    return (
      <section className="pub-sec pub-tt" data-trang-thai="het-han">
        <div className="pub-sec-trong">
          <div className="pub-tt-ket-qua" role="status">
            <span className="pub-tt-ket-qua-icon" data-loai="het-han" aria-hidden="true">
              <Clock size={24} />
            </span>
            <h2 className="pub-t-h1">ĐƠN ĐÃ ĐÓNG</h2>
            <p className="pub-t-body">Đơn {d.maDon} không còn nhận thanh toán. Ba mẹ chọn lại khoá và đặt đơn mới, hoặc liên hệ Sata Robo nếu đã chuyển khoản.</p>
            <div className="pub-tt-hanh-dong">
              <Nut href="/khoa-online" kieu="chinh">
                Chọn lại khoá
              </Nut>
              <Nut href="/lien-he?subject=khoa-online" kieu="phu">
                Liên hệ Sata Robo
              </Nut>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const dongTT = (nhan: string, giaTri: string, coChep = false) => (
    <div className="pub-tt-qr-dong">
      <dt className="pub-t-small">{nhan}</dt>
      <dd className="pub-t-body-sb">{giaTri}</dd>
      {coChep ? (
        <button type="button" className="pub-tt-chep pub-t-small-sb" aria-label={`Chép ${nhan.toLowerCase()}`} onClick={() => chep(nhan, giaTri)}>
          <Copy size={14} aria-hidden="true" /> {daChep === nhan ? "Đã chép" : "Chép"}
        </button>
      ) : null}
    </div>
  );

  return (
    <section className="pub-sec pub-tt" data-trang-thai="qr">
      <div className="pub-sec-trong">
        <CacBuoc hienTai={3} />
        <div className="pub-tt-than">
          <div className="pub-tt-qr">
            {d.qr ? (
              <>
                <p className="pub-tt-han pub-t-small-sb" role="status">
                  <Clock size={16} aria-hidden="true" /> Mã QR còn hiệu lực {dinhDangGiay(conLaiGiay)}. Hết giờ, trang sẽ hiện mã mới.
                </p>
                <div className="pub-tt-qr-than">
                  <figure className="pub-tt-qr-hinh">
                    {/* Ảnh VietQR động (img.vietqr.io) — ảnh chụp đã lưu ở phiên QR; không qua tối ưu ảnh vì URL đổi theo số tiền + nội dung. */}
                    <img src={d.qr.anh} alt={`Mã QR chuyển khoản ${d.qr.soTien} cho đơn ${d.maDon}`} width={280} height={280} className="pub-tt-qr-khung pub-tt-qr-anh" data-testid="don-qr-anh" />
                    <figcaption className="pub-t-small">Quét bằng ứng dụng ngân hàng, giữ nguyên nội dung chuyển khoản</figcaption>
                  </figure>
                  <dl className="pub-tt-qr-tt">
                    <div className="pub-tt-qr-so-tien">
                      <dt className="pub-t-caption">Số tiền</dt>
                      <dd className="pub-t-h2">{d.qr.soTien}</dd>
                    </div>
                    {d.qr.nganHang ? dongTT("Ngân hàng", d.qr.nganHang) : null}
                    {dongTT("Số tài khoản", d.qr.soTaiKhoan, true)}
                    {dongTT("Chủ tài khoản", d.qr.chuTaiKhoan)}
                    {dongTT("Nội dung", d.qr.noiDung, true)}
                  </dl>
                </div>
                <p className="pub-t-caption">
                  <Hourglass size={14} aria-hidden="true" /> Trang này tự cập nhật khi Sata Robo nhận được tiền. Chuyển khoản tay thì ghi ĐÚNG nội dung trên để hệ thống nhận ra đơn.
                </p>
              </>
            ) : (
              <p className="pub-o-loi pub-t-body" role="alert">
                <TriangleAlert size={16} aria-hidden="true" />
                <span>{d.loiQr ?? "Chưa hiện được mã QR — vui lòng tải lại trang."}</span>
              </p>
            )}
          </div>
          {tomTat}
        </div>
      </div>
    </section>
  );
}

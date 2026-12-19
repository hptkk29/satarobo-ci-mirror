/**
 * Thanh toán — các màn THUẦN nhận DTO (Figma «Thanh toán · Desktop/Tablet/Mobile»: Chỉ khoá online · Lỗi nhập · Hoá đơn công ty · Chọn VNPAY · Chuyển sang VNPAY · QR chuyển khoản · Chờ xác nhận ·
 * Thành công · Thất bại · Hết hạn).
 * RANH GIỚI (A3, MASTER): file này KHÔNG có logic tiền, KHÔNG gọi mạng, KHÔNG đọc cờ / phiên. Số tiền, tài khoản ngân hàng, mã QR, mã đơn, tên học viên… là DỮ LIỆU người gọi đưa vào.
 * Trang THẬT `/thanh-toan` chỉ dùng `ThanhToanChuaMo` (không ô nhập, không QR); các màn còn lại chỉ dựng ở `/test-ui/pub3/thanh-toan` (production ⇒ 404) bằng DTO GIẢ.
 * Các nút ở đây là `type="button"` không có hành động: nối thanh toán thật là việc của Workstream A (ADR 0005), qua `capQuyenHoc` + cổng thanh toán hiện có.
 */
import { Check, Clock, Copy, Hourglass, TriangleAlert, X } from "lucide-react";
import type { ReactNode } from "react";
import { DuongDan } from "../ui/duong-dan";
import { Nut } from "../ui/nut";
import { ONhap } from "../ui/o-nhap";
import { CacBuoc } from "./cac-buoc";

export type DongDonDto = { ten: string; phu: string; so: string };
export type TomTatDonDto = { dong: DongDonDto[]; tamTinh: string; phuTamTinh?: string | null; phi?: { nhan: string; phu?: string | null; so: string } | null; tong: string; donVi?: string | null };

function TomTatDon({ tieuDe, t, nhanTong, children }: { tieuDe: string; t: TomTatDonDto; nhanTong: string; children?: ReactNode }) {
  return (
    <aside className="pub-tt-don" aria-label={tieuDe}>
      <h2 className="pub-tt-don-tieu-de pub-t-h3">{tieuDe}</h2>
      <ul className="pub-tt-don-ds">
        {t.dong.map((d) => (
          <li key={d.ten} className="pub-tt-don-dong">
            <div>
              <p className="pub-t-body-sb">{d.ten}</p>
              <p className="pub-t-caption">{d.phu}</p>
            </div>
            <p className="pub-t-body-sb">{d.so}</p>
          </li>
        ))}
      </ul>
      <dl className="pub-tt-don-tien pub-t-body">
        <div>
          <dt>
            Tạm tính {t.phuTamTinh ? <span className="pub-t-caption">{t.phuTamTinh}</span> : null}
          </dt>
          <dd>{t.tamTinh}</dd>
        </div>
        {t.phi ? (
          <div>
            <dt>
              {t.phi.nhan} {t.phi.phu ? <span className="pub-t-caption">{t.phi.phu}</span> : null}
            </dt>
            <dd>{t.phi.so}</dd>
          </div>
        ) : null}
        <div className="pub-tt-don-tong">
          <dt className="pub-t-title">{nhanTong}</dt>
          <dd className="pub-t-title-l">{t.tong}</dd>
        </div>
      </dl>
      {t.donVi ? <p className="pub-tt-don-don-vi pub-t-caption">{t.donVi}</p> : null}
      {children}
    </aside>
  );
}

// ─── Trang thật: cổng «chưa mở» ───────────────────────────────────────────────

/** `hrefGio`: chỉ truyền khi trang giỏ hàng ĐANG MỞ (cờ đích bật); không thì không vẽ nút quay lại giỏ. */
export function ThanhToanChuaMo({ hrefTuVan, hrefGio }: { hrefTuVan: string; hrefGio?: string }) {
  return (
    <section className="pub-sec pub-tt" data-trang-thai="chua-mo">
      <div className="pub-sec-trong">
        <CacBuoc hienTai={2} />
        <div className="pub-tt-chua-mo" role="status">
          <span className="pub-tt-chua-mo-icon" aria-hidden="true">
            <Clock size={24} />
          </span>
          <h2 className="pub-t-h2">THANH TOÁN TRỰC TUYẾN CHƯA MỞ</h2>
          <p className="pub-t-body">
            Sata Robo chưa mở thanh toán trực tuyến cho khoá online. Ba mẹ có thể để lại thông tin ở trang liên hệ để được tư vấn đặt khoá. Giỏ hàng vẫn được giữ trên máy này.
          </p>
          <div className="pub-tt-hanh-dong">
            <Nut href={hrefTuVan} kieu="chinh" muiTen>
              Nhờ tư vấn đặt khoá
            </Nut>
            {hrefGio ? (
              <Nut href={hrefGio} kieu="phu">
                Quay lại giỏ hàng
              </Nut>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── Bước 2: thông tin ────────────────────────────────────────────────────────

export type ThanhToanThongTinDto = {
  hocVien: { khoa: string; ten: string; ma: string }[];
  phuongThuc: { id: string; ten: string; phu: string; chon: boolean }[];
  hoaDon: { xuatCongTy: boolean; email: string; tenCongTy?: string; maSoThue?: string };
  /** Lỗi từng ô, theo `id` ô: câu hướng dẫn cụ thể. */
  loi?: Partial<Record<"email" | "tenCongTy" | "maSoThue" | "dongY", string>>;
  tomTat: TomTatDonDto;
  tongNut: string;
  ghiChuDongY: string;
  daDongY: boolean;
};

export function ThanhToanThongTin({ d }: { d: ThanhToanThongTinDto }) {
  return (
    <section className="pub-sec pub-tt" data-trang-thai="thong-tin">
      <div className="pub-sec-trong">
        <CacBuoc hienTai={2} />
        <div className="pub-tt-than">
          <div className="pub-tt-form">
            <fieldset className="pub-tt-nhom">
              <legend className="pub-t-h3">HỌC VIÊN NHẬN KHOÁ</legend>
              <ul className="pub-tt-hv">
                {d.hocVien.map((h) => (
                  <li key={h.khoa}>
                    <span className="pub-t-small">{h.khoa}</span>
                    <span className="pub-t-body-sb">
                      {h.ten} · {h.ma}
                    </span>
                  </li>
                ))}
              </ul>
            </fieldset>
            <fieldset className="pub-tt-nhom">
              <legend className="pub-t-h3">THANH TOÁN BẰNG</legend>
              <div className="pub-tt-chon" role="radiogroup" aria-label="Phương thức thanh toán">
                {d.phuongThuc.map((p) => (
                  <label key={p.id} className="pub-tt-chon-muc" data-chon={p.chon ? "" : undefined}>
                    <input type="radio" name="phuong-thuc" value={p.id} defaultChecked={p.chon} />
                    <span>
                      <span className="pub-t-body-sb">{p.ten}</span>
                      <span className="pub-t-caption">{p.phu}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="pub-tt-nhom">
              <legend className="pub-t-h3">HOÁ ĐƠN ĐIỆN TỬ</legend>
              <label className="pub-tt-tich pub-t-body">
                <input type="checkbox" defaultChecked={d.hoaDon.xuatCongTy} />
                <span>Xuất hoá đơn cho công ty</span>
              </label>
              {d.hoaDon.xuatCongTy ? (
                <>
                  <ONhap id="tt-ten-cong-ty" nhan="Tên công ty" required defaultValue={d.hoaDon.tenCongTy} loi={d.loi?.tenCongTy} />
                  <ONhap id="tt-mst" nhan="Mã số thuế" required defaultValue={d.hoaDon.maSoThue} inputMode="numeric" loi={d.loi?.maSoThue} />
                </>
              ) : null}
              <ONhap id="tt-email" nhan="Email nhận hoá đơn" type="email" defaultValue={d.hoaDon.email} placeholder="email@vidu.vn" loi={d.loi?.email} goiY="Hoá đơn điện tử gửi về email sau khi thanh toán thành công." />
            </fieldset>
          </div>
          <TomTatDon tieuDe="ĐƠN HÀNG" t={d.tomTat} nhanTong="Tổng cộng">
            <label className="pub-tt-tich pub-t-small">
              <input type="checkbox" defaultChecked={d.daDongY} aria-invalid={d.loi?.dongY ? true : undefined} />
              <span>{d.ghiChuDongY}</span>
            </label>
            {d.loi?.dongY ? (
              <p className="pub-o-loi pub-t-caption" role="alert">
                <TriangleAlert size={16} aria-hidden="true" />
                <span>{d.loi.dongY}</span>
              </p>
            ) : null}
            <button type="button" className="pub-nut pub-nut--chinh pub-nut--lon">
              <span>{d.tongNut}</span>
            </button>
          </TomTatDon>
        </div>
      </div>
    </section>
  );
}

// ─── Bước 3: QR chuyển khoản / chuyển sang cổng thẻ ───────────────────────────

export type ThanhToanQrDto = {
  conLai: string;
  soTien: string;
  nganHang: string;
  soTaiKhoan: string;
  chuTaiKhoan: string;
  noiDung: string;
  ghiChu: string;
  maDon: string;
  tomTat: TomTatDonDto;
};

export function ThanhToanQr({ d }: { d: ThanhToanQrDto }) {
  const dong = (nhan: string, giaTri: string, chep = false) => (
    <div className="pub-tt-qr-dong">
      <dt className="pub-t-small">{nhan}</dt>
      <dd className="pub-t-body-sb">{giaTri}</dd>
      {chep ? (
        <button type="button" className="pub-tt-chep pub-t-small-sb" aria-label={`Chép ${nhan.toLowerCase()}`}>
          <Copy size={14} aria-hidden="true" /> Chép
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
            <p className="pub-tt-han pub-t-small-sb" role="status">
              <Clock size={16} aria-hidden="true" /> Còn {d.conLai} để hoàn tất thanh toán.
            </p>
            <div className="pub-tt-qr-than">
              <figure className="pub-tt-qr-hinh">
                <div className="pub-tt-qr-khung" role="img" aria-label="Mã QR chuyển khoản (ảnh minh hoạ ở trang kiểm)" />
                <figcaption className="pub-t-small">Quét bằng ứng dụng ngân hàng, giữ nguyên nội dung chuyển khoản</figcaption>
              </figure>
              <dl className="pub-tt-qr-tt">
                <div className="pub-tt-qr-so-tien">
                  <dt className="pub-t-caption">Số tiền</dt>
                  <dd className="pub-t-h2">{d.soTien}</dd>
                </div>
                {dong("Ngân hàng", d.nganHang)}
                {dong("Số tài khoản", d.soTaiKhoan, true)}
                {dong("Chủ tài khoản", d.chuTaiKhoan)}
                {dong("Nội dung", d.noiDung, true)}
              </dl>
            </div>
            <p className="pub-t-caption">{d.ghiChu}</p>
            <div className="pub-tt-hanh-dong">
              <button type="button" className="pub-nut pub-nut--chinh">
                <span>Tôi đã chuyển khoản</span>
              </button>
              <button type="button" className="pub-nut pub-nut--phu">
                <span>Đổi sang thẻ, ví</span>
              </button>
            </div>
          </div>
          <TomTatDon tieuDe={`ĐƠN ${d.maDon}`} t={d.tomTat} nhanTong="Cần thanh toán" />
        </div>
      </div>
    </section>
  );
}

export function ThanhToanChuyenCong({ tenCong, soTien }: { tenCong: string; soTien: string }) {
  return (
    <section className="pub-sec pub-tt" data-trang-thai="chuyen-cong">
      <div className="pub-sec-trong">
        <CacBuoc hienTai={3} />
        <div className="pub-tt-chua-mo" role="status" aria-live="polite">
          <span className="pub-tt-chua-mo-icon" aria-hidden="true">
            <Hourglass size={24} />
          </span>
          <h2 className="pub-t-h2">ĐANG CHUYỂN SANG {tenCong.toUpperCase()}</h2>
          <p className="pub-t-body">Ba mẹ vui lòng không đóng trang. Số tiền cần thanh toán: {soTien}.</p>
        </div>
      </div>
    </section>
  );
}

// ─── Bước 4: kết quả ──────────────────────────────────────────────────────────

export type KetQuaDto =
  | { loai: "cho"; tieuDe: string; moTa: string }
  | { loai: "thanh-cong"; thoiGian: string; tieuDe: string; moTa: string; khoa: { ten: string; hocVien: string; han: string }[] }
  | { loai: "that-bai" | "het-han"; tieuDe: string; moTa: string; lyDo?: string | null };

export function KetQuaThanhToan({ d }: { d: KetQuaDto }) {
  const icon = d.loai === "thanh-cong" ? <Check size={24} /> : d.loai === "cho" ? <Hourglass size={24} /> : d.loai === "het-han" ? <Clock size={24} /> : <X size={24} />;
  return (
    <section className="pub-sec pub-tt" data-trang-thai={d.loai}>
      <div className="pub-sec-trong">
        <CacBuoc hienTai={d.loai === "thanh-cong" ? 4 : 3} />
        <div className="pub-tt-ket-qua" role={d.loai === "that-bai" ? "alert" : "status"}>
          <span className="pub-tt-ket-qua-icon" data-loai={d.loai} aria-hidden="true">
            {icon}
          </span>
          {d.loai === "thanh-cong" ? <p className="pub-tt-thoi-gian pub-t-small-sb">{d.thoiGian}</p> : null}
          <h2 className="pub-t-h1">{d.tieuDe}</h2>
          <p className="pub-t-body">{d.moTa}</p>
          {d.loai === "that-bai" || d.loai === "het-han" ? d.lyDo ? <p className="pub-tt-ly-do pub-t-small">{d.lyDo}</p> : null : null}
          {d.loai === "thanh-cong" ? (
            <ul className="pub-tt-khoa">
              {d.khoa.map((k) => (
                <li key={k.ten}>
                  <div>
                    <p className="pub-t-body-sb">{k.ten}</p>
                    <p className="pub-t-small">
                      {k.hocVien} · học tới {k.han}
                    </p>
                  </div>
                  <span className="pub-nut pub-nut--toi" aria-hidden="true">
                    <span>Vào học</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="pub-tt-hanh-dong">
            {d.loai === "thanh-cong" ? (
              <>
                <Nut href="/portal" kieu="toi">
                  Xem đơn trong cổng phụ huynh
                </Nut>
                <Nut href="/" kieu="phu">
                  Về trang chủ
                </Nut>
              </>
            ) : d.loai === "cho" ? (
              <DuongDan href="/gio-hang" className="pub-t-small-sb">
                Về giỏ hàng
              </DuongDan>
            ) : (
              <>
                <Nut href="/gio-hang" kieu="chinh">
                  Quay lại giỏ hàng
                </Nut>
                <Nut href="/lien-he" kieu="phu">
                  Liên hệ tư vấn
                </Nut>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

"use client";

/**
 * Bước «Thông tin» của thanh toán THẬT: ghép giỏ trong trình duyệt với BẢNG GIÁ server đưa xuống, nhận thông tin phụ huynh + học viên,
 * rồi gọi Server Action `datDonKhoaOnlineAction`. Giá ở đây CHỈ để hiển thị — máy chủ tính lại theo slug khi tạo đơn.
 * Tạo đơn xong ⇒ bỏ các khoá đã đặt khỏi giỏ và chuyển sang trang đơn `/thanh-toan/don/<mã>` (QR + trạng thái).
 */
import { useState, useTransition, type FormEvent } from "react";
import { TriangleAlert } from "lucide-react";
import { datDonKhoaOnlineAction } from "@/lib/ban-khoa-online/actions";
import { DuongDan } from "../ui/duong-dan";
import { ONhap } from "../ui/o-nhap";
import { CacBuoc } from "./cac-buoc";
import { dinhDangVnd, ghepGio, tamTinh, type MucBangGia } from "./gio";
import { useGio, xoaKhoiGio } from "./kho-gio";

type Props = { bangGia: MucBangGia[]; loiBangGia: boolean; hrefGio: string; hrefTuVan: string; hrefDieuKhoan: string };

export function DatDonTrenMay({ bangGia, loiBangGia, hrefGio, hrefTuVan, hrefDieuKhoan }: Props) {
  const luu = useGio();
  const [dangGui, batDau] = useTransition();
  const [loi, setLoi] = useState<string | null>(null);
  const [loiO, setLoiO] = useState<Record<string, string>>({});

  if (luu === null) return <KhungTrangThai tieuDe="ĐANG TẢI GIỎ HÀNG" moTa="Vui lòng chờ trong giây lát." />;
  if (loiBangGia) return <KhungTrangThai tieuDe="CHƯA ĐỌC ĐƯỢC BẢNG GIÁ" moTa="Vui lòng tải lại trang sau ít phút." href={hrefTuVan} nhan="Nhờ tư vấn đặt khoá" />;
  const { dong } = ghepGio(luu, bangGia);
  const muaDuoc = dong.filter((d) => d.gia && !d.sapMo);
  if (muaDuoc.length === 0) return <KhungTrangThai tieuDe="GIỎ HÀNG ĐANG TRỐNG" moTa="Chọn khoá online trước khi thanh toán." href={hrefGio} nhan="Về giỏ hàng" />;
  const tong = tamTinh(muaDuoc).so;

  function gui(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const s = (k: string) => String(f.get(k) ?? "");
    const lop = s("lopCon");
    const vao = {
      khoa: muaDuoc.map((d) => d.id),
      tenPhuHuynh: s("tenPhuHuynh"),
      sdt: s("sdt"),
      email: s("email"),
      diaChi: s("diaChi"),
      tenCon: s("tenCon"),
      lopCon: lop ? Number(lop) : null,
      dongY: f.get("dongY") === "on",
      website: s("website"),
    };
    setLoi(null);
    setLoiO({});
    batDau(async () => {
      const kq = await datDonKhoaOnlineAction(vao);
      if (!kq.ok) {
        setLoi(kq.thongBao);
        setLoiO(kq.loiO ?? {});
        return;
      }
      for (const d of muaDuoc) xoaKhoiGio(d.id);
      window.location.assign(`/thanh-toan/don/${encodeURIComponent(kq.ma)}`);
    });
  }

  return (
    <section className="pub-sec pub-tt" data-trang-thai="thong-tin">
      <div className="pub-sec-trong">
        <CacBuoc hienTai={2} />
        <form className="pub-tt-than" onSubmit={gui} noValidate>
          <div className="pub-tt-form">
            <fieldset className="pub-tt-nhom" disabled={dangGui}>
              <legend className="pub-t-h3">PHỤ HUYNH</legend>
              <ONhap id="tt-ten-ph" name="tenPhuHuynh" nhan="Họ tên phụ huynh" required autoComplete="name" loi={loiO.tenPhuHuynh} />
              <ONhap id="tt-sdt" name="sdt" nhan="Số điện thoại" required type="tel" inputMode="tel" autoComplete="tel" loi={loiO.sdt} goiY="Dùng số này để đăng nhập cổng học viên sau khi thanh toán." />
              <ONhap id="tt-email" name="email" nhan="Email" type="email" autoComplete="email" placeholder="email@vidu.vn" loi={loiO.email} goiY="Để Sata Robo gửi hoá đơn điện tử cho đơn này." />
              <ONhap id="tt-dia-chi" name="diaChi" nhan="Địa chỉ" required autoComplete="street-address" placeholder="Số nhà, đường, phường/xã, tỉnh/thành phố" loi={loiO.diaChi} goiY="In trên hoá đơn điện tử của đơn này." />
            </fieldset>
            <fieldset className="pub-tt-nhom" disabled={dangGui}>
              <legend className="pub-t-h3">HỌC VIÊN NHẬN KHOÁ</legend>
              <ONhap id="tt-ten-con" name="tenCon" nhan="Họ tên học viên" required loi={loiO.tenCon} goiY="Nếu bé đã học ở Sata Robo, ghi đúng họ tên như hồ sơ để vào chung tài khoản." />
              <ONhap id="tt-lop" name="lopCon" nhan="Lớp" type="number" inputMode="numeric" min={1} max={12} loi={loiO.lopCon} />
            </fieldset>
            <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }} />
          </div>
          <aside className="pub-tt-don" aria-label="Đơn hàng">
            <h2 className="pub-tt-don-tieu-de pub-t-h3">ĐƠN HÀNG</h2>
            <ul className="pub-tt-don-ds">
              {muaDuoc.map((d) => (
                <li key={d.id} className="pub-tt-don-dong">
                  <div>
                    <p className="pub-t-body-sb">{d.ten}</p>
                    <p className="pub-t-caption">{d.nhan}</p>
                  </div>
                  <p className="pub-t-body-sb">{d.gia?.hien}</p>
                </li>
              ))}
            </ul>
            <dl className="pub-tt-don-tien pub-t-body">
              <div className="pub-tt-don-tong">
                <dt className="pub-t-title">Tổng cộng</dt>
                <dd className="pub-t-title-l">{dinhDangVnd(tong)}</dd>
              </div>
            </dl>
            <p className="pub-tt-don-don-vi pub-t-caption">Giá cuối do hệ thống tính khi tạo đơn. Thanh toán bằng chuyển khoản ngân hàng (quét QR).</p>
            <label className="pub-tt-tich pub-t-small">
              <input type="checkbox" name="dongY" aria-invalid={loiO.dongY ? true : undefined} disabled={dangGui} />
              <span>
                Tôi đã đọc và đồng ý <DuongDan href={hrefDieuKhoan}>điều khoản mua khoá học online</DuongDan>.
              </span>
            </label>
            {loiO.dongY ? (
              <p className="pub-o-loi pub-t-caption" role="alert">
                <TriangleAlert size={16} aria-hidden="true" />
                <span>{loiO.dongY}</span>
              </p>
            ) : null}
            {loi ? (
              <p className="pub-o-loi pub-t-caption" role="alert" data-testid="dat-don-loi">
                <TriangleAlert size={16} aria-hidden="true" />
                <span>{loi}</span>
              </p>
            ) : null}
            <button type="submit" className="pub-nut pub-nut--chinh pub-nut--lon" disabled={dangGui} data-testid="dat-don-gui">
              <span>{dangGui ? "Đang tạo đơn…" : `Thanh toán ${dinhDangVnd(tong)}`}</span>
            </button>
          </aside>
        </form>
      </div>
    </section>
  );
}

function KhungTrangThai({ tieuDe, moTa, href, nhan }: { tieuDe: string; moTa: string; href?: string; nhan?: string }) {
  return (
    <section className="pub-sec pub-tt">
      <div className="pub-sec-trong">
        <div className="pub-tt-chua-mo" role="status" aria-live="polite">
          <h2 className="pub-t-h2">{tieuDe}</h2>
          <p className="pub-t-body">{moTa}</p>
          {href && nhan ? (
            <DuongDan href={href} className="pub-t-small-sb">
              {nhan}
            </DuongDan>
          ) : null}
        </div>
      </div>
    </section>
  );
}

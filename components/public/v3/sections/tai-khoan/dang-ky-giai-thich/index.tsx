/**
 * /dang-ky = TRANG GIẢI THÍCH (quyết định MASTER A3): Sata Robo KHÔNG có tự đăng ký. Tài khoản phụ huynh do trung tâm cấp, ba mẹ KÍCH HOẠT ở /kich-hoat rồi đăng nhập ở /login
 * (luồng thật — xem `app/(auth)/login/login-form.tsx`). Figma «Tài khoản · Đăng ký» (biểu mẫu tạo tài khoản, OTP Zalo/SMS, Google) KHÔNG dựng vì không có luồng phía sau.
 * Không biểu mẫu, không ô nhập, không dữ liệu cá nhân; chỉ ba liên kết thật.
 */
import { Nut } from "../../../ui/nut";
import { DuongDan } from "../../../ui/duong-dan";

export type DangKyGiaiThichProps = {
  buoc: { tieuDe: string; moTa: string }[];
  nhanKichHoat: string;
  hrefKichHoat: string;
  nhanTuVan: string;
  hrefTuVan: string;
  nhanDangNhap: string;
  hrefDangNhap: string;
};

export function DangKyGiaiThich({ props }: { props: DangKyGiaiThichProps; data: Readonly<Record<string, unknown>> }) {
  return (
    <section className="pub-sec pub-tk" aria-labelledby="pub-tk-tieu-de">
      <div className="pub-sec-trong pub-tk-trong">
        <h2 id="pub-tk-tieu-de" className="pub-t-h2 pub-tk-tieu-de">
          TÀI KHOẢN PHỤ HUYNH ĐƯỢC TRUNG TÂM CẤP
        </h2>
        <ol className="pub-tk-buoc">
          {props.buoc.map((b, i) => (
            <li key={b.tieuDe} className="pub-tk-buoc-muc">
              <span className="pub-tk-buoc-so pub-t-title" aria-hidden="true">
                {i + 1}
              </span>
              <div>
                <h3 className="pub-t-title">{b.tieuDe}</h3>
                <p className="pub-t-body">{b.moTa}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="pub-tk-hanh-dong">
          <Nut href={props.hrefKichHoat} kieu="chinh" muiTen>
            {props.nhanKichHoat}
          </Nut>
          <Nut href={props.hrefTuVan} kieu="phu">
            {props.nhanTuVan}
          </Nut>
        </div>
        <p className="pub-tk-da-co pub-t-body">
          <DuongDan href={props.hrefDangNhap} className="pub-tk-lk">
            {props.nhanDangNhap}
          </DuongDan>
        </p>
      </div>
    </section>
  );
}

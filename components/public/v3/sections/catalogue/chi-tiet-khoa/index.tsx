/**
 * Chi tiết khoá Online (Figma «Khoá online · chi tiết»): cột trái ảnh bìa (khung giữ chỗ — kho media riêng tư chưa có URL công khai), cột phải trạng thái bán, tên, mô tả, giá, hành động.
 * KHÔNG chạm tiền: giá là hai trường của khoá (niêm yết / giá bán) định dạng sẵn ở binding; hành động mua là «Nhờ tư vấn đặt khoá» → /lien-he (đường đơn / thanh toán thuộc
 * Workstream A, ADR 0005). Trạng thái phụ thuộc người xem (đã đăng nhập, đã có khoá, chưa có hồ sơ con, giỏ) CHƯA có: trang giữ ISR, không đọc phiên.
 */
import { Check, ChevronRight, Clock, GraduationCap, Lock } from "lucide-react";
import type { ChiTietKhoaOnlineDto, KetQua } from "@/lib/public-site/bindings/khoa-online";
import { DuongDan } from "../../../ui/duong-dan";
import { KhungAnh } from "../../../ui/khung-anh";
import { Nut } from "../../../ui/nut";
import { ThanhHanhDong } from "../../../ui/thanh-hanh-dong";
import { NutThemGio } from "../../../gio-hang/nut-them-gio";

export type ChiTietKhoaProps = { duongDan: { nhan: string; href?: string }[]; nhanTuVan: string; nhanHocThu: string; nhanDemBai: string; nhanKhongGia: string; coGioHang: boolean; nhanThemGio: string };

export function ChiTietKhoa({ props, data }: { props: ChiTietKhoaProps; data: Readonly<Record<string, unknown>> }) {
  const kq = data["catalogue.chi-tiet"] as KetQua<ChiTietKhoaOnlineDto> | undefined;
  if (!kq || kq.trangThai !== "ok") return null;
  const k = kq.du;
  const hrefTuVan = `/lien-he?subject=khoa-online&product=${encodeURIComponent(k.slug)}`;
  const diem = [k.lop, k.hanThang ? `Truy cập ${k.hanThang} tháng` : null, k.soBai > 0 ? `${k.soBai} ${props.nhanDemBai}` : null, k.thoiLuong].filter((x): x is string => Boolean(x));
  return (
    <section className="pub-sec pub-ctk">
      <div className="pub-sec-trong">
        <nav aria-label="Đường dẫn" className="pub-ctk-vun">
          <ol className="pub-vun">
            {props.duongDan.map((m, i) => {
              const cuoi = i === props.duongDan.length - 1;
              return (
                <li key={`${m.nhan}-${i}`} className={cuoi ? "pub-vun-muc pub-vun-muc--cuoi pub-t-small-sb" : "pub-vun-muc pub-t-small"}>
                  {m.href && !cuoi ? <DuongDan href={m.href}>{m.nhan}</DuongDan> : <span aria-current={cuoi ? "page" : undefined}>{m.nhan}</span>}
                  {cuoi ? null : <ChevronRight size={14} aria-hidden="true" />}
                </li>
              );
            })}
          </ol>
        </nav>
      </div>
      <div className="pub-sec-trong pub-ctk-trong">
        <div className="pub-ctk-anh">
          <KhungAnh tiLe="lon" url={k.anhBia} alt={k.ten} sizes="(max-width: 1023px) 100vw, 720px" />
        </div>
        <div className="pub-ctk-chu">
          <p className={k.sapMo ? "pub-ctk-trang-thai pub-ctk-trang-thai--sap pub-t-small-sb" : "pub-ctk-trang-thai pub-t-small-sb"}>
            {k.sapMo ? <Clock size={14} aria-hidden="true" /> : <Check size={14} aria-hidden="true" />}
            <span>{k.sapMo ?? "Đang bán"}</span>
            {k.soBaiHocThu > 0 ? <span> · {k.soBaiHocThu} bài học thử</span> : null}
          </p>
          {k.danhMuc ? <p className="pub-t-small pub-ctk-danh-muc">{k.danhMuc.ten}</p> : null}
          <h1 className="pub-ctk-ten pub-t-h1">{k.ten}</h1>
          {k.moTa ? <p className="pub-ctk-mo-ta pub-t-body">{k.moTa}</p> : null}
          <p className="pub-ctk-gia">
            {k.gia ? (
              <>
                <span className="pub-ctk-gia-hien pub-t-num">{k.gia.hien}</span>
                {k.gia.goc ? <s className="pub-ctk-gia-goc pub-t-small">{k.gia.goc}</s> : null}
              </>
            ) : (
              <span className="pub-ctk-gia-hien pub-t-title-l">{props.nhanKhongGia}</span>
            )}
          </p>
          <div className="pub-ctk-hanh-dong">
            {props.coGioHang && k.gia && !k.sapMo ? <NutThemGio id={k.slug} nhan={props.nhanThemGio} /> : null}
            <Nut href={hrefTuVan} kieu="chinh">
              {props.nhanTuVan}
            </Nut>
            {k.baiHocThuDau ? (
              <Nut href={`/khoa-online/${k.slug}/hoc-thu`} kieu="phu">
                {props.nhanHocThu}
              </Nut>
            ) : null}
          </div>
          <ul className="pub-ctk-diem">
            {diem.map((d) => (
              <li key={d} className="pub-t-small">
                <GraduationCap size={16} aria-hidden="true" />
                <span>{d}</span>
              </li>
            ))}
            {k.tienQuyet ? (
              <li className="pub-t-small">
                <Lock size={16} aria-hidden="true" />
                <span>
                  {k.tienQuyet.bat ? "Cần hoàn thành trước: " : "Nên học trước: "}
                  <DuongDan href={`/khoa-online/${k.tienQuyet.slug}`} className="pub-ctk-lk">
                    {k.tienQuyet.ten}
                  </DuongDan>
                </span>
              </li>
            ) : null}
          </ul>
        </div>
      </div>
      <ThanhHanhDong nhan="Học phí" so={k.gia?.hien} hanhDong={{ nhan: props.nhanTuVan, href: hrefTuVan }} />
    </section>
  );
}

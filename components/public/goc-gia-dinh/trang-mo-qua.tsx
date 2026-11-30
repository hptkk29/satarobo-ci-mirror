/**
 * Màn MỞ QUÀ: Robot chính thức + lời báo quà → MỘT món chính có hình xem trước của chính nó → các món còn lại là hàng gọn bấm được cả hàng
 * → cách lưu và mở lại. Chỉ vẽ món đang bật (`boQua` đã áp cấu hình quản trị ở `page.tsx`, nơi cũng gác thẻ `sr_qua`).
 * Không phiếu, không lời mời tư vấn, không nút giả, không món «sắp có».
 */
import type { ReactNode } from "react";
import Link from "next/link";
import { DUONG_DAN_MON_QUA, type BoQua, type LoaiMonQua, type MonQua, type NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { TUOI_THE_QUA_GIAY } from "@/lib/goc-gia-dinh/the-qua";
import { RENDERER_QUA } from "./qua/registry";
import { NutLinkMoLai } from "./nut-link-mo-lai";
import { GhiDauDaNhan } from "./ghi-dau-da-nhan";
import { HAN_LINK_MO_LAI_NGAY } from "@/lib/goc-gia-dinh/han-link-mo-lai";
import { DauQuaDisc, GhiChuHoSo, KhungXemTruoc, RobotChung, XemTruocHoSo } from "./trang-mo-qua-may";
import "@/app/(public)/pub-design/goc-gia-dinh-mo-qua.css";

/** Mỗi món nói rõ mở ra để làm gì. */
export const CACH_DUNG: Record<LoaiMonQua, string> = { xem: "Đọc trên web", in: "Xem và in", anh: "Tải ảnh về máy", choi: "Chơi trên web" };
const TRANG_NHAN_QUA: Record<NguonQua, string> = { disc: "trang Khám phá DISC", "suc-khoe": "trang Sức khỏe cả nhà", "tu-sach": "trang Tủ sách gia đình" };
const NUT: Record<LoaiMonQua, string> = { xem: "Mở đọc", in: "Mở để xem và in", anh: "Mở để tải ảnh", choi: "Chơi ngay" };

/** Hồ sơ Robot là món duy nhất dựng từ kết quả đang nằm trong tab ⇒ đứng đầu bộ DISC, kèm lời dặn lưu. */
const MON_HO_SO = { nguon: "disc", id: "ho-so-robot" } as const;
const laHoSo = (nguon: NguonQua, m: MonQua) => nguon === MON_HO_SO.nguon && m.id === MON_HO_SO.id;

/** Bề rộng dựng thật của trang thu nhỏ (px): món chính đọc lướt được, hình nhỏ chỉ cần nhận ra trang. */
const RONG_CHINH = 520;
const RONG_NHO = 440;

/** Hình xem trước là CHÍNH phần hiển thị của món. Trò chơi không dựng sẵn ở đây (nó chạy và đo lượt chơi) ⇒ sticker chính thức. */
function XemTruoc({ nguon, mon, nho = false }: { nguon: NguonQua; mon: MonQua; nho?: boolean }) {
  const NoiDung = mon.loai === "choi" ? undefined : RENDERER_QUA[nguon][mon.id];
  if (!NoiDung) {
    return (
      <div className={nho ? "ggd-mo-sticker" : "ggd-mo-xem ggd-mo-bia"} aria-hidden="true">
        <img src={`/portal/sticker/${mon.loai === "choi" ? "may-tinh" : "qua"}.webp`} alt="" />
      </div>
    );
  }
  const rong = nho ? RONG_NHO : RONG_CHINH;
  const noiDung: ReactNode = <NoiDung mon={mon} />;
  return laHoSo(nguon, mon) ? (
    <XemTruocHoSo rong={rong} nho={nho}>
      {noiDung}
    </XemTruocHoSo>
  ) : (
    <KhungXemTruoc rong={rong} nho={nho}>
      {noiDung}
    </KhungXemTruoc>
  );
}

const MuiTen = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m9 6 6 6-6 6" />
  </svg>
);

export function TrangMoQua({ boQua, duongDanMoLai, hanLinkNgay = HAN_LINK_MO_LAI_NGAY, hanMayNgay = Math.floor(TUOI_THE_QUA_GIAY / 86_400) }: {
  boQua: BoQua;
  /** Số ngày thẻ của bộ này trên MÁY NÀY còn lại (máy mở bằng link ngắn hơn hạn thường — QA L7-07). */
  hanMayNgay?: number;
  /** Link mở lại đã ký (OD-07); null ⇒ không bày nút. */
  duongDanMoLai?: string | null;
  /** Số ngày link CÒN dùng được (bộ mở bằng link thì ít hơn hạn thường). */
  hanLinkNgay?: number;
}) {
  const nguon = boQua.nguon;
  const chinh = boQua.mon.find((m) => laHoSo(nguon, m)) ?? boQua.mon[0];
  const conLai = boQua.mon.filter((m) => m !== chinh);
  const duongDan = (m: MonQua) => DUONG_DAN_MON_QUA(nguon, m.id);

  if (!chinh) {
    return (
      <section className="wrap ggd-qua ggd-mo">
        <div className="ggd-mo-trong">
          <RobotChung />
          <h1>Chưa có món nào để mở</h1>
          <p>Bộ «{boQua.ten}» hiện chưa có món nào đang mở. Anh chị lưu dấu trang này nếu muốn xem lại.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="wrap ggd-qua ggd-mo">
      <GhiDauDaNhan nguon={nguon} />
      <header className="ggd-mo-dau">
        {nguon === "disc" ? (
          <DauQuaDisc />
        ) : (
          <div className="ggd-mo-robot">
            <RobotChung />
          </div>
        )}
        <h1>Món quà của con đã sẵn sàng!</h1>
        <p className="ggd-mo-phu">
          Bộ «{boQua.ten}», {boQua.mon.length} món. Mở dùng được ngay.
        </p>
      </header>

      <div className="ggd-mo-than">
        <div className="ggd-mo-chinh" data-testid="ggd-mon-chinh">
          <div className="ggd-mo-to">
            <XemTruoc nguon={nguon} mon={chinh} />
            {/* Bấm vào hình cũng mở; bàn phím và trình đọc màn hình dùng nút bên dưới nên không lặp lối vào. */}
            <Link className="ggd-mo-phu-lk" href={duongDan(chinh)} prefetch={false} tabIndex={-1} aria-hidden="true" />
          </div>
          <h2>{chinh.ten}</h2>
          <p className="ggd-mo-cach">
            <b>{CACH_DUNG[chinh.loai]}</b> · {chinh.quyMo}
          </p>
          <Link className="btn btn-acc ggd-mo-nut" href={duongDan(chinh)} prefetch={false}>
            {NUT[chinh.loai]}
          </Link>
          {/* Hồ sơ: lời dặn theo đúng thứ đang có trên máy thay cho câu mô tả chung của danh mục. */}
          {laHoSo(nguon, chinh) ? <GhiChuHoSo /> : <p>{chinh.moTa}</p>}
        </div>

        <div>
          {conLai.length > 0 ? (
            <div className="ggd-mo-con">
              <h2>{conLai.length} món nữa trong bộ</h2>
              <ul className="ggd-mo-ds">
                {conLai.map((m) => (
                  <li key={m.id} className="ggd-mo-hang">
                    <XemTruoc nguon={nguon} mon={m} nho />
                    <div className="ggd-mo-chu">
                      <h3>
                        <Link className="ggd-mo-lk" href={duongDan(m)} prefetch={false}>
                          {m.ten}
                        </Link>
                      </h3>
                      <p>
                        <b>{CACH_DUNG[m.loai]}</b> · {m.quyMo}
                      </p>
                    </div>
                    <MuiTen />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="ggd-mo-luu">
            <h2>Lưu và mở lại</h2>
            <p>Cách chắc nhất: lưu dấu trang này để mở lại trên đúng máy và trình duyệt này.</p>
            {/* Đúng hai lối đang có: thanh `ThanhQuaDaNhan` đầu trang tính năng và mục trong menu (`LoiVaoQuaTrongMenu`), đều đọc thẻ `sr_qua`. */}
            <p>Cũng mở lại được bằng nút «Mở quà đã nhận» ở đầu {TRANG_NHAN_QUA[nguon]} và trong mục «Góc gia đình» trên menu.</p>
            <p>
              Máy này giữ quyền mở quà {hanMayNgay < 1 ? "chưa tới 1 ngày nữa" : `tối đa ${hanMayNgay} ngày`}. Đổi máy, dùng tab ẩn danh hoặc xoá dữ liệu duyệt web thì{" "}
              {duongDanMoLai ? "mở lại bằng link sao chép ở dưới." : "cần nhận lại."}
            </p>
            {duongDanMoLai ? <NutLinkMoLai duongDan={duongDanMoLai} hanNgay={hanLinkNgay} /> : null}
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Khung phát bài học Online (Figma «SR/Online Player»: Chưa phát · Đang phát · Đang tải · Bài bị khoá · Lỗi phát; Desktop 16:9 / Mobile).
 * THUẦN, KHÔNG phát gì: kho video có kiểm soát CHƯA mở (BLOCKED_INFRA, ADR 0005) nên trang THẬT không dùng khung này — bài VIDEO học thử vẫn hiện thông báo «chưa mở».
 * Đây là ĐIỂM NỐI cho lúc kho video mở: nhận DTO trạng thái; nút là `type="button"`, không có nguồn video, không URL media. Chỉ dựng ở `/test-ui/pub3/catalogue?v=trinh-phat-…`.
 */
import { Lock, Pause, Play, RefreshCw, TriangleAlert } from "lucide-react";
import { Nut } from "./nut";
import "./pub3-loc.css";

export type TrinhPhatDto =
  | { trangThai: "chua-phat"; tenBai: string; nhan?: string; thoiLuong?: string }
  | { trangThai: "dang-phat"; tenBai: string; nhan?: string; hienTai: string; tong: string; phanTram: number }
  | { trangThai: "dang-tai"; tenBai: string; nhan?: string; nhanTai: string }
  | { trangThai: "bi-khoa"; tieuDe: string; moTa: string; nhanNut: string; hrefNut: string }
  | { trangThai: "loi-phat"; tieuDe: string; moTa: string; nhanThu: string };

export function TrinhPhatOnline({ d }: { d: TrinhPhatDto }) {
  const dau =
    "tenBai" in d ? (
      <p className="pub-tp-dau pub-t-small-sb">
        <span>{d.tenBai}</span>
        {d.nhan ? <span className="pub-tp-nhan pub-t-caption">{d.nhan}</span> : null}
      </p>
    ) : null;
  return (
    <div className="pub-tp" data-trang-thai={d.trangThai} role="group" aria-label="Khung phát bài học">
      {dau}
      {d.trangThai === "chua-phat" ? (
        <>
          <button type="button" className="pub-tp-phat" aria-label="Phát bài học">
            <Play size={28} aria-hidden="true" />
          </button>
          {d.thoiLuong ? <p className="pub-tp-gio pub-t-caption">{d.thoiLuong}</p> : null}
        </>
      ) : null}
      {d.trangThai === "dang-phat" ? (
        <div className="pub-tp-dieu-khien">
          <div className="pub-tp-thanh" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(d.phanTram)} aria-label="Tiến độ phát">
            <span style={{ width: `${Math.min(100, Math.max(0, d.phanTram))}%` }} />
          </div>
          <div className="pub-tp-hang pub-t-caption">
            <button type="button" className="pub-tp-nut" aria-label="Tạm dừng">
              <Pause size={16} aria-hidden="true" />
            </button>
            <span>
              {d.hienTai} / {d.tong}
            </span>
          </div>
        </div>
      ) : null}
      {d.trangThai === "dang-tai" ? (
        <p className="pub-tp-giua pub-t-small" role="status">
          <RefreshCw size={18} aria-hidden="true" /> {d.nhanTai}
        </p>
      ) : null}
      {d.trangThai === "bi-khoa" ? (
        <div className="pub-tp-giua pub-tp-giua--cot">
          <Lock size={20} aria-hidden="true" />
          <p className="pub-t-title">{d.tieuDe}</p>
          <p className="pub-t-small">{d.moTa}</p>
          <Nut href={d.hrefNut} kieu="chinh">
            {d.nhanNut}
          </Nut>
        </div>
      ) : null}
      {d.trangThai === "loi-phat" ? (
        <div className="pub-tp-giua pub-tp-giua--cot" role="alert">
          <TriangleAlert size={20} aria-hidden="true" />
          <p className="pub-t-title">{d.tieuDe}</p>
          <p className="pub-t-small">{d.moTa}</p>
          <button type="button" className="pub-nut pub-nut--anh">
            <span>{d.nhanThu}</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

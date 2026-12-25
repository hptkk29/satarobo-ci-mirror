import { Clock, ShieldCheck, TriangleAlert } from "lucide-react";
import { docMuc } from "@/lib/public-site/noi-dung-trang";
import { hieuUng } from "../../../hieu-ung/lop";
import "../pub3-nha-dau-tu.css";

const NHAN_TRANG_THAI = { "da-xac-minh": "Đã xác minh", "dang-xac-minh": "Đang xác minh", "chua-cong-bo": "Chưa công bố" } as const;
const BIEU_TUONG = { "da-xac-minh": ShieldCheck, "dang-xac-minh": Clock, "chua-cong-bo": Clock } as const;
const SO_DONG_MAC_DINH = 3;

/** «Mở bảng đầy đủ» không JS: checkbox + nhãn; dòng từ thứ N+1 ẩn tới khi chọn (nội dung vẫn có trong HTML). */
export function ChiSo({ data }: { props: Record<string, never>; data: Readonly<Record<string, unknown>> }) {
  const d = docMuc("nha-dau-tu", "chi-so", data["nha-dau-tu"]);
  if (!d) return null;
  const hien = d.soDongHienNgay ?? SO_DONG_MAC_DINH;
  const con = Math.max(0, d.dong.length - hien);
  return (
    <section className={`pub-khoi pub-khoi--vien pub-ndt-chi-so ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-khoi-trong">
        <h2 className="pub-t-d2 pub-ndt-h2">{d.tieuDe}</h2>
        {d.canhBao ? (
          <div className="pub-ndt-canh-bao" role="note">
            <TriangleAlert size={20} aria-hidden="true" />
            <div>
              <p className="pub-t-body-sb">{d.canhBao.tieuDe}</p>
              <p className="pub-t-small">{d.canhBao.moTa}</p>
            </div>
          </div>
        ) : null}
        {con > 0 ? <input type="checkbox" id="pub-ndt-mo-bang" className="pub-ndt-radio" aria-label="Mở bảng đầy đủ" /> : null}
        <div className="pub-ndt-bang" tabIndex={0} role="region" aria-label={d.tieuDe}>
          <table>
            <caption className="pub-ndt-an-nhan">{d.tieuDe}</caption>
            <thead>
              <tr>
                <th scope="col" className="pub-t-small-sb">
                  Chỉ số
                </th>
                <th scope="col" className="pub-t-small-sb">
                  Giá trị
                </th>
                <th scope="col" className="pub-t-small-sb">
                  Nguồn · ngày trích xuất
                </th>
                <th scope="col" className="pub-t-small-sb">
                  Trạng thái
                </th>
              </tr>
            </thead>
            <tbody>
              {d.dong.map((r, i) => {
                const Icon = BIEU_TUONG[r.trangThai];
                return (
                  <tr key={`${i}-${r.chiSo}`} className={i >= hien ? "pub-ndt-dong--an" : undefined}>
                    <th scope="row" className="pub-t-body-sb">
                      {r.chiSo}
                    </th>
                    <td className={r.giaTri ? "pub-t-body" : "pub-t-body pub-ndt-chua"}>{r.giaTri ?? "Chưa công bố"}</td>
                    <td className="pub-t-small">{r.nguon ?? "—"}</td>
                    <td>
                      <span className={`pub-ndt-the pub-ndt-the--${r.trangThai} pub-t-caption`}>
                        <Icon size={14} aria-hidden="true" />
                        {NHAN_TRANG_THAI[r.trangThai]}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {con > 0 ? (
          <div className="pub-ndt-mo-hang">
            <label htmlFor="pub-ndt-mo-bang" className="pub-nut pub-nut--phu pub-ndt-mo-nut">
              <span>Mở bảng đầy đủ</span>
            </label>
            <span className="pub-t-small pub-ndt-con">Còn {con} chỉ số</span>
          </div>
        ) : null}
      </div>
    </section>
  );
}

/** Quà B: 21 hoạt động STEM tại nhà — mỗi trang A4 hai hoạt động. */
import { HOAT_DONG_STEM } from "@/lib/goc-gia-dinh/qua/tu-sach-stem";
import { chiaNhom, TrangA4 } from "./trang-a4";

export function QuaStem() {
  const trang = chiaNhom(HOAT_DONG_STEM, 2);
  return (
    <>
      {trang.map((ds, i) => (
        <TrangA4 key={i} nhan="21 hoạt động STEM tại nhà" so={i + 1} tong={trang.length}>
          {ds.map((h, j) => (
            <section key={h.id} className="tsq-hd">
              <h2>
                {i * 2 + j + 1}. {h.ten}
              </h2>
              <p className="tsq-meta">
                {h.tuoi} · khoảng {h.phut} phút · {h.canNguoiLon ? "CẦN người lớn làm cùng" : "con tự làm được, người lớn để mắt"}
              </p>
              <p>
                <b>Mục tiêu:</b> {h.mucTieu}
              </p>
              <p>
                <b>Chuẩn bị:</b> {h.vatLieu.join(" · ")}
              </p>
              <ol>
                {h.buoc.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ol>
              <p>
                <b>Hỏi con:</b> {h.hoi.join(" ")}
              </p>
              <p>
                <b>Vì sao vậy?</b> {h.viSao}
              </p>
              <p className="tsq-an-toan">
                <b>An toàn:</b> {h.anToan}
              </p>
            </section>
          ))}
        </TrangA4>
      ))}
    </>
  );
}

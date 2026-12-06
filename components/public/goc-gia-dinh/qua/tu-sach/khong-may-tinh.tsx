/** Quà D: bài lập trình không cần máy tính — mỗi trang hai bài, đáp án tách trang cuối. */
import { BAI_KHONG_MAY, vietChuongTrinh, type BaiKhongMay } from "@/lib/goc-gia-dinh/qua/tu-sach-khong-may";
import { chiaNhom, LuoiRobot, TrangA4 } from "./trang-a4";

const Cho = ({ chu }: { chu: string }) => <p className="tsq-tra-loi">{chu}</p>;

function Than({ b }: { b: BaiKhongMay }) {
  switch (b.kieu) {
    case "sap-xep":
      return (
        <>
          <ul>
            {b.buoc.map((s) => (
              <li key={s.ma}>
                <b>{s.ma}.</b> {s.chu}
              </li>
            ))}
          </ul>
          <Cho chu="Thứ tự đúng:" />
        </>
      );
    case "tim-duong":
      return (
        <>
          <LuoiRobot ban={b.ban} />
          <Cho chu="Các lệnh của con:" />
          <Cho chu="" />
        </>
      );
    case "doan-dich":
      return (
        <>
          <LuoiRobot ban={b.ban} anTram />
          <p className="tsq-lenh">{vietChuongTrinh(b.ct)}</p>
          <Cho chu="Robot dừng ở cột …, hàng …" />
        </>
      );
    case "go-loi":
      return (
        <>
          <LuoiRobot ban={b.ban} />
          <ol className="tsq-lenh">
            {b.saiCt.map((l, i) => (
              <li key={i}>{vietChuongTrinh([l])}</li>
            ))}
          </ol>
          <Cho chu="Lệnh sai là số …, đổi thành …" />
        </>
      );
    case "rut-gon":
      return (
        <>
          <LuoiRobot ban={b.ban} />
          <p className="tsq-lenh">{vietChuongTrinh(b.dai)}</p>
          <Cho chu="Viết gọn: Lặp … lần ( … )" />
        </>
      );
    case "may-phan-loai":
      return (
        <>
          <p className="tsq-lenh">Thẻ số: {b.so.join(" · ")}</p>
          <Cho chu="Hộp A:" />
          <Cho chu="Hộp B:" />
          <Cho chu="Hộp C:" />
        </>
      );
    case "doi-cho":
      return (
        <>
          <p className="tsq-lenh">Hàng thẻ: {b.day.join("   ")}</p>
          <Cho chu="Số lượt ít nhất:" />
        </>
      );
    case "doan-so":
      return <Cho chu="Cách đoán của con và số lượt nhiều nhất:" />;
  }
}

const CHU_GIAI_LUOI = "Ô sọc là chướng ngại · ▲▶▼◀ là Robot (mũi tam giác là hướng đang nhìn) · ⚡ là trạm năng lượng.";

function dapAnCua(b: BaiKhongMay): string {
  switch (b.kieu) {
    case "sap-xep":
      return b.dapAn;
    case "tim-duong":
      return `Một cách: ${vietChuongTrinh(b.mau)}`;
    case "doan-dich":
      return `Cột ${b.dapAn[0]}, hàng ${b.dapAn[1]}`;
    case "go-loi":
      return `Lệnh số ${b.viTriSai} đổi thành «${vietChuongTrinh([b.sua])}»`;
    case "rut-gon":
      return vietChuongTrinh(b.gon);
    case "may-phan-loai":
      return `A: ${b.dapAn.A.join(", ")} · B: ${b.dapAn.B.join(", ")} · C: ${b.dapAn.C.join(", ")}`;
    case "doi-cho":
      return `${b.dapAn} lượt`;
    case "doan-so":
      return `Nhiều nhất ${b.dapAn} lượt`;
  }
}

export function QuaKhongMayTinh() {
  const trang = chiaNhom(BAI_KHONG_MAY, 2);
  const trangDap = chiaNhom(BAI_KHONG_MAY, 10);
  const tong = trang.length + trangDap.length;
  return (
    <>
      {trang.map((ds, i) => (
        <TrangA4 key={i} nhan="Lập trình không cần máy tính" so={i + 1} tong={tong}>
          {i === 0 ? <p className="tsq-ghi">Chỉ cần bút chì. Mẹo: lấy cục tẩy làm Robot và đi thử từng lệnh. {CHU_GIAI_LUOI}</p> : null}
          {ds.map((b, j) => (
            <section key={b.id} className="tsq-bai">
              <h2>
                Bài {i * 2 + j + 1}. {b.ten}
              </h2>
              <p className="tsq-meta">Kỹ năng: {b.kyNang}</p>
              <p>{b.de}</p>
              <Than b={b} />
            </section>
          ))}
        </TrangA4>
      ))}
      {trangDap.map((ds, i) => (
        <TrangA4 key={i} nhan="Đáp án" so={trang.length + i + 1} tong={tong}>
          <h2>Đáp án và giải thích</h2>
          <ol className="tsq-dap">
            {ds.map((b) => (
              <li key={b.id}>
                <b>
                  {b.ten}: {dapAnCua(b)}.
                </b>{" "}
                {b.giaiThich}
              </li>
            ))}
          </ol>
        </TrangA4>
      ))}
    </>
  );
}

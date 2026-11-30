"use client";

/**
 * Màn kết quả V2 — mọi CHỮ nói về con người đến từ máy chủ (config của engine); tệp này chỉ viết tiêu đề mục và lời dẫn giao diện.
 * Biểu đồ: danh sách có tên + số đọc được bằng trình đọc màn hình; thanh màu chỉ để nhìn.
 *
 * Thứ tự đọc: Robot + xu hướng → cảnh báo độ tin cậy → biểu đồ + câu rào → ba ý (mỗi ý MỘT câu ngắn sẵn có của engine, nguyên văn, không cắt)
 * → việc tối nay → lời mời quà (`loiMoiQua`, sau khi phụ huynh đã nhận giá trị) → phần còn lại gập, đủ chữ, mở ra khi in.
 */
import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import type { KetQuaCongKhai, KetQuaMotNguoi, MaNhom, NhomHienThi } from "@/lib/disc/ket-qua-cong-khai/kieu";
import { CHI_GHI_DIEM_MAN, doanCuaXuHuong, docTheoDiem, ghepDoiTheoDiem, theCoNhanDinh, type CachDoc } from "@/lib/disc/chu-theo-diem";
import { ANH_ROBOT } from "./robot";

type Duoc = Extract<KetQuaMotNguoi, { ok: true }>;

export const CAU_KHONG_CHAN_DOAN =
  "Đây không phải chẩn đoán tâm lý, cũng không đo thông minh hay năng lực. Kết quả mô tả xu hướng ở thời điểm làm bài, không phải nhãn cố định: trẻ đang lớn thì hồ sơ còn đổi.";

export function BieuDoXuHuong({ diem, nhom, aiDo }: { diem: Duoc["diem"]; nhom: readonly NhomHienThi[]; aiDo: string }) {
  const tomTat = nhom.map((n) => `${n.ten} ${diem[n.ma]}`).join(", ");
  return (
    <figure style={{ margin: 0 }} aria-label={`Biểu đồ xu hướng của ${aiDo}: ${tomTat}, trên thang 0 đến 100.`}>
      <ul className="dv2-bieu">
        {nhom.map((n) => (
          <li key={n.ma} className={`dv2-cot r${n.ma}`}>
            <span>
              {n.ma} · {n.ten}
            </span>
            <span className="so">{diem[n.ma]}</span>
            <span className="tr" aria-hidden="true">
              <i style={{ width: `${diem[n.ma]}%` }} />
            </span>
          </li>
        ))}
      </ul>
      <figcaption className="dv2-nho">Thang 0–100 cho từng xu hướng. Bốn số này so với nhau trong chính hồ sơ này, không phải phần trăm và không so với ai khác.</figcaption>
    </figure>
  );
}

function AnhRobot({ maList }: { maList: readonly MaNhom[] }) {
  return (
    <div className={`dv2-kq-anh${maList.length === 2 ? " hai" : maList.length > 2 ? " nhieu" : ""}`}>
      {maList.map((ma) => (
        <PubAnh key={ma} id={ANH_ROBOT[ma]} alt="" sizes="(max-width: 480px) 46vw, 200px" priority />
      ))}
    </div>
  );
}

function CanhBao({ ds }: { ds: readonly string[] }) {
  return ds.length ? (
    <div className="dnote am" role="note">
      <span>{ds.join(" ")}</span>
    </div>
  ) : null;
}

const DS = ({ ds }: { ds: readonly string[] }) => (
  <ul>
    {ds.map((c) => (
      <li key={c}>{c}</li>
    ))}
  </ul>
);

/** Một mục gập: tiêu đề + dấu mở (CSS vẽ). Chữ vẫn nằm đủ trong trang. */
function Gap({ ten, children, testId }: { ten: string; children: ReactNode; testId?: string }) {
  return (
    <details className="dv2-gap" data-testid={testId}>
      <summary>{ten}</summary>
      <div className="dv2-gap-than">{children}</div>
    </details>
  );
}

/**
 * Ba ý đầu: mỗi ý là MỘT chuỗi trọn của engine — không tách câu, không cắt, không `line-clamp`. Có Robot nổi bật thì lấy dòng tóm tắt của
 * nhóm đứng đầu cùng một câu nên nói và một câu nên tránh; phổ đều không gán nhóm ⇒ chính là ba câu để hỏi con. Đầu bảng dưới giữa thang
 * không có ý nào chọn theo xu hướng ⇒ chỉ còn câu sự thật về điểm.
 */
function BaY({ cd }: { cd: CachDoc }) {
  const lk = cd.loiKhuyen;
  const dau = cd.vietCho;
  const y =
    lk && dau
      ? [
          { nhan: `Xu hướng ${dau.ten}`, chu: dau.motDong },
          { nhan: "Thử nói", chu: lk.cauNenNoi[0] ?? "" },
          { nhan: "Nên tránh", chu: lk.cauNenTranh[0] ?? "" },
        ].filter((x) => x.chu)
      : [];
  if (y.length > 0) {
    return (
      <section aria-label="Ba ý chính">
        <dl className="dv2-ba-y" data-testid="disc-v2-ba-y">
          {y.map((x) => (
            <div key={x.nhan}>
              <dt>{x.nhan}</dt>
              <dd>{x.chu}</dd>
            </div>
          ))}
        </dl>
        {cd.ghiChuDongDinh ? <p className="dv2-nho">{cd.ghiChuDongDinh}</p> : null}
      </section>
    );
  }
  return cd.cauHoi.length > 0 ? (
    <section data-testid="disc-v2-ba-y">
      <h2>Ba câu để hỏi con tối nay</h2>
      <DS ds={cd.cauHoi} />
    </section>
  ) : (
    <p data-testid="disc-v2-chi-diem">{cd.cauThay}</p>
  );
}

/** Phần đầu: thứ phụ huynh nhận được ngay, trước mọi lời mời. */
function KetQuaCuaCon({ k, nhom }: { k: Duoc; nhom: readonly NhomHienThi[] }) {
  const cd = docTheoDiem(k, nhom);
  const lk = cd.loiKhuyen;
  return (
    <>
      <header className="dv2-kq-dau">
        <AnhRobot maList={(cd.neuTen.length ? cd.neuTen : nhom).map((n) => n.ma)} />
        {cd.neuTen.length ? <p className="dv2-ten-robot" data-testid="disc-v2-ten-robot">{cd.neuTen.map((n) => n.nhanVat).join(" + ")}</p> : null}
        <h1 tabIndex={-1} id="dv2-kq-td">
          {cd.tieuDe}
        </h1>
      </header>
      <CanhBao ds={k.canhBao} />

      <section aria-label="Biểu đồ xu hướng của con">
        <h2>Biểu đồ lượt làm này</h2>
        <BieuDoXuHuong diem={k.diem} nhom={nhom} aiDo="con" />
        {/* Câu rào: đọc được ngay dưới biểu đồ, KHÔNG tô nổi hơn kết quả (không `<strong>` — `fx.js` tô vàng mọi `p strong`). */}
        <p className="dv2-rao" data-testid="disc-v2-rao">
          {k.cauRao} {CAU_KHONG_CHAN_DOAN}
        </p>
      </section>

      <BaY cd={cd} />

      {lk ? (
        <div className="dv2-viec" data-testid="disc-v2-viec-toi-nay">
          <h2>Việc tối nay</h2>
          <p>{lk.motViecToiNay}</p>
        </div>
      ) : null}
    </>
  );
}

/** Phần còn lại của bài con: đủ nội dung, gập theo chủ đề. */
function DocThemCuaCon({ k, nhom }: { k: Duoc; nhom: readonly NhomHienThi[] }) {
  // Chữ đi theo ĐIỂM (`lib/disc/chu-theo-diem.ts`, cùng quyết định với tệp hồ sơ): engine chọn đoạn theo thứ hạng.
  const cd = docTheoDiem(k, nhom);
  const noi = cd.vietPhanMot ? k.bonNhom.filter((l) => k.noiBat.some((n) => n.ma === l.ma)) : [];
  const lk = cd.loiKhuyen;
  return (
    <>
      {/* Đầu bảng dưới giữa thang: câu thay đã đứng ở phần đầu, không dựng mục rỗng. */}
      {cd.duoiGiua ? null : (
        <Gap ten="Thế mạnh và chỗ cần để ý">
          {cd.vietPhanMot ? (
            <>
              {cd.pha ? <p>{cd.pha.than}</p> : null}
              <h3>Thường trông như thế nào</h3>
              <p>{k.trongNhuTheNao}</p>
              <h3>Thế mạnh khi ở đúng chỗ</h3>
              <p>{k.diemManh}</p>
              {cd.choCanDeY ? (
                <>
                  <h3>Chỗ cần để ý</h3>
                  <p>{cd.choCanDeY}</p>
                </>
              ) : null}
            </>
          ) : (
            <p>{cd.cauThay}</p>
          )}
        </Gap>
      )}

      {noi.length > 0 || lk ? (
        <Gap ten="Tình huống gần gũi">
          {noi.map((l) => (
            <p key={l.ma}>{l.bieuHien}</p>
          ))}
          {lk ? (
            <>
              <h3>Khi con quá tải</h3>
              <p>{lk.khiCangThang}</p>
            </>
          ) : null}
        </Gap>
      ) : null}

      {lk ? (
        <Gap ten="Ba mẹ nói chuyện và đồng hành">
          <p>{lk.noiTheNao}</p>
          <h3>Câu nên nói</h3>
          <DS ds={lk.cauNenNoi} />
          <h3>Câu nên tránh</h3>
          <DS ds={lk.cauNenTranh} />
          <h3>Điều ba mẹ có thể chỉnh</h3>
          <p>{lk.boMeChinh}</p>
          <h3>Một kỹ năng con có thể tập thêm</h3>
          <p>{lk.kyNangThem}</p>
        </Gap>
      ) : null}

      {/* Phổ đều: ba câu hỏi đã nằm ở phần đầu, không lặp. */}
      {lk ? (
        <Gap ten={cd.cauHoi.length ? "Cùng học và ba câu để hỏi con" : "Cùng học"}>
          <h3>Cùng học</h3>
          <p>{lk.cungHocTheNao}</p>
          {cd.cauHoi.length ? (
            <>
              <h3>Ba câu để hỏi con tối nay</h3>
              <DS ds={cd.cauHoi} />
            </>
          ) : null}
        </Gap>
      ) : null}

      <Gap ten="Đọc về cả bốn xu hướng">
        {k.bonNhom.some((l) => !theCoNhanDinh(k.diem, l.ma)) ? <p>{CHI_GHI_DIEM_MAN}</p> : null}
        {k.bonNhom.map((l) => (
          <div key={l.ma}>
            <h3>{`${nhom.find((n) => n.ma === l.ma)?.ten} (${k.diem[l.ma]}/100)`}</h3>
            {doanCuaXuHuong(k.diem, l).map((doan) => (
              <p key={doan}>{doan}</p>
            ))}
          </div>
        ))}
      </Gap>
    </>
  );
}

function NoiDungBaMe({ k, nhom }: { k: Duoc; nhom: readonly NhomHienThi[] }) {
  const cd = docTheoDiem(k, nhom);
  return (
    <>
      <p>
        <strong>{cd.tieuDe}</strong>
      </p>
      <CanhBao ds={k.canhBao} />
      <BieuDoXuHuong diem={k.diem} nhom={nhom} aiDo="ba/mẹ" />
      {cd.vietPhanMot ? (
        <>
          <h3>Thường trông như thế nào</h3>
          <p>{k.trongNhuTheNao}</p>
          <h3>Thế mạnh</h3>
          <p>{k.diemManh}</p>
          {cd.choCanDeY ? (
            <>
              <h3>Chỗ cần để ý</h3>
              <p>{cd.choCanDeY}</p>
            </>
          ) : null}
        </>
      ) : (
        <p>{cd.cauThay}</p>
      )}
      {cd.tuMinh ? (
        <>
          {cd.ghiChuDongDinh ? <p className="dv2-nho">{cd.ghiChuDongDinh}</p> : null}
          <h3>Khi quá tải</h3>
          <p>{cd.tuMinh.khiCangThang}</p>
          <h3>Thử tập thêm</h3>
          <p>{cd.tuMinh.tapThem}</p>
          <p>{cd.tuMinh.motViecToiNay}</p>
        </>
      ) : null}
    </>
  );
}

function PhanBaMe({ k, nhom }: { k: KetQuaMotNguoi; nhom: readonly NhomHienThi[] }) {
  return <Gap ten="Kết quả của ba/mẹ">{k.ok ? <NoiDungBaMe k={k} nhom={nhom} /> : <p>{k.thongBao}</p>}</Gap>;
}

/**
 * Mục gập đang đóng không được in ra. Trước khi in thì mở hết, in xong trả đúng trạng thái người đọc đang để.
 * (CSS `::details-content` trong `disc-v2.css` che thêm cho đường in không bắn sự kiện.)
 */
function useMoHetKhiIn(goc: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    let daMo: HTMLDetailsElement[] = [];
    // CỘNG DỒN: trình duyệt có thể bắn `beforeprint` hai lần cho một lượt in; ghi đè thì lượt sau quên mất mục nào do ta mở.
    const truoc = () => {
      for (const d of Array.from(goc.current?.querySelectorAll<HTMLDetailsElement>("details:not([open])") ?? [])) {
        d.open = true;
        daMo.push(d);
      }
    };
    const sau = () => {
      for (const d of daMo) d.open = false;
      daMo = [];
    };
    window.addEventListener("beforeprint", truoc);
    window.addEventListener("afterprint", sau);
    return () => {
      window.removeEventListener("beforeprint", truoc);
      window.removeEventListener("afterprint", sau);
    };
  }, [goc]);
}

export function KetQuaV2({ ketQua, onLamBaiConLai, loiMoiQua = null }: { ketQua: KetQuaCongKhai; onLamBaiConLai: () => void; loiMoiQua?: ReactNode }) {
  const { hocSinh: con, phuHuynh: ph, nhom } = ketQua;
  const ghepDoi = ghepDoiTheoDiem(ketQua);
  const goc = useRef<HTMLDivElement>(null);
  useMoHetKhiIn(goc);
  return (
    <div ref={goc} className="dv2-kq-bao" data-testid="disc-v2-ket-qua">
      <div className="dv2-kq">
        {con.ok ? (
          <KetQuaCuaCon k={con} nhom={nhom} />
        ) : (
          <section>
            <h1 tabIndex={-1} id="dv2-kq-td">
              Phần của con chưa đủ để kết luận
            </h1>
            <p>{con.thongBao}</p>
            <button type="button" className="btn btn-acc" onClick={onLamBaiConLai}>
              Xem lại câu trả lời
            </button>
          </section>
        )}
      </div>

      {/* Ngoài `.dv2-kq`: kiểu chữ của kết quả không tràn vào khối nhận quà dùng chung. */}
      {loiMoiQua ? <div className="dv2-moi">{loiMoiQua}</div> : null}

      <div className="dv2-kq dv2-them">
        <h2>Đọc thêm khi rảnh</h2>
        <div>
          {con.ok ? <DocThemCuaCon k={con} nhom={nhom} /> : null}
          {ghepDoi ? (
            <Gap ten="Ba mẹ và con: chỗ khác nhịp" testId="disc-v2-ghep-doi">
              <p className="dv2-nho">{ghepDoi.moTa}</p>
              {ghepDoi.ratGiongNhau ? <p>{ghepDoi.ratGiongNhau}</p> : null}
              {ghepDoi.choVenh.map((v) => (
                <div key={v.ma}>
                  <h3>Ở xu hướng {v.ten}</h3>
                  <p>{v.choBoMe}</p>
                  <p>{v.thoaThuan}</p>
                </div>
              ))}
            </Gap>
          ) : null}
          <PhanBaMe k={ph} nhom={nhom} />
        </div>
      </div>
    </div>
  );
}

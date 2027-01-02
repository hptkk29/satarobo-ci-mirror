"use client";

/**
 * Màn kết quả V2 — mọi CHỮ nói về con người đến từ máy chủ (config của engine); tệp này chỉ viết tiêu đề mục và lời dẫn giao diện.
 * Biểu đồ: danh sách có tên + số đọc được bằng trình đọc màn hình; thanh màu chỉ để nhìn.
 *
 * Thứ tự đọc (Figma 227:208970): Robot + xu hướng → cảnh báo độ tin cậy → ba ý (mỗi ý MỘT câu ngắn sẵn có của engine, nguyên văn, không cắt)
 * → biểu đồ + câu rào → việc tối nay → lời mời quà (`loiMoiQua`, sau khi phụ huynh đã nhận giá trị) → phần còn lại gập.
 * Hai tab «Kết quả của con / của ba/mẹ». `KetQuaV2` = kết quả ĐẦY ĐỦ: ngay sau khi làm bài (Owner 29/12/2026, đảo D1 02/12; `moHet` = các mục mở
 * sẵn) và ở `/disc/xem#token` (liên kết email). `ManTomTat` chỉ còn cho bản ghi cũ trong tab không có kết quả đầy đủ.
 *
 * Hotfix P0 02/12 (Owner), VẪN GIỮ: Public Site KHÔNG xuất báo cáo (không In/PDF/PNG, không luật in riêng).
 */
import { BaoCaoGioiHan, GoiYChungKhiDiemThap } from "./bao-cao-gioi-han";
import { useState, type KeyboardEvent, type ReactNode } from "react";
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import type { KetQuaCongKhai, KetQuaMotNguoi, KetQuaTomTat, MaNhom, NhomHienThi, TomTatMotNguoi } from "@/lib/disc/ket-qua-cong-khai/kieu";
import { CHI_GHI_DIEM_MAN, doanCuaXuHuong, docTheoDiem, ghepDoiTheoDiem, theCoNhanDinh, type CachDoc } from "@/lib/disc/chu-theo-diem";
import { ANH_ROBOT } from "./robot";

type Duoc = Extract<KetQuaMotNguoi, { ok: true }>;

export const CAU_KHONG_CHAN_DOAN =
  "Đây không phải chẩn đoán tâm lý, cũng không đo thông minh hay năng lực. Kết quả mô tả xu hướng ở thời điểm làm bài, không phải nhãn cố định: trẻ đang lớn thì hồ sơ còn đổi.";

/** `hang` = kiểu hàng có ô chữ cái (màn kết quả, theo Figma). Mặc định giữ kiểu gọn cho tệp hồ sơ in và màn mẫu ở trang giới thiệu. */
export function BieuDoXuHuong({ diem, nhom, aiDo, hang = false }: { diem: Duoc["diem"]; nhom: readonly NhomHienThi[]; aiDo: string; hang?: boolean }) {
  const tomTat = nhom.map((n) => `${n.ten} ${diem[n.ma]}`).join(", ");
  return (
    <figure style={{ margin: 0 }} aria-label={`Biểu đồ xu hướng của ${aiDo}: ${tomTat}, trên thang 0 đến 100.`}>
      <ul className={hang ? "dv2-bieu dv2-bieu-hang" : "dv2-bieu"}>
        {nhom.map((n) => (
          <li key={n.ma} className={`dv2-cot r${n.ma}`}>
            {hang ? (
              <>
                <span className="dv2-hang-ma" aria-hidden="true">
                  {n.ma}
                </span>
                <span>{n.ten}</span>
              </>
            ) : (
              <span>
                {n.ma} · {n.ten}
              </span>
            )}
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
function Gap({ ten, children, testId, mo = false }: { ten: string; children: ReactNode; testId?: string; mo?: boolean }) {
  return (
    <details className="dv2-gap" data-testid={testId} open={mo || undefined}>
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
      <h2 className="dv2-tieu-muc">Ba câu để hỏi con tối nay</h2>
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
      <header className={`dv2-kq-dau r${cd.neuTen[0]?.ma ?? "0"}`}>
        <AnhRobot maList={(cd.neuTen.length ? cd.neuTen : nhom).map((n) => n.ma)} />
        <div className="dv2-kq-dau-chu">
          {cd.neuTen.length ? <p className={`${cd.neuTen.length === 1 ? "g2-d1" : "g2-h1"} dv2-hoa dv2-ten-robot`} data-testid="disc-v2-ten-robot">{cd.neuTen.map((n) => n.nhanVat).join(" + ")}</p> : null}
          <h1 tabIndex={-1} id="dv2-kq-td" className={cd.neuTen.length ? "g2-title-l" : "g2-h1"}>
            {cd.tieuDe}
          </h1>
          <CanhBao ds={k.canhBao} />
          <BaY cd={cd} />
        </div>
      </header>

      <section className="dv2-kq-ban-do" aria-label="Biểu đồ xu hướng của con">
        <h2 className="dv2-tieu-dai">Biểu đồ lượt làm này</h2>
        <BieuDoXuHuong diem={k.diem} nhom={nhom} aiDo="con" hang />
        {/* Câu rào: đọc được ngay dưới biểu đồ, KHÔNG tô nổi hơn kết quả (không `<strong>` — `fx.js` tô vàng mọi `p strong`). */}
        <p className="dv2-rao" data-testid="disc-v2-rao">
          {k.cauRao} {CAU_KHONG_CHAN_DOAN}
        </p>
      </section>

      {lk ? (
        <div className="dv2-viec" data-testid="disc-v2-viec-toi-nay">
          <h2 className="dv2-tieu-muc">Việc tối nay</h2>
          <p>{lk.motViecToiNay}</p>
          <VietChoAi cd={cd} />
        </div>
      ) : null}
    </>
  );
}

/** Đồng đỉnh: lời khuyên viết cho MỘT xu hướng ⇒ khối nào ngoài «Ba ý» dùng lời đó cũng phải nói lại ngay trong khối (QA N-12). */
function VietChoAi({ cd }: { cd: CachDoc }) {
  return cd.ghiChuDongDinh ? (
    <p className="dv2-nho" data-testid="disc-v2-ghi-chu-dinh">
      {cd.ghiChuDongDinh}
    </p>
  ) : null;
}

/** Phần còn lại của bài con: đủ nội dung, gập theo chủ đề. */
function DocThemCuaCon({ k, nhom, mo }: { k: Duoc; nhom: readonly NhomHienThi[]; mo: boolean }) {
  // Chữ đi theo ĐIỂM (`lib/disc/chu-theo-diem.ts`, cùng quyết định với tệp hồ sơ): engine chọn đoạn theo thứ hạng.
  const cd = docTheoDiem(k, nhom);
  const noi = cd.vietPhanMot ? k.bonNhom.filter((l) => k.noiBat.some((n) => n.ma === l.ma)) : [];
  const lk = cd.loiKhuyen;
  const vietChoAi = <VietChoAi cd={cd} />;
  return (
    <>
      {/* Đầu bảng dưới giữa thang: câu thay đã đứng ở phần đầu, không dựng mục rỗng. */}
      {cd.duoiGiua ? null : (
        <Gap mo={mo} ten="Thế mạnh và chỗ cần để ý">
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
        <Gap mo={mo} ten="Tình huống gần gũi">
          {noi.map((l) => (
            <p key={l.ma}>{l.bieuHien}</p>
          ))}
          {lk ? (
            <>
              {vietChoAi}
              <h3>Khi con quá tải</h3>
              <p>{lk.khiCangThang}</p>
            </>
          ) : null}
        </Gap>
      ) : null}

      {lk ? (
        <Gap mo={mo} ten="Ba mẹ nói chuyện và đồng hành">
          {vietChoAi}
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
        <Gap mo={mo} ten={cd.cauHoi.length ? "Cùng học và ba câu để hỏi con" : "Cùng học"}>
          {vietChoAi}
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

      <Gap mo={mo} ten="Đọc về cả bốn xu hướng">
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
      <BieuDoXuHuong diem={k.diem} nhom={nhom} aiDo="ba/mẹ" hang />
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

type MaTab = "con" | "ph";
const CAC_TAB: ReadonlyArray<readonly [MaTab, string, string]> = [
  ["con", "Kết quả của con", "dv2-phan-con"],
  ["ph", "Kết quả của ba/mẹ", "dv2-phan-ph"],
];

/** Tab theo mẫu ARIA: một tab nằm trong thứ tự Tab, mũi tên / Home / End vừa chuyển vừa chọn. */
function ThanhTab({ chon, onChon, nen }: { chon: MaTab; onChon: (t: MaTab) => void; nen: string }) {
  const phim = (e: KeyboardEvent<HTMLButtonElement>) => {
    const i = CAC_TAB.findIndex(([t]) => t === chon);
    const toi = e.key === "ArrowRight" || e.key === "ArrowLeft" ? (i + 1) % CAC_TAB.length : e.key === "Home" ? 0 : e.key === "End" ? CAC_TAB.length - 1 : -1;
    if (toi < 0) return;
    e.preventDefault();
    const [t] = CAC_TAB[toi]!;
    onChon(t);
    e.currentTarget.parentElement?.querySelector<HTMLButtonElement>(`#dv2-tab-${t}`)?.focus();
  };
  return (
    <div className={`dv2-tab ${nen}`} role="tablist">
      {CAC_TAB.map(([t, ten, phan]) => (
        <button key={t} type="button" role="tab" id={`dv2-tab-${t}`} aria-controls={phan} aria-selected={chon === t} tabIndex={chon === t ? 0 : -1} onClick={() => onChon(t)} onKeyDown={phim}>
          {ten}
        </button>
      ))}
    </div>
  );
}

export function KetQuaV2({ ketQua, onLamBaiConLai, loiMoiQua = null, caNha = null, moHet = false }: { ketQua: KetQuaCongKhai; /** Bước kế tiếp «cả nhà cùng làm»: hiện ở CẢ hai tab, ngay sau phần đầu của con / cuối phần ba mẹ. */ caNha?: ReactNode; /** Mở sẵn mọi mục (màn ngay sau khi làm bài). */ moHet?: boolean; /** Không truyền ⇒ không có nút «Sửa câu trả lời» ở báo cáo giới hạn (trang hồ sơ mở từ email không giữ câu trả lời nào để sửa). */ onLamBaiConLai?: () => void; loiMoiQua?: ReactNode }) {
  const { hocSinh: con, phuHuynh: ph, nhom } = ketQua;
  const ghepDoi = ghepDoiTheoDiem(ketQua);
  const [tab, setTab] = useState<MaTab>("con");
  // Ẩn phần không chọn trên màn hình (`[data-an="true"]`).
  const anCon = tab !== "con";
  const nen = `r${(con.ok ? docTheoDiem(con, nhom).neuTen[0]?.ma : undefined) ?? "0"}`;
  return (
    <div className="dv2-kq-bao" data-testid="disc-v2-ket-qua">
      <ThanhTab chon={tab} onChon={setTab} nen={nen} />
      <div className="dv2-kq" id="dv2-phan-con" role="tabpanel" aria-labelledby="dv2-tab-con" data-an={anCon} data-testid="disc-v2-phan-con">
        {con.ok ? (
          <>
            <KetQuaCuaCon k={con} nhom={nhom} />
            <GoiYChungKhiDiemThap vai="HS" goiY={con.goiYChung} />
          </>
        ) : (
          <BaoCaoGioiHan vai="HS" tieuDeLon thongBao={con.thongBao} noiDung={con.gioiHan} onSua={onLamBaiConLai} />
        )}
      </div>

      {caNha ? <div className="dv2-moi dv2-moi-nha">{caNha}</div> : null}

      {/* Ngoài `.dv2-kq`: kiểu chữ của kết quả không tràn vào khối nhận quà dùng chung. */}
      {loiMoiQua ? (
        <div className="dv2-moi" data-an={anCon}>
          {loiMoiQua}
        </div>
      ) : null}

      {con.ok || ghepDoi ? (
        <div className="dv2-kq dv2-them" data-an={anCon}>
          <h2 className="dv2-tieu-dai">{moHet ? "Hiểu con kỹ hơn" : "Đọc thêm khi rảnh"}</h2>
          <div>
            {con.ok ? <DocThemCuaCon k={con} nhom={nhom} mo={moHet} /> : null}
            {ghepDoi ? (
              <Gap mo={moHet} ten="Ba mẹ và con: chỗ khác nhịp" testId="disc-v2-ghep-doi">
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
          </div>
        </div>
      ) : null}

      {/* Đứng CUỐI: hết phần của con rồi mới tới phần ba/mẹ. */}
      <div className="dv2-kq dv2-ba-me" id="dv2-phan-ph" role="tabpanel" aria-labelledby="dv2-tab-ph" data-an={tab !== "ph"} data-testid="disc-v2-phan-ba-me">
        <div className="dv2-ba-me-than">
          <h2 className="dv2-tieu-muc dv2-chi-in">Kết quả của ba/mẹ</h2>
          {ph.ok ? (
            <>
              <NoiDungBaMe k={ph} nhom={nhom} />
              <GoiYChungKhiDiemThap vai="PH" goiY={ph.goiYChung} />
            </>
          ) : <BaoCaoGioiHan vai="PH" thongBao={ph.thongBao} noiDung={ph.gioiHan} />}
        </div>
      </div>
    </div>
  );
}

/**
 * TÓM TẮT kết quả (D1 02/12, đã đảo 29/12): chỉ còn hiện khi tab giữ bản ghi cũ không có `dayDu`. Dữ liệu là `KetQuaTomTat` do `POST /api/disc/ket-qua` trả (W4):
 * KHÔNG điểm, KHÔNG diễn giải dài. Robot được nêu, tiêu đề, «ba ý», câu hỏi tối nay đều do MÁY CHỦ quyết bằng `docTheoDiem` (cùng luật hồ sơ
 * đầy đủ) — trình duyệt chỉ vẽ nguyên văn. KHÔNG biểu đồ, KHÔNG «Đọc thêm», KHÔNG phần ba/mẹ, KHÔNG ghép đôi, KHÔNG nút In/PDF/tải.
 * Hồ sơ đầy đủ chỉ đến qua liên kết bảo mật trong email (`/disc/xem#token`, dùng `KetQuaV2`).
 * `nhanHoSo` = lối nhận hồ sơ đầy đủ qua email, đặt NGAY dưới tên Robot (trong khung màn hình đầu), không đẩy xuống cuối trang.
 */
export function ManTomTat({
  ketQua,
  onLamBaiConLai,
  nhanHoSo = null,
  loiMoiQua = null,
}: {
  ketQua: KetQuaTomTat;
  onLamBaiConLai?: () => void;
  nhanHoSo?: ReactNode;
  loiMoiQua?: ReactNode;
}) {
  const { hocSinh: con, nhom } = ketQua;
  return (
    <div className="dv2-kq-bao dv2-tom-tat" data-testid="disc-v2-ket-qua">
      <div className="dv2-kq" data-testid="disc-v2-phan-con">
        {con.ok ? (
          <TomTatCuaCon k={con} nhom={nhom} nhanHoSo={nhanHoSo} />
        ) : (
          <>
            <BaoCaoGioiHan vai="HS" tieuDeLon thongBao={con.thongBao} noiDung={con.gioiHan} onSua={onLamBaiConLai} />
            {nhanHoSo ? <div className="dv2-tom-tat-nhan">{nhanHoSo}</div> : null}
          </>
        )}
      </div>
      {loiMoiQua ? <div className="dv2-moi">{loiMoiQua}</div> : null}
    </div>
  );
}

type TomTatDuoc = Extract<TomTatMotNguoi, { ok: true }>;

function TomTatCuaCon({ k, nhom, nhanHoSo }: { k: TomTatDuoc; nhom: readonly NhomHienThi[]; nhanHoSo: ReactNode }) {
  const coBaY = k.baY.length > 0;
  return (
    <>
      <header className={`dv2-kq-dau r${k.neuTen[0]?.ma ?? "0"}`}>
        <AnhRobot maList={(k.neuTen.length ? k.neuTen : nhom).map((n) => n.ma)} />
        <div className="dv2-kq-dau-chu">
          {k.neuTen.length ? (
            <p className={`${k.neuTen.length === 1 ? "g2-d1" : "g2-h1"} dv2-hoa dv2-ten-robot`} data-testid="disc-v2-ten-robot">
              {k.neuTen.map((n) => n.nhanVat).join(" + ")}
            </p>
          ) : null}
          <h1 tabIndex={-1} id="dv2-kq-td" className={k.neuTen.length ? "g2-title-l" : "g2-h1"}>
            {k.tieuDe}
          </h1>
          <CanhBao ds={k.canhBao} />
          {nhanHoSo ? <div className="dv2-tom-tat-nhan">{nhanHoSo}</div> : null}
          {coBaY ? (
            <section aria-label="Ba ý chính">
              <dl className="dv2-ba-y" data-testid="disc-v2-ba-y">
                {k.baY.map((x) => (
                  <div key={x.nhan}>
                    <dt>{x.nhan}</dt>
                    <dd>{x.chu}</dd>
                  </div>
                ))}
              </dl>
              {k.ghiChuDongDinh ? <p className="dv2-nho">{k.ghiChuDongDinh}</p> : null}
            </section>
          ) : k.cauHoi.length > 0 ? null : k.cauThay ? (
            <p data-testid="disc-v2-chi-diem">{k.cauThay}</p>
          ) : null}
        </div>
      </header>
      {k.cauHoi.length > 0 ? (
        <section className="dv2-viec" data-testid="disc-v2-cau-hoi-toi-nay">
          <h2 className="dv2-tieu-muc">Câu hỏi tối nay</h2>
          <DS ds={k.cauHoi} />
        </section>
      ) : null}
      <GoiYChungKhiDiemThap vai="HS" goiY={k.goiYChung} />
      <p className="dv2-rao" data-testid="disc-v2-rao">
        {k.cauRao} {CAU_KHONG_CHAN_DOAN}
      </p>
    </>
  );
}

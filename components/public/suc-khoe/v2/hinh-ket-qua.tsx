/** Hình minh hoạ kết quả — CSS thuần. Mọi mốc lấy từ ngữ cảnh/hằng của động cơ hoặc từ bảng WHO; chữ bên cạnh nói đủ, không dựa vào màu. */
import type { ReactNode } from "react";
import * as Dong from "@/lib/suc-khoe/dong-co-goc";
import { docSoNhap, type KetQuaCongCu, type MaCongCu } from "@/lib/suc-khoe/cong-cu/adapter";
import type { DienGiaiWho } from "@/lib/suc-khoe/cong-cu/who/dien-giai";

const NG = (Dong as unknown as { NG: { thieu: number; thua: number; beo: number; nang: number } }).NG;

export const soViet = (n: number, leTe = 1) => (Math.round(n * 10 ** leTe) / 10 ** leTe).toString().replace(".", ",");

const pct = (v: number, tu: number, den: number) => `${Math.min(100, Math.max(0, ((v - tu) / (den - tu)) * 100))}%`;

type Vach = { tai: number; chu: string };

function ThanDo({ tu, den, giaTri, dai, vach, nhan, chuThich }: { tu: number; den: number; giaTri: number; dai?: readonly [number, number]; vach: Vach[]; nhan: string; chuThich: string }) {
  return (
    <figure className="sk2-hinh">
      <div className="sk2-than" role="img" aria-label={`${nhan}. ${chuThich}`}>
        {dai && <span className="sk2-dai" style={{ left: pct(dai[0], tu, den), width: `calc(${pct(dai[1], tu, den)} - ${pct(dai[0], tu, den)})` }} />}
        {vach.map((v) => (
          <span key={v.tai} className="sk2-vach" style={{ left: pct(v.tai, tu, den) }}>
            <small>{v.chu}</small>
          </span>
        ))}
        <span className="sk2-kim" style={{ left: pct(giaTri, tu, den) }} />
      </div>
      <figcaption>
        <b>{nhan}</b> {chuThich}
      </figcaption>
    </figure>
  );
}

function CotGio({ dong }: { dong: { nhan: string; chu: string; gio: number }[] }) {
  return (
    <figure className="sk2-hinh">
      <ul className="sk2-cot">
        {dong.map((d) => (
          <li key={d.nhan}>
            <span>{d.nhan}</span>
            <i aria-hidden="true">
              <b style={{ width: pct(d.gio, 0, 4) }} />
            </i>
            <span>{d.chu}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

function ODem({ tong, day, chuThich }: { tong: number; day: number; chuThich: string }) {
  return (
    <figure className="sk2-hinh">
      <div className="sk2-odem" role="img" aria-label={chuThich}>
        {Array.from({ length: tong }, (_, i) => (
          <span key={i} className={i < Math.floor(day) ? "day" : i < day ? "nua" : ""} />
        ))}
      </div>
      <figcaption>{chuThich}</figcaption>
    </figure>
  );
}

const nhanLuaChon = (kq: KetQuaCongCu, id: string): string => {
  const lois = (Dong as unknown as { LOI: { id: string; o?: [string, string | number][] }[] }).LOI;
  return lois.find((x) => x.id === id)?.o?.find((o) => String(o[1]) === String(kq.tl[id]))?.[0] ?? "";
};

export function HinhThoiQuen({ ma, kq }: { ma: MaCongCu; kq: KetQuaCongCu }) {
  const { c, tl } = kq;
  // Người chỉ-lớp mà khoảng tuổi vắt qua biên: KHÔNG vẽ dải/số khuyến nghị theo tuổi (c.kh là của nhóm trẻ nhất, không phải của bé này) — chỉ ghi lại đáp án + nhãn «chưa đủ chắc chắn».
  if (c.moHo && (ma === "giac-ngu" || ma === "van-dong")) {
    const da = ma === "giac-ngu" ? nhanLuaChon(kq, c.g === "u5" ? "ngu_u5" : "ngu_gio").toLowerCase() : "";
    return (
      <figure className="sk2-hinh" data-testid="cc-hinh-chua-chac">
        <figcaption>
          {da && <b>{`Đã chọn: ${da}.`}</b>} Chưa đủ chắc chắn theo lớp — nhập tuổi chính xác để xem dải khuyến nghị đúng độ tuổi.
        </figcaption>
      </figure>
    );
  }
  if (ma === "giac-ngu" && Number.isFinite(c.gio)) {
    return (
      <ThanDo
        tu={4}
        den={18}
        giaTri={c.gio}
        dai={c.kh}
        vach={[
          { tai: c.kh[0], chu: `${c.kh[0]}` },
          { tai: c.kh[1], chu: `${c.kh[1]}` },
        ]}
        nhan={`Đã chọn: ${nhanLuaChon(kq, c.g === "u5" ? "ngu_u5" : "ngu_gio").toLowerCase()}.`}
        chuThich={`Dải tô là khuyến nghị ${c.kh[0]}–${c.kh[1]} giờ cho tuổi này.`}
      />
    );
  }
  if (ma === "man-hinh") {
    const dong =
      c.g === "u5"
        ? [{ nhan: "Mỗi ngày", chu: nhanLuaChon(kq, "mh_u5"), gio: docSoNhap(tl.mh_u5) }]
        : [{ nhan: "Ngày đi học", chu: nhanLuaChon(kq, "mh_thuong"), gio: docSoNhap(tl.mh_thuong) }];
    return <CotGio dong={dong} />;
  }
  if (ma === "van-dong") {
    if (c.nl) {
      return (
        <ThanDo
          tu={0}
          den={420}
          giaTri={c.phutTuan}
          dai={[150, 300]}
          vach={[
            { tai: 150, chu: "150" },
            { tai: 300, chu: "300" },
          ]}
          nhan={`Đã chọn: ${nhanLuaChon(kq, "vd_tuan").toLowerCase()} mỗi tuần.`}
          chuThich="Dải tô là 150–300 phút vận động vừa mỗi tuần (WHO 2020)."
        />
      );
    }
    if (c.g !== "u5") return <ODem tong={7} day={docSoNhap(tl.vd60)} chuThich={`${tl.vd60} trong 7 ngày gần đây vận động đủ tổng cộng ít nhất 60 phút.`} />;
    return null;
  }
  if (ma === "dinh-duong" && tl.an_rq !== undefined) return <ODem tong={5} day={docSoNhap(tl.an_rq)} chuThich={`Rau và trái cây: đã chọn «${nhanLuaChon(kq, "an_rq").toLowerCase()}», mốc trên thẻ là 5 phần mỗi ngày.`} />;
  return null;
}

/** BMI người trưởng thành, mốc châu Á của động cơ. */
export function HinhBmiNguoiLon({ bmi }: { bmi: number }) {
  return (
    <ThanDo
      tu={14}
      den={36}
      giaTri={bmi}
      dai={[NG.thieu, NG.thua]}
      vach={[NG.thieu, NG.thua, NG.beo, NG.nang].map((t) => ({ tai: t, chu: soViet(t) }))}
      nhan={`BMI ${soViet(bmi)}.`}
      chuThich={`Dải tô là khoảng ${soViet(NG.thieu)} đến dưới ${soViet(NG.thua)} cho người trưởng thành châu Á.`}
    />
  );
}

const chuPhanVi = (p: DienGiaiWho["phanVi"]) => (p === null ? null : p === "duoi-1" ? "dưới phân vị 1" : p === "tren-99" ? "trên phân vị 99" : `khoảng phân vị ${p}`);

/**
 * W2-08: mở bằng câu kết luận dễ hiểu; trích dẫn tiếng Anh, điểm z và SD nằm trong «Chi tiết số liệu». Chỉ SẮP XẾP các câu đã có —
 * không thêm nhãn hay ngưỡng, không đổi phân loại. Hai nhánh có lời khuyên gặp bác sĩ (có nhãn, hoặc ngoài khoảng quy đổi) vẫn đúng như
 * `whoKhuyenBacSi` và KHÔNG gập.
 */
export function KhungWho({ d, soDo, duoiSo }: { d: DienGiaiWho; /** Dòng số đo của thẻ (vd «BMI 18,3 kg/m²»). */ soDo?: string; /** Dòng đi ngay dưới số đo, trước phần gập. */ duoiSo?: ReactNode }) {
  const dv = d.chiSo === "bmi" ? "kg/m²" : "cm";
  const ten = d.chiSo === "bmi" ? "BMI theo tuổi" : "Chiều cao theo tuổi";
  const phanVi = chuPhanVi(d.phanVi);
  const ngoaiKhoang = d.phanVi === null;
  const loiDiKham = ngoaiKhoang ? (
    <p className="sk2-who-canh">
      Ba mẹ đo lại một lần cho chắc; nếu số vẫn vậy, <b>nên mang số đo đến bác sĩ</b>.
    </p>
  ) : null;
  return (
    <section className="sk2-who" aria-label={`${ten} so với bảng WHO`}>
      <h3>{ten}</h3>
      {/* Ngoài khoảng mà không có nhãn nhóm: lời đi khám chính là điều cần đọc trước. */}
      {!d.nhan && loiDiKham}
      {d.nhan ? (
        <p className="sk2-who-tom sk2-who-nhan">
          Theo quy ước của WHO, mức này thuộc nhóm <b>{d.nhan.tiengViet}</b>. Đây là phép so với bảng, không phải chẩn đoán; nên trao đổi với bác sĩ hoặc chuyên gia dinh dưỡng.
        </p>
      ) : d.coBangNhan ? (
        <p className="sk2-who-tom">{d.chiSo === "bmi" ? "Mức này không thuộc nhóm thừa cân, béo phì hay gầy mà trang WHO nêu." : "Mức này không thấp hơn mốc mà WHO dùng để định nghĩa thấp còi."}</p>
      ) : (
        <p className="sk2-who-tom">Sata Robo chỉ đưa vị trí trên bảng, không xếp nhóm cho tuổi này vì chưa đối chiếu được quy ước xếp nhóm từ nguồn WHO.</p>
      )}
      {d.nhan && loiDiKham}
      {soDo && <p className="sk2-who-so">{soDo}</p>}
      {duoiSo}
      <details className="sk2-who-ct">
        <summary>Chi tiết số liệu</summary>
        <p className="sk2-who-so">
          {soViet(d.giaTri)} {dv} · điểm z <b>{soViet(d.z, 2)}</b>
          {phanVi ? ` · ${phanVi}` : ""}
        </p>
        {ngoaiKhoang && <p>Số này nằm ngoài khoảng ±3 SD, nơi WHO không quy đổi ra phân vị.</p>}
        {!d.nhan && d.coBangNhan && d.chiSo === "cao" && <p>Điểm z này không thấp hơn mốc −2 SD mà WHO dùng để định nghĩa thấp còi.</p>}
        {d.nhan && (
          <p>
            Quy ước xếp nhóm, nguyên văn: «{d.nhan.nguyenVan}» (
            <a href={d.nhan.nguonUrl} target="_blank" rel="noopener noreferrer">
              {d.nhan.nguonTen}
            </a>
            ).
          </p>
        )}
        <ThanDo
          tu={-3}
          den={3}
          giaTri={d.z}
          dai={[-2, 2]}
          vach={[-2, -1, 0, 1, 2].map((z) => ({ tai: z, chu: z > 0 ? `+${z}` : `${z}` }))}
          nhan="Thang điểm z (độ lệch chuẩn)."
          chuThich={`0 là mức giữa của bảng; ở tuổi ${d.thang} tháng, mức giữa là ${soViet(d.trungVi)} ${dv}, mốc −2 SD là ${soViet(d.tru2)} và +2 SD là ${soViet(d.cong2)} ${dv}.`}
        />
        {typeof d.phanVi === "number" && <p>Nói dễ hiểu: trong 100 trẻ cùng tuổi, cùng giới theo bảng tham chiếu, khoảng {d.phanVi} trẻ có chỉ số thấp hơn.</p>}
      </details>
      <p className="sk2-nguon">
        Nguồn bảng:{" "}
        <a href={d.bang.url} target="_blank" rel="noopener noreferrer">
          {d.bang.ten}
        </a>
        . Tuổi tính theo tháng tròn từ tháng và năm sinh, có thể lệch 1 tháng. Nếu còn băn khoăn, hỏi bác sĩ luôn là cách an toàn.
      </p>
    </section>
  );
}

"use client";

/**
 * Món «Hồ sơ Robot»: dựng Ở TRÌNH DUYỆT từ kết quả đang nằm trong sessionStorage của TAB (đóng tab là mất). Ba trạng thái, nói đúng từng cái:
 *  · có kết quả của con ⇒ hồ sơ riêng 3–4 trang, TẢI ĐƯỢC thành tệp ảnh PNG ngay trên điện thoại (nút in/lưu PDF là lựa chọn phụ);
 *  · tab còn kết quả nhưng phần của con chưa đủ kết luận ⇒ nói đúng lý do của engine, dẫn về xem lại câu trả lời, không gán Robot;
 *  · không còn kết quả ⇒ bản giới thiệu CHUNG 1 trang của Robot được chọn, ghi rõ không phải của con.
 * Nội dung là dữ liệu ở `lib/goc-gia-dinh/qua/disc-ho-so` (trang web và tệp tải về cùng đọc một chỗ). Tên gọi gõ tại chỗ, không lưu, không gửi.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import { BieuDoXuHuong, CAU_KHONG_CHAN_DOAN } from "@/components/public/disc/v2/ket-qua";
import { ANH_ROBOT } from "@/components/public/disc/v2/robot";
import { khoMacDinh } from "@/components/disc/ban-nhap";
import { docKetQuaMay } from "@/components/disc/may-v2";
import type { KetQuaCongKhai, MaNhom } from "@/lib/disc/ket-qua-cong-khai/kieu";
import type { HoSoRobotChung } from "@/lib/disc/ket-qua-cong-khai/noi-dung-qua";
import { trangGioiThieuChung, trangHoSoCuaCon, type Khoi, type TrangHoSo } from "@/lib/goc-gia-dinh/qua/disc-ho-so";
import { MAU_NHOM } from "@/lib/goc-gia-dinh/qua/disc-noi-dung";
import { taiAnhHoSo, TEN_TEP_GIOI_THIEU, TEN_TEP_HO_SO } from "./tai-ho-so";
import { DongViet, TrangDisc } from "./trang";

const TEN_MON = "Hồ sơ Robot";
const NEN_DEU = "#f4f1f8";

const DS = ({ ds }: { ds: readonly string[] }) => (
  <ul>
    {ds.map((c) => (
      <li key={c}>{c}</li>
    ))}
  </ul>
);

function MotKhoi({ x }: { x: Khoi }) {
  switch (x.k) {
    case "bia":
      return (
        <div className="dq-bia" style={{ background: x.ma.length === 4 ? NEN_DEU : MAU_NHOM[x.ma[0]!].nen }}>
          <div className={`dq-bia-anh${x.ma.length === 1 ? " mot" : ""}`}>
            {x.ma.map((m) => (
              <PubAnh key={m} id={ANH_ROBOT[m]} alt="" sizes="150px" loading="eager" />
            ))}
          </div>
          <div>
            <h2>{x.tieuDe}</h2>
            <p>
              <strong>{x.phu}</strong>
            </p>
          </div>
        </div>
      );
    case "h2":
      return <h2>{x.chu}</h2>;
    case "h3":
      return <h3>{x.chu}</h3>;
    case "doan":
      return (
        <p>
          {x.dam ? <strong>{x.dam} </strong> : null}
          {x.chu}
        </p>
      );
    case "nho":
      return <p className="dq-nhe">{x.chu}</p>;
    case "rao":
      return (
        <p className="dq-rao">
          {x.dam ? <strong>{x.dam} </strong> : null}
          {x.chu}
        </p>
      );
    case "bieu":
      return <BieuDoXuHuong diem={Object.fromEntries(x.hang.map((h) => [h.ma, h.diem])) as Record<MaNhom, number>} nhom={x.hang.map((h) => ({ ma: h.ma, ten: h.ten, nhanVat: "", motDong: "" }))} aiDo="con" />;
    case "cot":
      return (
        <div className="dq-hai-cot">
          {[x.trai, x.phai].map((c) => (
            <section key={c.tieuDe} className="dq-o">
              <h3>{c.tieuDe}</h3>
              <DS ds={c.muc} />
            </section>
          ))}
        </div>
      );
    case "nhom":
      return (
        <section className="dq-o">
          <div className="dq-nhom-dau">
            <PubAnh id={ANH_ROBOT[x.ma]} alt="" sizes="60px" loading="eager" />
            <h3>{x.tieuDe}</h3>
          </div>
          {x.doan.map((d) => (
            <p key={d}>{d}</p>
          ))}
        </section>
      );
    case "noiBat":
      return (
        <div className="dq-noi-bat">
          <h3>{x.tieuDe}</h3>
          <p>{x.chu}</p>
        </div>
      );
    case "viet":
      return <DongViet nhan={x.nhan} so={x.so} />;
    case "oViet":
      return <div className="dq-o-viet">{x.chu}</div>;
  }
}

const MA_TEST: Readonly<Record<NonNullable<TrangHoSo["dau"]>, string>> = {
  trang: "disc-ho-so-trang",
  "dong-hanh": "disc-ho-so-dong-hanh",
  "ghi-chep": "disc-ho-so-ghi-chep",
  chung: "disc-ho-so-chung",
};

function CacTrang({ trang, mon }: { trang: readonly TrangHoSo[]; mon: string }) {
  return (
    <>
      {trang.map((t, i) => (
        <TrangDisc key={i} mon={mon} so={i + 1} tong={trang.length} lop={t.gon ? "dq-gon" : ""} testId={t.dau ? MA_TEST[t.dau] : undefined}>
          {t.khoi.map((x, j) => (
            <MotKhoi key={j} x={x} />
          ))}
        </TrangDisc>
      ))}
    </>
  );
}

function NutTaiAnh({ trang, tenTep, nhan }: { trang: readonly TrangHoSo[]; tenTep: string; nhan: string }) {
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState("");
  const tai = async () => {
    setDang(true);
    setLoi("");
    try {
      await taiAnhHoSo(trang, tenTep);
    } catch {
      setLoi("Trình duyệt này chưa tạo được tệp ảnh. Hãy chụp màn hình để giữ lại, hoặc thử nút «In hoặc lưu thành PDF» ở trên.");
    }
    setDang(false);
  };
  return (
    <>
      <button type="button" className="btn btn-acc" onClick={tai} disabled={dang} aria-busy={dang} data-testid="disc-ho-so-tai-anh">
        {dang ? "Đang tạo tệp…" : nhan}
      </button>
      {loi ? (
        <p className="dj-err" role="alert">
          {loi}
        </p>
      ) : null}
    </>
  );
}

function ChonRobot({ chung, chon, onChon }: { chung: readonly HoSoRobotChung[]; chon: MaNhom | null; onChon: (m: MaNhom) => void }) {
  return (
    <>
      <p>Hoặc chọn một Robot để đọc bản giới thiệu chung (1 trang A4, không phải hồ sơ riêng của con):</p>
      <div className="dpicks" role="group" aria-label="Chọn Robot">
        {chung.map((x) => (
          <button key={x.ma} type="button" className={`dpick${chon === x.ma ? " on" : ""}`} aria-pressed={chon === x.ma} onClick={() => onChon(x.ma)}>
            {x.nhanVat}
          </button>
        ))}
      </div>
    </>
  );
}

export function HoSoRobotView({ chung }: { chung: readonly HoSoRobotChung[] }) {
  const [kq, setKq] = useState<KetQuaCongKhai | null | undefined>(undefined);
  const [ten, setTen] = useState("");
  const [chon, setChon] = useState<MaNhom | null>(null);
  useEffect(() => {
    setKq(docKetQuaMay(khoMacDinh()));
  }, []);
  if (kq === undefined) return <p className="ggd-khong-in">Đang mở hồ sơ…</p>;
  if (kq?.hocSinh.ok) {
    const trang = trangHoSoCuaCon(kq, kq.hocSinh, ten.trim(), CAU_KHONG_CHAN_DOAN);
    return (
      <>
        <div className="dj-fld ggd-khong-in dv2-o-ten">
          <label htmlFor="dv2-ten-goi">Tên gọi của con trên hồ sơ (không bắt buộc, không lưu, không gửi đi)</label>
          <input id="dv2-ten-goi" className="inp" maxLength={24} autoComplete="off" value={ten} onChange={(e) => setTen(e.target.value)} />
        </div>
        <div className="dq-nhac ggd-khong-in" role="note" data-testid="disc-ho-so-nhac-luu">
          <NutTaiAnh trang={trang} tenTep={TEN_TEP_HO_SO} nhan="Tải hồ sơ về máy (ảnh PNG)" />
          <p>
            <strong>Tải ngay bây giờ.</strong> Kết quả chỉ còn trong tab đã làm bài: đóng tab, hoặc mở bằng máy hay trình duyệt khác, là mất. Muốn giữ lâu thì tải tệp này về, hoặc lưu vào tài khoản phụ huynh ở cuối{" "}
            <Link href="/disc/bat-dau">màn kết quả</Link> (làm ngay trong tab này).
          </p>
          <p>Tệp là một ảnh dài gồm đủ {trang.length} phần dưới đây, được tạo trên máy của bạn, không gửi đi đâu. Cần bản A4 thì dùng nút «In hoặc lưu thành PDF» ở trên.</p>
        </div>
        <CacTrang trang={trang} mon={TEN_MON} />
      </>
    );
  }
  const r = chung.find((x) => x.ma === chon);
  const chuaDu = kq && !kq.hocSinh.ok ? kq.hocSinh : null;
  return (
    <>
      {chuaDu ? (
        <div className="dnote am ggd-khong-in" role="status" style={{ display: "block" }} data-testid="disc-ho-so-chua-du">
          <p>
            <strong>Phần của con ở lượt này chưa đủ để kết luận, nên chưa dựng được hồ sơ riêng.</strong>
          </p>
          <p>{chuaDu.thongBao}</p>
          <p>
            <Link href="/disc/bat-dau">Xem lại câu trả lời</Link> (làm ngay trong tab này thì bài vẫn còn).
          </p>
          <ChonRobot chung={chung} chon={chon} onChon={setChon} />
        </div>
      ) : (
        <div className="dnote vi ggd-khong-in" role="status" style={{ display: "block" }} data-testid="disc-ho-so-khong-con">
          <p>
            <strong>Ở tab này không còn kết quả bài làm của con.</strong> Kết quả chỉ được giữ trong tab đã làm bài, nên đóng tab, hay mở ở tab, máy hoặc trình duyệt khác là không còn. Sata Robo không lưu bài làm trên máy chủ nên không lấy lại giúp được.
          </p>
          <p>
            <Link href="/disc/bat-dau">Làm bài để có hồ sơ riêng của con</Link>, xong hãy lưu PDF ngay.
          </p>
          <ChonRobot chung={chung} chon={chon} onChon={setChon} />
        </div>
      )}
      {r ? (
        <>
          <div className="ggd-khong-in" style={{ margin: "0 0 14px" }}>
            <NutTaiAnh trang={trangGioiThieuChung(r)} tenTep={TEN_TEP_GIOI_THIEU} nhan="Tải bản giới thiệu chung (ảnh PNG)" />
          </div>
          <CacTrang trang={trangGioiThieuChung(r)} mon="Giới thiệu chung về một Robot" />
        </>
      ) : null}
    </>
  );
}

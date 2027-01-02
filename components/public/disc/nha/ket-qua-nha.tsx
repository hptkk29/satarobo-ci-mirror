"use client";
/**
 * KẾT QUẢ DISC V3 — thứ tự đọc (Owner 31/12/2026): kết luận → chân dung → biểu đồ giống/khác → ba khía cạnh nổi bật, mỗi khía cạnh năm ý → cả gia đình → xem kỹ.
 * Phần lưu vào Sổ (tên, đồng ý) CHỈ dựng sau khi ba mẹ bấm «Khám phá DISC của cả gia đình», ngay dưới nút đó. Vừa bấm nút rồi qua Google về thì mở sẵn.
 * Mọi câu về con người đến từ máy chủ, dựng từ chính câu trả lời. Không có tỷ lệ tương thích. Không khoá phần nào.
 */
import { useEffect, useState } from "react";
import { Cau, Gap, HaiChieu, MucSau, NhanXet, TrucHaiNguoi, TrucMotNguoi, Vong, canhCua, netTop } from "@/components/disc-nha/hinh";
import type { CapVM, ChanDungVM, KetQuaNhaVM, MaKhia, NguoiKetQua } from "@/lib/disc/hieu-nhau/kieu";
import { ghiSuKien } from "@/lib/goc-gia-dinh/su-kien";
import { useTaiKhoanTrang } from "@/components/public/goc-gia-dinh/tai-khoan-context";
import { CAU_RAO_DISC } from "./cau-rao";
import { KhamPhaCaNha, NutCaNha } from "./kham-pha-ca-nha";
import { LuuSo } from "./luu-so";
import type { MayNha, Phan } from "./may";

const MAU_LON = { me: "p-me", bo: "p-bo", ong: "p-lon", ba: "p-lon", "nguoi-than": "p-lon" } as const;

export function KetQuaNha({ kq, may, coQua, onLam, onSua, onMay }: { kq: KetQuaNhaVM; may: MayNha; coQua: boolean; onLam: (p: Phan) => void; onSua: (p: Phan) => void; onMay: (m: MayNha) => void }) {
  const tk = useTaiKhoanTrang();
  const daVao = tk?.kieu === "phu-huynh";
  const mau = { lon: MAU_LON[may.lon?.vai ?? "me"] as string, con: "p-c1" };
  const { lon, con, cap } = kq;
  const mot = lon ?? con!;
  const [moLuu, setMoLuu] = useState(may.vuaGoogle);
  useEffect(() => {
    ghiSuKien("result_view", { tinhNang: "disc" });
  }, []);
  // Dấu «vừa bấm nút rồi đi Google» chỉ dùng một lần: tải lại trang sau đó thì lại đọc kết quả từ đầu.
  useEffect(() => {
    if (daVao && may.vuaGoogle) onMay({ ...may, vuaGoogle: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [daVao]);
  const ds = [lon, con].filter((x): x is NguoiKetQua => x !== null);
  const cd = ds.map((x) => x.chanDung);
  const tieuDe = cap?.tieuDe ? `${cap.tieuDe[0]} ${cap.tieuDe[1]}` : cap ? `${cap.a.ten} và ${cap.b.ten.toLowerCase()}` : mot.chanDung.dongDau;
  const nutNha = <NutCaNha daVao={daVao} coQua={coQua} dangMo={moLuu} truocKhiDi={() => onMay({ ...may, vuaGoogle: true })} onMo={() => (setMoLuu(true), document.getElementById("luu-so")?.scrollIntoView({ block: "start" }))} />;

  return (
    <div data-testid="disc-v3-ket-qua">
      <section className="dn-k" style={{ paddingBlock: "34px 28px" }}>
        <h1 className="dn-h1">{tieuDe}</h1>
      </section>
      <section className="dn-nua" aria-label="Chân dung từng người">
        {lon ? <Ben x={lon} mau={mau.lon} ben="a" onSua={() => onSua("lon")} /> : <ChoTrong ten="Ba mẹ" nut="Làm phần của ba mẹ" chu="16 câu nữa là so được hai người." onClick={() => onLam("lon")} />}
        {con ? <Ben x={con} mau={mau.con} ben="b" onSua={() => onSua("con")} /> : <ChoTrong ten="Bé" nut="Làm phần của con" chu="16 câu nữa là so được hai người." onClick={() => onLam("con")} />}
      </section>
      <CanhBao ds={ds} />
      {cap ? <PhanCap cap={cap} mau={mau} /> : <PhanMot cd={mot.chanDung} mau={lon ? mau.lon : mau.con} />}
      {cap ? <TinhHuongCap cap={cap} mau={mau} /> : null}
      <KhamPhaCaNha may={may} cap={cap} con={con?.chanDung ?? null} mau={mau} nut={nutNha} />
      {daVao && moLuu ? <LuuSo may={may} onMay={onMay} ketQua={kq} onSua={onSua} /> : null}
      <section className="dn-k dn-khoi">
        <h2 className="dn-h2">Xem kỹ hơn</h2>
        {cap ? <KhiaConLai cap={cap} mau={mau} /> : null}
        <BieuDo kq={kq} mau={mau} ds={ds} />
        <MucSau ds={cd} />
        <p className="dn-phu" style={{ marginTop: 18 }}>
          {CAU_RAO_DISC}
        </p>
        <p>
          <button type="button" className="dn-lk" onClick={() => onLam(con ? "con" : "lon")}>
            Làm lại phần của {con ? "con" : "ba mẹ"}
          </button>
        </p>
      </section>
      {/* Nút cuối trang chỉ dẫn lên phần cả nhà: một chỗ đăng nhập, một câu đồng ý. */}
      <p className="dn-k" style={{ paddingBottom: 44, textAlign: "center" }}>
        <a className="dn-nut c" href="#ca-nha">
          Khám phá DISC của cả gia đình
        </a>
      </p>
    </div>
  );
}

function Ben({ x, mau, ben, onSua }: { x: NguoiKetQua; mau: string; ben: "a" | "b"; onSua: () => void }) {
  const net = netTop(x.chanDung);
  return (
    <div className={`dn-ben ${ben} ${mau}`}>
      <b className="dn-ten">{x.chanDung.nguoi.ten}</b>
      {net.length ? (
        <ul className="dn-net">
          {net.map((n) => (
            <li key={n.khia}>{n.nhan}</li>
          ))}
        </ul>
      ) : (
        <p className="dn-net">Các câu trả lời gần giống nhau nên chưa đọc ra nét nào rõ.</p>
      )}
      {net.length < 2 || !x.bonNhom.ok ? (
        <button type="button" className="dn-lk" onClick={onSua}>
          Xem lại câu trả lời
        </button>
      ) : null}
    </div>
  );
}

function ChoTrong({ ten, chu, nut, onClick }: { ten: string; chu: string; nut: string; onClick: () => void }) {
  return (
    <div className="dn-ben trong">
      <b className="dn-ten">{ten}</b>
      <p>{chu}</p>
      <button type="button" className="dn-nut c" onClick={onClick}>
        {nut}
      </button>
    </div>
  );
}

/** Lưu ý độ tin cậy đứng ngay dưới chân dung, không giấu trong phần mở rộng. Chưa có nhóm nổi trội thì nói thẳng điều đó trước. */
function CanhBao({ ds }: { ds: readonly NguoiKetQua[] }) {
  const ro = ds.filter((x) => !x.bonNhom.ok || x.bonNhom.loai === "deu");
  const cau = ds.flatMap((x) => (x.bonNhom.ok ? x.bonNhom.canhBao : [x.bonNhom.thongBao]).map((c) => `${x.chanDung.nguoi.ten}: ${c}`));
  return cau.length || ro.length ? (
    <div className="dn-k" style={{ paddingTop: 20 }}>
      {ro.map((x) => (
        <p key={x.chanDung.nguoi.id} className="dn-tua" data-testid="disc-v3-chua-xac-dinh">
          {x.chanDung.nguoi.ten}: {x.bonNhom.ok ? "bốn nhóm gần bằng nhau, chưa có xu hướng nổi trội." : "kết quả chưa xác định được xu hướng nổi trội."}
        </p>
      ))}
      {cau.map((c) => (
        <p key={c} className="dn-loi" style={{ borderColor: "var(--dn-cta)", marginBottom: 8 }}>
          {c}
        </p>
      ))}
    </div>
  ) : null;
}

type MauHai = { lon: string; con: string };

function PhanCap({ cap, mau }: { cap: CapVM; mau: MauHai }) {
  const [k, setK] = useState<MaKhia | null>(cap.chinh);
  const c = canhCua(cap, k);
  if (!c) {
    return (
      <section className="dn-k dn-khoi">
        <h2 className="dn-h2">Chưa đủ dữ liệu để phân tích kết nối</h2>
        <p className="dn-dan">Hai người chưa có khía cạnh nào cùng trả lời đủ rõ để so. Kết quả của từng người vẫn lưu được, ba mẹ trả lời thêm lúc nào tiện trong Site phụ huynh.</p>
      </section>
    );
  }
  const tieu = cap.soGiong ? (cap.soKhac ? `Giống nhau ${cap.soGiong} điều, khác nhau ${cap.soKhac} điều` : `Giống nhau ${cap.soGiong} điều`) : `Khác nhau ${cap.soKhac} điều`;
  const thieu = cap.khia.length - cap.thuTu.length;
  return (
    <section className="dn-k dn-khoi">
      <h2 className="dn-h2">{tieu}</h2>
      <p className="dn-phu" data-testid="disc-v3-dem-tren">
        {thieu ? `Tính trên ${cap.thuTu.length} khía cạnh hai người đã trả lời đủ rõ. ${thieu} khía cạnh còn lại cần quan sát thêm.` : `Tính trên cả ${cap.khia.length} khía cạnh của bài.`}
      </p>
      <div className="dn-hai-o">
        <TrucHaiNguoi cap={cap} mau={mau} chon={c.khia} onChon={setK} />
        <div className="dn-hieu" aria-live="polite">
          <h3 className="dn-tua">{c.ten}</h3>
          <NhanXet canh={c} cap={cap} mau={mau} />
          {c.viSao ? (
            <p className="dn-phu">
              {c.viSao.dau} “{c.viSao.cau}”: <b>{c.viSao.dap}</b>
            </p>
          ) : null}
          {c.mongCanCu ? <p className="dn-phu">{c.mongCanCu}</p> : null}
          <Gap ten="Mỗi người nghĩ gì và nên thử gì">
            <HaiChieu canh={c} cap={cap} mau={mau} />
          </Gap>
        </div>
      </div>
    </section>
  );
}

function PhanMot({ cd, mau }: { cd: ChanDungVM; mau: string }) {
  if (cd.net.length === 0) return null;
  const net = netTop(cd);
  return (
    <>
      <section className="dn-k dn-khoi">
        <h2 className="dn-h2">{cd.nguoi.ten} đứng ở đâu</h2>
        <TrucMotNguoi cd={cd} mau={mau} />
      </section>
      <section className="dn-khoi dn-nen">
        <div className="dn-k">
          <h2 className="dn-h2">{cd.nguoi.laTre ? `Ở nhà, thử thế này với ${cd.nguoi.ten.toLowerCase()}` : "Tối nay, thử thế này"}</h2>
          <div className="dn-cac-the">
            {net.map((n) => (
              <article key={n.khia} className="dn-the" style={n.noi ? undefined : { paddingBottom: 24 }}>
                <h3 className="dn-h3">{n.khi}</h3>
                <p className="dn-hai-nhan">
                  <span>
                    <Vong ten={cd.nguoi.ten} mau={mau} co="xs" />
                    {n.nhan}
                  </span>
                </p>
                <p>{n.viec}</p>
                {n.noi ? (
                  <div className="nen p-me">
                    <span className="dn-nho">Ba mẹ thử nói</span>
                    <Cau>{n.noi}</Cau>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

/** Khía cạnh nổi bật nhất nằm cạnh biểu đồ; hai khía cạnh rõ tiếp theo ở đây; phần còn lại trong «Xem kỹ hơn». */
const conLai = (cap: CapVM) => cap.thuTu.filter((k) => k !== cap.chinh);

function TinhHuongCap({ cap, mau }: { cap: CapVM; mau: Record<string, string> }) {
  const ks = conLai(cap).slice(0, 2);
  if (!ks.length) return null;
  return (
    <section className="dn-khoi dn-nen">
      <div className="dn-k">
        <h2 className="dn-h2">{ks.length > 1 ? "Hai khía cạnh nổi bật tiếp theo" : "Khía cạnh nổi bật tiếp theo"}</h2>
        <div className="dn-hai-the">
          {ks.map((k) => {
            const c = canhCua(cap, k)!;
            return (
              <article key={k} className="dn-the dn-the-nx">
                <h3 className="dn-h3">{c.ten}</h3>
                <NhanXet canh={c} cap={cap} mau={mau} />
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function KhiaConLai({ cap, mau }: { cap: CapVM; mau: Record<string, string> }) {
  return conLai(cap)
    .slice(2)
    .map((k) => {
      const c = canhCua(cap, k)!;
      return (
        <Gap key={k} ten={c.ten}>
          <NhanXet canh={c} cap={cap} mau={mau} />
        </Gap>
      );
    });
}

function BieuDo({ kq, ds, mau }: { kq: KetQuaNhaVM; ds: readonly NguoiKetQua[]; mau: Record<string, string> }) {
  const co = ds.flatMap((x) => (x.bonNhom.ok ? [{ n: x.chanDung.nguoi, diem: x.bonNhom.diem }] : []));
  if (!co.length) return null;
  return (
    <Gap ten="Biểu đồ DISC">
      <div className="dn-bd">
        {kq.nhom.map((g) => (
          <div key={g.ma} style={{ display: "contents" }}>
            <span>{g.ten}</span>
            <div role="img" aria-label={co.map((x) => `${x.n.ten} ${x.diem[g.ma]} trên 100`).join(", ")}>
              {co.map((x) => (
                <i key={x.n.id} className={mau[x.n.id]} style={{ width: `${x.diem[g.ma]}%` }} />
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="dn-chugiai">
        {co.map((x) => (
          <span key={x.n.id}>
            <i className={mau[x.n.id]} />
            {x.n.ten}
          </span>
        ))}
      </p>
      <p className="dn-phu">Không cột nào tốt hơn cột nào.{co.length > 1 ? " Ba mẹ và con trả lời hai bộ câu khác nhau, nên chỉ so hình dạng, không so độ dài." : ""}</p>
    </Gap>
  );
}

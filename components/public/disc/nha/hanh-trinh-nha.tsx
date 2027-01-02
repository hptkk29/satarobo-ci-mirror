"use client";
/**
 * HÀNH TRÌNH DISC V3 (Owner duyệt 30/12/2026): chọn người → 16 câu → kết quả đầy đủ → «Khám phá DISC của cả gia đình» (Google) → Sổ trong Site phụ huynh.
 *  - Bắt đầu từ ai cũng được, làm một người vẫn có kết quả. Không đăng nhập, không SĐT, không email trước kết quả.
 *  - Máy khách không chấm. Đề và câu trả lời chỉ nằm trong tab (`may.ts`); chỉ gửi lên khi xem kết quả (không lưu) hoặc khi ba mẹ đồng ý lưu vào Sổ.
 *  - Quay lại từ Google: cùng tab, cùng kết quả, không làm lại.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { khoMacDinh } from "@/components/disc/ban-nhap";
import { nhanBacHoc } from "@/components/disc/ho-so-form";
import { useTaiKhoanTrang } from "@/components/public/goc-gia-dinh/tai-khoan-context";
import { LOP_GGD2 } from "@/components/public/goc-gia-dinh/v2/phong";
import { nhanQuaVaoTaiKhoan } from "@/lib/goc-gia-dinh/dung-qua-tai-khoan";
import { BAC_HOC, type BacHoc } from "@/lib/disc/ho-so";
import type { ConGui, KetQuaNhaVM, LonGui, VaiLon } from "@/lib/disc/hieu-nhau/kieu";
import { ghiSuKien } from "@/lib/goc-gia-dinh/su-kien";
import { layDauVuaBam } from "@/lib/goc-gia-dinh/vao-cong";
import { layDe, xemKetQua } from "./goi";
import { KetQuaNha } from "./ket-qua-nha";
import { LamBaiNha } from "./lam-bai";
import { NEO, TEN_VAI, baiGui, chonPhan, docMay, ghiMay, mayMoi, sinhKhoa, themGap, type Bai, type MayNha, type Phan } from "./may";
import "@/components/disc-nha/nha.css";

const VAI: readonly VaiLon[] = ["me", "bo", "ong", "ba", "nguoi-than"];
const MAU_LON: Readonly<Record<VaiLon, string>> = { me: "p-me", bo: "p-bo", ong: "p-lon", ba: "p-lon", "nguoi-than": "p-lon" };

const lonGui = (m: MayNha): LonGui | undefined => (m.lon?.xong ? { vai: m.lon.vai, bai: baiGui(m.lon) } : undefined);
const conGui = (m: MayNha): ConGui | undefined => (m.con?.xong ? { bacHoc: m.con.bacHoc, ...(m.con.duDu8 === undefined ? {} : { duDu8: m.con.duDu8 }), bai: baiGui(m.con) } : undefined);

export function HanhTrinhNha({ coQua }: { /** Bộ quà DISC đang mời ⇒ bấm nút Google thì ghi bộ quà vào tài khoản. */ coQua: boolean }) {
  const [may, setMay] = useState<MayNha | null>(null);
  const [ketQua, setKetQua] = useState<KetQuaNhaVM | null>(null);
  const [cho, setCho] = useState(false);
  const [loi, setLoi] = useState("");
  const [chon, setChon] = useState<Phan | null>(null);
  const dangGoi = useRef(false);
  const tk = useTaiKhoanTrang();
  const daVao = tk?.kieu === "phu-huynh";

  /** Bản mới nhất, cho việc hẹn giờ: chuyển câu chạy sau khi câu trả lời đã ghi (và vẫn đúng khi máy chặn lưu tab). */
  const moi = useRef<MayNha | null>(null);
  const dat = useCallback((m: MayNha) => {
    moi.current = m;
    setMay(m);
    ghiMay(khoMacDinh(), m, Date.now());
  }, []);
  /** Một lời gọi một lúc: bấm hai lần không phát hai đề. */
  const chay = useCallback(async (viec: () => Promise<void>) => {
    if (dangGoi.current) return;
    dangGoi.current = true;
    setCho(true);
    setLoi("");
    await viec();
    dangGoi.current = false;
    setCho(false);
  }, []);
  const cham = useCallback(
    (m: MayNha) =>
      chay(async () => {
        const [lon, con] = [lonGui(m), conGui(m)];
        const r = await xemKetQua({ ...(lon ? { lon } : {}), ...(con ? { con } : {}) });
        if (!r.ok) return setLoi(r.loi);
        setKetQua(r.ketQua);
        dat({ ...m, dang: null });
      }),
    [chay, dat],
  );

  // Mở trang: nối lại bài trong tab. Hydrate xong mới đọc kho, nên màn đầu luôn khớp máy chủ.
  const daMo = useRef(false);
  useEffect(() => {
    if (daMo.current) return;
    daMo.current = true;
    const luu = docMay(khoMacDinh(), Date.now());
    const neo = (["con", "lon"] as const).find((p) => NEO[p] === window.location.hash);
    if (neo) window.history.replaceState(window.history.state, "", window.location.pathname);
    const cu = neo ? chonPhan(luu, neo, Date.now()) : luu;
    if (neo && cu) ghiMay(khoMacDinh(), cu, Date.now());
    const m = cu ?? mayMoi(Date.now());
    setChon(m.chon);
    setMay({ ...m, chon: null });
    if (!cu) return;
    if (m.dang) ghiSuKien("experience_resume", { tinhNang: "disc" });
    else if (m.lon?.xong || m.con?.xong) if (!m.chon || m[m.chon]?.xong) void cham({ ...m, chon: null });
  }, [cham]);

  // Vừa đăng nhập từ đúng tab này ⇒ ghi bộ quà vào tài khoản (cùng văn bản đồng ý đã in dưới nút).
  useEffect(() => {
    if (daVao && layDauVuaBam("disc")) void nhanQuaVaoTaiKhoan("disc");
  }, [daVao]);

  const batDau = (p: Phan, them: { vai: VaiLon } | { bacHoc: BacHoc; duDu8?: boolean }) =>
    chay(async () => {
      if (!may) return;
      const r = await layDe({ nguoi: p, tranh: may.gap, ...("bacHoc" in them ? them : {}) });
      if (!r.ok) return setLoi(r.loi);
      const bai: Bai = { de: { ma: r.de.ma, cauDan: r.de.cauDan, thang: r.de.thang.map((t) => ({ ...t })), cau: r.de.cau.map((c) => ({ ...c })) }, tl: {}, cau: 0, xong: false, daLuu: false };
      ghiSuKien("experience_start", { tinhNang: "disc" });
      const chung = { ...may, khoa: sinhKhoa(), dang: p, gap: themGap(may.gap, bai.de.cau.map((c) => c.id)) };
      setChon(null);
      dat("vai" in them ? { ...chung, lon: { ...bai, vai: them.vai } } : { ...chung, con: { ...bai, ...them } });
      window.scrollTo({ top: 0 });
    });

  if (!may) return <Khung><p className="dn-k dn-khoi" role="status">Đang mở bài…</p></Khung>;

  const sua = (p: Phan, doi: Partial<Bai>): MayNha => (p === "lon" ? { ...may, lon: may.lon && { ...may.lon, ...doi } } : { ...may, con: may.con && { ...may.con, ...doi } });

  /* ── Đang làm ── */
  const dangLam = may.dang ? may[may.dang] : null;
  if (may.dang && dangLam) {
    const p = may.dang;
    const ten = may.dang === "con" ? "Bé" : TEN_VAI[may.lon!.vai];
    return (
      <Khung>
        {loi ? (
          <div className="dn-lb" style={{ paddingBottom: 0 }}>
            <p className="dn-loi" role="alert">
              {loi}
            </p>
          </div>
        ) : null}
        <LamBaiNha
          ten={ten}
          mau={p === "con" ? "p-c1" : MAU_LON[may.lon!.vai]}
          bai={dangLam}
          laCon={p === "con"}
          dangCham={cho}
          onTraLoi={(id, gia) => dat(sua(p, { tl: { ...dangLam.tl, [id]: gia } }))}
          onCau={(i) => {
            const m = moi.current ?? may;
            const b = m[p];
            if (b) dat(p === "lon" ? { ...m, lon: { ...m.lon!, cau: i } } : { ...m, con: { ...m.con!, cau: i } });
            ghiSuKien("experience_step", { tinhNang: "disc", buoc: i + 1 });
          }}
          onXong={() => {
            const m = { ...sua(p, { xong: true, daLuu: false }), khoa: sinhKhoa() };
            ghiSuKien("experience_complete", { tinhNang: "disc" });
            void cham(m).then(() => window.scrollTo({ top: 0 }));
          }}
          onDeSau={() => {
            const m = { ...may, dang: null };
            dat(m);
            setChon(null);
            if (lonGui(m) || conGui(m)) void cham(m);
            else window.location.assign("/disc");
          }}
        />
      </Khung>
    );
  }

  /* ── Kết quả ── */
  if (ketQua && !chon) {
    return (
      <Khung>
        <KetQuaNha
          kq={ketQua}
          may={may}
          coQua={coQua}
          onLam={(p) => {
            const b = may[p];
            // Còn bài dở của phần này ⇒ làm tiếp đúng câu đang dở.
            if (b && !b.xong) dat({ ...may, dang: p });
            else setChon(p);
            window.scrollTo({ top: 0 });
          }}
          onSua={(p) => {
            dat({ ...sua(p, { cau: 0, xong: false }), dang: p });
            window.scrollTo({ top: 0 });
          }}
          onMay={dat}
        />
      </Khung>
    );
  }
  if (!chon && (lonGui(may) || conGui(may))) {
    return (
      <Khung>
        <section className="dn-lb">
          <h1 className="dn-h2">{cho ? "Đang dựng lại kết quả…" : "Chưa mở được kết quả"}</h1>
          {loi ? (
            <p className="dn-loi" role="alert">
              {loi}
            </p>
          ) : null}
          {cho ? null : (
            <button type="button" className="dn-nut c" onClick={() => void cham(may)}>
              Thử lại
            </button>
          )}
        </section>
      </Khung>
    );
  }

  /* ── Chọn người, vai hoặc lớp ── */
  const veKetQua = ketQua ? (
    <button type="button" className="dn-lk" onClick={() => setChon(null)}>
      Quay lại kết quả
    </button>
  ) : null;
  return (
    <Khung>
      <section className="dn-lb">
        {may.lon && !may.lon.xong ? <LamTiep chu={`Phần của ${TEN_VAI[may.lon.vai].toLowerCase()} đang ở câu ${may.lon.cau + 1}`} onClick={() => dat({ ...may, dang: "lon" })} /> : null}
        {may.con && !may.con.xong ? <LamTiep chu={`Phần của con đang ở câu ${may.con.cau + 1}`} onClick={() => dat({ ...may, dang: "con" })} /> : null}
        {!chon ? (
          <>
            <h1 className="dn-h1">Ai làm trước?</h1>
            <div className="dn-bat">
              <button type="button" onClick={() => setChon("con")}>
                <b>Con</b>
                <span>16 câu, chọn theo lớp của con</span>
                <ArrowRight size={28} aria-hidden="true" />
              </button>
              <button type="button" onClick={() => setChon("lon")}>
                <b>Ba mẹ</b>
                <span>16 câu về chính mình</span>
                <ArrowRight size={28} aria-hidden="true" />
              </button>
            </div>
          </>
        ) : chon === "lon" ? (
          <>
            <h1 className="dn-h1">Ai đang trả lời?</h1>
            <div className="dn-chon-vai" role="group" aria-label="Vai trong nhà">
              {VAI.map((v) => (
                <button key={v} type="button" disabled={cho} onClick={() => void batDau("lon", { vai: v })}>
                  {TEN_VAI[v]}
                </button>
              ))}
            </div>
            <p className="dn-phu">Chạm là vào câu đầu tiên. Không có câu nào đúng hay sai.</p>
          </>
        ) : (
          <ChonLop cho={cho} onChon={(b, du8) => void batDau("con", { bacHoc: b, ...(du8 === undefined ? {} : { duDu8: du8 }) })} />
        )}
        {loi ? (
          <p className="dn-loi" role="alert">
            {loi}
          </p>
        ) : null}
        {chon && !ketQua ? (
          <button type="button" className="dn-lk" onClick={() => setChon(null)}>
            Đổi người làm
          </button>
        ) : null}
        {veKetQua}
      </section>
    </Khung>
  );
}

const Khung = ({ children }: { children: React.ReactNode }) => (
  <div className={`${LOP_GGD2} dn dn-pub`} data-testid="disc-v3-hanh-trinh">
    {children}
  </div>
);

function LamTiep({ chu, onClick }: { chu: string; onClick: () => void }) {
  return (
    <p className="dn-loi" style={{ borderColor: "var(--dn-cta)" }}>
      {chu}.{" "}
      <button type="button" className="dn-lk" onClick={onClick}>
        Làm tiếp
      </button>
    </p>
  );
}

function ChonLop({ cho, onChon }: { cho: boolean; onChon: (b: BacHoc, duDu8?: boolean) => void }) {
  // Chỉ lớp 3 cần thêm một câu có/không để chọn đúng bộ câu theo tuổi; không hỏi năm sinh.
  const [lop3, setLop3] = useState(false);
  return (
    <>
      <h1 className="dn-h1">Con đang học lớp mấy?</h1>
      <div className="dn-chon-vai" role="group" aria-label="Lớp của con">
        {BAC_HOC.map((b) => (
          <button key={b} type="button" disabled={cho} aria-pressed={b === "3" ? lop3 : undefined} aria-label={nhanBacHoc(b)} onClick={() => (b === "3" ? setLop3(true) : onChon(b))}>
            {b === "MN" ? "Mầm non" : b}
          </button>
        ))}
      </div>
      {lop3 ? (
        <div className="dn-luu" role="group" aria-label="Con đã đủ 8 tuổi chưa?">
          <p>
            <b>Con đã đủ 8 tuổi chưa?</b>
          </p>
          <div className="dn-chon-vai">
            <button type="button" disabled={cho} onClick={() => onChon("3", true)}>
              Đủ 8 tuổi
            </button>
            <button type="button" disabled={cho} onClick={() => onChon("3", false)}>
              Chưa đủ
            </button>
          </div>
        </div>
      ) : null}
      <p className="dn-phu">Lớp chỉ để chọn câu hợp tuổi. Con mầm non thì ba mẹ trả lời theo những gì thường thấy.</p>
    </>
  );
}

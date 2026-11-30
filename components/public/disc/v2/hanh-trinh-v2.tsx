"use client";

/**
 * Hành trình DISC V2: chọn tuổi/lớp → bài ba/mẹ → bài con → KẾT QUẢ NGAY → quà → (tuỳ chọn) lưu tài khoản.
 *
 *  - Trước câu 1 chỉ hỏi thứ cần để chọn bộ đề: năm sinh và lớp của con (bộ của ba/mẹ không phụ thuộc gì — máy chủ dựng sẵn).
 *  - Máy khách không chấm: gửi câu trả lời tới `/api/disc/ket-qua` (không PII, không lưu).
 *  - Bản nháp và kết quả chỉ ở sessionStorage (`components/disc/may-v2.ts`).
 *  - Đo lường qua `ghiSuKien`: chỉ tên mốc + SỐ THỨ TỰ câu; không đáp án, không nhóm, không tuổi/lớp.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { BoDeChoKhach } from "@/lib/disc/engine";
import type { KetQuaCongKhai } from "@/lib/disc/ket-qua-cong-khai/kieu";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import { ghiSuKien } from "@/lib/goc-gia-dinh/su-kien";
import { BAC_HOC, bacHocTuNamSinh, namSinhDuKien, type BacHoc } from "@/lib/disc/ho-so";
import { goiBoDeDisc, goiLuuDisc, type GoiBoDe, type GoiDiaChi, type GoiLuu } from "@/components/disc/api-client";
import { khoMacDinh, type KhoLuuTru } from "@/components/disc/ban-nhap";
import { sinhKhoaMacDinh } from "@/components/disc/hanh-trinh";
import { nhanBacHoc } from "@/components/disc/ho-so-form";
import { KHOA_KET_QUA_V2, KHOA_NHAP_V2, docKetQuaMay, docNhapV2, ghiKetQuaMay, ghiNhapV2, xoaKhoaMay, type NhapV2 } from "@/components/disc/may-v2";
import { KhoiNhanQua } from "@/components/public/goc-gia-dinh/khoi-nhan-qua";
import { boQuaDiscDeMoiSauKetQua } from "@/lib/goc-gia-dinh/qua/disc";
import { LamBaiV2 } from "./lam-bai";
import { cauGiuBaiLam } from "./giu-bai";
import { KetQuaV2 } from "./ket-qua";
import { LuuTaiKhoan } from "./luu-tai-khoan";

export const DUONG_DAN_KET_QUA = "/api/disc/ket-qua";

export type PhanHoiCham = { ok: true; ketQua: KetQuaCongKhai } | { ok: false; thongBao: string };
export type GoiCham = (body: { con: { namSinh: number; bacHoc: string }; bai: unknown }) => Promise<PhanHoiCham>;

export const goiChamDisc: GoiCham = async (body) => {
  try {
    const res = await fetch(DUONG_DAN_KET_QUA, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), credentials: "same-origin" });
    if (res.status === 429) return { ok: false, thongBao: "Bạn thử nhiều lần trong thời gian ngắn. Đợi vài phút rồi bấm “Xem kết quả” lại, câu trả lời vẫn còn." };
    const j = (await res.json()) as { ok?: boolean; ketQua?: KetQuaCongKhai; loi?: string };
    if (res.ok && j.ok && j.ketQua) return { ok: true, ketQua: j.ketQua };
    if (j.loi === "BO_DE_KHONG_KHOP" || j.loi === "BAI_CHUA_HOP_LE") return { ok: false, thongBao: "Bài làm chưa khớp bộ câu hỏi. Hãy bấm “Làm lại từ đầu” để lấy bộ câu hỏi mới." };
    return { ok: false, thongBao: "Chưa chấm được, đây là lỗi phía chúng tôi. Câu trả lời vẫn còn, bấm “Xem kết quả” lại sau ít phút." };
  } catch {
    return { ok: false, thongBao: "Chưa kết nối được tới máy chủ. Câu trả lời vẫn còn, có mạng thì bấm “Xem kết quả” lại." };
  }
};

type TraLoi = { PH: Record<string, number>; HS: Record<string, number> };
type Buoc = "chon" | "lam" | "ketqua";
const RONG: TraLoi = { PH: {}, HS: {} };

function loiMoiSauKetQua(boQua: BoQua | null, coKetLuanVeCon: boolean) {
  const bo = boQuaDiscDeMoiSauKetQua(boQua, coKetLuanVeCon);
  return bo ? <KhoiNhanQua boQua={bo} nguCanh="ket-qua" /> : null;
}

export function HanhTrinhDiscV2({
  boDePH,
  namNay,
  boQua,
  soCauCon = null,
  layBoDe = goiBoDeDisc,
  goiCham = goiChamDisc,
  goiApi = goiLuuDisc,
  layDiaChi,
  kho: khoProp,
  sinhKhoa = sinhKhoaMacDinh,
  homNay,
}: {
  boDePH: BoDeChoKhach;
  namNay: number;
  boQua: BoQua | null;
  /** Số câu phần của con (khoảng theo lớp), máy chủ đọc từ engine; `null` ⇒ không nói số. */
  soCauCon?: string | null;
  layBoDe?: GoiBoDe;
  goiCham?: GoiCham;
  goiApi?: GoiLuu;
  layDiaChi?: GoiDiaChi;
  kho?: KhoLuuTru | null;
  sinhKhoa?: () => string;
  homNay?: Date;
}) {
  const [buoc, setBuoc] = useState<Buoc>("chon");
  const [namSinh, setNamSinh] = useState("");
  const [bacHoc, setBacHoc] = useState("");
  const [lechDaXacNhan, setLechDaXacNhan] = useState(false);
  const [boDeHS, setBoDeHS] = useState<BoDeChoKhach | null>(null);
  const [phan, setPhan] = useState<"PH" | "HS">("PH");
  const [traLoi, setTraLoi] = useState<TraLoi>(RONG);
  const [cau, setCau] = useState({ PH: 0, HS: 0 });
  const [ketQua, setKetQua] = useState<KetQuaCongKhai | null>(null);
  const [nhapDo, setNhapDo] = useState<NhapV2 | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [dangCho, setDangCho] = useState(false);
  const [daLuuTaiKhoan, setDaLuuTaiKhoan] = useState(false);

  const khoRef = useRef<KhoLuuTru | null>(null);
  const khoaRef = useRef<string | null>(null);
  const dangGui = useRef(false);
  const daDoKetQua = useRef(false);
  const dauKhung = useRef<HTMLDivElement>(null);

  const layKhoa = useCallback(() => (khoaRef.current ??= sinhKhoa()), [sinhKhoa]);

  /** Nạp lại bài đang dở vào state (kể cả khi đang đứng ở màn kết quả — cần câu trả lời để lưu tài khoản). */
  const nap = useCallback((n: NhapV2, bo: BoDeChoKhach) => {
    setNamSinh(String(n.con.namSinh));
    setBacHoc(n.con.bacHoc);
    setBoDeHS(bo);
    setPhan(n.phan);
    setTraLoi(n.traLoi);
    setCau(n.cau);
    khoaRef.current = n.idempotencyKey ?? null;
  }, []);

  const layBoDeCua = useCallback(
    async (ns: number, bac: string) => {
      const r = await layBoDe({ vai: "HS", bacHoc: bac, namSinh: ns }).catch(() => null);
      return r && r.ok ? (r.boDe as BoDeChoKhach) : null;
    },
    [layBoDe],
  );

  useEffect(() => {
    khoRef.current = khoProp === undefined ? khoMacDinh() : khoProp;
    const n = docNhapV2(khoRef.current, Date.now());
    const hopBo = n && n.maBoDe.PH === boDePH.ma ? n : null;
    const kq = docKetQuaMay(khoRef.current);
    if (kq) {
      setKetQua(kq);
      setBuoc("ketqua");
      if (hopBo) {
        void layBoDeCua(hopBo.con.namSinh, hopBo.con.bacHoc).then((bo) => {
          if (bo && bo.ma === hopBo.maBoDe.HS) nap(hopBo, bo);
        });
      }
    } else if (hopBo) setNhapDo(hopBo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Ghi nháp mỗi khi bài thay đổi.
  useEffect(() => {
    if (!boDeHS || buoc === "chon" || daLuuTaiKhoan) return;
    ghiNhapV2(
      khoRef.current,
      { con: { namSinh: Number(namSinh), bacHoc }, maBoDe: { PH: boDePH.ma, HS: boDeHS.ma }, phan, traLoi, cau, ...(khoaRef.current ? { idempotencyKey: khoaRef.current } : {}) },
      Date.now(),
    );
  }, [boDeHS, buoc, namSinh, bacHoc, boDePH.ma, phan, traLoi, cau, daLuuTaiKhoan]);

  useEffect(() => {
    if (buoc !== "ketqua" || !ketQua || daDoKetQua.current) return;
    daDoKetQua.current = true;
    ghiSuKien("result_view", { tinhNang: "disc" });
  }, [buoc, ketQua]);

  // Đổi chặng ⇒ về đầu khung.
  const lanDau = useRef(true);
  useEffect(() => {
    if (lanDau.current) {
      lanDau.current = false;
      return;
    }
    dauKhung.current?.scrollIntoView?.({ block: "start" });
  }, [buoc, phan]);

  const lamLai = () => {
    xoaKhoaMay(khoRef.current, KHOA_NHAP_V2);
    xoaKhoaMay(khoRef.current, KHOA_KET_QUA_V2);
    khoaRef.current = null;
    daDoKetQua.current = false;
    setNhapDo(null);
    setKetQua(null);
    setBoDeHS(null);
    setTraLoi(RONG);
    setCau({ PH: 0, HS: 0 });
    setPhan("PH");
    setNamSinh("");
    setBacHoc("");
    setLechDaXacNhan(false);
    setDaLuuTaiKhoan(false);
    setLoi(null);
    setBuoc("chon");
  };

  const lamTiep = async () => {
    if (!nhapDo || dangCho) return;
    setDangCho(true);
    setLoi(null);
    const bo = await layBoDeCua(nhapDo.con.namSinh, nhapDo.con.bacHoc);
    setDangCho(false);
    if (!bo || bo.ma !== nhapDo.maBoDe.HS) {
      setLoi("Chưa lấy lại được bộ câu hỏi. Kiểm tra mạng rồi bấm “Làm tiếp” lại.");
      return;
    }
    nap(nhapDo, bo);
    setNhapDo(null);
    setBuoc("lam");
    ghiSuKien("experience_resume", { tinhNang: "disc" });
  };

  const ns = /^\d{4}$/.test(namSinh) ? Number(namSinh) : null;
  const namHopLe = ns !== null && ns <= namNay - 2 && ns >= namNay - 20;
  const lech = namHopLe && bacHoc !== "" && Math.abs(namSinhDuKien(bacHoc as BacHoc, namNay) - ns) > 1;

  const batDau = async (e: React.FormEvent) => {
    e.preventDefault();
    if (dangCho) return;
    if (!namHopLe) return setLoi("Nhập năm sinh của con gồm 4 chữ số, ví dụ 2017.");
    if (!bacHoc) return setLoi("Chọn lớp hiện tại của con.");
    if (lech && !lechDaXacNhan) return setLoi("Năm sinh và lớp có vẻ chưa khớp. Sửa lại, hoặc tích xác nhận bên dưới.");
    setDangCho(true);
    setLoi(null);
    const bo = await layBoDeCua(ns!, bacHoc);
    setDangCho(false);
    if (!bo) return setLoi("Chưa lấy được câu hỏi. Kiểm tra mạng rồi bấm “Bắt đầu” lại.");
    khoaRef.current = null;
    setBoDeHS(bo);
    setTraLoi(RONG);
    setCau({ PH: 0, HS: 0 });
    setPhan("PH");
    setNhapDo(null);
    setBuoc("lam");
    ghiSuKien("experience_start", { tinhNang: "disc" });
  };

  const bai = boDeHS
    ? {
        phuHuynh: { maBoDe: boDePH.ma, traLoi: chiCauCua(boDePH, traLoi.PH) },
        hocSinh: { maBoDe: boDeHS.ma, traLoi: chiCauCua(boDeHS, traLoi.HS) },
      }
    : null;
  const duCau = !!boDeHS && boDePH.cauHoi.every((q) => traLoi.PH[q.id] !== undefined) && boDeHS.cauHoi.every((q) => traLoi.HS[q.id] !== undefined);

  const xemKetQua = async () => {
    if (!bai || !duCau || dangGui.current) return;
    dangGui.current = true;
    setDangCho(true);
    setLoi(null);
    const r = await goiCham({ con: { namSinh: Number(namSinh), bacHoc }, bai });
    dangGui.current = false;
    setDangCho(false);
    if (!r.ok) return setLoi(r.thongBao);
    // Đổi câu trả lời rồi chấm lại là MỘT lượt bài khác ⇒ khoá lưu mới. Sinh NGAY để nháp giữ được nó qua lần tải lại trang
    // (lưu mất phản hồi rồi bấm lại không được thành hai bản ghi).
    try {
      khoaRef.current = sinhKhoa();
    } catch {
      khoaRef.current = null; // không có nguồn ngẫu nhiên mật mã: bước lưu sẽ báo lỗi.
    }
    daDoKetQua.current = false;
    ghiKetQuaMay(khoRef.current, r.ketQua);
    setKetQua(r.ketQua);
    setBuoc("ketqua");
    ghiSuKien("experience_complete", { tinhNang: "disc" });
  };

  const suaBai = (p: "PH" | "HS") => {
    xoaKhoaMay(khoRef.current, KHOA_KET_QUA_V2);
    setKetQua(null);
    setPhan(p);
    setBuoc("lam");
  };

  return (
    <div className="dv2-khung" ref={dauKhung} data-testid="disc-v2">
      {buoc === "chon" && nhapDo ? (
        <div className="dnote vi" role="region" aria-label="Bài đang làm dở" style={{ display: "grid", gap: 10 }} data-testid="disc-v2-lam-tiep">
          <p style={{ margin: 0 }}>
            <strong>Có một bài đang làm dở trong tab này</strong> ({nhanBacHoc(nhapDo.con.bacHoc)}, đã trả lời {Object.keys(nhapDo.traLoi.PH).length + Object.keys(nhapDo.traLoi.HS).length} câu).
          </p>
          <div className="dv2-nut">
            <button type="button" className="btn btn-acc" onClick={lamTiep} disabled={dangCho}>
              Làm tiếp
            </button>
            <button type="button" className="dv2-link" onClick={lamLai}>
              Xoá và làm lại
            </button>
          </div>
        </div>
      ) : null}

      {buoc === "chon" ? (
        <form className="dv2-form" onSubmit={batDau} noValidate data-testid="disc-v2-chon">
          <h1>Con bao nhiêu tuổi, học lớp mấy?</h1>
          <p className="dv2-nho">Chỉ để chọn đúng bộ câu hỏi theo độ tuổi. Không cần tên, không cần số điện thoại.</p>
          <div className="dj-fld">
            <label htmlFor="dv2-ns">Năm sinh của con</label>
            <input
              id="dv2-ns"
              className="inp"
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              placeholder="Ví dụ 2017"
              value={namSinh}
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, "");
                setNamSinh(v);
                setLechDaXacNhan(false);
                const lop = v.length === 4 ? bacHocTuNamSinh(Number(v), homNay ?? new Date()) : null;
                if (lop) setBacHoc(lop);
              }}
            />
          </div>
          <div className="dj-fld">
            <span className="lb" id="dv2-lop">
              Lớp hiện tại
            </span>
            <div className="dv2-lop" role="group" aria-labelledby="dv2-lop">
              {BAC_HOC.map((b) => (
                <button
                  key={b}
                  type="button"
                  className={`dpick${bacHoc === b ? " on" : ""}`}
                  aria-pressed={bacHoc === b}
                  onClick={() => {
                    setBacHoc(b);
                    setLechDaXacNhan(false);
                  }}
                >
                  {nhanBacHoc(b)}
                </button>
              ))}
            </div>
          </div>
          {lech ? (
            <label className="dck">
              <input type="checkbox" checked={lechDaXacNhan} onChange={(e) => setLechDaXacNhan(e.target.checked)} />
              <span>Đúng như vậy: con sinh năm {ns} và đang học {nhanBacHoc(bacHoc).toLowerCase()}.</span>
            </label>
          ) : null}
          {loi ? (
            <p className="dj-err" role="alert">
              {loi}
            </p>
          ) : null}
          <button type="submit" className="btn btn-acc" style={{ minHeight: 52 }} disabled={dangCho} aria-busy={dangCho}>
            {dangCho ? "Đang lấy câu hỏi…" : "Bắt đầu"}
          </button>
          <p className="dv2-nho" data-testid="disc-v2-hai-phan">
            Bài chia 2 phần: ba/mẹ trả lời {boDePH.cauHoi.length} câu trước, rồi tới phần của con{soCauCon ? ` (${soCauCon} câu, tuỳ lớp)` : ""}. {cauGiuBaiLam()}
          </p>
        </form>
      ) : null}

      {buoc === "lam" && boDeHS ? (
        <>
          <LamBaiV2
            key={phan}
            phan={phan}
            boDe={phan === "PH" ? boDePH : boDeHS}
            traLoi={traLoi[phan]}
            cau={cau[phan]}
            truoc={phan === "PH" ? 0 : boDePH.cauHoi.length}
            tong={boDePH.cauHoi.length + boDeHS.cauHoi.length}
            dangCham={dangCho}
            onTraLoi={(id, v) => {
              setLoi(null);
              const bo = phan === "PH" ? boDePH : boDeHS;
              if (traLoi[phan][id] === undefined) {
                ghiSuKien("experience_step", { tinhNang: "disc", buoc: (phan === "PH" ? 0 : boDePH.cauHoi.length) + bo.cauHoi.findIndex((q) => q.id === id) + 1 });
              }
              setTraLoi((t) => ({ ...t, [phan]: { ...t[phan], [id]: v } }));
            }}
            onCau={(i) => setCau((c) => ({ ...c, [phan]: i }))}
            onXongPhan={() => (phan === "PH" ? setPhan("HS") : void xemKetQua())}
            onLui={() => {
              if (phan === "HS") setPhan("PH");
              else {
                // Về màn chọn tuổi mà không mất bài: nháp vẫn còn, hiện lại lối «Làm tiếp».
                setNhapDo(docNhapV2(khoRef.current, Date.now()));
                setBuoc("chon");
              }
            }}
          />
          {loi ? (
            <p className="dnote re" role="alert">
              <span>{loi}</span>
            </p>
          ) : null}
          <button type="button" className="dv2-link" onClick={lamLai}>
            Làm lại từ đầu (xoá bài trên máy này)
          </button>
        </>
      ) : null}

      {buoc === "ketqua" && ketQua ? (
        <>
          <KetQuaV2 ketQua={ketQua} onLamBaiConLai={() => (boDeHS ? suaBai("HS") : lamLai())} loiMoiQua={loiMoiSauKetQua(boQua, ketQua.hocSinh.ok)} />
          {bai && duCau && ketQua.phuHuynh.ok && ketQua.hocSinh.ok ? (
            <LuuTaiKhoan
              con={{ namSinh: Number(namSinh), bacHoc }}
              bai={bai}
              namNay={namNay}
              goiApi={goiApi}
              layDiaChi={layDiaChi}
              layKhoa={layKhoa}
              onDaLuu={() => {
                setDaLuuTaiKhoan(true);
                xoaKhoaMay(khoRef.current, KHOA_NHAP_V2);
              }}
              onSuaBai={(ai) => suaBai(ai === "phuHuynh" ? "PH" : "HS")}
              onLamLai={lamLai}
            />
          ) : null}
          <div className="dv2-luu">
            <p className="dv2-nho">Kết quả đang được giữ trong tab này của máy bạn, không nằm trên đường link và máy chủ không giữ. Đóng tab là mất.</p>
            <div className="dv2-nut">
              {boDeHS ? (
                <button type="button" className="dv2-link" onClick={() => suaBai("HS")}>
                  Sửa câu trả lời
                </button>
              ) : null}
              <button type="button" className="dv2-link" onClick={lamLai} data-testid="disc-v2-xoa">
                Xoá kết quả trên máy này
              </button>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

/** Chỉ lấy đúng các id thuộc bộ đề. */
function chiCauCua(bo: BoDeChoKhach, t: Record<string, number>): Record<string, number> {
  return Object.fromEntries(bo.cauHoi.filter((q) => t[q.id] !== undefined).map((q) => [q.id, t[q.id]!]));
}

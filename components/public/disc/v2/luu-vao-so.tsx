"use client";
/**
 * «Lưu vào Sổ gia đình» trên màn kết quả DISC (Owner 27/12/2026): chỉ phụ huynh ĐANG đăng nhập, chỉ khi bấm.
 *  - Lần bấm đầu chỉ đọc danh sách thành viên trong Sổ của chính tài khoản; lần bấm «Đồng ý và lưu» mới gửi câu trả lời.
 *  - Người đã có trong Sổ thì ba mẹ tự CHỌN; không đoán theo tên. Chưa có thì nhập một tên gọi.
 *  - Phần «trả lời phẳng» không có kết quả ⇒ không gửi, và nói rõ là phần nào không được lưu.
 */
import { useId, useRef, useState } from "react";
import { ArrowRight, TriangleAlert } from "lucide-react";
import { useKeoToiLoi } from "@/components/public/goc-gia-dinh/keo-toi-loi";
import { nhanBacHoc } from "@/components/disc/ho-so-form";
import type { BacHoc } from "@/lib/disc/ho-so";
import { CHU_VAI, coHoiLop, soLopCua, VAI_GIA_DINH } from "@/lib/disc/so-gia-dinh/vai";
import { docSoCuaToi, luuBaiVaoSo } from "@/lib/disc/vao-so-goi";
import { NUT_LUU_VAO_SO, PHIEN_BAN_LUU_VAO_SO, TEN_GOI_TOI_DA, VAI_SO_TU_XUNG_HO, VAN_BAN_LUU_VAO_SO, duongSoGiaDinh, type NguoiTrongSo, type SoDeChon, type VaiNguoiLonSo } from "@/lib/disc/vao-so-hop-dong";
import type { VaiPP } from "./cong-pp";

type Bai = { maBoDe: string; traLoi: Record<string, number> };
/** Giá trị ô chọn khi thêm người chưa có trong Sổ (id thành viên là cuid, không bao giờ trùng). */
const MOI = "+moi";
const VAI_NGUOI_LON = VAI_GIA_DINH.filter((v): v is VaiNguoiLonSo => !coHoiLop(v));

const nhanLop = (lop: string | null) => (soLopCua(lop) ? `, lớp ${lop}` : lop === "mam-non" ? ", mầm non" : lop ? ", trên lớp 12" : "");

export function LuuVaoSo({
  bai,
  coKetQua,
  bacHoc,
  duDu8,
  vai,
  khoa,
  daLuu,
  onDaLuu,
}: {
  bai: { phuHuynh: Bai; hocSinh: Bai };
  /** Phía nào chấm ra kết quả. */
  coKetQua: { phuHuynh: boolean; con: boolean };
  bacHoc: string;
  duDu8?: boolean;
  vai?: VaiPP;
  /** Khoá của lượt làm bài này (gửi lại vẫn là một bản). */
  khoa: () => string;
  daLuu: boolean;
  onDaLuu: () => void;
}) {
  const id = useId();
  const dangGui = useRef(false);
  const oLoi = useRef<HTMLDivElement>(null);
  const keoLoi = useKeoToiLoi(() => oLoi.current);
  const [cho, setCho] = useState(false);
  const [loi, setLoi] = useState("");
  const [so, setSo] = useState<SoDeChon | null>(null);
  const [chonLon, setChonLon] = useState("");
  const [tenLon, setTenLon] = useState("");
  const [vaiLon, setVaiLon] = useState<VaiNguoiLonSo>(vai ? VAI_SO_TU_XUNG_HO[vai] : "me");
  const [chonBe, setChonBe] = useState("");
  const [tenBe, setTenBe] = useState("");

  if (daLuu) {
    return (
      <section className="g2-pn" data-testid="disc-da-vao-so">
        <p className="g2-body" role="status">
          <strong>Đã lưu vào Sổ gia đình.</strong> Giờ mời người còn lại trong nhà làm bài của mình ngay trong Sổ. Càng đủ người, ba mẹ càng thấy rõ mỗi người hợp cách nói nào và chỗ nào dễ lệch nhịp.
        </p>
        <button type="button" className="g2-nut g2-nut--cta g2-nut--lon g2-nut--rong" onClick={() => window.location.assign(duongSoGiaDinh(window.location.hostname))}>
          Mở Sổ, mời cả nhà làm tiếp
          <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
        </button>
      </section>
    );
  }
  if (!coKetQua.phuHuynh && !coKetQua.con) {
    return (
      <p className="dv2-nho" data-testid="disc-vao-so-khong-co">
        Cả hai phần chưa đủ rõ để có kết quả nên chưa có gì để lưu vào Sổ gia đình. Ba mẹ sửa câu trả lời rồi xem lại kết quả nhé.
      </p>
    );
  }

  const baoLoi = (m: string) => {
    setLoi(m);
    keoLoi();
  };
  const chay = async (viec: () => Promise<void>) => {
    if (dangGui.current) return;
    dangGui.current = true;
    setCho(true);
    setLoi("");
    await viec();
    dangGui.current = false;
    setCho(false);
  };

  const mo = () =>
    chay(async () => {
      const r = await docSoCuaToi();
      if (!r.ok) return baoLoi(r.thongBao);
      // Chưa có ai để chọn ⇒ vào thẳng ô nhập tên. Có người ⇒ để trống cho ba mẹ tự chọn.
      setChonLon(r.so.nguoi.some((n) => !n.laTre) ? "" : MOI);
      setChonBe(r.so.nguoi.some((n) => n.laTre) ? "" : MOI);
      setSo(r.so);
    });

  const canNguoiLon = coKetQua.phuHuynh || so?.coSo === false;
  const luu = () => {
    const thieu = (chon: string, ten: string) => !chon || (chon === MOI && !ten.trim());
    if (canNguoiLon && thieu(chonLon, tenLon)) return baoLoi("Ba mẹ chọn người trong Sổ hoặc nhập tên gọi cho phần của người lớn nhé.");
    if (coKetQua.con && thieu(chonBe, tenBe)) return baoLoi("Ba mẹ chọn bé trong Sổ hoặc nhập tên gọi ở nhà của con nhé.");
    return chay(async () => {
      let khoaLuot: string;
      try {
        khoaLuot = khoa();
      } catch {
        return baoLoi("Trình duyệt này không tạo được mã an toàn cho lượt lưu nên chưa lưu. Ba mẹ thử trình duyệt khác nhé.");
      }
      const r = await luuBaiVaoSo({
        viec: "luu",
        idempotencyKey: khoaLuot,
        dongY: PHIEN_BAN_LUU_VAO_SO,
        ...(canNguoiLon ? { nguoiLon: chonLon === MOI ? { cach: "moi" as const, ten: tenLon.trim(), vai: vaiLon } : { cach: "chon" as const, id: chonLon } } : {}),
        ...(coKetQua.phuHuynh ? { baiNguoiLon: bai.phuHuynh } : {}),
        ...(coKetQua.con
          ? {
              con: {
                ai: chonBe === MOI ? { cach: "moi" as const, ten: tenBe.trim() } : { cach: "chon" as const, id: chonBe },
                bacHoc: bacHoc as BacHoc,
                ...(duDu8 === undefined ? {} : { duDu8 }),
                bai: bai.hocSinh,
              },
            }
          : {}),
      });
      if (!r.ok) return baoLoi(r.thongBao);
      onDaLuu();
    });
  };

  return (
    <section className="g2-pn" aria-labelledby={`${id}-td`} data-testid="disc-vao-so">
      <h2 id={`${id}-td`} className="g2-body">
        <strong>Lưu kết quả này rồi mời cả nhà cùng làm</strong>
      </h2>
      <p className="g2-body">Ba mẹ đang đăng nhập nên lưu được ngay lượt vừa làm, không phải làm lại và không cần nhập mã. Lưu xong, từng người trong nhà làm bài của mình trong Sổ để cả nhà hiểu nhau hơn. Chỉ tài khoản của ba mẹ xem được Sổ này.</p>
      {coKetQua.phuHuynh && coKetQua.con ? null : (
        <p className="g2-small" data-testid="disc-vao-so-mot-phia">
          {coKetQua.con ? "Phần của ba mẹ" : "Phần của con"} chưa đủ rõ để có kết quả nên không được lưu; lượt này chỉ lưu {coKetQua.con ? "phần của con" : "phần của ba mẹ"}.
        </p>
      )}
      {so ? (
        <>
          {canNguoiLon ? (
            <ChonNguoi
              ma={`${id}-lon`}
              nhan={coKetQua.phuHuynh ? "Phần của người lớn là của ai?" : "Ba mẹ là chủ Sổ"}
              nhanTen="Tên gọi của ba mẹ trong nhà"
              vd="Ví dụ: Mẹ Lan"
              ds={so.nguoi.filter((n) => !n.laTre)}
              chon={chonLon}
              onChon={setChonLon}
              ten={tenLon}
              onTen={setTenLon}
              khoa={cho}
            >
              <div className="g2-truong">
                <label className="g2-nhan" htmlFor={`${id}-vai`}>
                  Vai trong nhà
                </label>
                <select id={`${id}-vai`} className="g2-o" value={vaiLon} disabled={cho} onChange={(e) => setVaiLon(e.target.value as VaiNguoiLonSo)}>
                  {VAI_NGUOI_LON.map((v) => (
                    <option key={v} value={v}>
                      {CHU_VAI[v]}
                    </option>
                  ))}
                </select>
              </div>
            </ChonNguoi>
          ) : null}
          {coKetQua.con ? (
            <ChonNguoi ma={`${id}-be`} nhan={`Phần của con (${nhanBacHoc(bacHoc)}) là của bé nào?`} nhanTen="Tên gọi ở nhà của con" vd="Ví dụ: Bin" ds={so.nguoi.filter((n) => n.laTre)} chon={chonBe} onChon={setChonBe} ten={tenBe} onTen={setTenBe} khoa={cho} />
          ) : null}
        </>
      ) : null}
      {loi ? (
        <div ref={oLoi} className="g2-bao g2-bao--loi" role="alert">
          <TriangleAlert size={20} strokeWidth={1.8} aria-hidden="true" />
          <div>
            <b>Chưa lưu được</b>
            <span>{loi}</span>
          </div>
        </div>
      ) : null}
      {so ? (
        <>
          <p id={`${id}-dy`} className="g2-small" data-testid="disc-vao-so-dong-y">
            {VAN_BAN_LUU_VAO_SO}
          </p>
          <button type="button" className="g2-nut g2-nut--cta g2-nut--lon g2-nut--rong" onClick={luu} disabled={cho} aria-describedby={`${id}-dy`}>
            {cho ? "Đang lưu…" : NUT_LUU_VAO_SO}
          </button>
        </>
      ) : (
        <button type="button" className="g2-nut g2-nut--cta g2-nut--lon g2-nut--rong" onClick={mo} disabled={cho}>
          {cho ? "Đang mở Sổ…" : "Lưu vào Sổ gia đình"}
          {cho ? null : <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />}
        </button>
      )}
    </section>
  );
}

function ChonNguoi({
  ma,
  nhan,
  nhanTen,
  vd,
  ds,
  chon,
  onChon,
  ten,
  onTen,
  khoa,
  children,
}: {
  ma: string;
  nhan: string;
  nhanTen: string;
  vd: string;
  ds: readonly NguoiTrongSo[];
  chon: string;
  onChon: (v: string) => void;
  ten: string;
  onTen: (v: string) => void;
  khoa: boolean;
  /** Ô thêm chỉ hiện khi nhập người mới. */
  children?: React.ReactNode;
}) {
  return (
    <>
      {ds.length > 0 ? (
        <div className="g2-truong">
          <label className="g2-nhan" htmlFor={ma}>
            {nhan}
          </label>
          <select id={ma} className="g2-o" value={chon} disabled={khoa} onChange={(e) => onChon(e.target.value)}>
            <option value="">Chọn người trong Sổ</option>
            {ds.map((n) => (
              <option key={n.id} value={n.id}>
                {n.ten}
                {n.laTre ? nhanLop(n.lop) : ""}
              </option>
            ))}
            <option value={MOI}>Thêm người mới</option>
          </select>
        </div>
      ) : null}
      {chon === MOI ? (
        <>
          <div className="g2-truong">
            <label className="g2-nhan" htmlFor={`${ma}-ten`}>
              {nhanTen}
            </label>
            <input id={`${ma}-ten`} className="g2-o" value={ten} maxLength={TEN_GOI_TOI_DA} placeholder={vd} autoComplete="off" disabled={khoa} onChange={(e) => onTen(e.target.value)} />
            <p className="g2-goi-y">Tên gọi trong nhà là đủ, không cần họ tên đầy đủ.</p>
          </div>
          {children}
        </>
      ) : null}
    </>
  );
}

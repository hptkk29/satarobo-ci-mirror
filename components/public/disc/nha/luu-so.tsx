"use client";
/**
 * Lưu lượt vừa làm vào Sổ gia đình rồi mở thẳng bản đồ trong Site phụ huynh. Chỉ phụ huynh ĐANG đăng nhập, chỉ khi bấm.
 * Tên để sẵn theo vai (Mẹ, Bố, Bé), sửa được, không bắt nhập. Trong Sổ đã có người thì ba mẹ tự chọn, không ghép theo tên.
 */
import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { CAU_CHUA_RO } from "@/lib/disc/so-gia-dinh/kieu";
import type { KetQuaNhaVM } from "@/lib/disc/hieu-nhau/kieu";
import { docSoCuaToi, luuBaiVaoSo } from "@/lib/disc/vao-so-goi";
import { NUT_CHI_LUU_KET_QUA, NUT_LUU_CA_CAU, PHIEN_BAN_LUU_CA_CAU, PHIEN_BAN_LUU_VAO_SO, TEN_GOI_TOI_DA, VAN_BAN_LUU_CA_CAU, duongSoGiaDinh, type NguoiTrongSo, type SoDeChon } from "@/lib/disc/vao-so-hop-dong";
import { tenTheoVai } from "@/lib/disc/so-gia-dinh/vai";
import { TEN_VAI, baiGui, type MayNha, type Phan } from "./may";

const MOI = "+moi";

export function LuuSo({ may, ketQua, onMay, onSua }: { may: MayNha; ketQua: KetQuaNhaVM; onMay: (m: MayNha) => void; onSua: (p: Phan) => void }) {
  const id = useId();
  const [so, setSo] = useState<SoDeChon | null>(null);
  const [loi, setLoi] = useState("");
  const [cho, setCho] = useState(false);
  const [aiLon, setAiLon] = useState("");
  const [aiCon, setAiCon] = useState("");
  const [tenLon, setTenLon] = useState("");
  const [tenCon, setTenCon] = useState("");
  const khoi = useRef<HTMLElement>(null);
  const dangGui = useRef(false);

  const luuLon = !!may.lon?.xong && !may.lon.daLuu && !!ketQua.lon;
  const luuCon = !!may.con?.xong && !may.con.daLuu && !!ketQua.con;
  const con = luuLon || luuCon;
  /** Phần chưa xác định được xu hướng: lưu đúng trạng thái đó, không điểm, không nhóm. */
  const roLon = luuLon && ketQua.lon!.bonNhom.ok === false;
  const roCon = luuCon && ketQua.con!.bonNhom.ok === false;
  const coKetQua = (luuLon && !roLon) || (luuCon && !roCon);

  useEffect(() => {
    if (!con) return;
    let bo = false;
    void docSoCuaToi().then((r) => {
      if (bo) return;
      if (!r.ok) return setLoi(r.thongBao);
      setAiLon(r.so.nguoi.some((n) => !n.laTre) ? "" : MOI);
      setAiCon(r.so.nguoi.some((n) => n.laTre) ? "" : MOI);
      setSo(r.so);
    });
    return () => {
      bo = true;
    };
  }, [con]);
  useEffect(() => {
    // Khối này chỉ dựng khi ba mẹ vừa bấm nút (hoặc vừa quay lại từ Google sau khi bấm) ⇒ đưa ngay tới đây.
    khoi.current?.scrollIntoView({ block: "start" });
  }, []);

  if (!con) {
    return (
      <section ref={khoi} id="luu-so" className="dn-nen" style={{ scrollMarginTop: 72 }}>
        <div className="dn-k dn-luu" style={{ paddingBlock: 28, maxWidth: 1160 }}>
          <h2 className="dn-tua">Kết quả đã ở trong Sổ gia đình</h2>
          <a className="dn-nut c" href="#" onClick={(e) => (e.preventDefault(), window.location.assign(duongSoGiaDinh(window.location.hostname)))}>
            Mở bản đồ cả nhà
            <ArrowRight size={18} aria-hidden="true" />
          </a>
        </div>
      </section>
    );
  }

  // Chưa có Sổ thì cần một người lớn làm chủ sổ, kể cả khi mới chỉ có bài của con.
  const canLon = luuLon || so?.coSo === false;
  const tenLonMacDinh = TEN_VAI[may.lon?.vai ?? "me"];
  const luu = async (caCau: boolean) => {
    if (dangGui.current || !so) return;
    // «Chỉ lưu kết quả bốn nhóm» không áp dụng cho phần chưa có nhóm: phần đó ở lại trang, chưa gửi đi.
    const guiLon = luuLon && (caCau || !roLon);
    const guiCon = luuCon && (caCau || !roCon);
    const canLon = guiLon || !so.coSo;
    if ((canLon && !aiLon) || (guiCon && !aiCon)) return setLoi("Ba mẹ chọn giúp bài này của ai trong Sổ nhé.");
    dangGui.current = true;
    setCho(true);
    setLoi("");
    const r = await luuBaiVaoSo({
      viec: "luu",
      idempotencyKey: may.khoa,
      dongY: caCau ? PHIEN_BAN_LUU_CA_CAU : PHIEN_BAN_LUU_VAO_SO,
      ...(canLon ? { nguoiLon: aiLon === MOI ? { cach: "moi" as const, ten: tenLon.trim() || tenLonMacDinh, vai: may.lon?.vai ?? ("me" as const) } : { cach: "chon" as const, id: aiLon } } : {}),
      ...(guiLon ? { baiNguoiLon: baiGui(may.lon!) as { maBoDe: string; traLoi: Record<string, number> } } : {}),
      ...(guiCon
        ? {
            con: {
              ai: aiCon === MOI ? { cach: "moi" as const, ten: tenCon.trim() || tenTheoVai("con", so.nguoi.map((n) => n.ten)) } : { cach: "chon" as const, id: aiCon },
              bacHoc: may.con!.bacHoc,
              ...(may.con!.duDu8 === undefined ? {} : { duDu8: may.con!.duDu8 }),
              bai: baiGui(may.con!) as { maBoDe: string; traLoi: Record<string, number> },
            },
          }
        : {}),
    });
    dangGui.current = false;
    setCho(false);
    if (!r.ok) return setLoi(r.thongBao);
    onMay({ ...may, vuaGoogle: false, lon: may.lon && { ...may.lon, daLuu: may.lon.daLuu || guiLon }, con: may.con && { ...may.con, daLuu: may.con.daLuu || guiCon } });
    window.location.assign(duongSoGiaDinh(window.location.hostname));
  };
  return (
    <section ref={khoi} id="luu-so" className="dn-nen" aria-labelledby={`${id}-td`} style={{ scrollMarginTop: 72 }} data-testid="disc-v3-luu">
      <div className="dn-k" style={{ paddingBlock: 28 }}>
        <div className="dn-luu">
          <h2 id={`${id}-td`} className="dn-tua">
            Mở bản đồ cả nhà với kết quả vừa làm
          </h2>
          {so ? (
            <>
              <div className="dn-hang">
                {canLon ? <ChonAi nhan={luuLon ? `Bài của ${tenLonMacDinh.toLowerCase()}` : "Người giữ Sổ"} ds={so.nguoi.filter((n) => !n.laTre)} ai={aiLon} onAi={setAiLon} ten={tenLon} onTen={setTenLon} macDinh={tenLonMacDinh} khoa={cho} /> : null}
                {luuCon ? <ChonAi nhan="Bài của con" ds={so.nguoi.filter((n) => n.laTre)} ai={aiCon} onAi={setAiCon} ten={tenCon} onTen={setTenCon} macDinh={tenTheoVai("con", so.nguoi.map((n) => n.ten))} khoa={cho} /> : null}
              </div>
              {roLon || roCon ? (
                <div data-testid="disc-v3-chua-ro">
                  <h3 className="dn-h3">
                    {roLon && roCon ? "Cả hai phần" : roCon ? "Phần của bé" : "Phần của ba mẹ"}: {CAU_CHUA_RO.charAt(0).toLowerCase() + CAU_CHUA_RO.slice(1)}
                  </h3>
                  <p>Vẫn lưu được. Bản đồ sẽ ghi đúng như vậy, không xếp nhóm và không ghi điểm. Ba mẹ đánh giá lại lúc nào cũng được, không cần đổi câu trả lời bây giờ.</p>
                  <button type="button" className="dn-lk" disabled={cho} onClick={() => onSua(roCon ? "con" : "lon")}>
                    Xem lại câu trả lời
                  </button>
                </div>
              ) : null}
              <p id={`${id}-dy`} className="dn-phu">
                {VAN_BAN_LUU_CA_CAU}
              </p>
            </>
          ) : loi ? null : (
            <p role="status">Đang mở Sổ gia đình…</p>
          )}
          {loi ? (
            <p className="dn-loi" role="alert">
              {loi}
            </p>
          ) : null}
          {so ? (
            <>
              <button type="button" className="dn-nut c" disabled={cho} aria-describedby={`${id}-dy`} onClick={() => void luu(true)}>
                {cho ? "Đang lưu…" : NUT_LUU_CA_CAU}
              </button>
              {coKetQua ? (
                <button type="button" className="dn-lk" disabled={cho} onClick={() => void luu(false)}>
                  {NUT_CHI_LUU_KET_QUA}
                </button>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function ChonAi({ nhan, ds, ai, onAi, ten, onTen, macDinh, khoa }: { nhan: string; ds: readonly NguoiTrongSo[]; ai: string; onAi: (v: string) => void; ten: string; onTen: (v: string) => void; macDinh: string; khoa: boolean }) {
  return (
    <>
      {ds.length ? (
        <label>
          {nhan} là của ai?
          <select value={ai} disabled={khoa} onChange={(e) => onAi(e.target.value)}>
            <option value="">Chọn người trong Sổ</option>
            {ds.map((n) => (
              <option key={n.id} value={n.id}>
                {n.ten}
              </option>
            ))}
            <option value={MOI}>Người mới</option>
          </select>
        </label>
      ) : null}
      {ai === MOI ? (
        <label>
          {ds.length ? "Tên gọi (không bắt buộc)" : `${nhan}: tên gọi (không bắt buộc)`}
          <input value={ten} maxLength={TEN_GOI_TOI_DA} placeholder={macDinh} autoComplete="off" disabled={khoa} onChange={(e) => onTen(e.target.value)} />
        </label>
      ) : null}
    </>
  );
}

"use client";
/** MỘT công cụ: hỏi đúng thứ cần → xem kết quả ngay, không khoá, không gửi đi đâu. */
import { useEffect, useRef, useState } from "react";
import { KhoiNhanQua } from "@/components/public/goc-gia-dinh/khoi-nhan-qua";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import { ghiSuKien } from "@/lib/goc-gia-dinh/su-kien";
import { cauConThieu, cauHoiCongCu, coDoNgay, ketQuaCongCu, soHopLe, THANG_NGUOI_LON, type CauHoi, type GiaTri, type KetQuaCongCu, type MaCongCu } from "@/lib/suc-khoe/cong-cu/adapter";
import { dongHienThi, soLieuHienThi } from "@/lib/suc-khoe/cong-cu/trinh-bay";
import { duocMoiSauKetQua, whoKhuyenBacSi } from "@/lib/suc-khoe/cong-cu/duoc-moi";
import { dienGiaiWho } from "@/lib/suc-khoe/cong-cu/who/dien-giai";
import { ChonGiuLau } from "./chon-giu-lau";
import { useCongAnLoiMoi } from "../an-loi-moi";
import { useSoTrenMayDangCanhBao } from "../vm";
import { HinhBmiNguoiLon, HinhThoiQuen, KhungWho } from "./hinh-ket-qua";
import type { BaiLam } from "./luu-cong-cu";
import { NOI_DUNG } from "./noi-dung";
import { docTuoi, laCongCuTangTruong, nenNhapThang } from "./tuoi";

const MUC: Record<string, string> = { on: "Ổn", cy: "Nên chú ý", gap: "Nên gặp chuyên gia" };

/** Tên gọi chung trong câu hỏi của động cơ ({ai}/{Ai}) — công cụ không hỏi tên. */
const thayAi = (q: string, tre: boolean) => q.replaceAll("{ai}", tre ? "bé" : "anh chị").replaceAll("{Ai}", tre ? "Bé" : "Anh chị");

function Chon<T extends GiaTri>({ nhan, giaTri, luaChon, onChon, an }: { nhan: string; giaTri: GiaTri | undefined; luaChon: readonly (readonly [string, T])[]; onChon: (v: T) => void; an?: boolean }) {
  return (
    <fieldset className="sk2-chon">
      <legend className={an ? "sk2-an" : ""}>{nhan}</legend>
      <div>
        {luaChon.map(([chu, v]) => (
          <label key={String(v)}>
            <input type="radio" name={nhan} checked={giaTri !== undefined && String(giaTri) === String(v)} onChange={() => onChon(v)} />
            <span>{chu}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function MotCau({ cau, v, tre, onDoi }: { cau: CauHoi; v: GiaTri | undefined; tre: boolean; onDoi: (v: GiaTri) => void }) {
  const q = thayAi(cau.q, tre);
  if (cau.t === "so") {
    const sai = String(v ?? "") !== "" && !soHopLe(cau, v);
    return (
      <div className="sk2-cau" data-cau={cau.id}>
        <label className="sk2-so">
          <span>{q}</span>
          <span>
            <input inputMode="decimal" autoComplete="off" value={String(v ?? "")} aria-invalid={sai} onChange={(e) => onDoi(e.target.value.slice(0, 6))} />
            {cau.dv}
          </span>
        </label>
        {sai && (
          <p className="sk2-loi" role="alert">
            Nhập số từ {cau.min} đến {cau.max} {cau.dv}.
          </p>
        )}
      </div>
    );
  }
  return (
    <div className="sk2-cau" data-cau={cau.id}>
      <Chon nhan={q} giaTri={v} luaChon={cau.o ?? []} onChon={onDoi} />
      {cau.goiY && <p className="sk2-goiy">{cau.goiY}</p>}
    </div>
  );
}

export type CongCuViewProps = {
  ma: MaCongCu;
  bai: BaiLam;
  onDoi: (b: BaiLam) => void;
  onLamLai: () => void;
  coWho: boolean;
  homNay: string;
  boQua: BoQua | null;
  daLuuDuoc: boolean;
};

export function CongCuView({ ma, bai, onDoi, onLamLai, coWho, homNay, boQua, daLuuDuoc }: CongCuViewProps) {
  const nd = NOI_DUNG[ma];
  const tangTruong = laCongCuTangTruong(ma, coWho);
  const tuoi = docTuoi(ma, bai, coWho, homNay);
  const thieuGioi = tuoi.ok && tuoi.canGioiTinh && !bai.gt;
  const sanSang = tuoi.ok && !thieuGioi;
  const [xem, setXem] = useState(false);
  const [nhac, setNhac] = useState(0);
  const batDau = useRef(Object.keys(bai.tl).length > 0);
  const daBaoKq = useRef(false);
  const oKq = useRef<HTMLDivElement>(null);
  const oHoi = useRef<HTMLDivElement>(null);

  const kq: KetQuaCongCu | null = xem && tuoi.ok && sanSang ? ketQuaCongCu(ma, tuoi.ng, bai.tl) : null;
  const co = !!kq;

  useEffect(() => {
    if (!co || daBaoKq.current) return;
    daBaoKq.current = true;
    ghiSuKien("experience_complete", { tinhNang: "suc-khoe", congCu: ma });
    ghiSuKien("result_view", { tinhNang: "suc-khoe", congCu: ma });
    // Tự cuộn rồi mới đặt tiêu điểm: để `focus()` tự cuộn thì tiêu đề chui dưới header dính (nó coi phần bị che là «đã thấy»).
    oKq.current?.focus({ preventScroll: true });
    oKq.current?.scrollIntoView?.({ block: "start" });
  }, [co, ma]);

  function doi(moi: BaiLam) {
    if (!batDau.current) {
      batDau.current = true;
      ghiSuKien("experience_start", { tinhNang: "suc-khoe", congCu: ma });
    }
    setNhac(0);
    onDoi(moi);
  }

  function xemKetQua() {
    if (!tuoi.ok || !sanSang) return;
    const thieu = cauConThieu(ma, tuoi.ng, bai.tl);
    if (thieu.length > 0) {
      setNhac(thieu.length);
      oHoi.current?.querySelector<HTMLInputElement>(`[data-cau="${thieu[0]!.id}"] input`)?.focus();
      return;
    }
    setXem(true);
  }

  const tre = tuoi.ok ? tuoi.thang < THANG_NGUOI_LON : bai.doiTuong !== "lon";
  const nhomCau = tuoi.ok && sanSang ? cauHoiCongCu(ma, tuoi.ng, bai.tl) : [];
  const coDo = tuoi.ok && sanSang && coDoNgay(tuoi.ng, bai.tl);
  const whoBmi = kq && coWho && ma === "bmi" && kq.c.thang < THANG_NGUOI_LON && bai.gt ? dienGiaiWho("bmi", bai.gt, kq.c.thang, kq.c.bmi) : null;
  const whoCao = kq && coWho && ma === "chieu-cao" && bai.gt ? dienGiaiWho("cao", bai.gt, kq.c.thang, kq.c.cao) : null;
  const treTangTruong = tangTruong && (ma === "chieu-cao" || bai.doiTuong === "tre");
  // AN TOÀN: không được mời (MỘT vị từ `duocMoiSauKetQua`; cờ đỏ tính ngay từ lúc trả lời) ⇒ không quà, không lời mời học nào cạnh cảnh báo
  // (`data-canh-bao-y-te` + CSS ẩn nút mời học trên header).
  const khongMoiTheoBai = !duocMoiSauKetQua({
    coDo: coDo || !!kq?.coDo,
    canHoTro: false, // sáu công cụ nhỏ không có lĩnh vực tinh thần
    muc: kq?.the ? [kq.the.muc] : [],
    whoKhuyenBacSi: whoKhuyenBacSi(whoBmi) || whoKhuyenBacSi(whoCao),
  });
  // Cảnh báo đã hiện (ở đây hoặc ở Sổ) thì tab mới cũng không mời — `../an-loi-moi`.
  const conAn = useCongAnLoiMoi(khongMoiTheoBai);
  const soCanhBao = useSoTrenMayDangCanhBao();
  const khongMoi = conAn || soCanhBao;

  const soLieuGoc = kq?.the && tuoi.ok ? soLieuHienThi(kq.the, { ng: tuoi.ng, tl: kq.tl, coWho: !!whoBmi }) : "";
  const soLieu = soLieuGoc.charAt(0).toUpperCase() + soLieuGoc.slice(1);

  /** Gợi ý thường của kết quả. Có cờ đỏ thì thu gọn: cảnh báo của động cơ nói các gợi ý này chỉ đọc sau khi đã được khám. */
  const goiYThuong = kq ? (
    <>
      {/* Có khung so theo tuổi thì câu KẾT LUẬN của khung đứng đầu; con số BMI đi theo ngay dưới kết luận (W2-08). */}
      {soLieu && !whoBmi && <p className="sk2-solieu">{soLieu}</p>}
      <HinhThoiQuen ma={ma} kq={kq} />
      {ma === "bmi" && kq.c.nl && !kq.c.mt && <HinhBmiNguoiLon bmi={kq.c.bmi} />}
      {whoBmi && <KhungWho d={whoBmi} soDo={soLieu} />}
      {whoCao && <KhungWho d={whoCao} />}
      {kq.the && (
        <ul className="sk2-dong">
          {dongHienThi(kq.the, !!whoBmi).map((d) => (
            <li key={d.noiDung}>
              <p>{d.noiDung}</p>
              <small className={d.chuaDuyet ? "sk2-chuaduyet" : ""}>{d.chuaDuyet ? d.nguon : `Nguồn: ${d.nguon}`}</small>
            </li>
          ))}
        </ul>
      )}
      <h3>Việc làm được ngay</h3>
      <ol className="sk2-viec">
        {nd.viecLam.map((v) => (
          <li key={v}>{v}</li>
        ))}
      </ol>
      <h3>Cả nhà cùng làm</h3>
      <p>{nd.caNha}</p>
    </>
  ) : null;

  return (
    <div className="sk2-cc" data-canh-bao-y-te={khongMoi ? "" : undefined}>
      <div ref={oHoi} className="sk2-hoi">
        {tangTruong && ma === "bmi" && (
          <Chon
            nhan="Xem cho người ở độ tuổi nào?"
            giaTri={bai.doiTuong || undefined}
            luaChon={[
              ["Dưới 18 tuổi", "tre"],
              ["Từ 18 tuổi", "lon"],
            ]}
            onChon={(v) => doi({ ...bai, doiTuong: v, donVi: "tuoi" })}
          />
        )}
        {treTangTruong ? (
          <div className="sk2-hang">
            <label className="sk2-o">
              <span>Tháng sinh của bé</span>
              <select value={bai.thangSinh} onChange={(e) => doi({ ...bai, thangSinh: e.target.value })}>
                <option value="">Chọn tháng</option>
                {Array.from({ length: 12 }, (_, i) => (
                  <option key={i} value={String(i + 1)}>
                    Tháng {i + 1}
                  </option>
                ))}
              </select>
            </label>
            <label className="sk2-o">
              <span>Năm sinh của bé</span>
              <select value={bai.namSinh} onChange={(e) => doi({ ...bai, namSinh: e.target.value })}>
                <option value="">Chọn năm</option>
                {Array.from({ length: 19 }, (_, i) => String(Number(homNay.slice(0, 4)) - i)).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          </div>
        ) : !tangTruong || bai.doiTuong === "lon" ? (
          <div className="sk2-hang">
            <label className="sk2-o">
              <span>{ma === "man-hinh" ? "Bé bao nhiêu tuổi?" : "Người được xem bao nhiêu tuổi?"}</span>
              <input inputMode="numeric" autoComplete="off" value={bai.tuoi} onChange={(e) => doi({ ...bai, tuoi: e.target.value.replace(/\D/g, "").slice(0, 3) })} />
            </label>
            {bai.doiTuong !== "lon" && (
              <Chon
                nhan="Tính theo"
                giaTri={bai.donVi}
                luaChon={[
                  ["tuổi", "tuoi"],
                  ["tháng", "thang"],
                ]}
                onChon={(v) => doi({ ...bai, donVi: v })}
              />
            )}
          </div>
        ) : null}
        {!tangTruong && nenNhapThang(bai) && <p className="sk2-goiy">Với bé 1–2 tuổi, chọn «tháng» để kết quả đúng mốc hơn.</p>}
        {!tuoi.ok && tuoi.loi && (
          <p className="sk2-loi" role="alert">
            {tuoi.loi}
          </p>
        )}
        {tuoi.ok && tuoi.canGioiTinh && (
          <Chon
            nhan="Giới tính của bé (bảng chuẩn tách theo giới)"
            giaTri={bai.gt || undefined}
            luaChon={[
              ["Bé gái", "nu"],
              ["Bé trai", "nam"],
            ]}
            onChon={(v) => doi({ ...bai, gt: v })}
          />
        )}
        {tuoi.ok && tuoi.hoiMangThai && (
          <label className="sk2-ck">
            <input type="checkbox" checked={bai.mt} onChange={(e) => doi({ ...bai, mt: e.target.checked })} />
            <span>Đang mang thai hoặc cho con bú</span>
          </label>
        )}
        {(ma === "bmi" || ma === "chieu-cao") && sanSang && (
          <p className="sk2-goiy">{tuoi.ok && tuoi.thang < 24 ? "Bé dưới 24 tháng: dùng chiều dài đo nằm." : "Đo chiều cao khi đứng, chân trần."} Chưa có số đo gần đây? Đo xong rồi quay lại, các công cụ khác không cần số đo.</p>
        )}

        {nhomCau.map((n) => (
          <div key={n.lyDo ?? "chinh"} className="sk2-nhom">
            {n.lyDo && <h3>{n.lyDo === "Dấu hiệu cần lưu ý ngay" ? n.lyDo : `Hỏi thêm: ${n.lyDo.charAt(0).toLowerCase()}${n.lyDo.slice(1)}`}</h3>}
            {n.cau.map((c) => (
              <MotCau key={c.id} cau={c} v={bai.tl[c.id]} tre={tre} onDoi={(v) => doi({ ...bai, tl: { ...bai.tl, [c.id]: v } })} />
            ))}
          </div>
        ))}

        {coDo && (
          <div className="sk2-do" role="alert">
            <b>Cần liên hệ y tế ngay</b>
            <p>
              Với dấu hiệu này, đừng chờ hết bài: gọi <a href="tel:115">115</a> hoặc đến cơ sở y tế gần nhất.
            </p>
          </div>
        )}

        {sanSang && !co && (
          <button type="button" className="btn btn-acc sk2-xem" onClick={xemKetQua}>
            Xem kết quả
          </button>
        )}
        {nhac > 0 && (
          <p className="sk2-loi" role="alert">
            Còn {nhac} câu chưa trả lời. Con trỏ đã chuyển tới câu đầu tiên còn trống.
          </p>
        )}
        <ChonGiuLau giuDuocTrongTab={daLuuDuoc} moLai="mở lại công cụ" />
        <button
          type="button"
          className="sk2-link sk2-xoa-bai"
          onClick={() => {
            setXem(false);
            setNhac(0);
            onLamLai();
          }}
        >
          Xoá bài của công cụ này
        </button>
      </div>

      {kq && (
        <div ref={oKq} tabIndex={-1} className="sk2-kq" aria-label="Kết quả">
          <div className="sk2-kq-dau">
            <h2>Kết quả: {nd.ten.charAt(0).toLowerCase() + nd.ten.slice(1)}</h2>
            {!kq.coDo && kq.the && kq.the.muc !== "chua" && <span className={`sk2-muc sk2-muc-${kq.the.muc}`}>{MUC[kq.the.muc]}</span>}
          </div>
          {kq.coDo && (
            <div className="sk2-do">
              <b>Có dấu hiệu cần liên hệ y tế ngay</b>
              <p>
                Gọi <a href="tel:115">115</a> hoặc đến cơ sở y tế gần nhất. Các gợi ý bên dưới chỉ đọc sau khi đã được khám.
              </p>
            </div>
          )}
          {kq.coDo ? (
            <details className="sk2-sau-kham">
              <summary>Gợi ý thông thường: chỉ đọc sau khi đã được khám</summary>
              {goiYThuong}
            </details>
          ) : (
            goiYThuong
          )}
          <p className="sk2-gioihan">
            <b>Giới hạn của công cụ:</b> {nd.gioiHan} Đây là thông tin tham khảo, không phải chẩn đoán và không thay thế bác sĩ.
          </p>
          {/* OD-06: mức cảnh báo không có lời mời, nhưng kết quả + hướng dẫn đang bày vẫn in / lưu được MIỄN PHÍ, không cổng (không phiếu, SĐT,
              cookie). In đúng thứ đang thấy: cảnh báo đứng đầu; phần gợi ý thu gọn vì cờ đỏ chỉ in khi người dùng tự mở. */}
          {khongMoi && (
            <div className="sk2-in">
              <button type="button" className="btn btn-line" onClick={() => window.print()}>
                In hoặc lưu PDF kết quả này
              </button>
              <p className="sk2-goiy">Miễn phí, không cần để lại thông tin. Muốn tải về máy, chọn «Lưu thành PDF» trong hộp thoại in.</p>
            </div>
          )}
          {boQua && !khongMoi && <KhoiNhanQua boQua={boQua} nguCanh="ket-qua" />}
        </div>
      )}
    </div>
  );
}

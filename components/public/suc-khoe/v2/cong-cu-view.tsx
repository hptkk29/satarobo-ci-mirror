"use client";
/** MỘT công cụ: hỏi đúng thứ cần → xem kết quả ngay, không khoá, không gửi đi đâu. */
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Phone } from "lucide-react";
import { MucSucKhoe, type KieuMucSucKhoe } from "@/components/public/goc-gia-dinh/v2/muc-suc-khoe";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import { ghiSuKien } from "@/lib/goc-gia-dinh/su-kien";
import { cauConThieu, cauHoiCongCu, coDoNgay, ketQuaCongCu, soHopLe, THANG_NGUOI_LON, type CauHoi, type GiaTri, type KetQuaCongCu, type MaCongCu } from "@/lib/suc-khoe/cong-cu/adapter";
import { dongHienThi, soLieuHienThi } from "@/lib/suc-khoe/cong-cu/trinh-bay";
import { duocMoiSauKetQua, whoKhuyenBacSi } from "@/lib/suc-khoe/cong-cu/duoc-moi";
import { dienGiaiWho } from "@/lib/suc-khoe/cong-cu/who/dien-giai";
import { ChonGiuLau } from "./chon-giu-lau";
import { KhoiQuyenLoi } from "./khoi-quyen-loi";
import { useCongAnLoiMoi } from "../an-loi-moi";
import { KHOA_LICH_SU } from "./dang-mo";
import { useSoTrenMayDangCanhBao } from "../vm";
import { HinhBmiNguoiLon, HinhThoiQuen, KhungWho, soViet } from "./hinh-ket-qua";
import type { BaiLam } from "./luu-cong-cu";
import { goiYTheoDoiTuong, NOI_DUNG } from "./noi-dung";
import { docBe, ghiBe } from "@/lib/goc-gia-dinh/be-dang-chon";
import { docTuoi, laCongCuTangTruong, nenNhapThang } from "./tuoi";

const MUC: Record<string, string> = { on: "Ổn", cy: "Nên chú ý", gap: "Nên gặp chuyên gia" };
/** Kiểu bày (màu + biểu tượng) của từng mức; CHỮ mức vẫn là `MUC` ở trên. */
const KIEU_MUC: Record<string, KieuMucSucKhoe> = { on: "thong-thuong", cy: "can-cai-thien", gap: "nen-gap-chuyen-gia" };

/** Màn đang bày của một công cụ. `khan-cap` = kết quả có cờ đỏ của động cơ. */
export type ManCongCu = "hoi" | "ket-qua" | "khan-cap";

/**
 * Dấu của «màn kết quả» trong lịch sử trình duyệt: chỉ có TÊN CÔNG CỤ, không đáp án, không số đo, URL không đổi. Nhờ nó nút Back đưa về
 * phiếu hỏi thay vì rời trang. (Router của Next tự chép trạng thái của nó vào mục lịch sử ta đẩy.)
 */
const dangODauKetQua = (ma: MaCongCu) => (window.history.state as Record<string, unknown> | null)?.[KHOA_LICH_SU] === ma;

/** Tên gọi chung trong câu hỏi của động cơ ({ai}/{Ai}) — công cụ không hỏi tên. */
const thayAi = (q: string, tre: boolean) => q.replaceAll("{ai}", tre ? "con" : "bạn").replaceAll("{Ai}", tre ? "Con" : "Bạn");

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
  /** Báo cho khung trang biết đang ở màn nào (để ẩn đầu trang / cột bên của phiếu hỏi). */
  onDoiMan?: (man: ManCongCu) => void;
  /** Màn mà khung trang ĐÃ bày. Có truyền thì việc cuộn đợi tới khi khung trang bày đúng màn này. */
  manDaBay?: ManCongCu;
  /** Phụ huynh vừa quay lại trong cùng tab lúc đang xem kết quả: bày lại màn đó (khi bài còn đủ câu trả lời). */
  moLaiKetQua?: boolean;
  /** «Thử công cụ khác» ở màn kết quả. Không truyền ⇒ không bày nút. */
  onVe?: () => void;
};

export function CongCuView({ ma, bai, onDoi, onLamLai, coWho, homNay, boQua, daLuuDuoc, onDoiMan, manDaBay, moLaiKetQua, onVe }: CongCuViewProps) {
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
  // «Bé đang chọn» (DISC · Tủ sách · Sổ): chưa có tuổi/lớp/câu trả lời nào ⇒ chọn sẵn LỚP của bé (đọc SAU khi vẽ — HTML máy chủ không biết). Tuổi nhập tay luôn thắng lớp.
  const daChonSan = useRef(false);
  useEffect(() => {
    if (daChonSan.current) return;
    daChonSan.current = true;
    if (tangTruong || ma === "bmi" || bai.lop !== "" || bai.tuoi !== "" || bai.doiTuong === "lon" || Object.keys(bai.tl).length > 0) return;
    const lop = docBe()?.lop;
    if (lop !== undefined) onDoi({ ...bai, lop: String(lop) });
  }, [tangTruong, ma, bai, onDoi]);

  const kq: KetQuaCongCu | null = xem && tuoi.ok && sanSang ? ketQuaCongCu(ma, tuoi.ng, bai.tl) : null;
  const co = !!kq;

  const man: ManCongCu = !kq ? "hoi" : kq.coDo ? "khan-cap" : "ket-qua";
  useEffect(() => onDoiMan?.(man), [man, onDoiMan]);

  const daThayKq = useRef(false);
  // Chỗ cần cuộn tới; để dành tới lượt vẽ mà khung trang đã bày xong màn mới (effect ngay bên dưới).
  const choCuon = useRef<{ toi: HTMLElement; block: ScrollLogicalPosition } | null>(null);
  useEffect(() => {
    if (!co) {
      // Vừa từ màn kết quả quay lại phiếu: đưa người dùng về đúng chỗ (nút «Xem kết quả» ở cuối phiếu).
      if (daThayKq.current) {
        daThayKq.current = false;
        const nut = oHoi.current?.querySelector<HTMLElement>(".sk2-xem");
        nut?.focus({ preventScroll: true });
        if (nut) choCuon.current = { toi: nut, block: "center" };
      }
      return;
    }
    daThayKq.current = true;
    // `preventScroll` rồi tự cuộn: để `focus()` tự cuộn thì tiêu đề chui dưới header dính (nó coi phần bị che là «đã thấy»).
    oKq.current?.focus({ preventScroll: true });
    if (oKq.current) choCuon.current = { toi: oKq.current, block: "start" };
    if (daBaoKq.current) return;
    daBaoKq.current = true;
    ghiSuKien("experience_complete", { tinhNang: "suc-khoe", congCu: ma });
    ghiSuKien("result_view", { tinhNang: "suc-khoe", congCu: ma });
  }, [co, ma]);

  // Khung trang gỡ / trả lại đầu trang, đường dẫn, thanh công cụ ở lượt vẽ SAU (theo `onDoiMan`). Cuộn trước lượt đó thì lệch đúng bằng
  // chiều cao phần ấy: ở màn khẩn cấp, cảnh báo và «Gọi 115» trôi khỏi khung nhìn. Hoãn theo khung hình không đủ (đã đo trên next dev).
  useEffect(() => {
    const cho = choCuon.current;
    if (!cho || (manDaBay !== undefined && manDaBay !== man)) return;
    choCuon.current = null;
    cho.toi.scrollIntoView?.({ block: cho.block });
  }, [co, man, manDaBay]);

  // Bật ở effect chứ không ở giá trị đầu: các cổng đọc máy (vd sổ đang cảnh báo) cũng đọc ở effect của lượt đầu, nên lượt vẽ đầu tiên CÓ kết
  // quả đã biết cổng — khối quà không nháy ra khung hình nào.
  useEffect(() => {
    if (!moLaiKetQua || !tuoi.ok || !sanSang || cauConThieu(ma, tuoi.ng, bai.tl).length > 0) return;
    daBaoKq.current = true; // lượt xem này đã đếm rồi
    setXem(true);
    if (!dangODauKetQua(ma)) window.history.pushState({ [KHOA_LICH_SU]: ma }, "");
    // CHỈ lúc công cụ vừa được dựng.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Back / Forward của trình duyệt: có dấu của đúng công cụ này ⇒ màn kết quả, không có ⇒ phiếu hỏi.
  useEffect(() => {
    const nghe = () => setXem(dangODauKetQua(ma));
    window.addEventListener("popstate", nghe);
    return () => window.removeEventListener("popstate", nghe);
  }, [ma]);

  // Rời màn kết quả bằng đường khác (đổi công cụ, về danh sách): trả lại mục lịch sử đã đẩy, kẻo Back phải bấm hai lần.
  const dangXem = useRef(false);
  dangXem.current = co;
  useEffect(
    () => () => {
      if (dangXem.current && dangODauKetQua(ma)) window.history.back();
    },
    [ma],
  );

  function suaCauTraLoi() {
    if (dangODauKetQua(ma)) window.history.back();
    setXem(false);
  }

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
    if (!dangODauKetQua(ma)) window.history.pushState({ [KHOA_LICH_SU]: ma }, "");
  }

  const tre = tuoi.ok ? tuoi.thang < THANG_NGUOI_LON : bai.doiTuong !== "lon";
  const nhomCau = tuoi.ok && sanSang ? cauHoiCongCu(ma, tuoi.ng, bai.tl) : [];
  const coDo = tuoi.ok && sanSang && coDoNgay(tuoi.ng, bai.tl);
  // Vừa chọn «Có» ở câu dấu hiệu: ô cảnh báo hiện ở CUỐI nhóm câu, có thể nằm dưới màn (390x844 đo được y=983) ⇒ đưa vào tầm nhìn, chỉ cuộn đủ
  // (`nearest`), không cướp tiêu điểm khỏi ô người dùng vừa bấm.
  const oDo = useRef<HTMLDivElement>(null);
  const daCoDo = useRef(false);
  useEffect(() => {
    if (coDo && !daCoDo.current) oDo.current?.scrollIntoView?.({ block: "nearest" });
    daCoDo.current = coDo;
  }, [coDo]);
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

  /** Số và hình của kết quả. Có khung so theo tuổi thì câu KẾT LUẬN của khung đứng đầu; con số đi theo ngay dưới kết luận (W2-08). */
  const phanSo = kq ? (
    <>
      {tuoi.ok && tuoi.theoLop && (
        <p className="sk2-goiy" data-testid="cc-uoc-tinh">
          Kết quả tính theo lớp {tuoi.theoLop.lop} (tuổi chỉ là ước tính theo lớp){tuoi.theoLop.pt.chac ? "." : ": chưa đủ chắc chắn để so theo tuổi — nhập tuổi chính xác ở phiếu để xem khuyến nghị đúng độ tuổi."}
        </p>
      )}
      {soLieu && !whoBmi && <p className="sk2-solieu">{soLieu}</p>}
      <HinhThoiQuen ma={ma} kq={kq} />
      {ma === "bmi" && kq.c.nl && !kq.c.mt && <HinhBmiNguoiLon bmi={kq.c.bmi} />}
      {whoBmi && <KhungWho d={whoBmi} soDo={soLieu} />}
      {/* OD-03 (mức chặt, 30/11): ngoài phần gập CHỈ có số đo + tuổi, giới. Không đặt số của bé cạnh mốc WHO nào: phần diễn giải bảng chưa có
          kiểm độc lập (hồ sơ 02 §E) và màn chính trước đây không có hình này. */}
      {whoCao && (
        <KhungWho
          d={whoCao}
          soDo={`${soViet(whoCao.giaTri)} cm`}
          duoiSo={
            <p className="sk2-nguoi">
              {bai.gt === "nam" ? "Con trai" : "Con gái"} · {whoCao.thang} tháng tuổi
            </p>
          }
        />
      )}
    </>
  ) : null;

  const dongKq = kq?.the ? (
    <ul className="sk2-dong">
      {dongHienThi(kq.the, !!whoBmi).map((d) => (
        <li key={d.noiDung}>
          <p>{d.noiDung}</p>
          <small className={d.chuaDuyet ? "sk2-chuaduyet" : ""}>{d.chuaDuyet ? d.nguon : `Nguồn: ${d.nguon}`}</small>
        </li>
      ))}
    </ul>
  ) : null;

  // Người từ 18 tuổi: không đọc câu viết cho «con» (BMI người lớn không dùng thang trẻ em).
  const goiY = goiYTheoDoiTuong(nd, tuoi.ok && tuoi.thang >= THANG_NGUOI_LON);
  const viecLam = (
    <div>
      <h3>Việc làm được ngay</h3>
      <ol className="sk2-viec">
        {goiY.viecLam.map((v) => (
          <li key={v}>{v}</li>
        ))}
      </ol>
    </div>
  );
  const caNha = (
    <div>
      <h3>Cả nhà cùng làm</h3>
      <p>{goiY.caNha}</p>
    </div>
  );
  const gioiHan = (
    <p className="sk2-gioihan">
      <b>Giới hạn của công cụ:</b> {nd.gioiHan} Đây là thông tin tham khảo, không phải chẩn đoán và không thay thế bác sĩ.
    </p>
  );

  /** Giữ bài / xoá bài: LUÔN trong tầm tay, đứng ở đúng một chỗ — cuối phiếu khi đang hỏi, dưới hai nút điều hướng ở màn kết quả. */
  const quanLyBai = (
    <>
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
        {co ? "Xoá kết quả này" : "Xoá câu trả lời đã nhập"}
      </button>
    </>
  );

  /* Kết quả + cảnh báo + hướng dẫn LUÔN hiện đầy đủ ngay trên màn, không cổng (không phiếu, SĐT, cookie) ở MỌI mức. Public Site KHÔNG còn
     nút In / lưu PDF / xuất báo cáo (chỉ thị Owner 02/12, HF4-D1): hồ sơ, cẩm nang chỉ đến qua email hoặc tài khoản gia đình. */
  const hanhDong = (
    <div className="sk2-in">
      <div className="sk2-in-nut">
        <button type="button" className="g2-nut g2-nut--vien" onClick={suaCauTraLoi}>
          <ArrowLeft size={18} aria-hidden="true" />
          Sửa câu trả lời
        </button>
        {onVe && (
          <button type="button" className="sk2-link" onClick={onVe}>
            Thử công cụ khác
          </button>
        )}
      </div>
      {co && quanLyBai}
    </div>
  );

  return (
    <div className="sk2-cc" data-man={man} data-canh-bao-y-te={khongMoi ? "" : undefined}>
      {/* Màn kết quả CHỈ giấu phiếu (không gỡ): quay lại là còn nguyên đáp án và lựa chọn giữ bài. */}
      <div ref={oHoi} className="sk2-hoi" hidden={co}>
        {tangTruong && ma === "bmi" && (
          <Chon
            nhan="Ba mẹ muốn xem cho ai?"
            giaTri={bai.doiTuong || undefined}
            luaChon={[
              ["Con (dưới 18 tuổi)", "tre"],
              ["Người lớn (từ 18 tuổi)", "lon"],
            ]}
            onChon={(v) => doi({ ...bai, doiTuong: v, donVi: "tuoi" })}
          />
        )}
        {treTangTruong ? (
          <div className="sk2-hang">
            <label className="sk2-o">
              <span>Tháng sinh của con</span>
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
              <span>Năm sinh của con</span>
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
              <span>{bai.doiTuong === "lon" ? "Bạn bao nhiêu tuổi?" : "Con hiện tại bao nhiêu tuổi rồi?"}</span>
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
        {!tangTruong && ma !== "bmi" && bai.doiTuong !== "lon" && (
          <div className="sk2-hang">
            <label className="sk2-o">
              <span>Hoặc chọn lớp của con (khi chưa nhập tuổi)</span>
              <select
                id="cc-lop"
                value={bai.lop}
                onChange={(e) => {
                  const v = e.target.value;
                  doi({ ...bai, lop: v });
                  if (/^(?:[1-9]|1[0-2])$/.test(v)) ghiBe({ lop: Number(v), nguon: "suc-khoe" });
                }}
              >
                <option value="">Chọn lớp</option>
                {Array.from({ length: 12 }, (_, i) => (
                  <option key={i} value={String(i + 1)}>
                    Lớp {i + 1}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
        {tuoi.ok && tuoi.theoLop && (
          <p className="sk2-goiy" data-testid="cc-lop-ghi">
            {tuoi.theoLop.pt.chac
              ? `Tuổi tính theo lớp ${tuoi.theoLop.lop}: khoảng ${Math.floor(tuoi.thang / 12)} tuổi — chỉ là ước tính. Nhập tuổi của con ở ô trên nếu ba mẹ biết, kết quả sẽ chính xác hơn.`
              : `Lớp ${tuoi.theoLop.lop} có thể thuộc hai nhóm tuổi hoặc hai ngưỡng khác nhau, nên công cụ CHƯA đưa ngưỡng hay khuyến nghị theo tuổi. Nhập tuổi chính xác của con ở ô trên để xem đầy đủ. Các câu hỏi dấu hiệu cần lưu ý vẫn được hỏi đủ.`}
          </p>
        )}
        {!tangTruong && ma !== "man-hinh" && <p className="sk2-goiy">Nếu ba mẹ xem cho chính mình, cứ nhập tuổi của mình nhé.</p>}
        {!tangTruong && nenNhapThang(bai) && <p className="sk2-goiy">Với con 1–2 tuổi, chọn «tháng» để kết quả đúng mốc hơn.</p>}
        {!tuoi.ok && tuoi.loi && (
          <p className="sk2-loi" role="alert">
            {tuoi.loi}
          </p>
        )}
        {tuoi.ok && tuoi.canGioiTinh && (
          <Chon
            nhan="Giới tính của con (bảng chuẩn tách theo giới)"
            giaTri={bai.gt || undefined}
            luaChon={[
              ["Con gái", "nu"],
              ["Con trai", "nam"],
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
          <p className="sk2-goiy">{tuoi.ok && tuoi.thang < 24 ? "Con dưới 24 tháng: dùng chiều dài đo nằm." : "Đo chiều cao khi đứng, chân trần."} Chưa có số đo gần đây? Đo xong rồi quay lại, các công cụ khác không cần số đo.</p>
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
          <div ref={oDo} className="sk2-do" role="alert">
            <b>Cần liên hệ y tế ngay</b>
            <p>
              Với dấu hiệu này, đừng chờ hết bài: gọi <a href="tel:115">115</a> hoặc đến cơ sở y tế gần nhất.
            </p>
          </div>
        )}

        {sanSang && !co && (
          <button type="button" className="g2-nut g2-nut--cta g2-nut--lon sk2-xem" onClick={xemKetQua}>
            Xem kết quả
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        )}
        {nhac > 0 && (
          <p className="sk2-loi" role="alert">
            Còn {nhac} câu chưa trả lời. Mình đã chuyển tới câu đầu tiên còn trống.
          </p>
        )}
        {!co && quanLyBai}
      </div>

      {kq && (
        <div ref={oKq} tabIndex={-1} className="sk2-kq" aria-label="Kết quả">
          <div className="sk2-kq-chinh">
            <div className="sk2-kq-dau">
              <h1>Kết quả: {nd.ten.charAt(0).toLowerCase() + nd.ten.slice(1)}</h1>
            </div>
            {!kq.coDo && kq.the && kq.the.muc !== "chua" && <MucSucKhoe className="sk2-muc" muc={KIEU_MUC[kq.the.muc]!} nhan={MUC[kq.the.muc]!} tieuDe={nd.ten} />}
            {kq.coDo && (
              <div className="sk2-do">
                <b>Có dấu hiệu cần liên hệ y tế ngay</b>
                <p>
                  Gọi <a href="tel:115">115</a> hoặc đến cơ sở y tế gần nhất. Các gợi ý bên dưới chỉ đọc sau khi đã được khám.
                </p>
                <a className="sk2-goi" href="tel:115">
                  <Phone size={18} aria-hidden="true" /> Gọi 115
                </a>
              </div>
            )}
            {!kq.coDo && phanSo}
            {hanhDong}
          </div>
          {/* HF4-D2: nhận hồ sơ / email đứng NGAY SAU phần tóm tắt (khung đầu), không dưới hướng dẫn dài. Cùng cổng an toàn `!khongMoi`
              như trước: cờ đỏ / «nên gặp chuyên gia» / WHO khuyên gặp bác sĩ ⇒ KHÔNG dựng khối nào (phương án chặt nhất, không lời mời cạnh cảnh báo). */}
          {boQua && !khongMoi && <KhoiQuyenLoi boQua={boQua} nguoiLon={tuoi.ok && tuoi.thang >= THANG_NGUOI_LON} phan="nhan" // Tuổi chỉ ƯỚC TÍNH theo lớp: email dựng lại kết quả từ `thang` như tuổi CHÍNH XÁC (ngưỡng + «tuổi N» không nhãn) ⇒ không gửi chi tiết kết quả đi (G-1).
            ketQua={tuoi.ok && !tuoi.theoLop ? { ma, thang: tuoi.thang, gt: tuoi.ng.gt, mt: tuoi.ng.mt, tl: bai.tl } : undefined} />}
          {kq.coDo ? (
            <>
              <details className="sk2-sau-kham">
                <summary>Gợi ý thông thường: chỉ đọc sau khi đã được khám</summary>
                {phanSo}
                {dongKq}
                {viecLam}
                {caNha}
              </details>
              {gioiHan}
            </>
          ) : (
            <>
              <aside className="sk2-kq-hieu">
                <h2>Hiểu kết quả</h2>
                {dongKq}
                {gioiHan}
              </aside>
              <div className="sk2-kq-lam">
                {viecLam}
                {caNha}
              </div>
            </>
          )}
          {boQua && !khongMoi && <KhoiQuyenLoi boQua={boQua} nguoiLon={tuoi.ok && tuoi.thang >= THANG_NGUOI_LON} phan="kham-pha" />}
        </div>
      )}
    </div>
  );
}

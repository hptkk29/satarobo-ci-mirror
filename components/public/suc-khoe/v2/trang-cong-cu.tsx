"use client";
/** Trang «Sức khỏe cả nhà» V2: danh sách công cụ nhỏ, chọn một là dùng. Dữ liệu CHỈ ở trên máy — cây này không gọi mạng. */
import { useCallback, useEffect, useRef, useState } from "react";
import { Heart, LayoutGrid, Lock, Ruler, Info } from "lucide-react";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import { ghiSuKien } from "@/lib/goc-gia-dinh/su-kien";
import { MA_CONG_CU, type MaCongCu } from "@/lib/suc-khoe/cong-cu/adapter";
import { HIEN_THI_CHUAN_WHO } from "@/lib/suc-khoe/cong-cu/cau-hinh";
import { layHomNay } from "@/lib/suc-khoe/dong-co-goc";
import { CongCuView, type ManCongCu } from "./cong-cu-view";
import { useCongAnLoiMoi, xoaAnLoiMoiNeuHetDuLieu } from "../an-loi-moi";
import { DUONG_DAN_SO_GIA_DINH } from "./duong-dan";
import { dangKyLamMoiKhiVeTuBfcache, docDauDangMo, ghiDangMo, ghiMocTuongTac, xetDauDangMo } from "./dang-mo";
import { hanGiuLau } from "../kho-bai-do";
import { useSoTrenMayDangCanhBao } from "../vm";
import { BAI_TRONG, dangLamDo, docTuMay, ghiVaoMay, mayChoLuu, type SoCongCu } from "./luu-cong-cu";
import { NOI_DUNG } from "./noi-dung";
import { HINH_CONG_CU, TrangDau } from "./trang-dau";
import { LOP_GGD2 } from "@/components/public/goc-gia-dinh/v2/phong";

export function TrangCongCu({ boQua, coWho = HIEN_THI_CHUAN_WHO, luuTaiKhoan = false }: { boQua: BoQua | null; coWho?: boolean; luuTaiKhoan?: boolean }) {
  const [so, setSo] = useState<SoCongCu>({});
  const [chon, setChon] = useState<MaCongCu | null>(null);
  const [lanMo, setLanMo] = useState(0);
  const [daLuuDuoc, setDaLuuDuoc] = useState(true);
  // Còn mốc ẩn ⇒ đánh dấu cả trang (CSS giấu nút học thử trên header, menu, nút nổi), kể cả khi chưa mở công cụ nào.
  const conMocAn = useCongAnLoiMoi(false);
  const soCanhBao = useSoTrenMayDangCanhBao();
  const dau = useRef<HTMLHeadingElement>(null);
  const daChon = useRef(false);
  // Công cụ đang ở phiếu hỏi, màn kết quả hay màn khẩn cấp (công cụ tự báo lên).
  const [man, setMan] = useState<ManCongCu>("hoi");
  // Quay lại trong cùng tab (`./dang-mo`): công cụ cần mở lại màn kết quả; `daNap` để không ghi đè dấu trước khi đọc.
  const [moLaiKq, setMoLaiKq] = useState<MaCongCu | null>(null);
  const [daNap, setDaNap] = useState(false);

  const nhanMan = useCallback((m: ManCongCu) => {
    setMan(m);
    if (m !== "hoi") setMoLaiKq(null); // đã mở lại xong
  }, []);

  // Đọc sau khi trang đã vẽ để HTML máy chủ và lần vẽ đầu của trình duyệt giống nhau.
  useEffect(() => {
    let trongTab = docTuMay();
    const dau = docDauDangMo();
    if (dau) {
      // Back chỉ sống lại kết quả khi: dấu còn trong hạn 15 phút kể từ lần tương tác cuối, mục lịch sử mang đúng dấu (Back / Forward / tải lại), bài CÒN.
      const tinhTrang = xetDauDangMo(dau, Date.now(), window.history.state);
      if (tinhTrang === "mo-lai" && trongTab[dau.ma] && (dau.ma !== "chieu-cao" || coWho)) {
        setChon(dau.ma);
        setMoLaiKq(dau.ma);
      } else {
        ghiDangMo(null);
        // Quá hạn ⇒ màn nhập KHÔNG dữ liệu cũ: bỏ bài của công cụ đó, trừ khi phụ huynh TỰ chọn giữ trên máy này 30 ngày (OD-07).
        if (tinhTrang === "het-han" && trongTab[dau.ma] && hanGiuLau() === null) {
          const { [dau.ma]: _bo, ...conLai } = trongTab;
          trongTab = conLai;
          ghiVaoMay(conLai);
        }
      }
    }
    setSo(trongTab);
    setDaNap(true);
    setDaLuuDuoc(mayChoLuu());
    ghiSuKien("family_feature_view", { tinhNang: "suc-khoe" });
  }, [coWho]);

  // Có dấu CHỈ khi đang xem kết quả; về phiếu, về danh sách, hay bài vừa bị xoá ⇒ bỏ. Lượt đang mở lại thì giữ nguyên dấu (màn chưa kịp đổi).
  useEffect(() => {
    if (!daNap || (moLaiKq === chon && chon !== null && man === "hoi")) return;
    ghiDangMo(chon && so[chon] && man !== "hoi" ? chon : null);
  }, [daNap, chon, so, man, moLaiKq]);

  // Đã tới màn kết quả ⇒ bài này xong, kể cả khi rời đi mà không bấm gì thêm.
  useEffect(() => {
    const b = chon && man !== "hoi" ? so[chon] : undefined;
    if (!daNap || !chon || !b || b.xong) return;
    const moi: SoCongCu = { ...so, [chon]: { ...b, xong: true } };
    setSo(moi);
    ghiVaoMay(moi);
  }, [daNap, chon, man, so]);

  // Đang xem kết quả: mỗi lần tương tác / rời trang ghi lại mốc «tương tác cuối» (hạn 15 phút tính từ đây).
  useEffect(() => (daNap && chon && man !== "hoi" ? ghiMocTuongTac(chon) : undefined), [daNap, chon, man]);

  // Trang về từ bộ nhớ đệm đi-lùi/đi-tới (bfcache) giữ nguyên màn của người trước: quá hạn 15 phút thì tải lại để đi qua đường nạp bình thường.
  useEffect(() => dangKyLamMoiKhiVeTuBfcache(), []);

  useEffect(() => {
    if (!daChon.current) return;
    dau.current?.focus({ preventScroll: true });
    dau.current?.scrollIntoView?.({ block: "start" });
  }, [chon, lanMo]);

  const danhSach = MA_CONG_CU.filter((m) => m !== "chieu-cao" || coWho);

  function capNhat(moi: SoCongCu) {
    setSo(moi);
    setDaLuuDuoc(ghiVaoMay(moi));
  }

  function mo(ma: MaCongCu | null) {
    daChon.current = true;
    if (ma && dangLamDo(so[ma])) ghiSuKien("experience_resume", { tinhNang: "suc-khoe", congCu: ma });
    setChon(ma);
    setMan("hoi");
    setMoLaiKq(null);
  }

  const coBai = Object.keys(so).length > 0;

  const chan = (
    <>
      <p>
        Đây là thông tin tham khảo về lối sống, không phải dịch vụ y tế. Khi có điều lo lắng, hãy gặp bác sĩ. Trường hợp khẩn cấp, hãy đến cơ sở y tế gần nhất.
      </p>
      {coBai && <p>Nút dưới đây chỉ xoá câu trả lời ở các công cụ nhỏ. Sổ sức khỏe gia đình không bị xoá.</p>}
      {coBai && (
        <button
          type="button"
          className="sk2-link"
          onClick={() => {
            capNhat({});
            setLanMo((n) => n + 1);
            setMoLaiKq(null);
            ghiDangMo(null);
            xoaAnLoiMoiNeuHetDuLieu();
          }}
        >
          Xoá câu trả lời đã lưu ở các công cụ nhỏ
        </button>
      )}
    </>
  );
  const anLoiMoi = conMocAn || soCanhBao;
  const HinhDangChon = HINH_CONG_CU[chon ?? "giac-ngu"];

  return (
    <div className="sk2">
      {anLoiMoi && <span data-canh-bao-y-te="" hidden />}
      {chon === null ? (
        <>
          <TrangDau danhSach={danhSach} dangDo={(m) => dangLamDo(so[m])} onMo={mo} boQua={boQua} anLoiMoi={anLoiMoi} luuTaiKhoan={luuTaiKhoan} tieuDeRef={dau} />
          <footer className={`skv-truoc ${LOP_GGD2}`}>
            <div className="skv-khung">
              <p className="skv-truoc-t">
                <Heart aria-hidden="true" />
                <b>Trước khi dùng</b>
              </p>
              {chan}
            </div>
          </footer>
        </>
      ) : (
        <div className={`skv-cc ${LOP_GGD2}`} data-man={man}>
          {/* Màn khẩn cấp chiếm cả trang: không đường dẫn, không thanh công cụ, không cột bên. */}
          {man !== "khan-cap" && (
            <nav className="skv-duong" aria-label="Breadcrumb">
              <div className="skv-khung">
                <a href="/">Trang chủ</a>
                <span aria-hidden="true">/</span>
                {/* Bấm về danh sách là CHỦ Ý rời công cụ: bỏ dấu, kẻo tải lại trang lại mở đúng công cụ vừa rời. */}
                <a href="/suc-khoe" onClick={() => ghiDangMo(null)}>
                  Sức khỏe cả nhà
                </a>
                <span aria-hidden="true">/</span>
                <span aria-current={man === "hoi" ? "page" : undefined}>{NOI_DUNG[chon].ten}</span>
                {man === "ket-qua" && (
                  <>
                    <span aria-hidden="true">/</span>
                    <span aria-current="page">Kết quả</span>
                  </>
                )}
              </div>
            </nav>
          )}
          {man !== "khan-cap" && (
            <div className="skv-tab">
              <div className="skv-khung">
                <p className="skv-tab-dang" aria-hidden="true">
                  <small>Công cụ</small>
                  {NOI_DUNG[chon].ten}
                </p>
                <button type="button" className="skv-tab-ve" onClick={() => mo(null)}>
                  <LayoutGrid aria-hidden="true" />
                  Tất cả công cụ
                </button>
                <ul aria-label="Chọn công cụ khác">
                  {danhSach.map((m) => {
                    const Hinh = HINH_CONG_CU[m];
                    return (
                      <li key={m}>
                        <button type="button" aria-current={m === chon ? "page" : undefined} onClick={() => m !== chon && mo(m)}>
                          <Hinh aria-hidden="true" />
                          {NOI_DUNG[m].ten}
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <a className="skv-tab-so" href={DUONG_DAN_SO_GIA_DINH}>
                  Công cụ mở rộng
                </a>
              </div>
            </div>
          )}
          <div className="skv-khung skv-cc-than">
            {man === "hoi" && (
              <header className="skv-cc-dau">
                <p>
                  <i aria-hidden="true">
                    <HinhDangChon />
                  </i>
                  {NOI_DUNG[chon].ten}
                </p>
                <h1 ref={dau} tabIndex={-1} className="g2-d2">
                  {NOI_DUNG[chon].cauHoi}
                </h1>
                <p className="skv-cc-mo-ta">{NOI_DUNG[chon].moTa}</p>
              </header>
            )}
            <div className="skv-cc-chinh">
              <CongCuView
                key={`${chon}-${lanMo}`}
                ma={chon}
                bai={so[chon] ?? BAI_TRONG}
                onDoi={({ xong: _xong, ...b }) => capNhat({ ...so, [chon]: b })}
                onLamLai={() => {
                  const { [chon]: _bo, ...conLai } = so;
                  capNhat(conLai);
                  setLanMo((n) => n + 1);
                  setMan("hoi"); // đầu trang phiếu phải có ngay lượt này thì mới đưa được tiêu điểm về tiêu đề
                  setMoLaiKq(null);
                  ghiDangMo(null);
                }}
                coWho={coWho}
                homNay={layHomNay() as string}
                boQua={boQua}
                daLuuDuoc={daLuuDuoc}
                onDoiMan={nhanMan}
                manDaBay={man}
                moLaiKetQua={moLaiKq === chon}
                onVe={() => mo(null)}
              />
              <footer className="sk2-chan">{chan}</footer>
            </div>
            {man === "hoi" && (
              <aside className="skv-cc-ben">
                <div>
                  <p>
                    <Lock aria-hidden="true" />
                    <b>Không cần để lại thông tin</b>
                  </p>
                  <p>Xem kết quả ngay trên trang. Câu trả lời và số đo không gửi đi đâu.</p>
                </div>
                {(chon === "chieu-cao" || chon === "bmi") && (
                  <div>
                    <p>
                      <Ruler aria-hidden="true" />
                      <b>Đo chiều cao đúng cách</b>
                    </p>
                    <p>{NOI_DUNG["chieu-cao"].viecLam[0]}</p>
                  </div>
                )}
                <div>
                  <p>
                    <Info aria-hidden="true" />
                    <b>Điều công cụ này chưa làm được</b>
                  </p>
                  <p>{NOI_DUNG[chon].gioiHan}</p>
                </div>
              </aside>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

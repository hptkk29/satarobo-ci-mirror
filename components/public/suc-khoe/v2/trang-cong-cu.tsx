"use client";
/** Trang «Sức khỏe cả nhà» V2: danh sách công cụ nhỏ, chọn một là dùng. Dữ liệu CHỈ ở trên máy — cây này không gọi mạng. */
import { useEffect, useRef, useState } from "react";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import { ghiSuKien } from "@/lib/goc-gia-dinh/su-kien";
import { MA_CONG_CU, type MaCongCu } from "@/lib/suc-khoe/cong-cu/adapter";
import { HIEN_THI_CHUAN_WHO } from "@/lib/suc-khoe/cong-cu/cau-hinh";
import { layHomNay } from "@/lib/suc-khoe/dong-co-goc";
import { CongCuView } from "./cong-cu-view";
import { useCongAnLoiMoi, xoaAnLoiMoiNeuHetDuLieu } from "../an-loi-moi";
import { useSoTrenMayDangCanhBao } from "../vm";
import { DUONG_DAN_SO_GIA_DINH } from "./duong-dan";
import { BAI_TRONG, docTuMay, ghiVaoMay, mayChoLuu, type SoCongCu } from "./luu-cong-cu";
import { NOI_DUNG } from "./noi-dung";

export function TrangCongCu({ boQua, coWho = HIEN_THI_CHUAN_WHO }: { boQua: BoQua | null; coWho?: boolean }) {
  const [so, setSo] = useState<SoCongCu>({});
  const [chon, setChon] = useState<MaCongCu | null>(null);
  const [lanMo, setLanMo] = useState(0);
  const [daLuuDuoc, setDaLuuDuoc] = useState(true);
  // Còn mốc ẩn ⇒ đánh dấu cả trang (CSS giấu nút học thử trên header, menu, nút nổi), kể cả khi chưa mở công cụ nào.
  const conMocAn = useCongAnLoiMoi(false);
  const soCanhBao = useSoTrenMayDangCanhBao();
  const dau = useRef<HTMLHeadingElement>(null);
  const daChon = useRef(false);

  // Đọc sau khi trang đã vẽ để HTML máy chủ và lần vẽ đầu của trình duyệt giống nhau.
  useEffect(() => {
    setSo(docTuMay());
    setDaLuuDuoc(mayChoLuu());
    ghiSuKien("family_feature_view", { tinhNang: "suc-khoe" });
  }, []);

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
    if (ma && Object.keys(so[ma]?.tl ?? {}).length > 0) ghiSuKien("experience_resume", { tinhNang: "suc-khoe", congCu: ma });
    setChon(ma);
  }

  const coBai = Object.keys(so).length > 0;

  return (
    <div className="sk2">
      {(conMocAn || soCanhBao) && <span data-canh-bao-y-te="" hidden />}
      <div className="wrap sk2-wrap">
        <nav className="sk2-crumb" aria-label="Breadcrumb">
          <a href="/">Trang chủ</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Sức khỏe cả nhà</span>
        </nav>

        {chon === null ? (
          <>
            <header className="sk2-moi">
              {/* Sticker CHÍNH THỨC của Sata Robo. */}
              <img src="/portal/sticker/tim.webp" alt="" width={320} height={420} />
              <h1 ref={dau} tabIndex={-1}>
                Con ngủ, ăn, vận động vậy đã ổn chưa?
              </h1>
              <p>Chọn một câu hỏi, trả lời vài ý là có ngay kết quả tham khảo, ba việc làm được ngay và một việc cả nhà cùng làm.</p>
              <p className="sk2-camket">
                Xem kết quả không cần đăng nhập, tên hay số điện thoại.{boQua ? " Chỉ khi nhận quà mới cần số điện thoại." : ""} Câu trả lời và số đo không gửi đi đâu.
              </p>
            </header>
            <ul className="sk2-o-cc">
              {danhSach.map((m) => (
                <li key={m}>
                  <button type="button" onClick={() => mo(m)}>
                    <img src={`/portal/sticker/${NOI_DUNG[m].sticker}.webp`} alt="" width={56} height={56} />
                    <b>{NOI_DUNG[m].ten}</b>
                    <span>{NOI_DUNG[m].cauHoi}</span>
                    {Object.keys(so[m]?.tl ?? {}).length > 0 && <em>Có bài đang làm dở</em>}
                  </button>
                </li>
              ))}
            </ul>
            <section className="sk2-morong" aria-labelledby="sk2-morong-t">
              <h2 id="sk2-morong-t">Sổ sức khỏe gia đình và công cụ mở rộng</h2>
              <p>
                Lập sổ cho tối đa 6 người, giữ 3 lượt mới nhất của mỗi người, so với lượt trước và in kết quả. Bộ thăm dò đầy đủ có thêm sức khỏe tinh thần, thuốc lá và rượu bia, mốc phát triển (bé đến 5 tuổi); phần nào hiện ra tùy theo tuổi từng người.
              </p>
              <a className="btn btn-line" href={DUONG_DAN_SO_GIA_DINH}>
                Mở sổ gia đình
              </a>
            </section>
          </>
        ) : (
          <>
            <button type="button" className="sk2-link sk2-ve" onClick={() => mo(null)}>
              ← Tất cả công cụ
            </button>
            <header className="sk2-dau">
              <div>
                <h1 ref={dau} tabIndex={-1}>
                  {NOI_DUNG[chon].ten}
                </h1>
                <p>{NOI_DUNG[chon].moTa}</p>
              </div>
            </header>
            <CongCuView
              key={`${chon}-${lanMo}`}
              ma={chon}
              bai={so[chon] ?? BAI_TRONG}
              onDoi={(b) => capNhat({ ...so, [chon]: b })}
              onLamLai={() => {
                const { [chon]: _bo, ...conLai } = so;
                capNhat(conLai);
                setLanMo((n) => n + 1);
              }}
              coWho={coWho}
              homNay={layHomNay() as string}
              boQua={boQua}
              daLuuDuoc={daLuuDuoc}
            />
          </>
        )}

        <footer className="sk2-chan">
          <p>
            Đây là thông tin tham khảo về lối sống, không phải dịch vụ y tế. Khi có điều lo lắng, hãy gặp bác sĩ. Trường hợp khẩn cấp, gọi <a href="tel:115">115</a> hoặc đến cơ sở y tế gần nhất.
          </p>
          {coBai && <p>Nút dưới đây chỉ xoá bài của các công cụ nhỏ. Sổ sức khỏe gia đình không bị xoá.</p>}
          {coBai && (
            <button
              type="button"
              className="sk2-link"
              onClick={() => {
                capNhat({});
                setLanMo((n) => n + 1);
                xoaAnLoiMoiNeuHetDuLieu();
              }}
            >
              Xoá bài đã lưu của các công cụ nhỏ
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}

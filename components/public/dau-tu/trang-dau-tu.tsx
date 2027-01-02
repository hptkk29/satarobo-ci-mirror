import "@/components/public/nap-token-v3";
import "./dau-tu.css";
import Image from "next/image";
import type { ReactNode } from "react";
import { LOP_PUB3 } from "@/components/public/v3/nen/goc";
import { Nut } from "@/components/public/v3/ui/nut";
import { BieuMauDauTu } from "./bieu-mau";
import * as N from "./noi-dung";

const LOI_MOI = "Để nắm thêm chi tiết, hãy để lại thông tin và gặp trao đổi trực tiếp với Tổng Giám đốc.";

function Khoi({ id, tieuDe, children, nen }: { id: string; tieuDe: string; children: ReactNode; nen?: boolean }) {
  return (
    <section className={`pub-khoi dt-khoi${nen ? " dt-khoi--nen" : ""}`} aria-labelledby={id}>
      <div className="pub-khoi-trong dt-trong">
        <h2 id={id} className="pub-t-d2 dt-h2">
          {tieuDe}
        </h2>
        {children}
        <p className="dt-loi-moi pub-t-body">
          <a href="#dang-ky">{LOI_MOI}</a>
        </p>
      </div>
    </section>
  );
}

function Nguoi({ ds }: { ds: readonly N.NguoiDauTu[] }) {
  return (
    <ul className="dt-luoi dt-luoi--3">
      {ds.map((p) => (
        <li key={p.anh} className="dt-the">
          <Image src={`/dau-tu/${p.anh}.webp`} alt={p.ten} width={480} height={480} sizes="(max-width: 767px) 40vw, 180px" className="dt-anh-nguoi" />
          <h4 className="pub-t-h3">{p.ten}</h4>
          <p className="pub-t-small dt-vai">{p.vai}</p>
          <ul className="dt-gach pub-t-small">
            {p.y.map((y) => (
              <li key={y}>{y}</li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

/** Trang «Đầu tư» — chỉ giới thiệu SƠ BỘ; không đăng số liệu tài chính chi tiết (trao đổi khi gặp, sau khi ký bảo mật). */
export function TrangDauTu({ tinhThanh, coNhuongQuyen }: { tinhThanh: readonly { ma: string; ten: string }[]; coNhuongQuyen: boolean }) {
  const dinh = Math.max(...N.HOC_VIEN.map((h) => h.so));
  return (
    <div className={`${LOP_PUB3} dt`}>
      <section className="pub-khoi dt-dau">
        <div className="pub-khoi-trong dt-dau-luoi">
          <div>
            <p className="pub-t-eyebrow dt-nhan">CƠ HỘI KẾT NỐI ĐẦU TƯ</p>
            <h1 className="pub-t-d2 dt-h1">Cùng xây nơi một thế hệ trẻ Việt Nam học cách làm chủ công nghệ</h1>
            <p className="pub-t-lead">Cơ hội kết nối đầu tư vào hệ sinh thái Sata: giáo dục công nghệ gồm bảy trụ, cùng phục vụ trường học, phụ huynh và doanh nghiệp.</p>
            <p className="pub-t-h3 dt-thuong-vu">Gặp trực tiếp Tổng Giám đốc để trao đổi chi tiết</p>
            <Nut href="#dang-ky" lon>
              Đăng ký gặp 1-1 với Tổng Giám đốc
            </Nut>
          </div>
          <Image src="/dau-tu/dau-trang.webp" alt="Học sinh thực hành robot, người lớn trao đổi phía sau" width={1000} height={1333} sizes="(max-width: 899px) 92vw, 440px" className="dt-anh dt-anh-dau" priority />
        </div>
      </section>

      <Khoi id="dt-thi-truong" tieuDe="Thị trường đang mở" nen>
        <ul className="dt-luoi dt-luoi--3">
          {N.THI_TRUONG.map((t) => (
            <li key={t.so} className="dt-the dt-so">
              <strong className="pub-t-d2">{t.so}</strong>
              <span className="pub-t-body">{t.nhan}</span>
            </li>
          ))}
        </ul>
        <p className="pub-t-caption dt-nguon">Nguồn: Bộ Giáo dục và Đào tạo, năm học 2024–2025; VCCI 08/2026.</p>
        <ol className="dt-truc">
          {N.CHINH_SACH.map((c) => (
            <li key={c.moc}>
              <strong>{c.moc}</strong> · {c.vanBan}
              <span>{c.noiDung}</span>
            </li>
          ))}
        </ol>
        <p className="pub-t-body-l dt-nhan-manh">Mục tiêu năm 2030 của Sata Robo là có mặt ở 500 trường, chưa tới 2% số trường cả nước.</p>
      </Khoi>

      <Khoi id="dt-bo-may" tieuDe="Không phải ý tưởng: bộ máy đang chạy">
        <ul className="dt-gach pub-t-body">
          {N.BO_MAY.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
        <figure className="dt-bieu-do">
          <figcaption className="pub-t-small">Học viên có mặt theo tháng, năm 2026</figcaption>
          <ul>
            {N.HOC_VIEN.map((h) => (
              <li key={h.thang}>
                <span className="dt-cot-so">{h.so}</span>
                <span className="dt-cot" style={{ height: `${Math.round((h.so / dinh) * 140)}px` }} aria-hidden="true" />
                <span className="dt-cot-nhan">{h.thang}</span>
              </li>
            ))}
          </ul>
        </figure>
      </Khoi>

      <Khoi id="dt-nguon-thu" tieuDe="Một cánh cửa vào trường, bảy nguồn thu" nen>
        <div className="dt-so-do">
          <p className="dt-so-do-tam pub-t-h3">Một trường · 1.000 học sinh và phụ huynh</p>
          <ul>
            {["Phòng học số", "Siêu thị số Edulio", "Trải nghiệm SataGo", "Phần mềm SataEdu"].map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
        <p className="pub-t-body">{N.TINH_TRANG_TRU}</p>
        <ul className="dt-luoi dt-luoi--4">
          {N.TRU.map((t, i) => (
            <li key={t.ten} className="dt-the">
              <h3 className="pub-t-h3">
                {i + 1}. {t.ten}
              </h3>
              <p className="pub-t-body">{t.lam}</p>
              <p className="pub-t-small dt-vai">{t.diem}</p>
              {t.lienKet && coNhuongQuyen ? (
                <a className="pub-t-small" href={t.lienKet}>
                  Xem trang nhượng quyền
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      </Khoi>

      <Khoi id="dt-truong-hoc-so" tieuDe="Dự án Trường học số tại Đà Nẵng">
        <figure className="dt-hinh">
          <Image src="/dau-tu/le-ky-ket.webp" alt="Lễ ký kết thoả thuận hợp tác dự án Trường học số" width={1280} height={962} sizes="(max-width: 899px) 92vw, 880px" className="dt-anh" />
          <figcaption className="pub-t-small">Lễ ký kết thoả thuận hợp tác triển khai dự án Trường học số giữa Sata Robo, Sở Giáo dục và Đào tạo Đà Nẵng và Google.</figcaption>
        </figure>
        <ul className="dt-gach pub-t-body">
          {N.PHAP_LY.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        <ul className="dt-luoi dt-luoi--4">
          {N.HANG_MUC.map((h) => (
            <li key={h} className="dt-the pub-t-body">
              {h}
            </li>
          ))}
        </ul>
        <ol className="dt-truc">
          {N.LO_TRINH.map((l) => (
            <li key={l.moc}>
              <strong>{l.moc}</strong>
              <span>{l.noiDung}</span>
            </li>
          ))}
        </ol>
        <p className="pub-t-caption dt-nguon">Các mốc sau 06/2027 là lộ trình dự kiến.</p>
      </Khoi>

      <Khoi id="dt-doi-ngu" tieuDe="Đội ngũ thực thi" nen>
        <h3 className="pub-t-h3 dt-nhom">Đội sáng lập</h3>
        <Nguoi ds={N.SANG_LAP} />
        <h3 className="pub-t-h3 dt-nhom">Chuyên gia đồng hành</h3>
        <Nguoi ds={N.CHUYEN_GIA} />
        <p className="pub-t-body dt-nguon">Cùng đội 20 người đang vận hành hội sở và hai cơ sở.</p>
      </Khoi>

      <Khoi id="dt-loi-moi" tieuDe="Chúng tôi tìm người đồng hành, không chỉ góp vốn">
        <ul className="dt-luoi dt-luoi--3">
          {N.DONG_HANH.map((d) => (
            <li key={d.ten} className="dt-the">
              <h3 className="pub-t-h3">{d.ten}</h3>
              <p className="pub-t-body">{d.mo}</p>
            </li>
          ))}
        </ul>
        <ol className="dt-buoc pub-t-body">
          {N.CAC_BUOC.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ol>
      </Khoi>

      <section id="dang-ky" className="pub-khoi dt-khoi dt-khoi--nen" aria-labelledby="dt-dang-ky-h">
        <div className="pub-khoi-trong dt-trong">
          <Image src="/dau-tu/bang-ron.webp" alt="" width={1600} height={400} sizes="(max-width: 899px) 92vw, 880px" className="dt-anh" />
          <h2 id="dt-dang-ky-h" className="pub-t-d2 dt-h2">
            Đăng ký gặp <span style={{ whiteSpace: "nowrap" }}>1-1</span> với Tổng Giám đốc
          </h2>
          <BieuMauDauTu tinhThanh={tinhThanh} />
          <footer className="dt-chan pub-t-small">
            <p>
              Hồ Đắc Phúc · Nhà sáng lập, Tổng Giám đốc · Công ty cổ phần Công nghệ Giáo dục Sata Robo · 211 Nguyễn Hữu Thọ, Phường Hoà Cường, TP Đà Nẵng · Email:{" "}
              <a href="mailto:ir@satarobo.vn">ir@satarobo.vn</a> ·{" "}
              <a href="https://zalo.me/0919016399" target="_blank" rel="noopener noreferrer">
                Nhắn Zalo
              </a>
            </p>
            <p>{N.LUU_Y_PHAP_LY}</p>
          </footer>
        </div>
      </section>
    </div>
  );
}

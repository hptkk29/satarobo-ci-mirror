"use client";
/**
 * Trang đầu «Sức khỏe cả nhà» V2 theo Figma «Sức khoẻ V2 · Landing» (227:211864 / 227:232428). CHỈ giao diện: mở công cụ vẫn do `TrangCongCu`.
 * Chữ nói về công cụ / mức kết quả / nguồn lấy theo MÃ (không lấy chữ minh hoạ của Figma).
 * AN TOÀN (OD-06): mọi chỗ nhắc quà mang lớp `skv-moi-qua` — không dựng khi cổng lời mời đóng, và nằm trong cả hai danh sách ẩn ở `suc-khoe-v2.css`.
 */
import type { MouseEvent, Ref } from "react";
import { LOP_GGD2 } from "@/components/public/goc-gia-dinh/v2/phong";
import { Activity, ArrowRight, BookOpen, ChevronRight, Clock, Heart, Info, Lock, Moon, Ruler, Star, TriangleAlert, User, Users, Check, ArrowUpRight, type LucideIcon } from "lucide-react";
import { AN_LOI_HUA_QUA } from "@/lib/goc-gia-dinh/an-loi-hua-qua";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import type { MaCongCu } from "@/lib/suc-khoe/cong-cu/adapter";
import { DUONG_DAN_SO_GIA_DINH } from "../duong-dan";
import { CHU_MUC_MAU, MAU_CA_NHA, MAU_KET_QUA } from "./mau-ket-qua";
import { NOI_DUNG } from "../noi-dung";

/** «Cần gì để trả lời» — mô tả đúng các câu công cụ đang hỏi (`lib/suc-khoe/dong-co-goc` + `cong-cu-view`). */
export const CAN_GI: Readonly<Record<MaCongCu, string>> = {
  "giac-ngu": "số giờ ngủ trung bình và vài thói quen trước khi ngủ",
  "man-hinh": "ước lượng số giờ con xem màn hình giải trí mỗi ngày",
  "van-dong": "ước lượng về một tuần gần đây",
  "dinh-duong": "vài thói quen ăn uống ở nhà",
  "chieu-cao": "tháng sinh, giới tính và chiều cao đo gần đây",
  bmi: "tuổi hoặc tháng sinh, cân nặng và chiều cao đo gần đây",
};

export const HINH_CONG_CU: Readonly<Record<MaCongCu, LucideIcon>> = { "giac-ngu": Moon, "man-hinh": Clock, "van-dong": Activity, "dinh-duong": Heart, "chieu-cao": Ruler, bmi: User };
const KHONG_CAN_SO_DO: readonly MaCongCu[] = ["giac-ngu", "man-hinh", "van-dong", "dinh-duong"];
const CAN_SO_DO: readonly MaCongCu[] = ["chieu-cao", "bmi"];

const MUC_LUC = "sk-cong-cu";

type MoRong = { ten: string; phu: string; neo: "sk-nha" | "sk-kq"; Hinh: LucideIcon };
/** Cả năm mục đều nằm TRONG «Sổ sức khỏe gia đình» (giao diện cũ dùng lại) — liên kết đưa tới đúng phần của sổ, không có trang riêng. */
const MO_RONG: readonly MoRong[] = [
  { ten: "Sổ sức khỏe cả nhà", phu: "Tối đa 6 người, mỗi người giữ 3 lần làm gần nhất", neo: "sk-nha", Hinh: Users },
  { ten: "Sức khỏe tinh thần", phu: "Trong sổ, theo tuổi từng người", neo: "sk-nha", Hinh: Heart },
  { ten: "Thuốc lá và rượu bia", phu: "Trong sổ, câu hỏi đổi theo tuổi", neo: "sk-nha", Hinh: TriangleAlert },
  { ten: "Mốc phát triển", phu: "Con đến 5 tuổi, theo danh sách CDC bản tiếng Việt", neo: "sk-nha", Hinh: Star },
  { ten: "Lịch sử", phu: "Các lần đã làm, lưu trong sổ trên máy này", neo: "sk-kq", Hinh: Clock },
];

function HangCongCu({ ma, dangDo, onMo }: { ma: MaCongCu; dangDo: boolean; onMo: (ma: MaCongCu) => void }) {
  const Hinh = HINH_CONG_CU[ma];
  return (
    <li>
      <button type="button" onClick={() => onMo(ma)}>
        <i aria-hidden="true">
          <Hinh />
        </i>
        <b>{NOI_DUNG[ma].cauHoi}</b>
        <span>
          {NOI_DUNG[ma].ten} · Cần: {CAN_GI[ma]}
        </span>
        {dangDo && <em>Đang làm dở</em>}
        <ArrowRight className="skvc-mui" aria-hidden="true" />
      </button>
    </li>
  );
}

function Nhom({ tieuDe, ds, dangDo, onMo, loai }: { tieuDe: string; ds: readonly MaCongCu[]; dangDo: (m: MaCongCu) => boolean; onMo: (m: MaCongCu) => void; loai: "ngay" | "do" }) {
  return (
    <div className={`skvc-nhom skvc-nhom-${loai}`}>
      <div className="skvc-nhom-dau">
        <h3 className="g2-title">{tieuDe}</h3>
        <small>{ds.length} công cụ</small>
      </div>
      <ul className="skvc-ds">
        {ds.map((m) => (
          <HangCongCu key={m} ma={m} dangDo={dangDo(m)} onMo={onMo} />
        ))}
      </ul>
      {loai === "do" && (
        <aside className="skvc-meo">
          <p>
            <Ruler aria-hidden="true" />
            <b>Đo chiều cao đúng cách</b>
          </p>
          <p>{NOI_DUNG["chieu-cao"].viecLam[0]}</p>
        </aside>
      )}
    </div>
  );
}

/** Thẻ đầu trang: ba dòng kết quả MINH HOẠ của một nhà + việc cả nhà tối nay. Mức/số liệu là chữ động cơ ([SK-FG-05]). */
function BangCaNhaMau() {
  return (
    <figure className="skvc-bcn" aria-label="Minh hoạ bảng kết quả của cả nhà, số liệu minh họa">
      <div className="skvc-bcn-dau">
        <span>
          <Users aria-hidden="true" />
          Bảng của cả nhà
        </span>
        <small>
          <Info aria-hidden="true" />
          Số liệu minh họa
        </small>
      </div>
      <ul className="skvc-bcn-ds">
        {MAU_CA_NHA.map((d) => (
          <li key={d.lv} data-muc={d.maMuc}>
            <span className="skvc-bcn-ai">
              <b>{d.ten}</b>
              <small>{d.ai}</small>
            </span>
            <span className="skvc-bcn-so">{d.soLieu.charAt(0).toUpperCase() + d.soLieu.slice(1)}</span>
            <em>
              {d.maMuc === "on" ? <Check aria-hidden="true" /> : <ArrowUpRight aria-hidden="true" />}
              {CHU_MUC_MAU[d.maMuc]}
            </em>
          </li>
        ))}
      </ul>
      <div className="skvc-bcn-ca-nha">
        <Heart aria-hidden="true" />
        <p>
          <b>Tối nay cả nhà cùng làm</b>
          {NOI_DUNG["giac-ngu"].caNha}
        </p>
      </div>
    </figure>
  );
}

/** Thẻ minh hoạ. Mức, câu khuyến nghị, nguồn và ba việc làm là chữ của động cơ (ca [SK-FG-02] chạy lại động cơ để đối chiếu). */
function TheMau() {
  const { dau, cuoi, khuyen, cuaCon } = MAU_KET_QUA.thang;
  const viTri = (g: number) => `${((g - dau) / (cuoi - dau)) * 100}%`;
  return (
    <figure className="skvc-mau" aria-label="Minh hoạ một kết quả">
      <div className="skvc-mau-dau">
        <span>{MAU_KET_QUA.tieuDe}</span>
        <small>
          <Info aria-hidden="true" />
          Số liệu minh họa
        </small>
      </div>
      <div className="skvc-mau-muc">
        <i aria-hidden="true">
          <ArrowUpRight />
        </i>
        <div>
          <em>{MAU_KET_QUA.muc}</em>
          <b>{MAU_KET_QUA.soLieu}</b>
          <p>
            {MAU_KET_QUA.dong} Nguồn: {MAU_KET_QUA.nguon}
          </p>
        </div>
      </div>
      <div className="skvc-thang" role="img" aria-label={`Số liệu minh họa: ${cuaCon} giờ mỗi ngày, khoảng khuyến nghị ${khuyen[0]} đến ${khuyen[1]} giờ`}>
        <div className="skvc-ranh">
          <i style={{ left: viTri(khuyen[0]), width: `${((khuyen[1] - khuyen[0]) / (cuoi - dau)) * 100}%` }} />
          <u style={{ left: viTri(cuaCon) }} />
        </div>
        <div className="skvc-vach" aria-hidden="true">
          {Array.from({ length: cuoi - dau + 1 }, (_, i) => (
            <span key={i} style={{ left: viTri(dau + i) }}>
              {dau + i}
            </span>
          ))}
        </div>
        <p aria-hidden="true">
          <span className="skvc-cg-kn">Khoảng khuyến nghị</span>
          <span className="skvc-cg-con">Của con</span>
          <small>giờ mỗi ngày</small>
        </p>
      </div>
      <ul className="skvc-mau-viec">
        {NOI_DUNG["giac-ngu"].viecLam.map((v) => (
          <li key={v}>
            <Check aria-hidden="true" />
            {v}
          </li>
        ))}
      </ul>
    </figure>
  );
}

/** Tranh trang trí «bộ quà dán lên tủ lạnh» — thuần CSS, không dữ liệu. */
function TranhQua() {
  return (
    <div className="skvc-tranh" aria-hidden="true">
      <div className="skvc-tu">
        <span className="skvc-nam-cham" />
        <div className="skvc-bang">
          <b>Bảng thói quen tuần này</b>
          {[1, 2, 3, 4].map((h) => (
            <div key={h}>
              <i />
              {[0, 1, 2, 3, 4, 5, 6].map((o) => (
                <u key={o} className={(h + o) % 3 === 0 ? "" : o < 5 ? "co" : ""} />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="skvc-lich">
        {Array.from({ length: 30 }, (_, i) => (
          <span key={i} className={i < 9 ? "co" : ""}>
            {i + 1}
          </span>
        ))}
      </div>
      <div className="skvc-cam-nang">
        <b>Cẩm nang</b>
        {/* Sticker CHÍNH THỨC của Sata Robo. */}
        <img src="/portal/sticker/chao.webp" alt="" width={56} height={56} loading="lazy" />
      </div>
      <div className="skvc-the">
        <span />
        <span />
        <span />
      </div>
      <div className="skvc-thuoc">
        {[150, 140, 130, 120, 110, 100].map((s) => (
          <span key={s}>{s}</span>
        ))}
      </div>
    </div>
  );
}

export type TrangDauProps = {
  /** Công cụ đang bật (phần WHO tắt thì không có «chiều cao»). */
  danhSach: readonly MaCongCu[];
  dangDo: (ma: MaCongCu) => boolean;
  onMo: (ma: MaCongCu) => void;
  boQua: BoQua | null;
  /** Cổng lời mời đang đóng (cảnh báo / còn mốc 24 giờ) ⇒ không nhắc quà ở đâu trên trang. */
  anLoiMoi: boolean;
  tieuDeRef: Ref<HTMLHeadingElement>;
};

export function TrangDau({ danhSach, dangDo, onMo, boQua, anLoiMoi, tieuDeRef }: TrangDauProps) {
  const ngay = KHONG_CAN_SO_DO.filter((m) => danhSach.includes(m));
  const doSo = CAN_SO_DO.filter((m) => danhSach.includes(m));
  // Câu «Chỉ khi nhận quà mới cần số điện thoại» là KHAI BÁO dữ liệu (phiếu vẫn hiện sau kết quả) ⇒ không ẩn theo Owner 05/12; chỉ ẩn lời giới thiệu quà.
  const coPhieuQua = boQua && !anLoiMoi ? boQua : null;
  const quaMoi = coPhieuQua && !AN_LOI_HUA_QUA ? coPhieuQua : null;
  const monQua = quaMoi?.mon.filter((m) => m.bat) ?? [];
  // Liên kết thật tới danh sách: chưa có JS vẫn đi tới đúng chỗ; có JS thì mở thẳng công cụ.
  const batDau = (e: MouseEvent) => {
    e.preventDefault();
    onMo("giac-ngu");
  };

  return (
    <div className={`skvc ${LOP_GGD2}`}>
      <nav className="skvc-duong" aria-label="Breadcrumb">
        <div className="skvc-khung">
          <a href="/">Trang chủ</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Sức khỏe cả nhà</span>
        </div>
      </nav>

      <header className="skvc-bia">
        <div className="skvc-khung">
          <div className="skvc-bia-chu">
            <p className="skvc-nhan g2-eyebrow">Góc gia đình · Sức khỏe</p>
            <h1 ref={tieuDeRef} tabIndex={-1} className="g2-hero">
              <span>Cùng con</span> <span>lớn lên</span> <span>khỏe mạnh</span>
            </h1>
            <p className="skvc-dan">
              {danhSach.length === 6 ? "Sáu" : danhSach.length} công cụ nhỏ cho những câu hỏi ba mẹ hay gặp: con ngủ đủ chưa, vận động ra sao, dùng thiết bị thế nào là vừa. Kết quả tham khảo kèm việc làm ngay và một việc cả nhà cùng làm.
            </p>
            <ul className="skvc-cam">
              <li>
                <User aria-hidden="true" />
                <span className="skvc-camket">
                  Xem kết quả không cần đăng nhập, tên hay số điện thoại.
                  {coPhieuQua ? <span className="skv-moi-qua"> Chỉ khi nhận quà mới cần số điện thoại.</span> : null}
                </span>
              </li>
              <li>
                <Lock aria-hidden="true" />
                <span>Câu trả lời và số đo không gửi đi đâu.</span>
              </li>
              <li>
                <BookOpen aria-hidden="true" />
                <span>Khuyến nghị đối chiếu các nguồn như WHO, AASM, Viện Dinh dưỡng.</span>
              </li>
            </ul>
            <div className="skvc-hanh-dong">
              <a className="g2-nut g2-nut--cta g2-nut--lon" href={`#${MUC_LUC}`} onClick={batDau}>
                Bắt đầu với Giấc ngủ
                <ArrowRight aria-hidden="true" />
              </a>
              <a className="g2-lk" href={`#${MUC_LUC}`}>
                Xem cả {danhSach.length} công cụ
              </a>
            </div>
          </div>
          <div className="skvc-anh">
            {/* [Owner 19/12/2026] Bỏ sticker Robot: thay bằng thẻ xem trước «Bảng của cả nhà» (số liệu minh hoạ, chữ của động cơ). Không dùng ảnh trẻ em chưa xác nhận quyền. */}
            <BangCaNhaMau />
            {quaMoi && monQua.some((m) => m.id === "thuoc-do") && (
              <p className="skvc-ghi skv-moi-qua">
                <b>Mỗi mùa, một vạch mới</b>
                <span>Thước đo chiều cao in được có trong bộ quà</span>
              </p>
            )}
          </div>
        </div>
      </header>

      <section className="skvc-muc-luc" id={MUC_LUC} aria-labelledby="skvc-h-muc-luc">
        <div className="skvc-khung">
          <p className="skvc-nhan skvc-nhan-mo g2-eyebrow">Chọn một điều ba mẹ đang băn khoăn</p>
          <h2 id="skvc-h-muc-luc" className="g2-d1">Hôm nay ba mẹ muốn tìm hiểu điều gì?</h2>
          <p className="skvc-phu">Không cần làm hết. Chọn đúng một câu đang băn khoăn.</p>
          <div className="skvc-hai-nhom">
            <Nhom loai="ngay" tieuDe="Trả lời ngay, không cần số đo" ds={ngay} dangDo={dangDo} onMo={onMo} />
            <Nhom loai="do" tieuDe="Cần thước dây hoặc cân" ds={doSo} dangDo={dangDo} onMo={onMo} />
          </div>
        </div>
      </section>

      <section className="skvc-gom" aria-labelledby="skvc-h-gom">
        <div className="skvc-khung">
          <div className="skvc-gom-chu">
            <p className="skvc-nhan skvc-nhan-mo g2-eyebrow">Mỗi kết quả gồm</p>
            <h2 id="skvc-h-gom" className="g2-d2">Không chỉ một con số</h2>
            <dl>
              <dt>Mức kết quả bằng chữ</dt>
              <dd>Khi công cụ xếp được mức, mức ghi bằng chữ: Ổn, Nên chú ý hay Nên gặp chuyên gia — không chỉ một màu.</dd>
              <dt>Hình dễ đọc</dt>
              <dd>Nhiều kết quả có hình vẽ lại câu trả lời cho dễ đọc.</dd>
              <dt>Việc làm ngay và hoạt động cả nhà</dt>
              <dd>Ba việc nhỏ làm được ngay, cùng một việc cho cả nhà.</dd>
              <dt>Ghi nguồn</dt>
              <dd>Dòng khuyến nghị ghi nguồn đối chiếu; dòng chưa được chuyên gia duyệt thì ghi rõ như vậy.</dd>
            </dl>
          </div>
          <TheMau />
        </div>
      </section>

      {quaMoi && monQua.length > 0 && (
        <section className="skvc-qua skv-moi-qua" aria-labelledby="skvc-h-qua">
          <div className="skvc-khung">
            <div className="skvc-qua-dau">
              <div>
                <p className="skvc-nhan g2-eyebrow">Sau khi xem kết quả</p>
                <h2 id="skvc-h-qua" className="g2-d2">Một bộ quà để dán lên tủ lạnh</h2>
              </div>
              <p>
                Bộ «{quaMoi.ten}» gồm: {monQua.map((m) => m.ten).join(", ")}.
              </p>
            </div>
            <div className="skvc-tranh-khung">
              <TranhQua />
            </div>
            <p className="skvc-qua-chu">Quà là tuỳ chọn: xem kết quả không cần nhận quà.</p>
          </div>
        </section>
      )}

      <section className="skvc-mo-rong" aria-labelledby="skvc-h-mo-rong">
        <div className="skvc-khung">
          <div className="skvc-mo-rong-dau">
            <div>
              <p className="skvc-nhan skvc-nhan-mo g2-eyebrow">Dành cho ba mẹ muốn theo dõi kỹ hơn</p>
              <h2 id="skvc-h-mo-rong" className="g2-d2">Công cụ mở rộng</h2>
            </div>
            <a className="g2-lk" href={DUONG_DAN_SO_GIA_DINH}>
              Mở sổ gia đình
            </a>
          </div>
          <ul>
            {MO_RONG.map(({ ten, phu, neo, Hinh }) => (
              <li key={ten}>
                <a href={`${DUONG_DAN_SO_GIA_DINH}#${neo}`}>
                  <Hinh aria-hidden="true" />
                  <b>{ten}</b>
                  <span>{phu}</span>
                  <ChevronRight className="skvc-mui" aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}

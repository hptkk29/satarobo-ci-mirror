"use client";
/**
 * [Owner 29/12/2026] Báo cáo mẫu đứng đầu (`BaoCaoMau`), rồi lời mời vào Cổng; các công cụ nhỏ thành phần dùng thêm bên dưới.
 * Trang đầu «Sức khỏe cả nhà» V2 theo Figma «Sức khoẻ V2 · Landing» (227:211864 / 227:232428). CHỈ giao diện: mở công cụ vẫn do `TrangCongCu`.
 * Chữ nói về công cụ / mức kết quả / nguồn lấy theo MÃ (không lấy chữ minh hoạ của Figma).
 * AN TOÀN (OD-06): mọi chỗ nhắc quà mang lớp `skv-moi-qua` — không dựng khi cổng lời mời đóng, và nằm trong cả hai danh sách ẩn ở `suc-khoe-v2.css`.
 */
import type { Ref } from "react";
import { LOP_GGD2 } from "@/components/public/goc-gia-dinh/v2/phong";
import { ArrowRight, ChevronDown, ChevronRight } from "lucide-react";
import { AN_LOI_HUA_QUA } from "@/lib/goc-gia-dinh/an-loi-hua-qua";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import type { MaCongCu } from "@/lib/suc-khoe/cong-cu/adapter";
import { DUONG_DAN_SO_GIA_DINH } from "./duong-dan";
import { BaoCaoMau } from "./bao-cao-mau";
import { NOI_DUNG } from "./noi-dung";

/** «Cần gì để trả lời» — mô tả đúng các câu công cụ đang hỏi (`lib/suc-khoe/dong-co-goc` + `cong-cu-view`). */
export const CAN_GI: Readonly<Record<MaCongCu, string>> = {
  "giac-ngu": "số giờ ngủ trung bình và vài thói quen trước khi ngủ",
  "man-hinh": "ước lượng số giờ con xem màn hình giải trí mỗi ngày",
  "van-dong": "ước lượng về một tuần gần đây",
  "dinh-duong": "vài thói quen ăn uống ở nhà",
  "chieu-cao": "tháng sinh, giới tính và chiều cao đo gần đây",
  bmi: "tuổi hoặc tháng sinh, cân nặng và chiều cao đo gần đây",
};

const KHONG_CAN_SO_DO: readonly MaCongCu[] = ["giac-ngu", "man-hinh", "van-dong", "dinh-duong"];
const CAN_SO_DO: readonly MaCongCu[] = ["chieu-cao", "bmi"];

const MUC_LUC = "sk-cong-cu";

type MoRong = { ten: string; phu: string; neo: "sk-nha" | "sk-kq" };
/** Cả năm mục đều nằm TRONG «Sổ sức khỏe gia đình» (giao diện cũ dùng lại) — liên kết đưa tới đúng phần của sổ, không có trang riêng. */
const MO_RONG: readonly MoRong[] = [
  { ten: "Sổ sức khỏe cả nhà", phu: "Tối đa 6 người, mỗi người giữ 3 lần làm gần nhất", neo: "sk-nha" },
  { ten: "Sức khỏe tinh thần", phu: "Trong sổ, theo tuổi từng người", neo: "sk-nha" },
  { ten: "Thuốc lá và rượu bia", phu: "Trong sổ, câu hỏi đổi theo tuổi", neo: "sk-nha" },
  { ten: "Mốc phát triển", phu: "Con đến 5 tuổi, theo danh sách CDC bản tiếng Việt", neo: "sk-nha" },
  { ten: "Lịch sử", phu: "Các lần đã làm, lưu trong sổ trên máy này", neo: "sk-kq" },
];

function HangCongCu({ ma, dangDo, onMo }: { ma: MaCongCu; dangDo: boolean; onMo: (ma: MaCongCu) => void }) {
  return (
    <li>
      <button type="button" onClick={() => onMo(ma)}>
        <b>{NOI_DUNG[ma].cauHoi}</b>
        <span>
          {NOI_DUNG[ma].ten} · Cần: {CAN_GI[ma]}
        </span>
        {dangDo && <em>Đang làm dở</em>}
        <ArrowRight className="skv-mui" aria-hidden="true" />
      </button>
    </li>
  );
}

function Nhom({ tieuDe, ds, dangDo, onMo, loai }: { tieuDe: string; ds: readonly MaCongCu[]; dangDo: (m: MaCongCu) => boolean; onMo: (m: MaCongCu) => void; loai: "ngay" | "do" }) {
  return (
    <div className={`skv-nhom skv-nhom-${loai}`}>
      <div className="skv-nhom-dau">
        <h3 className="g2-title">{tieuDe}</h3>
        <small>{ds.length} công cụ</small>
      </div>
      <ul className="skv-ds">
        {ds.map((m) => (
          <HangCongCu key={m} ma={m} dangDo={dangDo(m)} onMo={onMo} />
        ))}
      </ul>
      {loai === "do" && (
        <aside className="skv-meo">
          <p>
            <b>Đo chiều cao đúng cách</b>
          </p>
          <p>{NOI_DUNG["chieu-cao"].viecLam[0]}</p>
        </aside>
      )}
    </div>
  );
}

/** Tranh trang trí «bộ quà dán lên tủ lạnh» — thuần CSS, không dữ liệu. */
function TranhQua() {
  return (
    <div className="skv-tranh" aria-hidden="true">
      <div className="skv-tu">
        <span className="skv-nam-cham" />
        <div className="skv-bang">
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
      <div className="skv-lich">
        {Array.from({ length: 30 }, (_, i) => (
          <span key={i} className={i < 9 ? "co" : ""}>
            {i + 1}
          </span>
        ))}
      </div>
      <div className="skv-cam-nang">
        <b>Cẩm nang</b>
        {/* Sticker CHÍNH THỨC của Sata Robo. */}
        <img src="/portal/sticker/chao.webp" alt="" width={56} height={56} loading="lazy" />
      </div>
      <div className="skv-the">
        <span />
        <span />
        <span />
      </div>
      <div className="skv-thuoc">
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
  luuTaiKhoan: boolean;
  /** Vừa rời một công cụ ⇒ mở sẵn danh sách công cụ, kẻo «Tất cả công cụ» đưa về một trang không thấy công cụ nào. */
  moCongCu: boolean;
  tieuDeRef: Ref<HTMLHeadingElement>;
};

export function TrangDau({ danhSach, dangDo, onMo, boQua, anLoiMoi, luuTaiKhoan, moCongCu, tieuDeRef }: TrangDauProps) {
  const ngay = KHONG_CAN_SO_DO.filter((m) => danhSach.includes(m));
  const doSo = CAN_SO_DO.filter((m) => danhSach.includes(m));
  const quaMoi = boQua && !anLoiMoi && !AN_LOI_HUA_QUA ? boQua : null;
  const monQua = quaMoi?.mon.filter((m) => m.bat) ?? [];
  return (
    <div className={`skv ${LOP_GGD2}`}>
      <nav className="skv-duong" aria-label="Breadcrumb">
        <div className="skv-khung">
          <a href="/">Trang chủ</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Sức khỏe cả nhà</span>
        </div>
      </nav>

      <BaoCaoMau anLoiMoi={anLoiMoi} coQua={boQua !== null} luuTaiKhoan={luuTaiKhoan} tieuDeRef={tieuDeRef} />

      <section className="skv-muc-luc" id={MUC_LUC} aria-labelledby="skv-h-muc-luc">
        <details className="skv-khung skv-gap" open={moCongCu || danhSach.some(dangDo)}>
          <summary>
            <h2 id="skv-h-muc-luc">Chỉ muốn thử nhanh một câu?</h2>
            <ChevronDown className="skv-mui" aria-hidden="true" />
          </summary>
          <p className="skv-phu">
            <span className="skv-camket">Các công cụ nhỏ này không cần đăng nhập, tên hay số điện thoại. Câu trả lời và số đo không gửi đi đâu.</span>
          </p>
          <div className="skv-hai-nhom">
            <Nhom loai="ngay" tieuDe="Trả lời ngay, không cần số đo" ds={ngay} dangDo={dangDo} onMo={onMo} />
            <Nhom loai="do" tieuDe="Cần thước dây hoặc cân" ds={doSo} dangDo={dangDo} onMo={onMo} />
          </div>
        </details>
      </section>

      {quaMoi && monQua.length > 0 && (
        <section className="skv-qua skv-moi-qua" aria-labelledby="skv-h-qua">
          <div className="skv-khung">
            <div className="skv-qua-dau">
              <div>
                <p className="skv-nhan g2-eyebrow">Sau khi xem kết quả</p>
                <h2 id="skv-h-qua" className="g2-d2">Một bộ quà để dán lên tủ lạnh</h2>
              </div>
              <p>
                Bộ «{quaMoi.ten}» gồm: {monQua.map((m) => m.ten).join(", ")}.
              </p>
            </div>
            <div className="skv-tranh-khung">
              <TranhQua />
            </div>
            <p className="skv-qua-chu">Quà là tuỳ chọn: xem kết quả không cần nhận quà.</p>
          </div>
        </section>
      )}

      <section className="skv-mo-rong" aria-labelledby="skv-h-mo-rong">
        <details className="skv-khung skv-gap">
          <summary>
            <h2 id="skv-h-mo-rong">Công cụ mở rộng</h2>
            <ChevronDown className="skv-mui" aria-hidden="true" />
          </summary>
          <a className="g2-lk" href={DUONG_DAN_SO_GIA_DINH}>
            Mở sổ gia đình
          </a>
          <ul>
            {MO_RONG.map(({ ten, phu, neo }) => (
              <li key={ten}>
                <a href={`${DUONG_DAN_SO_GIA_DINH}#${neo}`}>
                  <b>{ten}</b>
                  <span>{phu}</span>
                  <ChevronRight className="skv-mui" aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </details>
      </section>
    </div>
  );
}

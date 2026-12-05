"use client";
/**
 * «Chi tiết sách» (Figma 229:114861 / 229:129873). CHỈ bày dữ liệu đã có trong danh mục; không gọi gì thêm lên máy chủ.
 * SGK: NXBGD trả `X-Frame-Options: SAMEORIGIN` (đo 02/12/2026 trên taphuan.nxbgd.vn, 3 kiểu địa chỉ) ⇒ KHÔNG nhúng được; nguồn mở ở THẺ MỚI qua liên kết phụ
 * «Nguồn tham khảo» (hotfix chuyển đổi 02/12: không còn nút lớn / CTA), không đòi gì; trang Sata Robo vẫn ở thẻ cũ. Không proxy, không chép lại sách.
 * Ebook (Sata Robo biên soạn): «Đọc thử» đi đúng trình đọc trong trang; KHÔNG còn «Tải PDF» (tài liệu Sata Robo chỉ qua email / tài khoản).
 * P0-05 + hotfix 02/12: chi tiết có khối «Bộ tài liệu» theo lớp (`./bo-tai-lieu`) khi có bộ quà; CTA «Nhận bộ tài liệu lớp [X]» và PHIẾU NHẬN nằm ở KHUNG ĐẦU (`formNhan`).
 */
import { ArrowDown, ArrowRight, ArrowUpRight } from "lucide-react";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import { EBOOKS } from "@/lib/tu-sach/ebook";
import { SGK, type Sgk } from "@/lib/tu-sach/sgk";
import type { TuSachVm } from "../vm";
import { BiaChu, TheEbook, TheSgk, ghiMoNgoai, sachLenKe, tenSgk } from "./bia-sach";
import { BoTaiLieu, denKhoiNhanTaiLieu, nhanNhanTaiLieu } from "./bo-tai-lieu";
import { LienMan } from "./lien-man";

function Bang({ dong }: { dong: readonly (readonly [string, string])[] }) {
  return (
    <dl className="tsv-ct-bang">
      {dong.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function MoiCauDo({ onCauDo }: { onCauDo: () => void }) {
  return (
    <div className="tsv-ct-moi">
      <img src="/portal/sticker/chao.webp" alt="" width={64} height={64} />
      <div>
        <b>Đọc xong, con thử vài câu đố?</b>
        <p>Câu đố ngắn trong Kho khám phá, có lời giải, không cần đăng ký.</p>
      </div>
      <button type="button" className="tsv-nut-vien" onClick={onCauDo}>
        Thử câu đố
      </button>
    </div>
  );
}

/** Nguồn đọc của SGK: chỉ tên miền trong dữ liệu, không bịa nhãn khác. */
const tenMien = (url: string) => {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
};

/** CTA chính của chi tiết sách: «Nhận bộ tài liệu lớp [X]» (hoặc biến thể trung thực, xem `nhanNhanTaiLieu`) + mục đích dùng SĐT. Bấm ⇒ tiêu điểm vào phiếu ngay bên cạnh/dưới. */
function CtaNhan({ boQua, lop, phu }: { boQua: BoQua; lop?: number; phu?: React.ReactNode }) {
  return (
    <>
      <div className="tsv-ct-nut">
        <button type="button" className="tsv-nut-cam" onClick={denKhoiNhanTaiLieu}>
          {nhanNhanTaiLieu(boQua, lop)} <ArrowDown size={18} aria-hidden="true" />
        </button>
        {phu}
      </div>
      <p className="tsv-ct-ghi">Miễn phí. Số điện thoại chỉ dùng để mở và gửi bộ tài liệu cho gia đình; đọc sách không cần để lại gì.</p>
    </>
  );
}

export function ChiTietSgk({ sach, onCauDo, boQua = null, formNhan = null }: { sach: Sgk; onCauDo: () => void; boQua?: BoQua | null; /** Phiếu nhận (gắn ở `tu-sach-v2`), đặt ở KHUNG ĐẦU. */ formNhan?: React.ReactNode }) {
  const cungLop = sachLenKe(sach.lop, 6, SGK)
    .filter((b) => b.id !== sach.id)
    .slice(0, 5);
  return (
    <div className="tsv-hop tsv-ct">
      <div className="tsv-ct-dau">
        <div className="tsv-ct-bia">
          <BiaChu sach={sach} />
          <small>Bìa minh hoạ, không phải bìa in của nhà xuất bản.</small>
        </div>
        <div className="tsv-ct-chu">
          <p className="tsv-nhan">Sách giáo khoa · Lớp {sach.lop}</p>
          <h1>{tenSgk(sach)}</h1>
          <p className="tsv-ct-dan">
            Sách giáo khoa {sach.mon} lớp {sach.lop} do Nhà xuất bản Giáo dục Việt Nam công bố để đọc trực tuyến miễn phí.
          </p>
          <Bang
            dong={[
              ["Lớp", String(sach.lop)],
              ["Môn", sach.mon],
              ...(sach.tap ? [["Tập", sach.tap] as const] : []),
              ["Nhà xuất bản", "NXB Giáo dục Việt Nam"],
              ["Nguồn đọc", `Trang chính thức của NXBGD (${tenMien(sach.url)})`],
            ]}
          />
          {boQua ? <CtaNhan boQua={boQua} lop={sach.lop} /> : null}
          {/* Hotfix 02/12: nguồn ngoài chỉ là LIÊN KẾT PHỤ minh bạch, không phải CTA. Luôn hiện (kể cả khi quà tắt) vì là lối đọc duy nhất của SGK. */}
          <p className="tsv-ct-nguon">
            <a className="tsv-lien-ket" href={sach.url} target="_blank" rel="noopener noreferrer" onClick={ghiMoNgoai} aria-label={`Nguồn tham khảo: ${tenSgk(sach)} (mở thẻ mới)`}>
              Nguồn tham khảo <ArrowUpRight size={14} aria-hidden="true" />
            </a>
            <span>
              Nhà xuất bản không cho nhúng sách vào trang khác, nên sách mở ở thẻ mới; trang Sata Robo vẫn ở thẻ này. Đọc sách không cần đăng nhập hay số điện thoại.
            </span>
          </p>
        </div>
        {boQua && formNhan ? <div className="tsv-ct-form">{formNhan}</div> : null}
      </div>
      {boQua ? <BoTaiLieu boQua={boQua} lop={sach.lop} /> : null}
      {cungLop.length ? (
        <section className="tsv-ct-them" aria-labelledby="tsv-cung-lop">
          <h2 id="tsv-cung-lop">Cùng lớp {sach.lop}</h2>
          <ul className="tsv-ke-luoi">
            {cungLop.map((b) => (
              <li key={b.id}>
                <TheSgk sach={b} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <MoiCauDo onCauDo={onCauDo} />
    </div>
  );
}

export function ChiTietEbook({ vm, so, onCauDo, boQua = null, formNhan = null }: { vm: TuSachVm; so: number; onCauDo: () => void; boQua?: BoQua | null; formNhan?: React.ReactNode }) {
  const e = EBOOKS.find((x) => x.so === so);
  // `vm.ebooks` theo chủ đề đang lọc ở Thư viện; màn này cần đúng cuốn đang mở nên trang đặt lại lọc «Tất cả» khi vào.
  const dong = vm.ebooks.find((x) => x.so === so);
  if (!e) return null;
  const cungChuDe = EBOOKS.filter((x) => x.chuDe === e.chuDe && x.so !== so).slice(0, 5);
  return (
    <div className="tsv-hop tsv-ct">
      <div className="tsv-ct-dau">
        <div className="tsv-ct-bia">
          <img className="tsv-bia-that" src={`/tu-sach/bia/${e.so}.jpg`} alt={`Bìa ebook “${e.tieuDe}”`} width={240} height={320} />
        </div>
        <div className="tsv-ct-chu">
          <p className="tsv-nhan">Sata Robo biên soạn · {e.chuDe}</p>
          <h1>{e.tieuDe}</h1>
          <p className="tsv-ct-dan">{e.moTa}</p>
          <Bang
            dong={[
              ["Đối tượng", e.doiTuong],
              ["Chủ đề", e.chuDe],
              ["Số trang", `${e.soTrang} trang`],
              ["Nơi đọc", "Ngay trên trang này"],
            ]}
          />
          {boQua ? (
            <CtaNhan
              boQua={boQua}
              phu={
                dong ? (
                  <button type="button" className="tsv-nut-vien" onClick={dong.doc} aria-label={dong.ariaDoc}>
                    Đọc thử <ArrowRight size={18} aria-hidden="true" />
                  </button>
                ) : null
              }
            />
          ) : dong ? (
            <div className="tsv-ct-nut">
              <button type="button" className="tsv-nut-cam" onClick={dong.doc} aria-label={dong.ariaDoc}>
                Đọc thử <ArrowRight size={18} aria-hidden="true" />
              </button>
            </div>
          ) : null}
          <p className="tsv-ct-ghi">Đọc thử không cần điền gì. Muốn đọc tiếp ebook, ba mẹ để lại thông tin một lần.</p>
        </div>
        {boQua && formNhan ? <div className="tsv-ct-form">{formNhan}</div> : null}
      </div>
      {boQua ? <BoTaiLieu boQua={boQua} /> : null}
      {cungChuDe.length ? (
        <section className="tsv-ct-them" aria-labelledby="tsv-cung-chu-de">
          <h2 id="tsv-cung-chu-de">Cùng chủ đề {e.chuDe}</h2>
          <ul className="tsv-ke-luoi">
            {cungChuDe.map((x) => (
              <li key={x.so}>
                <TheEbook so={x.so} ten={x.tieuDe} cover={`/tu-sach/bia/${x.so}.jpg`} phu={`${x.doiTuong} · ${x.soTrang} trang`} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <MoiCauDo onCauDo={onCauDo} />
      <p className="tsv-ct-ve">
        <LienMan man={{ khu: "thu-vien" }} className="tsv-lien-ket">
          Về Thư viện sách
        </LienMan>
      </p>
    </div>
  );
}

"use client";
/**
 * Màn đầu `/tu-sach` (Owner 29/12/2026, LIB-01…04): giới thiệu và review vài cuốn thật, rồi mời mở cả tủ sách trong Cổng bằng Google.
 * [FIX-02] Số lượng nằm ngay màn đầu; hết review ĐẦU TIÊN là có lời mời (trong khoảng hai màn hình điện thoại); hai review sau thu gọn; lời mời cuối trang giữ nguyên.
 * Không ô nhập, không popup, không trò chơi bắt buộc. Con số lấy từ danh mục đang chạy.
 */
import { ArrowRight, BookOpen, Quote } from "lucide-react";
import { useXemGiaTri } from "@/components/public/goc-gia-dinh/dung-xem-gia-tri";
import { VaoCongGoogle } from "@/components/public/goc-gia-dinh/vao-cong-google";
import { EBOOKS, laSachChoCon } from "@/lib/tu-sach/ebook";
import { REVIEW_SACH, type ReviewSach } from "@/lib/tu-sach/review";
import { SGK } from "@/lib/tu-sach/sgk";
import { LienMan } from "./lien-man";

const BIA_DAU = [4, 1, 11, 9, 13] as const;
const CHO_CON = EBOOKS.filter(laSachChoCon).length;
const KHO = [
  [EBOOKS.length - CHO_CON, "cẩm nang cho ba mẹ"],
  [CHO_CON, "cuốn để con tự làm"],
  [SGK.length, "sách giáo khoa lớp 1–12"],
] as const;

const sachSo = (so: number) => EBOOKS.find((x) => x.so === so)!;

/** `mo`: cuốn đầu hiện đủ ngay; các cuốn sau chỉ một câu, ai muốn đọc sâu thì mở. */
function Review({ r, mo }: { r: ReviewSach; mo: boolean }) {
  const e = sachSo(r.so);
  const anh = `/api/tu-sach/trang/${r.so}/${r.trangMau.so}`;
  const chiTiet = (
    <>
      <ul className="tsv-gt-li">
        {r.loiIch.map(([chu, trang]) => (
          <li key={chu}>
            {chu} <small>{trang}</small>
          </li>
        ))}
      </ul>
      <blockquote className="tsv-gt-trich">
        <Quote size={16} aria-hidden="true" />
        <p>
          {r.trich.chu} <cite>Trang {r.trich.trang}</cite>
        </p>
      </blockquote>
    </>
  );
  return (
    <article className="tsv-gt-sach" aria-labelledby={`tsv-gt-${r.so}`}>
      <img className="tsv-gt-bia" src={`/tu-sach/bia/${r.so}.jpg`} alt={`Bìa sách “${e.tieuDe}”`} width={240} height={320} />
      <div className="tsv-gt-ten">
        <p className="tsv-nhan">
          {e.chuDe} · {e.soTrang} trang
        </p>
        <h3 id={`tsv-gt-${r.so}`}>{e.tieuDe}</h3>
        <p className="tsv-gt-tom">{r.tom}</p>
      </div>
      <div className="tsv-gt-noi">
        {mo && chiTiet}
        <details className="tsv-gt-mo">
          <summary>
            <BookOpen size={18} aria-hidden="true" />
            {mo ? "Xem trang mẫu và mục lục" : "Đọc review và trang mẫu"}
          </summary>
          {!mo && chiTiet}
          <div>
            <figure>
              <img src={anh} alt={`Trang ${r.trangMau.so} của sách “${e.tieuDe}”: ${r.trangMau.noi}`} loading="lazy" width={992} height={1403} />
              <figcaption>
                Trang {r.trangMau.so}: {r.trangMau.noi}
              </figcaption>
            </figure>
            <ol>
              {r.mucLuc.map(([ten, trang]) => (
                <li key={ten}>
                  <span>{ten}</span>
                  <small>tr. {trang}</small>
                </li>
              ))}
            </ol>
          </div>
        </details>
      </div>
    </article>
  );
}

const NUT = "Khám phá toàn bộ Tủ sách với Google";
const NUT_DA_VAO = "Mở Tủ sách của gia đình";
const CON_LAI = EBOOKS.filter((e) => !REVIEW_SACH.some((r) => r.so === e.so));

export function GioiThieuTuSach({ coQua, anLoiMoi }: { coQua: boolean; /** Còn mốc cảnh báo sức khỏe (OD-06) ⇒ không mời, để lối mở thư viện công khai. */ anLoiMoi: boolean }) {
  const daXem = useXemGiaTri("tu-sach");
  const [dau, ...sau] = REVIEW_SACH;
  return (
    <div className="tsv-gt-trang">
      <header className="tsv-gt-dau">
        <div className="tsv-hop">
          <div>
            <p className="tsv-nhan">Quà miễn phí từ Sata Robo</p>
            <h1>Tủ sách gia đình SataRobo</h1>
            <p className="tsv-gt-dan">Một kho tri thức miễn phí dành cho ba mẹ và các con.</p>
            <ul className="tsv-gt-so" aria-label="Trong tủ sách có">
              {KHO.map(([n, ten]) => (
                <li key={ten}>
                  <b>{n}</b>
                  {ten}
                </li>
              ))}
            </ul>
          </div>
          <div className="tsv-gt-ke" aria-hidden="true">
            {BIA_DAU.map((so) => (
              <img key={so} src={`/tu-sach/bia/${so}.jpg`} alt="" width={240} height={320} />
            ))}
          </div>
        </div>
      </header>

      <section id="tsv-xem-thu" className="tsv-hop tsv-gt-xem" aria-labelledby="tsv-h-xem">
        <h2 id="tsv-h-xem">Mở thử một cuốn</h2>
        <Review r={dau!} mo />
        {/* Mốc «đã xem giá trị»: đọc hết review đầu tiên, trước lời mời sớm. */}
        <div ref={daXem} aria-hidden="true" data-testid="moc-xem-gia-tri" />
      </section>

      {anLoiMoi ? null : (
        <aside className="tsv-hop tsv-gt-som" aria-label="Mở cả tủ sách">
          <p>
            Còn <b>{EBOOKS.length - 1} cuốn nữa</b> và {SGK.length} sách giáo khoa trong tủ.
          </p>
          <VaoCongGoogle qua="tu-sach" nut={NUT} nutDaVao={NUT_DA_VAO} coQua={coQua} gon />
        </aside>
      )}

      <section className="tsv-hop tsv-gt-xem" aria-labelledby="tsv-h-them">
        <h2 id="tsv-h-them">Thêm {sau.length} cuốn ba mẹ xem trước được</h2>
        {sau.map((r) => (
          <Review key={r.so} r={r} mo={false} />
        ))}
      </section>

      <section className="tsv-gt-moi" aria-labelledby="tsv-h-moi">
        <div className="tsv-hop">
          <div>
            <h2 id="tsv-h-moi">Và còn rất nhiều cuốn sách, tài liệu hữu ích đang chờ quý phụ huynh và các con khám phá trong Tủ sách gia đình SataRobo.</h2>
            <ul className="tsv-gt-bia-ds" aria-label={`${CON_LAI.length} cuốn còn lại`} tabIndex={0}>
              {CON_LAI.map((e) => (
                <li key={e.so}>
                  <img src={`/tu-sach/bia/${e.so}.jpg`} alt={e.tieuDe} width={240} height={320} loading="lazy" />
                </li>
              ))}
            </ul>
          </div>
          {anLoiMoi ? (
            <LienMan man={{ khu: "thu-vien" }} className="tsv-nut-vien">
              Mở Thư viện sách
              <ArrowRight size={18} aria-hidden="true" />
            </LienMan>
          ) : (
            <VaoCongGoogle qua="tu-sach" nut={NUT} nutDaVao={NUT_DA_VAO} coQua={coQua} />
          )}
        </div>
      </section>

      <p className="tsv-hop tsv-gt-them">
        Con thích lập trình?{" "}
        <LienMan man={{ khu: "kham-pha" }} className="tsv-gt-lk">
          Chơi thử trò xếp lệnh cho Robot
        </LienMan>
      </p>
    </div>
  );
}

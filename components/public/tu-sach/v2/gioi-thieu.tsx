"use client";
/**
 * Màn đầu `/tu-sach` (Owner 29/12/2026, LIB-01…04): giới thiệu và review vài cuốn thật, rồi mời mở cả tủ sách trong Cổng bằng Google.
 * [FIX-02] Số lượng nằm ngay màn đầu; hết review ĐẦU TIÊN là có lời mời (trong khoảng hai màn hình điện thoại); lời mời cuối trang giữ nguyên.
 * 30/12/2026: mỗi review đủ ba ý «dành cho ai / giúp gì / vì sao đáng đọc» (chữ lấy từ danh mục và `REVIEW_SACH`, không soạn thêm); thêm khối chủ đề và
 * sách giáo khoa theo lớp; mọi bìa bấm được.
 * Không ô nhập, không popup, không trò chơi bắt buộc. Con số lấy từ danh mục đang chạy.
 */
import { useState } from "react";
import { ArrowRight, Quote } from "lucide-react";
import { useXemGiaTri } from "@/components/public/goc-gia-dinh/dung-xem-gia-tri";
import { CHU_DE_EBOOK, EBOOKS, laSachChoCon } from "@/lib/tu-sach/ebook";
import { REVIEW_SACH, type ReviewSach } from "@/lib/tu-sach/review";
import { SGK } from "@/lib/tu-sach/sgk";
import { TheEbook, TheSgk, tenSgk } from "./bia-sach";
import { LienMan } from "./lien-man";
import { MoiVaoTuSach } from "./moi-vao-tu-sach";
import { TrangMau, type DoTrangMau } from "./trang-mau";

const BIA_DAU = [4, 1, 11, 9, 13] as const;
const CHO_CON = EBOOKS.filter(laSachChoCon).length;
const KHO = [
  [EBOOKS.length - CHO_CON, "cẩm nang cho ba mẹ"],
  [CHO_CON, "cuốn để con tự làm"],
  [SGK.length, "sách giáo khoa lớp 1–12"],
] as const;
/** Chữ Owner duyệt nguyên văn (30/12/2026). */
const THONG_DIEP = "Còn rất nhiều sách và tài liệu hữu ích đang chờ quý phụ huynh và các con khám phá.";

const sachSo = (so: number) => EBOOKS.find((x) => x.so === so)!;
const LOP = Array.from({ length: 12 }, (_, i) => i + 1);

/** `dau`: cuốn đầu hiện cả trích dẫn; các cuốn sau để trích dẫn trong phần mở. */
function Review({ r, dau = false, mo, onDoi, onDo }: { r: ReviewSach; dau?: boolean; mo: boolean; onDoi: (mo: boolean) => void; onDo: DoTrangMau }) {
  const e = sachSo(r.so);
  const trich = (
    <blockquote className="tsv-gt-trich">
      <Quote size={16} aria-hidden="true" />
      <p>
        {r.trich.chu} <cite>Trang {r.trich.trang}</cite>
      </p>
    </blockquote>
  );
  return (
    <article className="tsv-gt-sach" aria-labelledby={`tsv-gt-${r.so}`}>
      <button type="button" className="tsv-gt-bia-nut" aria-label={`Mở trang mẫu và mục lục: ${e.tieuDe}`} aria-expanded={mo} onClick={() => onDoi(true)}>
        <img className="tsv-gt-bia" src={`/tu-sach/bia/${r.so}.jpg`} alt={`Bìa sách “${e.tieuDe}”`} width={240} height={320} />
      </button>
      <div className="tsv-gt-ten">
        <p className="tsv-nhan">
          {e.chuDe} · {e.soTrang} trang
        </p>
        <h3 id={`tsv-gt-${r.so}`}>{e.tieuDe}</h3>
      </div>
      <div className="tsv-gt-noi">
        <dl className="tsv-gt-ba">
          <div>
            <dt>Dành cho ai</dt>
            <dd>{e.doiTuong}</dd>
          </div>
          <div>
            <dt>Giúp gì</dt>
            <dd className="tsv-gt-tom">{r.tom}</dd>
          </div>
          <div>
            <dt>Vì sao đáng đọc</dt>
            <dd>
              <ul className="tsv-gt-li">
                {r.loiIch.map(([chu, trang]) => (
                  <li key={chu}>
                    {chu} <small>{trang}</small>
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        </dl>
        {dau && trich}
        <TrangMau r={r} ten={e.tieuDe} mo={mo} onDoi={onDoi} onDo={onDo}>
          {!dau && trich}
        </TrangMau>
      </div>
    </article>
  );
}

/** Kệ theo chủ đề và sách giáo khoa theo lớp. Mọi thẻ đi qua màn chi tiết (P0-05: bấm sách không rời Sata Robo). */
function TrongTuConCo() {
  const [chuDe, setChuDe] = useState<string>(CHU_DE_EBOOK[0]);
  const [lop, setLop] = useState<number | null>(null);
  return (
    <>
      <section className="tsv-hop tsv-gt-xem" aria-labelledby="tsv-h-chu-de">
        <h2 id="tsv-h-chu-de">Trong tủ còn có</h2>
        <div className="tsv-gt-loc" role="group" aria-label="Chủ đề">
          {CHU_DE_EBOOK.map((c) => (
            <button key={c} type="button" aria-pressed={c === chuDe} onClick={() => setChuDe(c)}>
              {c}
            </button>
          ))}
        </div>
        <ul className="tsv-gt-cuon" aria-label={`Cẩm nang chủ đề ${chuDe}`}>
          {EBOOKS.filter((e) => e.chuDe === chuDe).map((e) => (
            <li key={e.so}>
              <TheEbook so={e.so} ten={e.tieuDe} cover={`/tu-sach/bia/${e.so}.jpg`} phu={`${e.doiTuong} · ${e.soTrang} trang`} />
            </li>
          ))}
        </ul>
      </section>
      <section className="tsv-hop tsv-gt-xem" aria-labelledby="tsv-h-sgk">
        <h2 id="tsv-h-sgk">Sách giáo khoa lớp 1–12</h2>
        <p className="tsv-gt-mo-ta">{SGK.length} cuốn, đọc trên trang chính thức của Nhà xuất bản Giáo dục Việt Nam.</p>
        <div className="tsv-gt-loc" role="group" aria-label="Xem sách theo lớp">
          {LOP.map((l) => (
            <button key={l} type="button" aria-pressed={l === lop} onClick={() => setLop(l)}>
              Lớp {l}
            </button>
          ))}
        </div>
        {lop === null ? null : (
          <ul className="tsv-gt-cuon" aria-label={`Sách giáo khoa lớp ${lop}`}>
            {SGK.filter((b) => b.lop === lop).map((b) => (
              <li key={b.id} title={tenSgk(b)}>
                <TheSgk sach={b} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

const CON_LAI = EBOOKS.filter((e) => !REVIEW_SACH.some((r) => r.so === e.so));

export function GioiThieuTuSach({ coQua, anLoiMoi, onDo }: { coQua: boolean; /** Còn mốc cảnh báo sức khỏe (OD-06) ⇒ không mời, để lối mở thư viện công khai. */ anLoiMoi: boolean; onDo: DoTrangMau }) {
  const daXem = useXemGiaTri("tu-sach");
  const [dau, ...sau] = REVIEW_SACH;
  /** Cuốn đang mở trang mẫu, theo thứ tự mở; cuốn cuối là «cuốn đang chọn» đi theo vào Cổng. */
  const [dangMo, setDangMo] = useState<readonly number[]>([]);
  const chon = dangMo.length ? String(dangMo.at(-1)) : null;
  const doiMo = (so: number) => (mo: boolean) => setDangMo((ds) => (mo === ds.includes(so) ? ds : mo ? [...ds, so] : ds.filter((x) => x !== so)));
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
          <div className="tsv-gt-ke">
            {BIA_DAU.map((so) => (
              <LienMan key={so} man={{ khu: "ebook", so }} aria-label={`Xem sách ${sachSo(so).tieuDe}`}>
                <img src={`/tu-sach/bia/${so}.jpg`} alt="" width={240} height={320} />
              </LienMan>
            ))}
          </div>
        </div>
      </header>

      <section id="tsv-xem-thu" className="tsv-hop tsv-gt-xem" aria-labelledby="tsv-h-xem">
        <h2 id="tsv-h-xem">Mở thử một cuốn</h2>
        <Review r={dau!} dau mo={dangMo.includes(dau!.so)} onDoi={doiMo(dau!.so)} onDo={onDo} />
        {/* Mốc «đã xem giá trị»: đọc hết review đầu tiên, trước lời mời sớm. */}
        <div ref={daXem} aria-hidden="true" data-testid="moc-xem-gia-tri" />
      </section>

      {anLoiMoi ? null : (
        <aside className="tsv-hop tsv-gt-som" aria-label="Mở cả tủ sách">
          <p>
            Còn <b>{EBOOKS.length - 1} cuốn nữa</b> và {SGK.length} sách giáo khoa trong tủ.
          </p>
          <MoiVaoTuSach sach={chon} coQua={coQua} gon />
        </aside>
      )}

      <section className="tsv-hop tsv-gt-xem" aria-labelledby="tsv-h-them">
        <h2 id="tsv-h-them">Thêm {sau.length} cuốn ba mẹ xem trước được</h2>
        {sau.map((r) => (
          <Review key={r.so} r={r} mo={dangMo.includes(r.so)} onDoi={doiMo(r.so)} onDo={onDo} />
        ))}
      </section>

      <TrongTuConCo />

      <section className="tsv-gt-moi" aria-labelledby="tsv-h-moi">
        <div className="tsv-hop">
          <div>
            <h2 id="tsv-h-moi">{THONG_DIEP}</h2>
            <DaiBia />
          </div>
          {anLoiMoi ? (
            <LienMan man={{ khu: "thu-vien" }} className="tsv-nut-vien">
              Mở Thư viện sách
              <ArrowRight size={18} aria-hidden="true" />
            </LienMan>
          ) : (
            <MoiVaoTuSach sach={chon} coQua={coQua} />
          )}
        </div>
      </section>
    </div>
  );
}

/**
 * Dải bìa chạy vòng (Owner 30/12/2026): hai lượt bìa nối đuôi, trôi hết đúng một lượt thì lặp nên không thấy mối nối.
 * Lượt hai chỉ để nhìn. Rê chuột, chạm hoặc đi phím Tab vào là dừng; có nút dừng hẳn. Máy đặt «giảm chuyển động» ⇒ đứng yên, vuốt ngang.
 */
function DaiBia() {
  const [dung, setDung] = useState(false);
  return (
    <>
      <div className="tsv-gt-bang" data-dung={dung || undefined}>
        <div className="tsv-gt-bang-day">
          {[false, true].map((lap) => (
            <ul key={String(lap)} className="tsv-gt-bia-ds" aria-hidden={lap || undefined} aria-label={lap ? undefined : `${CON_LAI.length} cuốn còn lại`}>
              {CON_LAI.map((e) => (
                <li key={e.so}>
                  <LienMan man={{ khu: "ebook", so: e.so }} tabIndex={lap ? -1 : undefined}>
                    <img src={`/tu-sach/bia/${e.so}.jpg`} alt={lap ? "" : e.tieuDe} width={240} height={320} loading="lazy" />
                  </LienMan>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
      <button type="button" className="tsv-gt-lk tsv-gt-dung" onClick={() => setDung(!dung)}>
        {dung ? "Cho bìa sách chạy tiếp" : "Dừng dải bìa sách"}
      </button>
    </>
  );
}
